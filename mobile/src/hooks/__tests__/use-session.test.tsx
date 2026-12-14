import { act, renderHook, waitFor } from '@testing-library/react-native';

import { ApiError } from '@/lib/api-client';
import { env } from '@/lib/env';
import {
    clearTokens,
    getRefreshToken,
    hydrateTokens,
    onSessionExpired,
    saveTokens,
} from '@/lib/session-tokens';
import { SessionProvider, useSession } from '../use-session';

const mockGetCurrentUser = jest.fn();
const mockLogin = jest.fn();
const mockLogout = jest.fn();
const mockToastError = jest.fn();

jest.mock('@/lib/auth-api', () => ({
    getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
    login: (...args: unknown[]) => mockLogin(...args),
    logout: (...args: unknown[]) => mockLogout(...args),
}));

jest.mock('@/lib/api', () => ({
    api: {},
    ApiError: jest.requireActual('@/lib/api-client').ApiError,
}));

jest.mock('@/lib/env', () => ({ env: { useMock: false } }));

jest.mock('@/lib/session-tokens', () => ({
    hydrateTokens: jest.fn(),
    getRefreshToken: jest.fn(),
    saveTokens: jest.fn(),
    clearTokens: jest.fn(),
    onSessionExpired: jest.fn(),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

const baseUser = {
    id: '1',
    name: 'Bruno Andrade',
    email: 'bruno@pucminas.edu.br',
    phone: '31999999999',
    university: 'PUC Minas',
    avatarUrl: null,
    status: 'active' as const,
    cpf: '52998224725',
    offersRides: false,
    createdAt: '2026-01-01T00:00:00.000Z',
};

const credentials = { email: 'bruno@pucminas.edu.br', password: 'Carona@2026' };

const tokens = {
    hydrate: jest.mocked(hydrateTokens),
    refresh: jest.mocked(getRefreshToken),
    save: jest.mocked(saveTokens),
    clear: jest.mocked(clearTokens),
    onExpired: jest.mocked(onSessionExpired),
};

let expireSession: () => void = () => undefined;
const unsubscribeExpired = jest.fn();

async function renderSession() {
    return renderHook(() => useSession(), { wrapper: SessionProvider });
}

async function renderSignedOut() {
    tokens.hydrate.mockResolvedValue(null);
    const rendered = await renderSession();
    await waitFor(() => expect(rendered.result.current.status).toBe('signed-out'));
    return rendered;
}

async function renderSignedIn() {
    const rendered = await renderSession();
    await waitFor(() => expect(rendered.result.current.status).toBe('signed-in'));
    return rendered;
}

describe('useSession', () => {
    beforeEach(() => {
        env.useMock = false;
        mockGetCurrentUser.mockReset().mockResolvedValue(baseUser);
        mockLogin.mockReset();
        mockLogout.mockReset().mockResolvedValue(undefined);
        mockToastError.mockReset();
        tokens.hydrate
            .mockReset()
            .mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });
        tokens.refresh.mockReset().mockReturnValue('refresh-token');
        tokens.save.mockReset().mockResolvedValue(undefined);
        tokens.clear.mockReset().mockResolvedValue(undefined);
        unsubscribeExpired.mockReset();
        tokens.onExpired.mockReset().mockImplementation((listener: () => void) => {
            expireSession = listener;
            return unsubscribeExpired;
        });
    });

    describe('restoring the session when the app opens', () => {
        it('stays loading until the stored session is checked', async () => {
            tokens.hydrate.mockReturnValue(new Promise(() => undefined));
            const { result } = await renderSession();

            expect(result.current.status).toBe('loading');
            expect(result.current.user).toBeNull();
        });

        it('signs in again with the stored tokens and the latest user data', async () => {
            const { result } = await renderSignedIn();

            expect(result.current.user).toEqual(baseUser);
            expect(result.current.onboarding).toBe(false);
        });

        it('opens signed out, without calling the API, when there are no stored tokens', async () => {
            await renderSignedOut();

            expect(mockGetCurrentUser).not.toHaveBeenCalled();
        });

        it('opens signed out when the API refuses the stored session', async () => {
            mockGetCurrentUser.mockRejectedValue(
                new ApiError('http', 'Unauthorized', { status: 401 })
            );
            const { result } = await renderSession();

            await waitFor(() => expect(result.current.status).toBe('signed-out'));
            expect(result.current.user).toBeNull();
        });

        it.each([
            ['without internet', new ApiError('network', 'offline')],
            ['when the server fails', new ApiError('http', 'Bad gateway', { status: 502 })],
        ])('keeps the person signed in %s, so the session is not lost', async (_, error) => {
            mockGetCurrentUser.mockRejectedValue(error);
            const { result } = await renderSession();

            await waitFor(() => expect(result.current.status).toBe('signed-in'));
            expect(result.current.user).toBeNull();
            expect(tokens.clear).not.toHaveBeenCalled();
        });

        it('enters straight away with the sample user in mock mode', async () => {
            env.useMock = true;
            const { result } = await renderSignedIn();

            expect(tokens.hydrate).not.toHaveBeenCalled();
            expect(result.current.user).toEqual(baseUser);
        });
    });

    describe('signing in', () => {
        it('stores both tokens and keeps the user of the session', async () => {
            mockLogin.mockResolvedValue({
                accessToken: 'access',
                refreshToken: 'refresh',
                user: baseUser,
            });
            const { result } = await renderSignedOut();

            let signedIn: unknown;
            await act(async () => {
                signedIn = await result.current.signIn(credentials);
            });

            expect(mockLogin).toHaveBeenCalledWith(expect.anything(), credentials);
            expect(tokens.save).toHaveBeenCalledWith({
                accessToken: 'access',
                refreshToken: 'refresh',
            });
            expect(signedIn).toEqual(baseUser);
            expect(result.current.status).toBe('signed-in');
            expect(result.current.user).toEqual(baseUser);
            expect(result.current.onboarding).toBe(false);
        });

        it('starts the permission onboarding right after the sign-up, until it is completed', async () => {
            mockLogin.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: baseUser });
            const { result } = await renderSignedOut();

            await act(async () => {
                await result.current.signIn(credentials, { afterSignUp: true });
            });
            expect(result.current.onboarding).toBe(true);

            await act(async () => {
                result.current.completeOnboarding();
            });
            expect(result.current.onboarding).toBe(false);
        });

        it('stays signed out and stores nothing when the credentials are wrong', async () => {
            const refusal = new ApiError('http', 'E-mail ou senha incorretos.', { status: 401 });
            mockLogin.mockRejectedValue(refusal);
            const { result } = await renderSignedOut();

            await act(async () => {
                await expect(result.current.signIn(credentials)).rejects.toBe(refusal);
            });

            expect(tokens.save).not.toHaveBeenCalled();
            expect(result.current.status).toBe('signed-out');
            expect(result.current.user).toBeNull();
        });
    });

    describe('signing out', () => {
        it('ends the session in the API with the refresh token and clears the device', async () => {
            const { result } = await renderSignedIn();

            await act(async () => {
                await result.current.signOut();
            });

            expect(mockLogout).toHaveBeenCalledWith(expect.anything(), 'refresh-token');
            expect(tokens.clear).toHaveBeenCalledTimes(1);
            expect(result.current.status).toBe('signed-out');
            expect(result.current.user).toBeNull();
        });

        it('signs out on the device even without internet', async () => {
            mockLogout.mockRejectedValue(new ApiError('network', 'offline'));
            const { result } = await renderSignedIn();

            await act(async () => {
                await result.current.signOut();
            });

            expect(tokens.clear).toHaveBeenCalledTimes(1);
            expect(result.current.status).toBe('signed-out');
        });

        it('leaves the onboarding when signing out in the middle of it', async () => {
            mockLogin.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: baseUser });
            const { result } = await renderSignedOut();
            await act(async () => {
                await result.current.signIn(credentials, { afterSignUp: true });
            });

            await act(async () => {
                await result.current.signOut();
            });

            expect(result.current.onboarding).toBe(false);
        });

        it('forgetSession clears the session without calling the logout endpoint', async () => {
            const { result } = await renderSignedIn();

            await act(async () => {
                result.current.forgetSession();
            });

            expect(result.current.status).toBe('signed-out');
            expect(result.current.user).toBeNull();
            expect(tokens.clear).toHaveBeenCalledTimes(1);
            expect(mockLogout).not.toHaveBeenCalled();
        });
    });

    describe('expired session', () => {
        it('signs out and warns the person once the API refuses to renew the session', async () => {
            const { result } = await renderSignedIn();

            await act(async () => {
                expireSession();
            });

            expect(result.current.status).toBe('signed-out');
            expect(result.current.user).toBeNull();
            expect(mockToastError).toHaveBeenCalledWith('Sua sessão expirou.', {
                description: 'Entre novamente para continuar.',
            });
        });

        it('stops listening for an expired session when the app closes', async () => {
            const { unmount } = await renderSignedIn();

            await act(async () => {
                unmount();
            });

            expect(unsubscribeExpired).toHaveBeenCalledTimes(1);
        });
    });

    describe('user data', () => {
        it('reload replaces the user with the latest data from the API', async () => {
            const { result } = await renderSignedIn();

            mockGetCurrentUser.mockResolvedValue({ ...baseUser, name: 'Bruno A. Novo' });
            await act(async () => {
                await result.current.reload();
            });

            expect(result.current.user?.name).toBe('Bruno A. Novo');
        });

        it('reload fills in the user that could not be loaded offline when the app opened', async () => {
            mockGetCurrentUser.mockRejectedValueOnce(new ApiError('network', 'offline'));
            const { result } = await renderSignedIn();
            expect(result.current.user).toBeNull();

            await act(async () => {
                await result.current.reload();
            });

            expect(result.current.user).toEqual(baseUser);
        });

        it('mergeUser only overwrites the given fields', async () => {
            const { result } = await renderSignedIn();

            await act(async () => {
                result.current.mergeUser({ offersRides: true });
            });

            expect(result.current.user?.offersRides).toBe(true);
            expect(result.current.user?.name).toBe(baseUser.name);
        });

        it('mergeUser does not create a user out of nothing after signing out', async () => {
            const { result } = await renderSignedOut();

            await act(async () => {
                result.current.mergeUser({ offersRides: true });
            });

            expect(result.current.user).toBeNull();
        });
    });

    it('refuses to be used outside the SessionProvider', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        await expect(renderHook(() => useSession())).rejects.toThrow(
            'useSession must be used inside SessionProvider'
        );
        consoleError.mockRestore();
    });
});
