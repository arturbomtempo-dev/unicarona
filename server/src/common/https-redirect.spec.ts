import { shouldRedirectToHttps } from './https-redirect.js';

describe('shouldRedirectToHttps', () => {
    it('does not redirect outside production, even over http', () => {
        expect(shouldRedirectToHttps('http', false, '/api/caronas')).toBe(false);
    });

    it('redirects in production when the request arrived over http', () => {
        expect(shouldRedirectToHttps('http', true, '/api/caronas')).toBe(true);
    });

    it('does not redirect in production when the request is already https', () => {
        expect(shouldRedirectToHttps('https', true, '/api/caronas')).toBe(false);
    });

    it('only considers the first protocol in the proxy chain', () => {
        expect(shouldRedirectToHttps('https, http', true, '/api/caronas')).toBe(false);
    });

    it('redirects in production when the header is missing', () => {
        expect(shouldRedirectToHttps(undefined, true, '/api/caronas')).toBe(true);
    });

    it('exempts the health route, polled by the hosting provider', () => {
        expect(shouldRedirectToHttps(undefined, true, '/api/health')).toBe(false);
    });
});
