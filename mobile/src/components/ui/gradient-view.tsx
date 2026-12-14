import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { gradient } from '@/theme/tokens';

type GradientName = keyof typeof gradient;

function endpoints(angle: number) {
    const rad = (angle * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    return {
        start: { x: 0.5 - dx / 2, y: 0.5 - dy / 2 },
        end: { x: 0.5 + dx / 2, y: 0.5 + dy / 2 },
    };
}

export function GradientView({
    name = 'brand',
    style,
    children,
}: {
    name?: GradientName;
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
}) {
    const g = gradient[name];
    return (
        <LinearGradient
            colors={[...g.colors] as [string, string, ...string[]]}
            locations={[...g.locations] as [number, number, ...number[]]}
            {...endpoints(g.angle)}
            style={style}
        >
            {children}
        </LinearGradient>
    );
}
