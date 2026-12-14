import {
    AxiosError,
    AxiosHeaders,
    type AxiosAdapter,
    type InternalAxiosRequestConfig,
} from 'axios';
import { describe, expect, it, vi } from 'vitest';

import { ApiError, createApiClient, getErrorMessage } from '../api-client';

type Reply = { status: number; data?: unknown } | { code: string };

function adapterOf(...replies: Reply[]) {
    const calls: InternalAxiosRequestConfig[] = [];
    const adapter: AxiosAdapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
        calls.push(config);
        const reply = replies.length > 1 ? replies.shift()! : replies[0]!;

        if ('code' in reply) {
            throw new AxiosError('failure', reply.code, config);
        }

        const response = {
            status: reply.status,
            statusText: String(reply.status),
            data: reply.data ?? {},
            headers: new AxiosHeaders(),
            config,
        };
        if (reply.status >= 400) {
            throw new AxiosError('failure', 'ERR_BAD_RESPONSE', config, null, response);
        }
        return response;
    });
    return { adapter, calls };
}

const base = { baseUrl: 'http://api.teste/', retryDelayMs: 1 };

describe('API client (axios)', () => {
    it('joins the base URL with the path, sends cookies and returns the JSON', async () => {
        const { adapter, calls } = adapterOf({ status: 200, data: { status: 'ok' } });
        const api = createApiClient({ ...base, adapter });

        await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
        expect(calls[0]!.baseURL).toBe('http://api.teste');
        expect(calls[0]!.url).toBe('/health');
        expect(calls[0]!.withCredentials).toBe(true);
    });

    it('retries GET on a network error and uses the response that arrives', async () => {
        const { adapter, calls } = adapterOf(
            { code: 'ERR_NETWORK' },
            { status: 200, data: { status: 'ok' } }
        );
        const api = createApiClient({ ...base, adapter });

        await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
        expect(calls).toHaveLength(2);
    });

    it('gives up after the retries run out and returns a typed network error', async () => {
        const { adapter, calls } = adapterOf({ code: 'ERR_NETWORK' });
        const api = createApiClient({ ...base, retries: 2, adapter });

        await expect(api.get('/health')).rejects.toMatchObject({ kind: 'network' });
        expect(calls).toHaveLength(3);
    });

    it('does not retry client errors (4xx)', async () => {
        const { adapter, calls } = adapterOf({ status: 404 });
        const api = createApiClient({ ...base, adapter });

        await expect(api.get('/nada')).rejects.toMatchObject({ kind: 'http', status: 404 });
        expect(calls).toHaveLength(1);
    });

    it('retries server errors (5xx)', async () => {
        const { adapter, calls } = adapterOf({ status: 503 }, { status: 200, data: { ok: 1 } });
        const api = createApiClient({ ...base, adapter });

        await expect(api.get('/health')).resolves.toEqual({ ok: 1 });
        expect(calls).toHaveLength(2);
    });

    it('turns an axios timeout into a timeout error', async () => {
        const { adapter } = adapterOf({ code: 'ECONNABORTED' });
        const api = createApiClient({ ...base, retries: 0, adapter });

        await expect(api.get('/lento')).rejects.toMatchObject({ kind: 'timeout' });
    });

    it('does not retry writes, so the operation is not duplicated', async () => {
        const { adapter, calls } = adapterOf({ code: 'ERR_NETWORK' });
        const api = createApiClient({ ...base, adapter });

        await expect(api.post('/caronas', { origin: 'A' })).rejects.toBeInstanceOf(ApiError);
        expect(calls).toHaveLength(1);
    });

    it('sends FormData as is, for uploads', async () => {
        const { adapter, calls } = adapterOf({ status: 201, data: { id: '1' } });
        const api = createApiClient({ ...base, adapter });
        const form = new FormData();
        form.append('name', 'Bruno Andrade');

        await api.post('/users', form);

        expect(calls[0]!.method).toBe('post');
        expect(calls[0]!.data).toBeInstanceOf(FormData);
    });

    it('keeps the server message and the field errors of a 4xx response', async () => {
        const { adapter } = adapterOf({
            status: 400,
            data: {
                statusCode: 400,
                message: 'Dados inválidos.',
                errors: [{ field: 'email', message: 'E-mail institucional inválido.' }],
            },
        });
        const api = createApiClient({ ...base, adapter });

        await expect(api.post('/users', {})).rejects.toMatchObject({
            kind: 'http',
            status: 400,
            serverMessage: 'Dados inválidos.',
            fieldErrors: [{ field: 'email', message: 'E-mail institucional inválido.' }],
        });
    });

    it('in mock mode answers without calling the network', async () => {
        const { adapter, calls } = adapterOf({ status: 200 });
        const api = createApiClient({ ...base, useMock: true, adapter });

        await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
        expect(calls).toHaveLength(0);
    });

    it('in mock mode answers 404 for a route without sample data', async () => {
        const { adapter, calls } = adapterOf({ status: 200 });
        const api = createApiClient({ ...base, useMock: true, adapter });

        await expect(api.get('/rota-sem-exemplo')).rejects.toMatchObject({
            kind: 'http',
            status: 404,
        });
        expect(calls).toHaveLength(0);
    });

    it('in mock mode refuses every write without calling the network', async () => {
        const { adapter, calls } = adapterOf({ status: 200 });
        const api = createApiClient({ ...base, useMock: true, adapter });

        await expect(api.post('/rides', {})).rejects.toMatchObject({ kind: 'network' });
        await expect(api.put('/rides/1', {})).rejects.toMatchObject({ kind: 'network' });
        await expect(api.delete('/rides/1')).rejects.toMatchObject({ kind: 'network' });
        expect(calls).toHaveLength(0);
    });

    it('sends PUT and DELETE with the method, the path and the body', async () => {
        const { adapter, calls } = adapterOf({ status: 200, data: { ok: true } });
        const api = createApiClient({ ...base, adapter });

        await api.put('/rides/1', { seats: 2 });
        await api.delete('/rides/1');

        expect(calls.map((call) => [call.method, call.url])).toEqual([
            ['put', '/rides/1'],
            ['delete', '/rides/1'],
        ]);
        expect(calls[0]!.data).toBe(JSON.stringify({ seats: 2 }));
    });
});

describe('API client session refresh', () => {
    it('renews the session once on a 401 and repeats the request', async () => {
        const { adapter, calls } = adapterOf(
            { status: 401 },
            { status: 200 },
            { status: 200, data: { id: '1' } }
        );
        const api = createApiClient({ ...base, adapter });

        await expect(api.get('/users/me')).resolves.toEqual({ id: '1' });
        expect(calls.map((call) => call.url)).toEqual(['/users/me', '/auth/refresh', '/users/me']);
    });

    it('shares one refresh between requests that fail at the same time', async () => {
        const { adapter, calls } = adapterOf(
            { status: 401 },
            { status: 401 },
            { status: 200 },
            { status: 200, data: 'a' },
            { status: 200, data: 'b' }
        );
        const api = createApiClient({ ...base, adapter });

        await Promise.all([api.get('/a'), api.get('/b')]);

        expect(calls.filter((call) => call.url === '/auth/refresh')).toHaveLength(1);
    });

    it('ends the session when the refresh fails', async () => {
        const { adapter, calls } = adapterOf({ status: 401 });
        const onSessionExpired = vi.fn();
        const api = createApiClient({ ...base, adapter, onSessionExpired });

        await expect(api.patch('/users/1', {})).rejects.toMatchObject({ status: 401 });
        expect(onSessionExpired).toHaveBeenCalledOnce();
        expect(calls).toHaveLength(2);
    });

    it('does not try to refresh when the request asks not to', async () => {
        const { adapter, calls } = adapterOf({ status: 401 });
        const onSessionExpired = vi.fn();
        const api = createApiClient({ ...base, adapter, onSessionExpired });

        await expect(
            api.post('/auth/login', {}, { skipSessionRefresh: true })
        ).rejects.toMatchObject({ status: 401 });
        expect(calls).toHaveLength(1);
        expect(onSessionExpired).not.toHaveBeenCalled();
    });

    it('adds the dynamic headers and hands the received cookies to the caller', async () => {
        const calls: InternalAxiosRequestConfig[] = [];
        const adapter: AxiosAdapter = async (config) => {
            calls.push(config);
            return {
                status: 200,
                statusText: 'OK',
                data: {},
                headers: new AxiosHeaders({ 'set-cookie': ['a=1; Path=/'] }),
                config,
            };
        };
        const onSetCookie = vi.fn();
        const api = createApiClient({
            ...base,
            adapter,
            headers: () => ({ cookie: 'a=0' }),
            onSetCookie,
        });

        await api.get('/users/me');

        expect(calls[0]!.headers.get('cookie')).toBe('a=0');
        expect(onSetCookie).toHaveBeenCalledWith(['a=1; Path=/']);
    });

    it('hands the cookies of an error response to the caller and ignores empty lists', async () => {
        const replies = [
            new AxiosHeaders({ 'set-cookie': ['a=; Max-Age=0; Path=/'] }),
            new AxiosHeaders({ 'set-cookie': [] as unknown as string }),
        ];
        const adapter: AxiosAdapter = async (config) => {
            const headers = replies.shift()!;
            throw new AxiosError('failure', 'ERR_BAD_REQUEST', config, null, {
                status: 400,
                statusText: '400',
                data: {},
                headers,
                config,
            });
        };
        const onSetCookie = vi.fn();
        const api = createApiClient({ ...base, adapter, onSetCookie });

        await expect(api.post('/auth/login', {})).rejects.toMatchObject({ status: 400 });
        await expect(api.post('/auth/login', {})).rejects.toMatchObject({ status: 400 });

        expect(onSetCookie).toHaveBeenCalledTimes(1);
        expect(onSetCookie).toHaveBeenCalledWith(['a=; Max-Age=0; Path=/']);
    });

    it('passes on an error that did not come from axios', async () => {
        const adapter: AxiosAdapter = async () => {
            throw new TypeError('broken adapter');
        };
        const onSetCookie = vi.fn();
        const api = createApiClient({ ...base, adapter, onSetCookie });

        await expect(api.post('/auth/login', {})).rejects.toBeInstanceOf(ApiError);
        expect(onSetCookie).not.toHaveBeenCalled();
    });
});

describe('getErrorMessage', () => {
    it('maps each error type to a Portuguese sentence without technical details', () => {
        expect(getErrorMessage(new ApiError('timeout', 'x'))).toMatch(/demorou/);
        expect(getErrorMessage(new ApiError('network', 'x'))).toMatch(/conexão/);
        expect(getErrorMessage(new ApiError('http', 'x', { status: 503 }))).toMatch(/problemas/);
        expect(getErrorMessage(new ApiError('http', 'x', { status: 404 }))).toMatch(/encontramos/);
        expect(getErrorMessage(new ApiError('http', 'x', { status: 401 }))).toBe(
            'Você não tem permissão para fazer isso.'
        );
        expect(getErrorMessage(new ApiError('http', 'x', { status: 403 }))).toBe(
            'Você não tem permissão para fazer isso.'
        );
        expect(getErrorMessage(new ApiError('http', 'x', { status: 422 }))).toBe(
            'Não foi possível concluir a operação.'
        );
        expect(getErrorMessage(new Error('any'))).toMatch(/Algo deu errado/);
    });

    it('prefers the Portuguese message the API sent for 4xx errors', () => {
        const error = new ApiError('http', 'x', {
            status: 409,
            serverMessage: 'Já existe uma conta com este e-mail.',
        });

        expect(getErrorMessage(error)).toBe('Já existe uma conta com este e-mail.');
    });
});
