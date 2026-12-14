import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';

import { Text } from './text';

export interface ActionSheetAction {
    key: string;
    label: string;
    icon: ReactNode;
    destructive?: boolean;
}

export interface ActionSheetProps {
    visible: boolean;
    title?: string;
    actions: ActionSheetAction[];
    cancelLabel?: string;
    onSelect: (key: string) => void;
    onClose: () => void;
}

export function ActionSheet({
    visible,
    title,
    actions,
    cancelLabel = 'Cancelar',
    onSelect,
    onClose,
}: ActionSheetProps) {
    function choose(key: string) {
        onClose();
        onSelect(key);
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={onClose}
        >
            <View className="flex-1 justify-end">
                <Pressable
                    className="absolute inset-0 bg-scrim"
                    accessibilityRole="button"
                    accessibilityLabel="Fechar"
                    onPress={onClose}
                />
                <SafeAreaView edges={['bottom']} className="max-h-full rounded-t-4xl bg-background">
                    <View className="items-center pt-3">
                        <View className="h-1.5 w-10 rounded-full bg-muted" />
                    </View>
                    {title ? (
                        <Text
                            variant="subtitle"
                            accessibilityRole="header"
                            className="px-6 pb-2 pt-4"
                        >
                            {title}
                        </Text>
                    ) : null}
                    <View className="gap-1 px-3 pb-2 pt-2">
                        {actions.map((action) => (
                            <Pressable
                                key={action.key}
                                accessibilityRole="button"
                                accessibilityLabel={action.label}
                                onPress={() => choose(action.key)}
                                className="min-h-control-lg flex-row items-center gap-3 rounded-2xl px-3 py-3 active:bg-accent"
                            >
                                {action.icon}
                                <Text
                                    className={cn(
                                        'flex-1',
                                        action.destructive && 'text-destructive'
                                    )}
                                >
                                    {action.label}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                    <View className="px-3 pb-4 pt-1">
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={cancelLabel}
                            onPress={onClose}
                            className="min-h-control-lg items-center justify-center rounded-2xl bg-muted px-3 py-3 active:opacity-80"
                        >
                            <Text className="font-bold">{cancelLabel}</Text>
                        </Pressable>
                    </View>
                </SafeAreaView>
            </View>
        </Modal>
    );
}
