import { toApiError } from '@/lib/api-client';
import { getCurrentUser, login, logout, type LoginInput } from '@/lib/auth-api';
import { HOME_ROUTE, loginLocation, type RouteAccess } from '@/lib/auth-redirect';
import type { User } from '@/lib/users-api';
import type { RouteMeta } from 'vue-router';
import { toast } from 'vue-sonner';

const AUTH_CHANNEL = 'unicarona-auth';

type AuthBroadcast = 'signed-in' | 'signed-out';

export function routeAccess(meta: RouteMeta): RouteAccess {
    return meta.auth ?? 'private';
}

function useSessionState() {
    return {
        user: useState<User | null>('session-user', () => null),
        resolved: useState<boolean>('session-resolved', () => false),
    };
}

let tabChannel: BroadcastChannel | null = null;

function broadcast(message: AuthBroadcast) {
    tabChannel?.postMessage(message);
}

async function leavePrivateRoute(reason: 'expired' | 'signed-out-elsewhere') {
    const route = useRouter().currentRoute.value;
    if (routeAccess(route.meta) !== 'private') return;

    if (reason === 'expired') {
        toast.error('Sua sessão expirou.', { description: 'Entre novamente para continuar.' });
    }
    await navigateTo(loginLocation(route.fullPath), { replace: true });
}

export async function endExpiredSession() {
    const { user, resolved } = useSessionState();
    const hadSession = user.value !== null;
    user.value = null;
    resolved.value = true;

    if (import.meta.client && hadSession) await leavePrivateRoute('expired');
}

export function listenToOtherTabs() {
    if (typeof BroadcastChannel === 'undefined' || tabChannel) return;
    const nuxtApp = useNuxtApp();
    tabChannel = new BroadcastChannel(AUTH_CHANNEL);

    tabChannel.addEventListener('message', ({ data }: MessageEvent<AuthBroadcast>) => {
        void nuxtApp.runWithContext(async () => {
            const { user, resolved } = useSessionState();

            if (data === 'signed-out') {
                user.value = null;
                resolved.value = true;
                await leavePrivateRoute('signed-out-elsewhere');
            } else if (data === 'signed-in') {
                resolved.value = false;
                const route = useRouter().currentRoute.value;
                if (routeAccess(route.meta) === 'guest') await navigateTo(HOME_ROUTE);
            }
        });
    });
}

export function useAuth() {
    const api = useApi();
    const { user, resolved } = useSessionState();

    async function loadSession(): Promise<User | null> {
        if (resolved.value) return user.value;

        try {
            user.value = await getCurrentUser(api);
            resolved.value = true;
        } catch (error) {
            user.value = null;
            resolved.value = toApiError(error).status === 401;
        }
        return user.value;
    }

    async function signIn(input: LoginInput): Promise<User> {
        await login(api, input);
        const profile = await getCurrentUser(api);
        user.value = profile;
        resolved.value = true;
        broadcast('signed-in');
        return profile;
    }

    async function reload(): Promise<User | null> {
        user.value = await getCurrentUser(api);
        resolved.value = true;
        return user.value;
    }

    function mergeUser(changes: Partial<User>) {
        if (user.value) user.value = { ...user.value, ...changes };
    }

    function forgetSession() {
        user.value = null;
        resolved.value = true;
        broadcast('signed-out');
    }

    async function signOut(): Promise<void> {
        await logout(api);
        user.value = null;
        resolved.value = true;
        broadcast('signed-out');
    }

    return {
        user: readonly(user),
        isAuthenticated: computed(() => user.value !== null),
        loadSession,
        signIn,
        signOut,
        reload,
        mergeUser,
        forgetSession,
    };
}
