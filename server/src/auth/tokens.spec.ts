import {
    createRefreshSecret,
    formatRefreshToken,
    hashRefreshSecret,
    hashesMatch,
    parseRefreshToken,
} from './tokens.js';

const SESSION_ID = '5b8f2c1e-3a4d-4e6f-9a1b-2c3d4e5f6a7b';

describe('refresh tokens', () => {
    it('creates 256-bit secrets that never repeat', () => {
        const secrets = new Set(Array.from({ length: 100 }, createRefreshSecret));

        expect(secrets.size).toBe(100);
        expect([...secrets][0]).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });

    it('round-trips session id and secret', () => {
        const secret = createRefreshSecret();

        expect(parseRefreshToken(formatRefreshToken(SESSION_ID, secret))).toEqual({
            sessionId: SESSION_ID,
            secret,
        });
    });

    it.each([
        [undefined],
        [123],
        [''],
        ['not-a-token'],
        [`${SESSION_ID}`],
        [`${SESSION_ID}.short`],
        [`not-a-uuid.${'a'.repeat(43)}`],
        [`${SESSION_ID}.${'a'.repeat(43)}.extra`],
        [`${SESSION_ID}.${'a'.repeat(200)}`],
    ])('rejects the malformed token %j', (token) => {
        expect(parseRefreshToken(token)).toBeNull();
    });

    it('stores only a SHA-256 hash of the secret', () => {
        const secret = createRefreshSecret();
        const hash = hashRefreshSecret(secret);

        expect(hash).toMatch(/^[0-9a-f]{64}$/);
        expect(hash).not.toContain(secret);
    });

    it('compares hashes safely, including the missing previous hash', () => {
        const hash = hashRefreshSecret('a');

        expect(hashesMatch(hash, hashRefreshSecret('a'))).toBe(true);
        expect(hashesMatch(hash, hashRefreshSecret('b'))).toBe(false);
        expect(hashesMatch(null, hash)).toBe(false);
        expect(hashesMatch('abc', hash)).toBe(false);
    });
});
