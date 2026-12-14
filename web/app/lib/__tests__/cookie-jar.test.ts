import { describe, expect, it } from 'vitest';

import { createCookieJar } from '../cookie-jar';

describe('createCookieJar', () => {
    it('keeps the cookies of the incoming request', () => {
        expect(createCookieJar('a=1; b=2').header()).toBe('a=1; b=2');
        expect(createCookieJar(undefined).header()).toBe('');
    });

    it('replaces a cookie renewed by the API', () => {
        const jar = createCookieJar('unicarona_access=old; theme=dark');
        jar.apply('unicarona_access=new; Path=/; HttpOnly; SameSite=Lax');

        expect(jar.header()).toBe('unicarona_access=new; theme=dark');
    });

    it('removes a cookie the API cleared', () => {
        const jar = createCookieJar('unicarona_access=old; theme=dark');
        jar.apply('unicarona_access=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT');

        expect(jar.header()).toBe('theme=dark');
    });

    it('removes a cookie with Max-Age=0', () => {
        const jar = createCookieJar('a=1');
        jar.apply('a=2; Max-Age=0');

        expect(jar.header()).toBe('');
    });
});

describe('createCookieJar edge cases', () => {
    it('ignores parts without a name', () => {
        expect(createCookieJar('=1; a=2; b').header()).toBe('a=2');
    });

    it('drops a cookie that already expired and keeps one that expires later', () => {
        const jar = createCookieJar('a=1; b=2');

        jar.apply('a=3; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
        jar.apply('b=4; Expires=Fri, 01 Jan 2100 00:00:00 GMT; Path=/');

        expect(jar.header()).toBe('b=4');
    });

    it('ignores a Set-Cookie without a name', () => {
        const jar = createCookieJar('a=1');

        jar.apply('=2; Path=/');

        expect(jar.header()).toBe('a=1');
    });
});
