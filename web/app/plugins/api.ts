import { API_BASE_PATH } from '#shared/api-proxy';
import { createApiClient } from '@/lib/api-client';
import { createServerTransport, type ServerTransport } from '@/lib/server-transport';

function serverTransport(): ServerTransport {
    const config = useRuntimeConfig();
    const event = useRequestEvent()!;
    return createServerTransport({
        proxyTarget: config.apiProxyTarget,
        proxySecret: config.webProxySecret,
        cookieHeader: useRequestHeader('cookie') ?? undefined,
        forwardedFor: useRequestHeader('x-forwarded-for') ?? undefined,
        remoteAddress: event.node.req.socket.remoteAddress,
        appendSetCookie: (cookie) => event.node.res.appendHeader('set-cookie', cookie),
    });
}

export default defineNuxtPlugin((nuxtApp) => {
    const api = createApiClient({
        ...(import.meta.server ? serverTransport() : { baseUrl: API_BASE_PATH }),
        useMock: useRuntimeConfig().public.useMock,
        onSessionExpired: () => nuxtApp.runWithContext(endExpiredSession),
    });

    if (import.meta.client) listenToOtherTabs();

    return { provide: { api } };
});
