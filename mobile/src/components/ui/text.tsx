import { cva, type VariantProps } from 'class-variance-authority';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { cn } from '@/lib/cn';

export const textVariants = cva('text-foreground', {
    variants: {
        variant: {
            title: 'text-3xl font-extrabold',
            subtitle: 'text-xl font-bold',
            body: 'text-base font-medium',
            caption: 'text-xs font-medium',
            label: 'text-sm font-bold',
        },
        tone: {
            default: '',
            muted: 'text-muted-foreground',
            primary: 'text-primary',
            danger: 'text-destructive',
            success: 'text-success',
        },
    },
    defaultVariants: { variant: 'body', tone: 'default' },
});

export type TextProps = RNTextProps & VariantProps<typeof textVariants> & { className?: string };

export function Text({ variant, tone, className, ...props }: TextProps) {
    return (
        <RNText
            accessibilityRole={variant === 'title' ? 'header' : undefined}
            className={cn(textVariants({ variant, tone }), className)}
            {...props}
        />
    );
}
