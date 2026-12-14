import { describe, expect, it, vi } from 'vitest';

import { PROXY_CLIENT_IP_HEADER, PROXY_SECRET_HEADER } from '#shared/api-proxy';
import { createServerTransport, type IncomingRequest } from '../server-transport';

function request(overrides: Partial<IncomingRequest> = {}): IncomingRequest {
    return {
        proxyTarget: 'http://api:3000/',
        proxySecret: 'segredo',
        cookieHeader: 'unicarona_access=a1; theme=dark',
        forwardedFor: undefined,
        remoteAddress: '10.0.0.5',
        appendSetCookie: vi.fn(),
        ...overrides,
    };
}

describe('createServerTransport', () => {
    it('calls the API behind the proxy target, without a doubled slash', () => {
        expect(createServerTransport(request()).baseUrl).toBe('http://api:3000/api');
        expect(createServerTransport(request({ proxyTarget: 'http://api:3000' })).baseUrl).toBe(
            'http://api:3000/api'
        );
    });

    it('forwards the cookies of the page request and identifies the visitor', () => {
        const transport = createServerTransport(request());

        expect(transport.headers!()).toEqual({
            [PROXY_SECRET_HEADER]: 'segredo',
            [PROXY_CLIENT_IP_HEADER]: '10.0.0.5',
            cookie: 'unicarona_access=a1; theme=dark',
        });
    });

    it('uses the first address of X-Forwarded-For as the visitor', () => {
        const transport = createServerTransport(request({ forwardedFor: ' 200.1.2.3 , 10.0.0.1' }));

        expect(transport.headers!()[PROXY_CLIENT_IP_HEADER]).toBe('200.1.2.3');
    });

    it('falls back to the socket address when X-Forwarded-For is empty', () => {
        const transport = createServerTransport(request({ forwardedFor: '' }));

        expect(transport.headers!()[PROXY_CLIENT_IP_HEADER]).toBe('10.0.0.5');
    });

    it('sends no identity without the proxy secret and no cookie header without cookies', () => {
        const transport = createServerTransport(
            request({ proxySecret: undefined, cookieHeader: undefined })
        );

        expect(transport.headers!()).toEqual({});
    });

    it('keeps the renewed cookies for the next calls and hands them to the browser', () => {
        const appendSetCookie = vi.fn();
        const transport = createServerTransport(request({ appendSetCookie }));

        transport.onSetCookie!([
            'unicarona_access=a2; Path=/; HttpOnly',
            'theme=; Max-Age=0; Path=/',
        ]);

        expect(transport.headers!().cookie).toBe('unicarona_access=a2');
        expect(appendSetCookie.mock.calls).toEqual([
            ['unicarona_access=a2; Path=/; HttpOnly'],
            ['theme=; Max-Age=0; Path=/'],
        ]);
    });
});
