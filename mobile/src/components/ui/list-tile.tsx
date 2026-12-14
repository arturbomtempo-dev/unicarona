import { cn } from '@/lib/cn';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from './text';

export interface ListTileProps {
    title: string;
    subtitle?: string;
    icon?: ReactNode;
    iconClassName?: string;
    trailing?: ReactNode;
    className?: string;
}

export function ListTile({
    title,
    subtitle,
    icon,
    iconClassName,
    trailing,
    className,
}: ListTileProps) {
    return (
        <View
            className={cn(
                'flex-row items-center gap-4 rounded-3xl border border-border bg-card p-5',
                className
            )}
        >
            {icon ? (
                <View
                    className={cn(
                        'size-12 shrink-0 items-center justify-center rounded-full bg-accent',
                        iconClassName
                    )}
                >
                    {icon}
                </View>
            ) : null}
            <View className="min-w-0 flex-1 gap-0.5">
                <Text className="font-bold">{title}</Text>
                {subtitle ? (
                    <Text variant="caption" tone="muted">
                        {subtitle}
                    </Text>
                ) : null}
            </View>
            {trailing}
        </View>
    );
}
