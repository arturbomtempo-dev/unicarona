import * as SecureStore from 'expo-secure-store';

import {
    clearTokens,
    getAccessToken,
    getRefreshToken,
    hydrateTokens,
    notifySessionExpired,
    onSessionExpired,
    saveTokens,
} from '../session-tokens';

jest.mock('expo-secure-store', () => {
    const store = new Map<string, string>();
    return {
        AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
        getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
        setItemAsync: jest.fn(async (key: string, value: string) => {
            store.set(key, value);
        }),
        deleteItemAsync: jest.fn(async (key: string) => {
            store.delete(key);
        }),
    };
});

describe('session tokens', () => {
    afterEach(async () => {
        await clearTokens();
    });

    it('keeps the tokens in the secure store and in memory', async () => {
        await saveTokens({ accessToken: 'a', refreshToken: 'r' });

        expect(getAccessToken()).toBe('a');
        expect(getRefreshToken()).toBe('r');
        expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
            'unicarona.access-token',
            'a',
            expect.any(Object)
        );
    });

    it('restores the tokens saved in a previous launch', async () => {
        await saveTokens({ accessToken: 'a', refreshToken: 'r' });

        await expect(hydrateTokens()).resolves.toEqual({ accessToken: 'a', refreshToken: 'r' });
    });

    it('forgets the tokens on sign out', async () => {
        await saveTokens({ accessToken: 'a', refreshToken: 'r' });
        await clearTokens();

        expect(getAccessToken()).toBeNull();
        await expect(hydrateTokens()).resolves.toBeNull();
    });

    it('warns the listeners when the session expires', () => {
        const listener = jest.fn();
        const unsubscribe = onSessionExpired(listener);

        notifySessionExpired();
        unsubscribe();
        notifySessionExpired();

        expect(listener).toHaveBeenCalledTimes(1);
    });
});
