import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { radius, shadow } from '@/theme/tokens';

import { GradientView } from './gradient-view';
import { Text } from './text';

const button = cva('flex-row items-center justify-center gap-2 rounded-full', {
    variants: {
        variant: {
            default: 'bg-primary active:opacity-90',
            gradient: 'active:opacity-90',
            secondary: 'bg-secondary active:opacity-80',
            outline: 'border border-input bg-card active:bg-accent',
            ghost: 'active:bg-accent',
            destructive: 'bg-destructive active:opacity-90',
        },
        size: {
            default: 'h-control-md px-5',
            sm: 'h-10 px-4',
            lg: 'h-control-lg px-6',
            xl: 'h-control-xl px-8',
        },
    },
    defaultVariants: { variant: 'default', size: 'default' },
});

const buttonText = cva('text-sm font-bold', {
    variants: {
        variant: {
            default: 'text-primary-foreground',
            gradient: 'text-base text-primary-foreground',
            secondary: 'text-secondary-foreground',
            outline: 'text-foreground',
            ghost: 'text-foreground',
            destructive: 'text-destructive-foreground',
        },
    },
    defaultVariants: { variant: 'default' },
});

const FILLED_VARIANTS = new Set(['default', 'gradient', 'destructive']);

export type ButtonProps = Omit<PressableProps, 'children'> &
    VariantProps<typeof button> & {
        label: string;
        icon?: ReactNode;
        loading?: boolean;
        className?: string;
    };

export function Button({
    label,
    icon,
    loading,
    variant,
    size,
    className,
    disabled,
    style,
    ...props
}: ButtonProps) {
    const { theme, colors } = useTheme();
    const inactive = disabled || loading;
    const isGradient = variant === 'gradient';
    const spinnerColor = FILLED_VARIANTS.has(variant ?? 'default')
        ? colors['primary-foreground']
        : colors.foreground;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: !!inactive, busy: !!loading }}
            disabled={inactive}
            className={cn(button({ variant, size }), inactive && 'opacity-50', className)}
            style={
                isGradient && !inactive
                    ? [{ boxShadow: shadow.primary[theme] }, style as object]
                    : style
            }
            {...props}
        >
            {isGradient ? (
                <GradientView
                    name="brand"
                    style={[StyleSheet.absoluteFill, { borderRadius: radius.full }]}
                />
            ) : null}
            {loading ? <ActivityIndicator color={spinnerColor} /> : icon}
            <Text className={buttonText({ variant })}>{label}</Text>
        </Pressable>
    );
}
