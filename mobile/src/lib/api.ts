import { createApiClient } from './api-client';
import { refresh } from './auth-api';
import { env } from './env';
import {
    clearTokens,
    getAccessToken,
    getRefreshToken,
    notifySessionExpired,
    saveTokens,
} from './session-tokens';

async function renewSession(): Promise<boolean> {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;

    const session = await refresh(api, refreshToken);
    if (!session) return false;

    await saveTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken });
    return true;
}

export const api = createApiClient({
    baseUrl: env.apiUrl,
    useMock: env.useMock,
    session: {
        getAccessToken,
        refresh: renewSession,
        onExpired: () => {
            void clearTokens();
            notifySessionExpired();
        },
    },
});

export { ApiError, getErrorMessage } from './api-client';
