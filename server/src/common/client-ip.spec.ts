import type { Request, Response } from 'express';
import {
    clientIpOf,
    PROXY_CLIENT_IP_HEADER,
    PROXY_SECRET_HEADER,
    resolveClientIp,
    trustedProxyClientIp,
} from './client-ip.js';

const SECRET = 'web-proxy-secret-with-at-least-32-chars';

const fromProxy = (ip: string, secret = SECRET) => ({
    [PROXY_SECRET_HEADER]: secret,
    [PROXY_CLIENT_IP_HEADER]: ip,
});

describe('resolveClientIp', () => {
    it('uses the IP sent by the web proxy when the secret matches', () => {
        expect(resolveClientIp(fromProxy('203.0.113.7'), '10.0.0.1', SECRET)).toBe('203.0.113.7');
    });

    it('ignores the header when the secret is wrong', () => {
        expect(resolveClientIp(fromProxy('203.0.113.7', 'wrong'), '10.0.0.1', SECRET)).toBe(
            '10.0.0.1'
        );
    });

    it('ignores the header when no secret is configured', () => {
        expect(resolveClientIp(fromProxy('203.0.113.7'), '10.0.0.1', undefined)).toBe('10.0.0.1');
    });

    it('ignores a value that is not an IP address', () => {
        expect(resolveClientIp(fromProxy('evil, 1.1.1.1'), '10.0.0.1', SECRET)).toBe('10.0.0.1');
    });

    it('accepts IPv6 addresses', () => {
        expect(resolveClientIp(fromProxy('2001:db8::1'), '10.0.0.1', SECRET)).toBe('2001:db8::1');
    });
});

describe('trustedProxyClientIp', () => {
    it('stores the resolved IP and removes the secret from the request', () => {
        const request = { headers: fromProxy('203.0.113.7'), ip: '10.0.0.1' } as unknown as Request;
        const next = vi.fn();

        trustedProxyClientIp(SECRET)(request, {} as Response, next);

        expect(clientIpOf(request)).toBe('203.0.113.7');
        expect(request.headers[PROXY_SECRET_HEADER]).toBeUndefined();
        expect(next).toHaveBeenCalledOnce();
    });
});
