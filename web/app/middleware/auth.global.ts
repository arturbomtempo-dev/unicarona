import { loginLocation, safeRedirect } from '@/lib/auth-redirect';

export default defineNuxtRouteMiddleware(async (to) => {
    const access = routeAccess(to.meta);
    if (access === 'public') return;

    const user = await useAuth().loadSession();
    if (useRuntimeConfig().public.useMock) return;

    if (access === 'guest') {
        return user ? navigateTo(safeRedirect(to.query.redirect), { replace: true }) : undefined;
    }

    if (!user) return navigateTo(loginLocation(to.fullPath), { replace: true });

    if (import.meta.server) {
        useRequestEvent()?.node.res.setHeader('cache-control', 'private, no-store');
    }
});
