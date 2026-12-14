import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { shadow } from '@/theme/tokens';
import type { ComponentType } from 'react';
import { Pressable, View } from 'react-native';

const ICON_SIZE = 16;

export interface SegmentedControlOption<T extends string> {
    value: T;
    label: string;
    icon: ComponentType<{ size?: number; color?: string }>;
}

export interface SegmentedControlProps<T extends string> {
    value: T;
    options: readonly SegmentedControlOption<T>[];
    onChange: (value: T) => void;
    accessibilityLabel: string;
    disabled?: boolean;
    labeled?: boolean;
}

export function SegmentedControl<T extends string>({
    value,
    options,
    onChange,
    accessibilityLabel,
    disabled,
    labeled,
}: SegmentedControlProps<T>) {
    const { theme, colors } = useTheme();

    return (
        <View
            accessibilityRole="radiogroup"
            accessibilityLabel={accessibilityLabel}
            className={cn('flex-row gap-1 rounded-full bg-muted', labeled ? 'p-1.5' : 'p-1')}
        >
            {options.map((option) => {
                const selected = option.value === value;
                const Icon = option.icon;
                const color = selected ? colors.primary : colors['muted-foreground'];
                return (
                    <Pressable
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityLabel={option.label}
                        accessibilityState={{ selected, disabled: !!disabled }}
                        disabled={disabled}
                        onPress={() => !selected && onChange(option.value)}
                        className={cn(
                            'items-center justify-center rounded-full',
                            labeled ? 'h-control-lg flex-1 flex-row gap-2 px-3' : 'size-9',
                            selected ? 'bg-card' : 'active:bg-accent',
                            disabled && 'opacity-60'
                        )}
                        style={selected ? { boxShadow: shadow['glass-card'][theme] } : undefined}
                    >
                        <Icon size={ICON_SIZE} color={color} />
                        {labeled ? (
                            <Text
                                numberOfLines={1}
                                className={cn(
                                    'text-sm',
                                    selected
                                        ? 'text-primary font-bold'
                                        : 'text-muted-foreground font-medium'
                                )}
                            >
                                {option.label}
                            </Text>
                        ) : null}
                    </Pressable>
                );
            })}
        </View>
    );
}
