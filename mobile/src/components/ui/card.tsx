import { View, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

export type CardProps = ViewProps & { className?: string };

export function Card({ className, ...props }: CardProps) {
    return (
        <View
            className={cn('gap-4 rounded-3xl border border-border bg-card p-6', className)}
            {...props}
        />
    );
}
