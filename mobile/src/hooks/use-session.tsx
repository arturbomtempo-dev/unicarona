import { toast } from '@/components/ui/toaster';
import { api, ApiError } from '@/lib/api';
import { getCurrentUser, login, logout, type LoginInput } from '@/lib/auth-api';
import { env } from '@/lib/env';
import {
    clearTokens,
    getRefreshToken,
    hydrateTokens,
    onSessionExpired,
    saveTokens,
} from '@/lib/session-tokens';
import type { User } from '@/lib/users-api';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';

export type SessionStatus = 'loading' | 'signed-in' | 'signed-out';

interface SessionContextValue {
    status: SessionStatus;
    user: User | null;
    onboarding: boolean;
    signIn: (input: LoginInput, options?: { afterSignUp?: boolean }) => Promise<User>;
    signOut: () => Promise<void>;
    reload: () => Promise<User | null>;
    mergeUser: (changes: Partial<User>) => void;
    forgetSession: () => void;
    completeOnboarding: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

async function restoreSession(): Promise<{ status: SessionStatus; user: User | null }> {
    if (env.useMock) {
        return { status: 'signed-in', user: await getCurrentUser(api) };
    }

    if (!(await hydrateTokens())) return { status: 'signed-out', user: null };

    try {
        return { status: 'signed-in', user: await getCurrentUser(api) };
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
            return { status: 'signed-out', user: null };
        }
        return { status: 'signed-in', user: null };
    }
}

export function SessionProvider({ children }: { children: ReactNode }) {
    const [status, setStatus] = useState<SessionStatus>('loading');
    const [user, setUser] = useState<User | null>(null);
    const [onboarding, setOnboarding] = useState(false);

    useEffect(() => {
        let active = true;
        void restoreSession().then((restored) => {
            if (!active) return;
            setUser(restored.user);
            setStatus(restored.status);
        });
        return () => {
            active = false;
        };
    }, []);

    useEffect(
        () =>
            onSessionExpired(() => {
                setUser(null);
                setStatus('signed-out');
                setOnboarding(false);
                toast.error('Sua sessão expirou.', {
                    description: 'Entre novamente para continuar.',
                });
            }),
        []
    );

    const signIn = useCallback(async (input: LoginInput, options?: { afterSignUp?: boolean }) => {
        const session = await login(api, input);
        await saveTokens({
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
        });
        setUser(session.user);
        setOnboarding(options?.afterSignUp === true);
        setStatus('signed-in');
        return session.user;
    }, []);

    const signOut = useCallback(async () => {
        await logout(api, getRefreshToken()).catch(() => undefined);
        await clearTokens();
        setUser(null);
        setStatus('signed-out');
        setOnboarding(false);
    }, []);

    const reload = useCallback(async () => {
        const current = await getCurrentUser(api);
        setUser(current);
        setStatus('signed-in');
        return current;
    }, []);

    const mergeUser = useCallback((changes: Partial<User>) => {
        setUser((current) => (current ? { ...current, ...changes } : current));
    }, []);

    const forgetSession = useCallback(() => {
        void clearTokens();
        setUser(null);
        setStatus('signed-out');
        setOnboarding(false);
    }, []);

    const completeOnboarding = useCallback(() => setOnboarding(false), []);

    const value = useMemo(
        () => ({
            status,
            user,
            onboarding,
            signIn,
            signOut,
            reload,
            mergeUser,
            forgetSession,
            completeOnboarding,
        }),
        [
            status,
            user,
            onboarding,
            signIn,
            signOut,
            reload,
            mergeUser,
            forgetSession,
            completeOnboarding,
        ]
    );

    return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
    const context = useContext(SessionContext);
    if (!context) throw new Error('useSession must be used inside SessionProvider');
    return context;
}
