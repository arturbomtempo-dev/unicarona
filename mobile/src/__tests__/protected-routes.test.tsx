import { act, renderRouter, screen } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import RootLayout from '@/app/_layout';
import IndexScreen from '@/app/index';
import { useDeviceNotifications } from '@/hooks/use-device-notifications';
import { useRideRequestNotifications } from '@/hooks/use-ride-request-notifications';

type MockStatus = 'loading' | 'signed-in' | 'signed-out';

let mockSession: { status: MockStatus; onboarding: boolean } = {
    status: 'signed-out',
    onboarding: false,
};
const mockSessionListeners = new Set<() => void>();
let mockFontsLoaded = true;

async function setSession(status: MockStatus, onboarding = false) {
    await act(async () => {
        mockSession = { status, onboarding };
        mockSessionListeners.forEach((listener) => listener());
    });
    await act(async () => {
        jest.runAllTimers();
    });
}

jest.mock('../../global.css', () => ({}), { virtual: true });

jest.mock('@expo-google-fonts/manrope', () => ({ useFonts: () => [mockFontsLoaded, null] }));

jest.mock('expo-navigation-bar', () => ({ NavigationBar: () => null }));

jest.mock('expo-splash-screen', () => ({
    preventAutoHideAsync: jest.fn(() => Promise.resolve()),
    hideAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@/hooks/use-session', () => ({
    SessionProvider: ({ children }: { children: ReactNode }) => children,
    useSession: () =>
        jest.requireActual<typeof import('react')>('react').useSyncExternalStore(
            (listener: () => void) => {
                mockSessionListeners.add(listener);
                return () => mockSessionListeners.delete(listener);
            },
            () => mockSession
        ),
}));

jest.mock('@/hooks/use-driver-tracking', () => ({
    DriverTrackingProvider: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('@/hooks/use-device-notifications', () => ({ useDeviceNotifications: jest.fn() }));

jest.mock('@/hooks/use-ride-request-notifications', () => ({
    useRideRequestNotifications: jest.fn(),
}));

jest.mock('@/components/ui/toaster', () => ({ Toaster: () => null }));

jest.mock('@/dev/dev-fab', () => ({ DevFab: () => null }));

const page = (name: string) =>
    function Page() {
        return <Text>{name}</Text>;
    };

const APP = {
    _layout: RootLayout,
    index: IndexScreen,
    '(tabs)/_layout': { default: jest.requireActual('expo-router').Stack },
    '(tabs)/inicio': page('Tela Início'),
    '(tabs)/perfil': page('Tela Perfil'),
    '(tabs)/corrida': page('Tela Viagens'),
    localizacao: page('Tela Localização'),
    notificacoes: page('Tela Notificações'),
    'perfil/editar': page('Tela Editar perfil'),
    'perfil/senha': page('Tela Alterar senha'),
    'carteira/nova': page('Tela Carteira'),
    'pagamento/[id]': page('Tela Pagamento'),
    'motorista/[id]': page('Tela Motorista'),
    'passageiro/[id]': page('Tela Passageiro'),
    'avaliar/[id]': page('Tela Avaliar'),
    historico: page('Tela Histórico'),
    ajuda: page('Tela Ajuda'),
    '(auth)/login': page('Tela Login'),
    '(auth)/cadastro': page('Tela Cadastro'),
    'dev/index': page('Tela Dev'),
};

async function openApp(initialUrl: string) {
    const router = renderRouter(APP, { initialUrl });
    await router;
    return { getPathname: () => router.getPathname() };
}

describe('protected routes', () => {
    beforeEach(() => {
        mockSession = { status: 'signed-out', onboarding: false };
        mockSessionListeners.clear();
        mockFontsLoaded = true;
        jest.mocked(SplashScreen.hideAsync).mockClear();
        jest.mocked(useDeviceNotifications).mockClear();
        jest.mocked(useRideRequestNotifications).mockClear();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe('signed out', () => {
        it('opens the login when the app starts', async () => {
            const router = await openApp('/');

            expect(router.getPathname()).toBe('/login');
            expect(screen.getByText('Tela Login')).toBeOnTheScreen();
        });

        it.each([
            '/inicio',
            '/perfil',
            '/corrida',
            '/historico',
            '/perfil/editar',
            '/perfil/senha',
            '/carteira/nova',
            '/pagamento/abc',
            '/motorista/abc',
            '/passageiro/abc',
            '/avaliar/abc',
            '/localizacao',
            '/notificacoes',
            '/ajuda',
        ])('sends a direct link to %s to the login without showing it', async (path) => {
            const router = await openApp(path);

            expect(router.getPathname()).toBe('/login');
            expect(screen.getByText('Tela Login')).toBeOnTheScreen();
            expect(screen.queryByText(/^Tela (?!Login)/)).toBeNull();
        });

        it('lets the person open the sign-up', async () => {
            const router = await openApp('/cadastro');

            expect(router.getPathname()).toBe('/cadastro');
            expect(screen.getByText('Tela Cadastro')).toBeOnTheScreen();
        });
    });

    describe('signed in', () => {
        beforeEach(() => {
            mockSession = { status: 'signed-in', onboarding: false };
        });

        it('opens the home when the app starts', async () => {
            const router = await openApp('/');

            expect(router.getPathname()).toBe('/inicio');
            expect(screen.getByText('Tela Início')).toBeOnTheScreen();
        });

        it('starts the permission onboarding right after the sign-up', async () => {
            mockSession = { status: 'signed-in', onboarding: true };
            const router = await openApp('/');

            expect(router.getPathname()).toBe('/localizacao');
        });

        it.each([
            ['/historico', 'Tela Histórico'],
            ['/perfil/editar', 'Tela Editar perfil'],
            ['/carteira/nova', 'Tela Carteira'],
            ['/pagamento/abc', 'Tela Pagamento'],
        ])('opens a direct link to %s', async (path, text) => {
            const router = await openApp(path);

            expect(router.getPathname()).toBe(path);
            expect(screen.getByText(text)).toBeOnTheScreen();
        });

        it.each(['/login', '/cadastro'])(
            'does not show %s to someone who is already signed in',
            async (path) => {
                const router = await openApp(path);

                expect(router.getPathname()).not.toBe(path);
                expect(screen.queryByText('Tela Login')).toBeNull();
                expect(screen.queryByText('Tela Cadastro')).toBeNull();
            }
        );
    });

    describe('changing the session with the app open', () => {
        it('leaves the private screen for the login as soon as the session ends', async () => {
            mockSession = { status: 'signed-in', onboarding: false };
            const router = await openApp('/perfil');
            expect(screen.getByText('Tela Perfil')).toBeOnTheScreen();

            await setSession('signed-out');

            expect(router.getPathname()).toBe('/login');
            expect(screen.queryByText('Tela Perfil')).toBeNull();
        });

        it('leaves the login on its own once the person signs in', async () => {
            const router = await openApp('/login');

            await setSession('signed-in');

            expect(router.getPathname()).not.toBe('/login');
            expect(screen.queryByText('Tela Login')).toBeNull();
        });
    });

    describe('while the session is being restored', () => {
        beforeEach(() => {
            mockSession = { status: 'loading', onboarding: false };
        });

        it.each(['/', '/perfil', '/historico'])(
            'shows no private screen for %s before the session is confirmed',
            async (path) => {
                const router = await openApp(path);

                expect(router.getPathname()).toBe('/login');
                expect(screen.queryByText(/^Tela (?!Login)/)).toBeNull();
            }
        );

        it('opens the home once the stored session is confirmed', async () => {
            const router = await openApp('/');

            await setSession('signed-in');

            expect(router.getPathname()).not.toBe('/login');
            expect(screen.queryByText('Tela Login')).toBeNull();
        });
    });

    describe('splash screen', () => {
        it('keeps the splash while the session is being restored and hides it once', async () => {
            mockSession = { status: 'loading', onboarding: false };
            await openApp('/');

            expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
            expect(useDeviceNotifications).toHaveBeenLastCalledWith(false);
            expect(useRideRequestNotifications).toHaveBeenLastCalledWith(false);

            await setSession('signed-in');

            expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
            expect(useDeviceNotifications).toHaveBeenLastCalledWith(true);
            expect(useRideRequestNotifications).toHaveBeenLastCalledWith(true);
        });

        it('draws nothing until the fonts are loaded', async () => {
            mockFontsLoaded = false;
            await openApp('/');

            expect(screen.queryByText(/^Tela /)).toBeNull();
            expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
        });
    });
});
