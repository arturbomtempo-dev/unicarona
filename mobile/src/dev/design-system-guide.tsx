import { ScrollView, View } from 'react-native';

import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GlassCard } from '@/components/ui/glass-card';
import { GradientView } from '@/components/ui/gradient-view';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { color, fontFamily, radius, status, text, type StatusKey } from '@/theme/tokens';

const weights = ['regular', 'medium', 'semibold', 'bold', 'extrabold'] as const;
const scale = Object.entries(text) as [keyof typeof text, (typeof text)[keyof typeof text]][];
const statusKeys = Object.keys(status) as StatusKey[];

export function DesignSystemGuide() {
    const { theme, colors } = useTheme();
    const colorNames = Object.keys(color.light) as (keyof typeof color.light)[];

    return (
        <ScrollView contentContainerClassName="gap-6 p-4" keyboardShouldPersistTaps="handled">
            <Text tone="muted">
                Tokens from tokens.json applied on the device. Switch the theme at the top to see
                both modes.
            </Text>

            <Card>
                <Text variant="subtitle">Cores ({theme})</Text>
                <View className="flex-row flex-wrap gap-3">
                    {colorNames.map((name) => (
                        <View key={name} className="w-24 gap-1">
                            <View
                                className="h-10 rounded-xl border border-border"
                                style={{ backgroundColor: colors[name] }}
                                accessibilityLabel={`Cor ${name}`}
                            />
                            <Text variant="caption" tone="muted" numberOfLines={1}>
                                {name}
                            </Text>
                        </View>
                    ))}
                </View>
            </Card>

            <Card>
                <Text variant="subtitle">Tipografia</Text>
                {weights.map((weight) => (
                    <Text key={weight} style={{ fontFamily: fontFamily[weight] }}>
                        Manrope {weight}
                    </Text>
                ))}
                {scale.map(([name, metrics]) => (
                    <Text
                        key={name}
                        style={{ fontSize: metrics.size, lineHeight: metrics.lineHeight }}
                    >
                        text-{name} ({metrics.size})
                    </Text>
                ))}
            </Card>

            <Card>
                <Text variant="subtitle">Buttons</Text>
                <Button label="default" />
                <Button label="secondary" variant="secondary" />
                <Button label="outline" variant="outline" />
                <Button label="ghost" variant="ghost" />
                <Button label="destructive" variant="destructive" />
                <Button label="desabilitado" disabled />
                <Button label="loading" loading />
            </Card>

            <Card>
                <Text variant="subtitle">Campos</Text>
                <Input placeholder="Normal" />
                <Input placeholder="Com erro" invalid />
            </Card>

            <Card>
                <Text variant="subtitle">Badges e status</Text>
                <View className="flex-row flex-wrap gap-2">
                    <Badge label="default" />
                    <Badge label="secondary" variant="secondary" />
                    <Badge label="success" variant="success" />
                    <Badge label="warning" variant="warning" />
                </View>
                <View className="flex-row flex-wrap gap-2">
                    {statusKeys.map((status) => (
                        <StatusBadge key={status} status={status} />
                    ))}
                </View>
            </Card>

            <GradientView name="hero" style={{ borderRadius: radius['3xl'] }}>
                <View className="gap-1 p-6">
                    <Text className="text-primary-foreground" variant="subtitle">
                        Brand gradient
                    </Text>
                    <Text className="text-primary-foreground">
                        GradientView usa expo-linear-gradient.
                    </Text>
                </View>
            </GradientView>

            <GlassCard>
                <Text variant="subtitle">Glass card</Text>
                <Text tone="muted">
                    GlassCard uses expo-blur and the glass colors of the theme.
                </Text>
            </GlassCard>
        </ScrollView>
    );
}
