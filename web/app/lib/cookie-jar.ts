export interface CookieJar {
    header(): string;
    apply(setCookie: string): void;
}

function isExpired(attributes: string[]): boolean {
    return attributes.some((attribute) => {
        const [rawKey, ...rest] = attribute.split('=');
        const key = rawKey!.trim().toLowerCase();
        const value = rest.join('=').trim();
        if (key === 'max-age') return Number(value) <= 0;
        if (key === 'expires') return Date.parse(value) <= Date.now();
        return false;
    });
}

export function createCookieJar(cookieHeader: string | undefined): CookieJar {
    const cookies = new Map<string, string>();

    for (const part of (cookieHeader ?? '').split(';')) {
        const separator = part.indexOf('=');
        if (separator <= 0) continue;
        cookies.set(part.slice(0, separator).trim(), part.slice(separator + 1).trim());
    }

    return {
        header: () => [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
        apply(setCookie) {
            const [pair = '', ...attributes] = setCookie.split(';');
            const separator = pair.indexOf('=');
            if (separator <= 0) return;

            const name = pair.slice(0, separator).trim();
            const value = pair.slice(separator + 1).trim();

            if (!value || isExpired(attributes)) {
                cookies.delete(name);
            } else {
                cookies.set(name, value);
            }
        },
    };
}
