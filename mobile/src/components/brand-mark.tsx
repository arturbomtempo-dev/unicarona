import { Car } from 'lucide-react-native';
import { View } from 'react-native';

import { GradientView } from '@/components/ui/gradient-view';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { radius, shadow, size } from '@/theme/tokens';

const ICON_SIZE = 22;

export function BrandMark() {
    const { theme, colors } = useTheme();
    return (
        <View
            className="flex-row items-center gap-3"
            accessibilityRole="header"
            accessibilityLabel="UniCarona, mobilidade universitária"
        >
            <View style={{ borderRadius: radius.full, boxShadow: shadow.primary[theme] }}>
                <GradientView
                    name="brand"
                    style={{
                        width: size['control-lg'],
                        height: size['control-lg'],
                        borderRadius: radius.full,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Car size={ICON_SIZE} color={colors['primary-foreground']} />
                </GradientView>
            </View>
            <View>
                <Text className="text-xl font-extrabold">UniCarona</Text>
                <Text tone="muted" className="text-sm">
                    Mobilidade universitária
                </Text>
            </View>
        </View>
    );
}
