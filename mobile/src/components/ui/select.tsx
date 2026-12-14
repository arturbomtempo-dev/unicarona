import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';

import { Text } from './text';

const ICON_SIZE = 20;

export interface SelectProps {
    value: string;
    options: readonly string[];
    onChange: (value: string) => void;
    placeholder: string;
    title: string;
    accessibilityLabel: string;
    invalid?: boolean;
    disabled?: boolean;
    onClose?: () => void;
}

export function Select({
    value,
    options,
    onChange,
    placeholder,
    title,
    accessibilityLabel,
    invalid,
    disabled,
    onClose,
}: SelectProps) {
    const { colors } = useTheme();
    const [open, setOpen] = useState(false);

    function close() {
        setOpen(false);
        onClose?.();
    }

    function choose(option: string) {
        onChange(option);
        close();
    }

    return (
        <>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel}
                accessibilityValue={{ text: value || placeholder }}
                accessibilityState={{ disabled: !!disabled, expanded: open }}
                disabled={disabled}
                onPress={() => setOpen(true)}
                className={cn(
                    'h-control-lg flex-row items-center justify-between gap-3 rounded-full border border-input bg-card px-4 active:bg-accent',
                    open && 'border-primary',
                    invalid && 'border-destructive',
                    disabled && 'opacity-60'
                )}
            >
                <Text
                    numberOfLines={1}
                    className={cn('flex-1 text-base', !value && 'text-muted-foreground')}
                >
                    {value || placeholder}
                </Text>
                <ChevronDown size={ICON_SIZE} color={colors['muted-foreground']} />
            </Pressable>

            <Modal
                visible={open}
                transparent
                animationType="slide"
                statusBarTranslucent
                navigationBarTranslucent
                onRequestClose={close}
            >
                <View className="flex-1 justify-end">
                    <Pressable
                        className="absolute inset-0 bg-scrim"
                        accessibilityRole="button"
                        accessibilityLabel="Fechar lista"
                        onPress={close}
                    />
                    <SafeAreaView
                        edges={['bottom']}
                        className="max-h-full rounded-t-4xl bg-background"
                    >
                        <View className="items-center pt-3">
                            <View className="h-1.5 w-10 rounded-full bg-muted" />
                        </View>
                        <Text
                            variant="subtitle"
                            accessibilityRole="header"
                            className="px-6 pb-2 pt-4"
                        >
                            {title}
                        </Text>
                        <FlatList
                            data={options}
                            keyExtractor={(option) => option}
                            initialNumToRender={options.length}
                            contentContainerClassName="px-3 pb-4"
                            renderItem={({ item }) => {
                                const selected = item === value;
                                return (
                                    <Pressable
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected }}
                                        onPress={() => choose(item)}
                                        className={cn(
                                            'min-h-control-lg flex-row items-center justify-between gap-3 rounded-2xl px-3 py-3 active:bg-accent',
                                            selected && 'bg-secondary'
                                        )}
                                    >
                                        <Text
                                            className={cn(
                                                'flex-1',
                                                selected && 'text-secondary-foreground font-bold'
                                            )}
                                        >
                                            {item}
                                        </Text>
                                        {selected ? (
                                            <Check size={ICON_SIZE} color={colors.primary} />
                                        ) : null}
                                    </Pressable>
                                );
                            }}
                        />
                    </SafeAreaView>
                </View>
            </Modal>
        </>
    );
}
