import { cn } from '@/lib/cn';
import { status, type StatusKey } from '@/theme/tokens';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from './text';

const badge = cva('flex-row items-center self-start rounded-full', {
    variants: {
        variant: {
            default: 'bg-primary',
            secondary: 'bg-secondary',
            success: 'bg-success-soft',
            live: 'bg-live',
            danger: 'bg-destructive/10',
            muted: 'bg-muted',
            warning: 'bg-warning-soft',
        },
        size: {
            sm: 'gap-1.5 px-3 py-1',
            lg: 'gap-2 px-4 py-2',
        },
    },
    defaultVariants: { variant: 'default', size: 'sm' },
});

const badgeText = cva('font-bold', {
    variants: {
        variant: {
            default: 'text-primary-foreground',
            secondary: 'text-secondary-foreground',
            success: 'text-success',
            live: 'text-live-foreground',
            danger: 'text-destructive',
            muted: 'text-muted-foreground',
            warning: 'text-warning',
        },
        size: {
            sm: 'text-2xs',
            lg: 'text-sm',
        },
    },
    defaultVariants: { variant: 'default', size: 'sm' },
});

export type BadgeProps = VariantProps<typeof badge> & {
    label: string;
    icon?: ReactNode;
    className?: string;
};

export function Badge({ label, icon, variant, size, className }: BadgeProps) {
    return (
        <View className={cn(badge({ variant, size }), className)}>
            {icon}
            <Text className={badgeText({ variant, size })}>{label}</Text>
        </View>
    );
}

export function StatusBadge({ status: key, className }: { status: StatusKey; className?: string }) {
    const info = status[key];
    const [backgroundClass = '', textClass = ''] = info.classes.split(' ').reduce<string[]>(
        (parts, cls) => {
            parts[cls.startsWith('bg-') ? 0 : 1] = cls;
            return parts;
        },
        ['', '']
    );
    return (
        <View className={cn('self-start rounded-full px-3 py-1', backgroundClass, className)}>
            <Text className={cn('text-2xs font-bold', textClass)}>{info.label}</Text>
        </View>
    );
}
