import { describe, expect, it } from 'vitest';

import { HOME_ROUTE, loginLocation, safeRedirect } from '../auth-redirect';

describe('safeRedirect', () => {
    it.each([
        ['/perfil', '/perfil'],
        ['/caronas?pagina=2#topo', '/caronas?pagina=2#topo'],
        [['/perfil', '/caronas'], '/perfil'],
    ])('keeps the internal path %j', (value, expected) => {
        expect(safeRedirect(value)).toBe(expected);
    });

    it.each([
        undefined,
        null,
        '',
        'perfil',
        'https://evil.com',
        '//evil.com',
        '/\\evil.com',
        '/perfil\n',
        'javascript:alert(1)',
        '/login',
        '/cadastro?x=1',
    ])('falls back to the home page for %j', (value) => {
        expect(safeRedirect(value)).toBe(HOME_ROUTE);
    });
});

describe('loginLocation', () => {
    it('remembers where the person wanted to go', () => {
        expect(loginLocation('/caronas')).toEqual({
            path: '/login',
            query: { redirect: '/caronas' },
        });
    });

    it('goes to the plain login when there is nowhere to come back to', () => {
        expect(loginLocation()).toEqual({ path: '/login', query: {} });
    });

    it('does not add the redirect for the home page or an unsafe path', () => {
        expect(loginLocation('/inicio')).toEqual({ path: '/login', query: {} });
        expect(loginLocation('//evil.com')).toEqual({ path: '/login', query: {} });
    });
});
