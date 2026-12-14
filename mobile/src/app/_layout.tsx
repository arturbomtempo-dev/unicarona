import '../../global.css';

import {
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    useFonts,
} from '@expo-google-fonts/manrope';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Toaster } from '@/components/ui/toaster';
import { DevFab } from '@/dev/dev-fab';
import { SessionProvider, useSession } from '@/hooks/use-session';
import { useDeviceNotifications } from '@/hooks/use-device-notifications';
import { DriverTrackingProvider } from '@/hooks/use-driver-tracking';
import { useRideRequestNotifications } from '@/hooks/use-ride-request-notifications';
import { useTheme } from '@/hooks/use-theme';
import { env } from '@/lib/env';

void SplashScreen.preventAutoHideAsync();

const ROOT_STYLE = { flex: 1 } as const;

export default function RootLayout() {
    const [loaded, error] = useFonts({
        Manrope_400Regular,
        Manrope_500Medium,
        Manrope_600SemiBold,
        Manrope_700Bold,
        Manrope_800ExtraBold,
    });

    return (
        <GestureHandlerRootView style={ROOT_STYLE}>
            <SafeAreaProvider>
                <SessionProvider>
                    <DriverTrackingProvider>
                        <Navigation fontsReady={loaded || !!error} />
                    </DriverTrackingProvider>
                </SessionProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}

function Navigation({ fontsReady }: { fontsReady: boolean }) {
    const { theme, colors } = useTheme();
    const { status } = useSession();
    const ready = fontsReady && status !== 'loading';
    const signedIn = status === 'signed-in';
    useDeviceNotifications(ready);
    useRideRequestNotifications(ready);

    useEffect(() => {
        if (ready) void SplashScreen.hideAsync();
    }, [ready]);

    if (!fontsReady) return null;

    return (
        <>
            <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
            <NavigationBar hidden />
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                }}
            >
                <Stack.Screen name="index" />
                <Stack.Protected guard={signedIn}>
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="localizacao" />
                    <Stack.Screen name="notificacoes" />
                    <Stack.Screen name="perfil/editar" />
                    <Stack.Screen name="perfil/senha" />
                    <Stack.Screen name="carteira/nova" />
                    <Stack.Screen name="pagamento/[id]" />
                    <Stack.Screen name="motorista/[id]" />
                    <Stack.Screen name="passageiro/[id]" />
                    <Stack.Screen name="avaliar/[id]" />
                    <Stack.Screen name="historico" />
                    <Stack.Screen name="ajuda" options={{ presentation: 'modal' }} />
                </Stack.Protected>
                <Stack.Protected guard={!signedIn}>
                    <Stack.Screen name="(auth)/login" />
                    <Stack.Screen name="(auth)/cadastro" />
                </Stack.Protected>
                <Stack.Screen name="dev/index" options={{ presentation: 'modal' }} />
            </Stack>
            <Toaster />
            {env.devTools ? <DevFab /> : null}
        </>
    );
}
