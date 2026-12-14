import {
    PROXY_CLIENT_IP_HEADER,
    PROXY_SECRET_HEADER,
    proxyIdentityHeaders,
} from '#shared/api-proxy';

export default defineEventHandler((event) => {
    const { apiProxyTarget, webProxySecret } = useRuntimeConfig(event);

    for (const header of [PROXY_SECRET_HEADER, PROXY_CLIENT_IP_HEADER]) {
        Reflect.deleteProperty(event.node.req.headers, header);
    }

    const clientIp = getRequestIP(event, { xForwardedFor: true });

    return proxyRequest(event, `${apiProxyTarget.replace(/\/+$/, '')}${event.path}`, {
        streamRequest: true,
        headers: proxyIdentityHeaders(clientIp, webProxySecret),
    });
});
