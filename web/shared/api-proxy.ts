export const API_BASE_PATH = '/api';

export const PROXY_SECRET_HEADER = 'x-web-proxy-secret';
export const PROXY_CLIENT_IP_HEADER = 'x-web-client-ip';

export function proxyIdentityHeaders(
    clientIp: string | undefined,
    secret: string | undefined
): Record<string, string> {
    if (!secret || !clientIp) return {};
    return { [PROXY_SECRET_HEADER]: secret, [PROXY_CLIENT_IP_HEADER]: clientIp };
}
