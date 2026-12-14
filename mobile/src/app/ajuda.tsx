import { router } from 'expo-router';
import { ChevronDown, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { HELP_TOPICS } from '@/lib/help-center';

export default function HelpCenterScreen() {
    const { colors } = useTheme();
    const [openId, setOpenId] = useState<string | undefined>(HELP_TOPICS[0]?.id);

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            <View className="flex-row items-center gap-2 px-2 pt-2">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Fechar"
                    hitSlop={8}
                    onPress={() => router.back()}
                    className="size-11 items-center justify-center rounded-full active:bg-accent"
                >
                    <X size={24} color={colors.foreground} />
                </Pressable>
                <Text variant="subtitle">Central de ajuda</Text>
            </View>

            <ScrollView
                contentContainerClassName="gap-1 px-6 pb-5 pt-2"
                showsVerticalScrollIndicator={false}
            >
                <Text tone="muted" className="pb-3">
                    Dúvidas comuns sobre a UniCarona.
                </Text>
                {HELP_TOPICS.map((topic) => {
                    const open = topic.id === openId;
                    return (
                        <View key={topic.id} className="border-b border-border">
                            <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ expanded: open }}
                                onPress={() => setOpenId(open ? undefined : topic.id)}
                                className="flex-row items-center justify-between gap-4 py-4"
                            >
                                <Text className="flex-1 font-medium">{topic.question}</Text>
                                <ChevronDown
                                    size={18}
                                    color={colors['muted-foreground']}
                                    style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
                                />
                            </Pressable>
                            {open ? (
                                <Text tone="muted" className="pb-4">
                                    {topic.answer}
                                </Text>
                            ) : null}
                        </View>
                    );
                })}
            </ScrollView>
        </SafeAreaView>
    );
}
