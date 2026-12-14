import * as SecureStore from 'expo-secure-store';

export interface SessionTokens {
    accessToken: string;
    refreshToken: string;
}

const ACCESS_TOKEN_KEY = 'unicarona.access-token';
const REFRESH_TOKEN_KEY = 'unicarona.refresh-token';
const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

let current: SessionTokens | null = null;
const expiredListeners = new Set<() => void>();

export async function hydrateTokens(): Promise<SessionTokens | null> {
    const [accessToken, refreshToken] = await Promise.all([
        SecureStore.getItemAsync(ACCESS_TOKEN_KEY, STORE_OPTIONS),
        SecureStore.getItemAsync(REFRESH_TOKEN_KEY, STORE_OPTIONS),
    ]);
    current = accessToken && refreshToken ? { accessToken, refreshToken } : null;
    return current;
}

export async function saveTokens(tokens: SessionTokens): Promise<void> {
    current = tokens;
    await Promise.all([
        SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken, STORE_OPTIONS),
        SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken, STORE_OPTIONS),
    ]);
}

export async function clearTokens(): Promise<void> {
    current = null;
    await Promise.all([
        SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY, STORE_OPTIONS),
        SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, STORE_OPTIONS),
    ]);
}

export const getAccessToken = () => current?.accessToken ?? null;
export const getRefreshToken = () => current?.refreshToken ?? null;

export function onSessionExpired(listener: () => void): () => void {
    expiredListeners.add(listener);
    return () => expiredListeners.delete(listener);
}

export function notifySessionExpired(): void {
    expiredListeners.forEach((listener) => listener());
}
