import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api-client';
import { getCurrentUser, login, logout } from '@/lib/auth-api';
import type { User } from '@/lib/users-api';
import { routeAccess, useAuth } from '../useAuth';

vi.mock('@/lib/auth-api', () => ({
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
}));

const bruno: User = {
    id: 'u1',
    name: 'Bruno Andrade',
    email: 'bruno.andrade@pucminas.edu.br',
    phone: '31999999999',
    cpf: '52998224725',
    university: 'PUC Minas',
    avatarUrl: null,
    status: 'active',
    offersRides: false,
    createdAt: '2026-09-01T12:00:00.000Z',
} as User;

const currentUser = vi.mocked(getCurrentUser);

describe('routeAccess', () => {
    it('treats every page as private unless it says otherwise', () => {
        expect(routeAccess({})).toBe('private');
        expect(routeAccess({ auth: 'guest' })).toBe('guest');
        expect(routeAccess({ auth: 'public' })).toBe('public');
    });
});

describe('useAuth', () => {
    beforeEach(() => {
        clearNuxtState(['session-user', 'session-resolved']);
        currentUser.mockReset().mockResolvedValue(bruno);
        vi.mocked(login)
            .mockReset()
            .mockResolvedValue(undefined as never);
        vi.mocked(logout).mockReset().mockResolvedValue(undefined);
    });

    describe('loadSession', () => {
        it('reads the signed-in user once and reuses it on the next pages', async () => {
            const auth = useAuth();

            await expect(auth.loadSession()).resolves.toEqual(bruno);
            await expect(auth.loadSession()).resolves.toEqual(bruno);

            expect(currentUser).toHaveBeenCalledTimes(1);
            expect(auth.isAuthenticated.value).toBe(true);
        });

        it('settles on no session when the API refuses the cookies', async () => {
            currentUser.mockRejectedValue(new ApiError('http', 'x', { status: 401 }));
            const auth = useAuth();

            await expect(auth.loadSession()).resolves.toBeNull();
            await expect(auth.loadSession()).resolves.toBeNull();

            expect(currentUser).toHaveBeenCalledTimes(1);
            expect(auth.isAuthenticated.value).toBe(false);
        });

        it('asks again on the next page when the API could not be reached', async () => {
            currentUser.mockRejectedValueOnce(new ApiError('network', 'offline'));
            const auth = useAuth();

            await expect(auth.loadSession()).resolves.toBeNull();
            await expect(auth.loadSession()).resolves.toEqual(bruno);

            expect(currentUser).toHaveBeenCalledTimes(2);
        });
    });

    it('signs in, then reads the profile, without loading the session again', async () => {
        const auth = useAuth();
        const credentials = { email: bruno.email, password: 'Carona@2026' };

        await expect(auth.signIn(credentials)).resolves.toEqual(bruno);
        await auth.loadSession();

        expect(login).toHaveBeenCalledWith(expect.anything(), credentials);
        expect(currentUser).toHaveBeenCalledTimes(1);
        expect(auth.user.value).toEqual(bruno);
    });

    it('keeps the visitor signed out when the login is refused', async () => {
        const refusal = new ApiError('http', 'E-mail ou senha incorretos.', { status: 401 });
        vi.mocked(login).mockRejectedValue(refusal);
        const auth = useAuth();

        await expect(auth.signIn({ email: 'x', password: 'y' })).rejects.toBe(refusal);

        expect(auth.user.value).toBeNull();
    });

    it('signs out in the API and forgets the user without asking for it again', async () => {
        const auth = useAuth();
        await auth.loadSession();

        await auth.signOut();

        expect(logout).toHaveBeenCalledTimes(1);
        expect(auth.user.value).toBeNull();
        await expect(auth.loadSession()).resolves.toBeNull();
        expect(currentUser).toHaveBeenCalledTimes(1);
    });

    it('forgets the session after the account is deleted, without calling the logout', async () => {
        const auth = useAuth();
        await auth.loadSession();

        auth.forgetSession();

        expect(auth.user.value).toBeNull();
        expect(logout).not.toHaveBeenCalled();
    });

    it('merges a partial answer of the API into the user', async () => {
        const auth = useAuth();
        await auth.loadSession();

        auth.mergeUser({ offersRides: true });

        expect(auth.user.value).toEqual({ ...bruno, offersRides: true });
    });

    it('does not create a user out of a partial answer when nobody is signed in', () => {
        const auth = useAuth();

        auth.mergeUser({ offersRides: true });

        expect(auth.user.value).toBeNull();
    });

    it('replaces the user with the latest data from the API', async () => {
        const auth = useAuth();
        await auth.loadSession();
        currentUser.mockResolvedValue({ ...bruno, name: 'Bruno A. Novo' });

        await auth.reload();

        expect(auth.user.value?.name).toBe('Bruno A. Novo');
    });
});
