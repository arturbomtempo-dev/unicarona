import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { createEvent, defineEventHandler, getRequestIP, type H3Event } from 'h3';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 'web-proxy-secret-with-more-than-32-chars';

const runtime = { apiProxyTarget: 'https://unicarona-api.onrender.com', webProxySecret: SECRET };
const proxyRequest = vi.fn((event: H3Event, target: string, options: unknown) => ({
    event,
    target,
    options,
}));

type ProxyCall = { target: string; options: { streamRequest: boolean; headers: object } };

let handler: (event: H3Event) => ProxyCall;

function browserRequest(
    url: string,
    headers: Record<string, string> = {},
    socketIp: string | null = '203.0.113.9'
) {
    const req = new IncomingMessage(new Socket());
    req.method = 'POST';
    req.url = url;
    req.headers = headers;
    Object.defineProperty(req.socket, 'remoteAddress', { value: socketIp ?? undefined });
    return createEvent(req, new ServerResponse(req));
}

describe('API proxy route', () => {
    beforeAll(async () => {
        vi.stubGlobal('defineEventHandler', defineEventHandler);
        vi.stubGlobal('getRequestIP', getRequestIP);
        vi.stubGlobal('useRuntimeConfig', () => runtime);
        vi.stubGlobal('proxyRequest', proxyRequest);
        handler = (await import('../api/[...path]')).default as unknown as typeof handler;
    });

    afterAll(() => {
        vi.unstubAllGlobals();
    });

    beforeEach(() => {
        proxyRequest.mockClear();
        runtime.apiProxyTarget = 'https://unicarona-api.onrender.com';
        runtime.webProxySecret = SECRET;
    });

    it('forwards the call to the API with the same path and query, streaming the body', () => {
        const call = handler(browserRequest('/api/rides/search?date=2026-11-21&seats=2'));

        expect(call.target).toBe(
            'https://unicarona-api.onrender.com/api/rides/search?date=2026-11-21&seats=2'
        );
        expect(call.options.streamRequest).toBe(true);
    });

    it('ignores the slashes at the end of the configured API address', () => {
        runtime.apiProxyTarget = 'http://localhost:8000//';

        expect(handler(browserRequest('/api/users/me')).target).toBe(
            'http://localhost:8000/api/users/me'
        );
    });

    it('tells the API who the visitor is, with the shared secret', () => {
        const call = handler(browserRequest('/api/auth/login'));

        expect(call.options.headers).toEqual({
            'x-web-proxy-secret': SECRET,
            'x-web-client-ip': '203.0.113.9',
        });
    });

    it('uses the first address of x-forwarded-for, set by the hosting proxy', () => {
        const call = handler(
            browserRequest('/api/auth/login', { 'x-forwarded-for': '198.51.100.7, 10.0.0.2' })
        );

        expect(call.options.headers).toMatchObject({ 'x-web-client-ip': '198.51.100.7' });
    });

    it('replaces the identity a browser tries to forge with the real one', () => {
        const event = browserRequest('/api/auth/login', {
            'x-web-proxy-secret': 'guessed-secret',
            'x-web-client-ip': '1.2.3.4',
        });

        const call = handler(event);

        expect(event.node.req.headers['x-web-proxy-secret']).toBeUndefined();
        expect(event.node.req.headers['x-web-client-ip']).toBeUndefined();
        expect(call.options.headers).toEqual({
            'x-web-proxy-secret': SECRET,
            'x-web-client-ip': '203.0.113.9',
        });
    });

    it('drops a forged identity even without a secret, as in development', () => {
        runtime.webProxySecret = '';
        const event = browserRequest('/api/auth/login', {
            'x-web-proxy-secret': 'guessed-secret',
            'x-web-client-ip': '1.2.3.4',
            cookie: 'unicarona_access=token',
        });

        const call = handler(event);

        expect(event.node.req.headers).toEqual({ cookie: 'unicarona_access=token' });
        expect(call.options.headers).toEqual({});
    });

    it('sends no identity when the address of the visitor is unknown', () => {
        expect(handler(browserRequest('/api/users/me', {}, null)).options.headers).toEqual({});
    });
});
