import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const REFRESH_REUSE_GRACE_MS = 30 * 1000;

export const JWT_ISSUER = 'unicarona-api';
export const JWT_AUDIENCE = 'unicarona';
export const JWT_ALGORITHM = 'HS256';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export interface AccessTokenPayload {
    sub: string;
    sid: string;
}

export interface ParsedRefreshToken {
    sessionId: string;
    secret: string;
}

export function createRefreshSecret(): string {
    return randomBytes(32).toString('base64url');
}

export function hashRefreshSecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
}

export function formatRefreshToken(sessionId: string, secret: string): string {
    return `${sessionId}.${secret}`;
}

export function parseRefreshToken(token: unknown): ParsedRefreshToken | null {
    if (typeof token !== 'string' || token.length > 100) {
        return null;
    }

    const [sessionId, secret, ...rest] = token.split('.');

    if (
        rest.length > 0 ||
        !UUID_PATTERN.test(sessionId ?? '') ||
        !SECRET_PATTERN.test(secret ?? '')
    ) {
        return null;
    }

    return { sessionId, secret };
}

export function hashesMatch(a: string | null, b: string): boolean {
    if (a === null || a.length !== b.length) {
        return false;
    }
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
