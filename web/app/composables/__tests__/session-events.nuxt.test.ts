import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { getCurrentUser } from '@/lib/auth-api';
import type { User } from '@/lib/users-api';
import { endExpiredSession, listenToOtherTabs } from '../useAuth';

vi.mock('@/lib/auth-api', () => ({
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
}));

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const bruno = { id: 'u1', name: 'Bruno Andrade', offersRides: false } as User;

const otherTab = new BroadcastChannel('unicarona-auth');

function currentRoute() {
    return useRouter().currentRoute.value;
}

async function openSignedIn(path: string) {
    vi.mocked(getCurrentUser).mockResolvedValue(bruno);
    await navigateTo(path);
    expect(currentRoute().path).toBe(path);
}

describe('session events', () => {
    beforeEach(async () => {
        clearNuxtState(['session-user', 'session-resolved']);
        vi.mocked(getCurrentUser).mockReset();
        vi.mocked(toast.error).mockClear();
        await navigateTo('/design-system');
    });

    afterAll(() => {
        otherTab.close();
    });

    describe('expired session', () => {
        it('warns and sends the person from the private page to the login, coming back afterwards', async () => {
            await openSignedIn('/historico');

            await endExpiredSession();

            expect(toast.error).toHaveBeenCalledWith('Sua sessão expirou.', {
                description: 'Entre novamente para continuar.',
            });
            expect(currentRoute().path).toBe('/login');
            expect(currentRoute().query).toEqual({ redirect: '/historico' });
        });

        it('stays quiet on a public page', async () => {
            await openSignedIn('/historico');
            await navigateTo('/design-system');

            await endExpiredSession();

            expect(toast.error).not.toHaveBeenCalled();
            expect(currentRoute().path).toBe('/design-system');
        });

        it('does not warn about an expired session right after the account was deleted', async () => {
            await openSignedIn('/historico');
            useAuth().forgetSession();

            await endExpiredSession();

            expect(toast.error).not.toHaveBeenCalled();
            expect(currentRoute().path).toBe('/historico');
        });

        it('settles on no session, so the next page does not ask the API again', async () => {
            await openSignedIn('/historico');
            vi.mocked(getCurrentUser).mockClear();

            await endExpiredSession();

            await expect(useAuth().loadSession()).resolves.toBeNull();
            expect(getCurrentUser).not.toHaveBeenCalled();
        });
    });

    describe('other tabs', () => {
        it('leaves the private page without a warning when another tab signs out', async () => {
            await openSignedIn('/historico');

            otherTab.postMessage('signed-out');

            await vi.waitFor(() => expect(currentRoute().path).toBe('/login'), { timeout: 5_000 });
            expect(currentRoute().query).toEqual({ redirect: '/historico' });
            expect(toast.error).not.toHaveBeenCalled();
            expect(useAuth().user.value).toBeNull();
        });

        it('leaves the login for the home page when another tab signs in', async () => {
            vi.mocked(getCurrentUser).mockRejectedValueOnce(
                Object.assign(new Error('x'), { status: 401 })
            );
            await navigateTo('/login');
            expect(currentRoute().path).toBe('/login');
            vi.mocked(getCurrentUser).mockResolvedValue(bruno);

            otherTab.postMessage('signed-in');

            await vi.waitFor(() => expect(currentRoute().path).toBe('/inicio'), { timeout: 5_000 });
        });

        it('listens to the other tabs only once, so a message is handled once', async () => {
            await openSignedIn('/historico');
            const navigations = vi.fn();
            const stop = useRouter().afterEach(navigations);

            listenToOtherTabs();
            otherTab.postMessage('signed-out');

            await vi.waitFor(() => expect(currentRoute().path).toBe('/login'), { timeout: 5_000 });
            stop();
            expect(navigations).toHaveBeenCalledTimes(1);
        });
    });
});
