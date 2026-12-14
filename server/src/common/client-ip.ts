import type { NextFunction, Request, Response } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

export const PROXY_SECRET_HEADER = 'x-web-proxy-secret';
export const PROXY_CLIENT_IP_HEADER = 'x-web-client-ip';

type RequestWithClientIp = Request & { clientIp?: string };

const digest = (value: string) => createHash('sha256').update(value).digest();

function isTrustedProxy(received: string | undefined, secret: string): boolean {
    return received !== undefined && timingSafeEqual(digest(received), digest(secret));
}

export function resolveClientIp(
    headers: Record<string, string | string[] | undefined>,
    socketIp: string | undefined,
    proxySecret: string | undefined
): string | undefined {
    const secret = headers[PROXY_SECRET_HEADER];
    const forwarded = headers[PROXY_CLIENT_IP_HEADER];

    if (
        proxySecret &&
        typeof secret === 'string' &&
        isTrustedProxy(secret, proxySecret) &&
        typeof forwarded === 'string' &&
        isIP(forwarded.trim()) !== 0
    ) {
        return forwarded.trim();
    }

    return socketIp;
}

export function trustedProxyClientIp(proxySecret: string | undefined) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        (req as RequestWithClientIp).clientIp = resolveClientIp(req.headers, req.ip, proxySecret);
        delete req.headers[PROXY_SECRET_HEADER];
        next();
    };
}

export function clientIpOf(request: Request): string | undefined {
    return (request as RequestWithClientIp).clientIp ?? request.ip;
}
