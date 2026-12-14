import { router } from 'expo-router';
import { Navigation, ReceiptText, Search, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { RIDE_HISTORY_ROUTE, SEARCH_ROUTE, TRIPS_ROUTE } from '@/lib/routes';

interface QuickAccessItem {
    label: string;
    icon: LucideIcon;
    onPress: () => void;
}

const ITEMS: QuickAccessItem[] = [
    {
        label: 'Buscar carona',
        icon: Search,
        onPress: () => router.navigate(SEARCH_ROUTE),
    },
    {
        label: 'Minhas viagens',
        icon: Navigation,
        onPress: () => router.navigate(TRIPS_ROUTE),
    },
    {
        label: 'Comprovantes',
        icon: ReceiptText,
        onPress: () => router.push(RIDE_HISTORY_ROUTE),
    },
];

const wordCount = (label: string) => label.trim().split(/\s+/).length;

export function HomeQuickAccess() {
    const { colors } = useTheme();

    return (
        <View className="gap-3">
            <Text variant="subtitle" accessibilityRole="header">
                Acesso rápido
            </Text>
            <View className="flex-row gap-3">
                {ITEMS.map(({ label, icon: Icon, onPress }) => (
                    <Pressable
                        key={label}
                        accessibilityRole="button"
                        accessibilityLabel={label}
                        onPress={onPress}
                        className="flex-1 active:opacity-80"
                    >
                        <Card className="flex-1 items-center gap-2 px-2 py-4">
                            <View className="size-11 items-center justify-center rounded-full bg-accent">
                                <Icon size={20} color={colors.primary} />
                            </View>
                            <Text
                                variant="caption"
                                className="text-center font-bold"
                                numberOfLines={wordCount(label)}
                                adjustsFontSizeToFit
                            >
                                {label}
                            </Text>
                        </Card>
                    </Pressable>
                ))}
            </View>
        </View>
    );
}
