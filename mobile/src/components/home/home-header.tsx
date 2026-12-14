import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { PROFILE_ROUTE } from '@/lib/routes';

export interface HomeHeaderProps {
    greeting: string;
    subtitle: string;
    userName: string;
    avatarUrl: string | null;
}

export function HomeHeader({ greeting, subtitle, userName, avatarUrl }: HomeHeaderProps) {
    return (
        <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1">
                <Text variant="title">{greeting}</Text>
                <Text tone="muted">{subtitle}</Text>
            </View>
            <View className="flex-row items-center gap-2">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Abrir perfil"
                    onPress={() => router.navigate(PROFILE_ROUTE)}
                >
                    <Avatar name={userName} avatarUrl={avatarUrl} size={44} />
                </Pressable>
            </View>
        </View>
    );
}
