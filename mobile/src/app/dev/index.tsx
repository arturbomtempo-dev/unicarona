import { router } from 'expo-router';
import { Moon, Smartphone, Sun, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { DesignSystemGuide } from '@/dev/design-system-guide';
import { DevShortcuts } from '@/dev/dev-shortcuts';
import { Lab } from '@/dev/lab/lab';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { text } from '@/theme/tokens';

const tabs = [
    { id: 'guide', label: 'Design system' },
    { id: 'lab', label: 'Laboratório' },
    { id: 'shortcuts', label: 'Atalhos' },
] as const;

type TabId = (typeof tabs)[number]['id'];

export default function DevScreen() {
    const [tab, setTab] = useState<TabId>('guide');
    const { preference, preferenceLabel, colors, toggle } = useTheme();
    const Icon = preference === 'system' ? Smartphone : preference === 'light' ? Sun : Moon;

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace('/inicio');
    }

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            <View className="flex-row items-center justify-between px-4 py-2">
                <Text variant="title">Para devs</Text>
                <View className="flex-row gap-1">
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Tema: ${preferenceLabel}. Toque para trocar`}
                        onPress={toggle}
                        className="size-control-md items-center justify-center rounded-full active:bg-accent"
                    >
                        <Icon size={text.xl.size} color={colors.foreground} />
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Fechar"
                        onPress={close}
                        className="size-control-md items-center justify-center rounded-full active:bg-accent"
                    >
                        <X size={text.xl.size} color={colors.foreground} />
                    </Pressable>
                </View>
            </View>

            <View
                accessibilityRole="tablist"
                className="mx-4 mb-2 flex-row gap-1 rounded-full bg-muted p-1"
            >
                {tabs.map((item) => {
                    const active = item.id === tab;
                    return (
                        <Pressable
                            key={item.id}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: active }}
                            onPress={() => setTab(item.id)}
                            className={cn(
                                'h-control-md flex-1 items-center justify-center rounded-full',
                                active && 'bg-primary'
                            )}
                        >
                            <Text
                                variant="label"
                                className={active ? 'text-primary-foreground' : 'text-foreground'}
                            >
                                {item.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>

            <View className="flex-1">
                {tab === 'guide' ? <DesignSystemGuide /> : null}
                {tab === 'lab' ? <Lab /> : null}
                {tab === 'shortcuts' ? <DevShortcuts /> : null}
            </View>
        </SafeAreaView>
    );
}
