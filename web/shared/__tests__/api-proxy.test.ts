import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
    API_BASE_PATH,
    PROXY_CLIENT_IP_HEADER,
    PROXY_SECRET_HEADER,
    proxyIdentityHeaders,
} from '../api-proxy';

const SECRET = 'web-proxy-secret-with-more-than-32-chars';

describe('proxyIdentityHeaders', () => {
    it('sends the shared secret and the IP of the visitor to the API', () => {
        expect(proxyIdentityHeaders('203.0.113.9', SECRET)).toEqual({
            'x-web-proxy-secret': SECRET,
            'x-web-client-ip': '203.0.113.9',
        });
    });

    it('accepts an IPv6 visitor', () => {
        expect(proxyIdentityHeaders('2001:db8::1', SECRET)[PROXY_CLIENT_IP_HEADER]).toBe(
            '2001:db8::1'
        );
    });

    it.each([
        ['there is no secret, as in development', '203.0.113.9', undefined],
        ['the secret is empty', '203.0.113.9', ''],
        ['the IP of the visitor is unknown', undefined, SECRET],
    ])('sends no identity when %s', (_, clientIp, secret) => {
        expect(proxyIdentityHeaders(clientIp, secret)).toEqual({});
    });

    it('calls the API under the same /api prefix the browser uses', () => {
        expect(API_BASE_PATH).toBe('/api');
    });
});

describe('contract with the API', () => {
    const apiClientIp = readFileSync(
        new URL('../../../server/src/common/client-ip.ts', import.meta.url),
        'utf8'
    );

    it.each([
        ['PROXY_SECRET_HEADER', PROXY_SECRET_HEADER],
        ['PROXY_CLIENT_IP_HEADER', PROXY_CLIENT_IP_HEADER],
    ])('uses the same %s that the API reads', (name, value) => {
        expect(apiClientIp).toContain(`export const ${name} = '${value}';`);
    });
});
