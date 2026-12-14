export type RouteAccess = 'private' | 'guest' | 'public';

export const HOME_ROUTE = '/inicio';
export const LOGIN_ROUTE = '/login';
export const SIGN_UP_ROUTE = '/cadastro';

const GUEST_ROUTES = new Set([LOGIN_ROUTE, SIGN_UP_ROUTE]);

export function safeRedirect(value: unknown): string {
    const target = Array.isArray(value) ? value[0] : value;
    if (typeof target !== 'string') return HOME_ROUTE;

    const isInternalPath =
        target.startsWith('/') &&
        !target.startsWith('//') &&
        !target.includes('\\') &&
        !/\p{Cc}/u.test(target);
    if (!isInternalPath) return HOME_ROUTE;

    const pathname = target.split(/[?#]/)[0]!;
    return GUEST_ROUTES.has(pathname) ? HOME_ROUTE : target;
}

export function loginLocation(returnTo?: string) {
    const redirect = returnTo ? safeRedirect(returnTo) : HOME_ROUTE;
    return {
        path: LOGIN_ROUTE,
        query: redirect === HOME_ROUTE ? {} : { redirect },
    };
}
