import { router } from 'expo-router';
import { ChevronLeft, ShieldCheck, Star } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatRating, type PublicProfile } from '@/lib/public-profile';

export function PublicProfileView({ title, profile }: { title: string; profile: PublicProfile }) {
    const { colors } = useTheme();

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            <View className="flex-row items-center gap-2 px-2 pt-2">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Voltar"
                    hitSlop={8}
                    onPress={() => router.back()}
                    className="size-11 items-center justify-center rounded-full active:bg-accent"
                >
                    <ChevronLeft size={24} color={colors.foreground} />
                </Pressable>
                <Text variant="subtitle">{title}</Text>
            </View>

            <ScrollView
                contentContainerClassName="gap-6 px-4 pb-8 pt-4"
                showsVerticalScrollIndicator={false}
            >
                {profile.name ? (
                    <View className="items-center gap-5 rounded-3xl border border-border bg-card p-6">
                        <Avatar
                            name={profile.name}
                            avatarUrl={profile.avatarUrl}
                            size={112}
                            fallbackClassName="text-3xl"
                        />
                        <View className="items-center gap-1">
                            <Text variant="subtitle" className="text-center">
                                {profile.name}
                            </Text>
                            <Text tone="muted" className="text-center">
                                {profile.university}
                            </Text>
                        </View>
                        <Badge
                            variant="success"
                            size="lg"
                            className="self-center"
                            label="Perfil acadêmico verificado"
                            icon={<ShieldCheck size={18} color={colors.success} />}
                        />
                        <View className="w-full flex-row gap-3">
                            <Stat
                                label="Avaliação"
                                value={profile.rating === null ? '-' : formatRating(profile.rating)}
                                showStar={profile.rating !== null}
                            />
                            <Stat label="Caronas" value={String(profile.ridesCount)} />
                        </View>
                        {profile.rating === null ? (
                            <Text tone="muted" className="text-center">
                                Ainda sem avaliações por aqui.
                            </Text>
                        ) : null}
                    </View>
                ) : (
                    <View className="items-center gap-2 rounded-3xl border border-border bg-card p-6">
                        <Text variant="subtitle" className="text-center">
                            Não foi possível carregar este perfil.
                        </Text>
                        <Text tone="muted" className="text-center">
                            Volte e tente abrir o perfil novamente.
                        </Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

function Stat({ label, value, showStar }: { label: string; value: string; showStar?: boolean }) {
    const { colors } = useTheme();
    return (
        <View className="flex-1 items-center gap-1 rounded-2xl bg-muted px-2 py-4">
            <View className="h-7 flex-row items-center gap-1">
                <Text variant="subtitle">{value}</Text>
                {showStar ? (
                    <Star size={16} color={colors.foreground} fill={colors.foreground} />
                ) : null}
            </View>
            <Text variant="caption" tone="muted" className="text-center">
                {label}
            </Text>
        </View>
    );
}
