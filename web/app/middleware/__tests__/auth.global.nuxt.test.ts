import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RouteLocationNormalized } from 'vue-router';

import { HOME_ROUTE } from '@/lib/auth-redirect';
import type { User } from '@/lib/users-api';
import authMiddleware from '../auth.global';

const { loadSession, navigate } = vi.hoisted(() => ({
    loadSession: vi.fn(),
    navigate: vi.fn(),
}));

mockNuxtImport('useAuth', () => () => ({ loadSession }));
mockNuxtImport('navigateTo', () => navigate);

const bruno = { id: 'u1', name: 'Bruno Andrade' } as User;

function route(
    fullPath: string,
    auth?: 'private' | 'guest' | 'public',
    query: Record<string, string> = {}
): RouteLocationNormalized {
    return {
        fullPath,
        path: fullPath.split('?')[0],
        query,
        meta: auth ? { auth } : {},
    } as unknown as RouteLocationNormalized;
}

const run = (to: RouteLocationNormalized) => authMiddleware(to, to);

describe('auth middleware', () => {
    beforeEach(() => {
        loadSession.mockReset();
        navigate.mockReset().mockImplementation((location: unknown) => location);
        useRuntimeConfig().public.useMock = false;
    });

    describe('private pages', () => {
        it('treats a page without auth in its meta as private', async () => {
            loadSession.mockResolvedValue(null);

            await run(route('/historico'));

            expect(navigate).toHaveBeenCalledWith(
                { path: '/login', query: { redirect: '/historico' } },
                { replace: true }
            );
        });

        it('sends a visitor without a session to the login and back to the page afterwards', async () => {
            loadSession.mockResolvedValue(null);

            await run(route('/caronas/nova?data=2026-11-21', 'private'));

            expect(navigate).toHaveBeenCalledWith(
                { path: '/login', query: { redirect: '/caronas/nova?data=2026-11-21' } },
                { replace: true }
            );
        });

        it('does not add a redirect back to the home page', async () => {
            loadSession.mockResolvedValue(null);

            await run(route(HOME_ROUTE, 'private'));

            expect(navigate).toHaveBeenCalledWith({ path: '/login', query: {} }, { replace: true });
        });

        it('lets a signed-in person through', async () => {
            loadSession.mockResolvedValue(bruno);

            await expect(run(route('/carteira/nova', 'private'))).resolves.toBeUndefined();
            expect(navigate).not.toHaveBeenCalled();
        });
    });

    describe('guest pages', () => {
        it('shows the login to a visitor without a session', async () => {
            loadSession.mockResolvedValue(null);

            await expect(run(route('/login', 'guest'))).resolves.toBeUndefined();
            expect(navigate).not.toHaveBeenCalled();
        });

        it('takes a signed-in person to the page they were trying to open', async () => {
            loadSession.mockResolvedValue(bruno);

            await run(route('/login?redirect=/historico', 'guest', { redirect: '/historico' }));

            expect(navigate).toHaveBeenCalledWith('/historico', { replace: true });
        });

        it('takes a signed-in person to the home page without a redirect', async () => {
            loadSession.mockResolvedValue(bruno);

            await run(route('/cadastro', 'guest'));

            expect(navigate).toHaveBeenCalledWith(HOME_ROUTE, { replace: true });
        });

        it.each(['https://evil.example', '//evil.example', '/login'])(
            'never follows the redirect %j after the login',
            async (redirect) => {
                loadSession.mockResolvedValue(bruno);

                await run(route('/login', 'guest', { redirect }));

                expect(navigate).toHaveBeenCalledWith(HOME_ROUTE, { replace: true });
            }
        );
    });

    describe('public pages', () => {
        it('opens without even asking who is signed in', async () => {
            await expect(run(route('/design-system', 'public'))).resolves.toBeUndefined();

            expect(loadSession).not.toHaveBeenCalled();
            expect(navigate).not.toHaveBeenCalled();
        });
    });

    describe('mock mode', () => {
        beforeEach(() => {
            useRuntimeConfig().public.useMock = true;
        });

        it('lets every page open without a session', async () => {
            loadSession.mockResolvedValue(null);

            await run(route('/historico', 'private'));

            expect(navigate).not.toHaveBeenCalled();
        });

        it('does not take the sample user away from the login', async () => {
            loadSession.mockResolvedValue(bruno);

            await run(route('/login', 'guest'));

            expect(navigate).not.toHaveBeenCalled();
        });
    });
});
