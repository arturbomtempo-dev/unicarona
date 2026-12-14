import { Star } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export interface PendingRatingsCalloutProps {
    count: number;
    onPress: () => void;
}

export function PendingRatingsCallout({ count, onPress }: PendingRatingsCalloutProps) {
    const { colors } = useTheme();
    const title =
        count === 1
            ? 'Uma corrida espera sua avaliação'
            : `${count} corridas esperam sua avaliação`;

    return (
        <Card className="border-primary">
            <View className="flex-row items-start gap-3">
                <Star size={24} color={colors.primary} />
                <View className="flex-1 gap-1">
                    <Text className="font-bold">{title}</Text>
                    <Text tone="muted">
                        Conte como foi dividir a corrida. Sua nota ajuda outros motoristas.
                    </Text>
                </View>
            </View>
            <Button label="Avaliar passageiros" onPress={onPress} />
        </Card>
    );
}
