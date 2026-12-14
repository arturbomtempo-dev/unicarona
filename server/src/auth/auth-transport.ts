import type { CookieOptions, Request, Response } from 'express';
import type { ClientType } from './sessions.table.js';
import { ACCESS_TOKEN_TTL_SECONDS } from './tokens.js';

export const CLIENT_HEADER = 'x-client';
export const ACCESS_COOKIE = 'unicarona_access';
export const REFRESH_COOKIE = 'unicarona_refresh';

const COOKIE_PATH = '/';

export interface IssuedTokens {
    accessToken: string;
    accessTokenExpiresAt: Date;
    refreshToken: string;
    refreshTokenExpiresAt: Date;
}

export function resolveClientType(request: Request): ClientType {
    return request.header(CLIENT_HEADER)?.trim().toLowerCase() === 'mobile' ? 'mobile' : 'web';
}

export function readRefreshToken(
    request: Request,
    clientType: ClientType,
    bodyToken: string | undefined
): string | undefined {
    if (clientType === 'mobile') {
        return bodyToken;
    }
    const cookie: unknown = request.cookies?.[REFRESH_COOKIE];
    return typeof cookie === 'string' ? cookie : undefined;
}

export function readAccessTokenCookie(request: Request): string | null {
    const cookie: unknown = request.cookies?.[ACCESS_COOKIE];
    return typeof cookie === 'string' && cookie.length > 0 ? cookie : null;
}

export function readAccessToken(request: Request): string | undefined {
    const [scheme, token] = request.header('authorization')?.split(' ') ?? [];
    if (scheme?.toLowerCase() === 'bearer' && token) {
        return token;
    }
    return readAccessTokenCookie(request) ?? undefined;
}

function cookieOptions(secure: boolean): CookieOptions {
    return { httpOnly: true, secure, sameSite: 'lax', path: COOKIE_PATH };
}

export function setAuthCookies(response: Response, tokens: IssuedTokens, secure: boolean): void {
    response.cookie(ACCESS_COOKIE, tokens.accessToken, {
        ...cookieOptions(secure),
        maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
    });
    response.cookie(REFRESH_COOKIE, tokens.refreshToken, {
        ...cookieOptions(secure),
        expires: tokens.refreshTokenExpiresAt,
    });
}

export function clearAuthCookies(response: Response, secure: boolean): void {
    response.clearCookie(ACCESS_COOKIE, cookieOptions(secure));
    response.clearCookie(REFRESH_COOKIE, cookieOptions(secure));
}
