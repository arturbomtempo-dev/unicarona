import { Check, CircleAlert } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';

import { Text } from './text';

const ICON_SIZE = 14;

export interface FormFieldProps {
    label: string;
    error?: string;
    success?: string;
    children: ReactNode;
    className?: string;
}

export function FormField({ label, error, success, children, className }: FormFieldProps) {
    const { colors } = useTheme();
    return (
        <View className={cn('gap-2', className)}>
            <View className="flex-row items-center justify-between gap-3 px-1">
                <Text variant="label">{label}</Text>
                {success && !error ? (
                    <View className="flex-row items-center gap-1" accessibilityLiveRegion="polite">
                        <Check size={ICON_SIZE} color={colors.success} />
                        <Text variant="caption" tone="success" className="font-bold">
                            {success}
                        </Text>
                    </View>
                ) : null}
            </View>
            {children}
            {error ? (
                <View
                    className="flex-row items-center gap-1.5 px-1"
                    accessibilityLiveRegion="polite"
                    accessibilityRole="alert"
                >
                    <CircleAlert size={ICON_SIZE} color={colors.destructive} />
                    <Text variant="caption" tone="danger" className="flex-1">
                        {error}
                    </Text>
                </View>
            ) : null}
        </View>
    );
}
