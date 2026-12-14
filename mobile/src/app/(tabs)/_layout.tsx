import { Car, CirclePlus, House, Inbox, LayoutDashboard, Search, User } from 'lucide-react-native';
import { Tabs } from 'expo-router';

import { useMode } from '@/hooks/use-mode';
import { useTheme } from '@/hooks/use-theme';
import { fontFamily, size, text } from '@/theme/tokens';

const ICON_SIZE = size['control-md'] / 2;

export default function TabsLayout() {
    const { mode } = useMode();
    const { colors } = useTheme();
    const isPassenger = mode === 'passenger';
    const showIf = (visible: boolean) => (visible ? undefined : null);

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors['muted-foreground'],
                tabBarLabelStyle: { fontFamily: fontFamily.bold, fontSize: text['2xs'].size },
                tabBarStyle: {
                    backgroundColor: colors.background,
                    borderTopColor: colors.border,
                    minHeight: size['control-xl'],
                },
            }}
        >
            <Tabs.Screen
                name="inicio"
                options={{
                    title: 'Início',
                    tabBarIcon: ({ color }) => <House color={color} size={ICON_SIZE} />,
                }}
            />
            <Tabs.Screen
                name="buscar"
                options={{
                    title: 'Buscar',
                    href: showIf(isPassenger),
                    tabBarIcon: ({ color }) => <Search color={color} size={ICON_SIZE} />,
                }}
            />
            <Tabs.Screen
                name="corrida"
                options={{
                    title: 'Viagens',
                    href: showIf(isPassenger),
                    tabBarIcon: ({ color }) => <Car color={color} size={ICON_SIZE} />,
                }}
            />
            <Tabs.Screen
                name="publicar"
                options={{
                    title: 'Oferecer',
                    href: showIf(!isPassenger),
                    tabBarIcon: ({ color }) => <CirclePlus color={color} size={ICON_SIZE} />,
                }}
            />
            <Tabs.Screen
                name="solicitacoes"
                options={{
                    title: 'Caronas',
                    href: showIf(!isPassenger),
                    tabBarIcon: ({ color }) => <Inbox color={color} size={ICON_SIZE} />,
                }}
            />
            <Tabs.Screen
                name="painel"
                options={{
                    title: 'Resumo',
                    tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={ICON_SIZE} />,
                }}
            />
            <Tabs.Screen name="trajeto/[id]" options={{ href: null }} />
            <Tabs.Screen
                name="perfil"
                options={{
                    title: 'Perfil',
                    tabBarIcon: ({ color }) => <User color={color} size={ICON_SIZE} />,
                }}
            />
        </Tabs>
    );
}
