import { Car, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { GradientView } from '@/components/ui/gradient-view';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { radius, shadow } from '@/theme/tokens';

const ICON_LAYOUT = {
    compact: { size: 160, bottom: -24, right: -28 },
    wide: { size: 192, bottom: -32, right: -32 },
} as const;
const TILT = '-8deg';
const ICON_OPACITY = 0.1;

export interface HeroCardProps {
    children: ReactNode;
    size?: keyof typeof ICON_LAYOUT;
    icon?: LucideIcon;
    className?: string;
}

export function HeroCard({
    children,
    size = 'compact',
    icon: Icon = Car,
    className,
}: HeroCardProps) {
    const { theme, colors } = useTheme();
    const layout = ICON_LAYOUT[size];

    return (
        <View style={{ borderRadius: radius['3xl'], boxShadow: shadow.primary[theme] }}>
            <GradientView name="hero" style={{ borderRadius: radius['3xl'], overflow: 'hidden' }}>
                <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{
                        position: 'absolute',
                        bottom: layout.bottom,
                        right: layout.right,
                        opacity: ICON_OPACITY,
                        transform: [{ rotate: TILT }],
                    }}
                >
                    <Icon size={layout.size} color={colors['primary-foreground']} />
                </View>
                <View className={cn(size === 'wide' ? 'p-8' : 'p-5', className)}>{children}</View>
            </GradientView>
        </View>
    );
}
