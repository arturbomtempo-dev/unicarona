import { Star } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import type { PendingRating } from '@/lib/ratings-api';
import { formatRideDate, toTimeInput } from '@/lib/ride-form';
import { formatRideRoute } from '@/lib/ride-requests-api';

export interface PendingRatingCardProps {
    pending: PendingRating;
    onRate: (pending: PendingRating) => void;
}

export function PendingRatingCard({ pending, onRate }: PendingRatingCardProps) {
    const { colors } = useTheme();
    const names = pending.targets.map((target) => target.user.name).join(', ');
    const label = pending.targets.length === 1 ? 'Avaliar passageiro' : 'Avaliar passageiros';
    const pendingLabel =
        pending.targets.length === 1 ? 'Avaliação pendente' : 'Avaliações pendentes';

    return (
        <Card>
            <View className="flex-row items-start gap-3">
                <Star size={24} color={colors.primary} />
                <View className="flex-1 gap-1">
                    <Text className="font-bold" numberOfLines={2}>
                        {formatRideRoute(pending.origin.label, pending.destination.label)}
                    </Text>
                    <Text tone="muted">
                        {formatRideDate(pending.departureAt)}, {toTimeInput(pending.departureAt)}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                        {pendingLabel}: {names}
                    </Text>
                </View>
            </View>
            <Button label={label} onPress={() => onRate(pending)} />
        </Card>
    );
}
