import { ApiError, createApiClient, getErrorMessage } from '../api-client';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const base = { baseUrl: 'http://api.teste', retryDelayMs: 1 };

describe('API client', () => {
    it('uses the mobile client header and JWT for authenticated device requests', async () => {
        const fetcher = jest.fn().mockResolvedValue(new Response(null, { status: 204 }));
        const api = createApiClient({
            ...base,
            fetcher,
            session: {
                getAccessToken: () => 'jwt-value',
                refresh: async () => false,
                onExpired: () => undefined,
            },
        });

        await api.delete('/users/me/devices', { fcmToken: 'private-value' });

        expect(fetcher.mock.calls[0][1]).toMatchObject({
            method: 'DELETE',
            headers: {
                'X-Client': 'mobile',
                Authorization: 'Bearer jwt-value',
            },
            body: JSON.stringify({ fcmToken: 'private-value' }),
        });
    });

    it('refreshes an expired JWT once before repeating a protected request', async () => {
        let token = 'old';
        const refreshSession = jest.fn(async () => {
            token = 'new';
            return true;
        });
        const fetcher = jest
            .fn()
            .mockResolvedValueOnce(json({}, 401))
            .mockResolvedValueOnce(json({ id: 'device-id' }));
        const api = createApiClient({
            ...base,
            fetcher,
            session: {
                getAccessToken: () => token,
                refresh: refreshSession,
                onExpired: () => undefined,
            },
        });

        await expect(api.put('/users/me/devices', { platform: 'android' })).resolves.toEqual({
            id: 'device-id',
        });
        expect(refreshSession).toHaveBeenCalledTimes(1);
        expect(fetcher.mock.calls[1][1].headers.Authorization).toBe('Bearer new');
    });
    it('joins the base URL with the path and returns the JSON', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({ status: 'ok' }));
        const api = createApiClient({ ...base, baseUrl: 'http://api.teste/', fetcher });

        await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
        expect(fetcher.mock.calls[0][0]).toBe('http://api.teste/health');
    });

    it('retries GET on a network error and uses the response that arrives', async () => {
        const fetcher = jest
            .fn()
            .mockRejectedValueOnce(new TypeError('failure'))
            .mockResolvedValue(json({ status: 'ok' }));
        const api = createApiClient({ ...base, fetcher });

        await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
        expect(fetcher).toHaveBeenCalledTimes(2);
    });

    it('gives up after the retries run out and returns a typed network error', async () => {
        const fetcher = jest.fn().mockRejectedValue(new TypeError('failure'));
        const api = createApiClient({ ...base, retries: 2, fetcher });

        await expect(api.get('/health')).rejects.toMatchObject({ kind: 'network' });
        expect(fetcher).toHaveBeenCalledTimes(3);
    });

    it('does not retry client errors (4xx)', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({}, 404));
        const api = createApiClient({ ...base, fetcher });

        await expect(api.get('/nada')).rejects.toMatchObject({ kind: 'http', status: 404 });
        expect(fetcher).toHaveBeenCalledTimes(1);
    });

    it('retries server errors (5xx)', async () => {
        const fetcher = jest
            .fn()
            .mockResolvedValueOnce(json({}, 503))
            .mockResolvedValue(json({ status: 'ok' }));
        const api = createApiClient({ ...base, fetcher });

        await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
        expect(fetcher).toHaveBeenCalledTimes(2);
    });

    it('aborts a request that takes too long and returns a timeout error', async () => {
        const fetcher = jest.fn(
            (_url: unknown, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
                })
        );
        const api = createApiClient({
            ...base,
            timeoutMs: 5,
            retries: 0,
            fetcher: fetcher as unknown as typeof fetch,
        });

        await expect(api.get('/lento')).rejects.toMatchObject({ kind: 'timeout' });
    });

    it('waits longer for a single request that asks for more time', async () => {
        const fetcher = jest.fn(
            (_url: unknown, init?: RequestInit) =>
                new Promise<Response>((resolve, reject) => {
                    const timer = setTimeout(() => resolve(json({ status: 'approved' })), 30);
                    init?.signal?.addEventListener('abort', () => {
                        clearTimeout(timer);
                        reject(new Error('aborted'));
                    });
                })
        );
        const api = createApiClient({
            ...base,
            timeoutMs: 5,
            fetcher: fetcher as unknown as typeof fetch,
        });

        await expect(api.post('/lento', undefined, { timeoutMs: 1000 })).resolves.toEqual({
            status: 'approved',
        });
        await expect(api.post('/lento')).rejects.toMatchObject({ kind: 'timeout' });
    });

    it('does not retry writes, so the operation is not duplicated', async () => {
        const fetcher = jest.fn().mockRejectedValue(new TypeError('failure'));
        const api = createApiClient({ ...base, fetcher });

        await expect(api.post('/caronas', { origin: 'A' })).rejects.toBeInstanceOf(ApiError);
        expect(fetcher).toHaveBeenCalledTimes(1);
    });

    it('in mock mode responds without calling the network', async () => {
        const fetcher = jest.fn();
        const api = createApiClient({ ...base, useMock: true, fetcher });

        await expect(api.get('/health')).resolves.toEqual({ status: 'ok' });
        expect(fetcher).not.toHaveBeenCalled();
    });
});

describe('getErrorMessage', () => {
    it('maps each error type to a Portuguese sentence without technical details', () => {
        expect(getErrorMessage(new ApiError('timeout', 'x'))).toMatch(/demorou/);
        expect(getErrorMessage(new ApiError('network', 'x'))).toMatch(/conexão/);
        expect(getErrorMessage(new ApiError('http', 'x', { status: 503 }))).toMatch(/problemas/);
        expect(getErrorMessage(new ApiError('http', 'x', { status: 404 }))).toMatch(/encontramos/);
        expect(getErrorMessage(new Error('any'))).toMatch(/Algo deu errado/);
    });
});

describe('API client errors and headers', () => {
    it('identifies itself as the mobile client', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({ status: 'ok' }));
        const api = createApiClient({ ...base, fetcher });

        await api.get('/health');

        expect(fetcher.mock.calls[0][1].headers).toMatchObject({ 'X-Client': 'mobile' });
    });

    it('keeps the server message and the field errors of a 4xx response', async () => {
        const fetcher = jest.fn().mockResolvedValue(
            json(
                {
                    message: 'Dados inválidos.',
                    errors: [{ field: 'email', message: 'Informe o e-mail.' }],
                },
                400
            )
        );
        const api = createApiClient({ ...base, fetcher });

        await expect(api.post('/auth/login', {})).rejects.toMatchObject({
            status: 400,
            serverMessage: 'Dados inválidos.',
            fieldErrors: [{ field: 'email', message: 'Informe o e-mail.' }],
        });
    });

    it('shows the message the API sent when a service it depends on fails', () => {
        const gatewayFailure = new ApiError('http', 'x', {
            status: 502,
            serverMessage:
                'Não foi possível gerar o QR code PIX agora. Tente aprovar novamente em instantes.',
        });
        const unavailable = new ApiError('http', 'x', {
            status: 503,
            serverMessage:
                'O serviço de pagamento está indisponível no momento. Tente novamente mais tarde.',
        });

        expect(getErrorMessage(gatewayFailure)).toBe(
            'Não foi possível gerar o QR code PIX agora. Tente aprovar novamente em instantes.'
        );
        expect(getErrorMessage(unavailable)).toBe(
            'O serviço de pagamento está indisponível no momento. Tente novamente mais tarde.'
        );
    });

    it('hides internal errors and gateway failures without a message', () => {
        const internal = new ApiError('http', 'x', {
            status: 500,
            serverMessage: 'Internal server error',
        });
        const proxyFailure = new ApiError('http', 'x', { status: 502 });

        expect(getErrorMessage(internal)).toMatch(/problemas/);
        expect(getErrorMessage(proxyFailure)).toMatch(/problemas/);
    });

    it('prefers the Portuguese message the API sent for 4xx errors', () => {
        const error = new ApiError('http', 'x', {
            status: 401,
            serverMessage: 'E-mail ou senha incorretos.',
        });

        expect(getErrorMessage(error)).toBe('E-mail ou senha incorretos.');
    });
});

describe('API client session', () => {
    const sessionWith = (token: string | null, refreshed: boolean) => ({
        getAccessToken: jest.fn(() => token),
        refresh: jest.fn().mockResolvedValue(refreshed),
        onExpired: jest.fn(),
    });

    it('sends the access token as a Bearer header', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({}));
        const session = sessionWith('abc', true);
        const api = createApiClient({ ...base, fetcher, session });

        await api.get('/users/me');

        expect(fetcher.mock.calls[0][1].headers).toMatchObject({ Authorization: 'Bearer abc' });
    });

    it('does not send the token on anonymous requests', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({}));
        const api = createApiClient({ ...base, fetcher, session: sessionWith('abc', true) });

        await api.post('/auth/login', {}, { anonymous: true });

        expect(fetcher.mock.calls[0][1].headers.Authorization).toBeUndefined();
    });

    it('renews the session once on a 401 and repeats the request', async () => {
        const fetcher = jest
            .fn()
            .mockResolvedValueOnce(json({}, 401))
            .mockResolvedValue(json({ id: '1' }));
        const session = sessionWith('old', true);
        const api = createApiClient({ ...base, fetcher, session });

        await expect(api.get('/users/me')).resolves.toEqual({ id: '1' });
        expect(session.refresh).toHaveBeenCalledTimes(1);
        expect(fetcher).toHaveBeenCalledTimes(2);
    });

    it('shares one refresh between requests that fail at the same time', async () => {
        const fetcher = jest
            .fn()
            .mockResolvedValueOnce(json({}, 401))
            .mockResolvedValueOnce(json({}, 401))
            .mockImplementation(() => Promise.resolve(json({})));
        const session = sessionWith('old', true);
        const api = createApiClient({ ...base, fetcher, session });

        await Promise.all([api.get('/a'), api.get('/b')]);

        expect(session.refresh).toHaveBeenCalledTimes(1);
    });

    it('ends the session when the refresh fails', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({}, 401));
        const session = sessionWith('old', false);
        const api = createApiClient({ ...base, fetcher, session });

        await expect(api.get('/users/me')).rejects.toMatchObject({ status: 401 });
        expect(session.onExpired).toHaveBeenCalledTimes(1);
    });

    it('keeps the session when the renewal fails for lack of internet', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({}, 401));
        const offline = new ApiError('network', 'offline');
        const session = sessionWith('old', true);
        session.refresh.mockRejectedValue(offline);
        const api = createApiClient({ ...base, fetcher, session });

        await expect(api.post('/rides/r1/start')).rejects.toBe(offline);
        expect(session.onExpired).not.toHaveBeenCalled();
    });

    it('does not try to renew the session of an anonymous or a sign-out request', async () => {
        const fetcher = jest.fn().mockImplementation(() => Promise.resolve(json({}, 401)));
        const session = sessionWith('old', true);
        const api = createApiClient({ ...base, fetcher, session });

        await expect(api.post('/auth/login', {}, { anonymous: true })).rejects.toMatchObject({
            status: 401,
        });
        await expect(
            api.post('/auth/logout', undefined, { skipSessionRefresh: true })
        ).rejects.toMatchObject({ status: 401 });
        expect(session.refresh).not.toHaveBeenCalled();
        expect(session.onExpired).not.toHaveBeenCalled();
    });

    it('ends the session when the repeated request is refused again after the renewal', async () => {
        const fetcher = jest.fn().mockImplementation(() => Promise.resolve(json({}, 401)));
        const session = sessionWith('old', true);
        const api = createApiClient({ ...base, fetcher, session });

        await expect(api.get('/users/me')).rejects.toMatchObject({ status: 401 });
        expect(session.refresh).toHaveBeenCalledTimes(1);
        expect(fetcher).toHaveBeenCalledTimes(2);
    });
});

describe('API client uploads', () => {
    it('sends FormData as is, without forcing a JSON content type', async () => {
        const fetcher = jest.fn().mockResolvedValue(json({ id: '1' }, 201));
        const api = createApiClient({ ...base, fetcher });
        const form = new FormData();
        form.append('name', 'Bruno Andrade');

        await api.post('/users', form);

        const init = fetcher.mock.calls[0][1];
        expect(init.body).toBe(form);
        expect(init.headers['Content-Type']).toBeUndefined();
    });
});
