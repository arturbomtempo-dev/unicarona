import type { RouteAccess } from '../lib/auth-redirect';

declare module '#app' {
    interface PageMeta {
        auth?: RouteAccess;
        headerHasTitle?: boolean;
    }
}

declare module 'vue-router' {
    interface RouteMeta {
        auth?: RouteAccess;
        headerHasTitle?: boolean;
    }
}

export {};
