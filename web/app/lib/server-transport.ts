import { API_BASE_PATH, proxyIdentityHeaders } from '#shared/api-proxy';
import type { ApiClientOptions } from './api-client';
import { createCookieJar } from './cookie-jar';

export interface IncomingRequest {
    proxyTarget: string;
    proxySecret: string | undefined;
    cookieHeader: string | undefined;
    forwardedFor: string | undefined;
    remoteAddress: string | undefined;
    appendSetCookie: (cookie: string) => void;
}

export type ServerTransport = Pick<ApiClientOptions, 'baseUrl' | 'headers' | 'onSetCookie'>;

export function createServerTransport(request: IncomingRequest): ServerTransport {
    const jar = createCookieJar(request.cookieHeader);
    const clientIp = request.forwardedFor?.split(',')[0]?.trim() || request.remoteAddress;
    const identity = proxyIdentityHeaders(clientIp, request.proxySecret);

    return {
        baseUrl: `${request.proxyTarget.replace(/\/+$/, '')}${API_BASE_PATH}`,
        headers: () => {
            const cookie = jar.header();
            return cookie ? { ...identity, cookie } : identity;
        },
        onSetCookie: (cookies) => {
            for (const cookie of cookies) {
                jar.apply(cookie);
                request.appendSetCookie(cookie);
            }
        },
    };
}
