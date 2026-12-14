import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { glass, radius, shadow } from '@/theme/tokens';

const BLUR_FACTOR = 2;

export type GlassCardProps = ViewProps & { className?: string; children?: ReactNode };

export function GlassCard({ className, children, style, ...props }: GlassCardProps) {
    const { theme } = useTheme();
    const glassCard = glass.card;
    return (
        <View
            className={cn('overflow-hidden rounded-3xl', className)}
            style={[
                {
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: glassCard.border[theme],
                    boxShadow: shadow['glass-card'][theme],
                    borderRadius: radius['3xl'],
                },
                style,
            ]}
            {...props}
        >
            <BlurView
                intensity={glassCard.blur * BLUR_FACTOR}
                tint={theme}
                style={[StyleSheet.absoluteFill, { backgroundColor: glassCard.background[theme] }]}
            />
            <View className="gap-4 p-6">{children}</View>
        </View>
    );
}
