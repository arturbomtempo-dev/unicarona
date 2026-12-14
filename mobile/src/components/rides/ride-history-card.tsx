import { Check, FileText } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatDayMonth } from '@/lib/calendar';
import { formatCents } from '@/lib/money';
import {
    rideHistoryAmountCents,
    rideHistoryCounterpart,
    rideHistoryDate,
    rideHistoryRatingStatus,
    type RideHistoryRatingStatus,
} from '@/lib/ride-history';
import { formatRideRoute } from '@/lib/ride-requests-api';
import type { RideHistoryEntry } from '@/lib/rides-api';

const ICON_SIZE = 22;
const BADGE_ICON_SIZE = 16;

const RATING_BADGE: Record<
    RideHistoryRatingStatus,
    { label: string; variant: 'success' | 'warning' }
> = {
    rated: { label: 'Avaliada', variant: 'success' },
    pending: { label: 'Avaliação pendente', variant: 'warning' },
};

export interface RideHistoryCardProps {
    ride: RideHistoryEntry;
    onPress: (ride: RideHistoryEntry) => void;
}

export function RideHistoryCard({ ride, onPress }: RideHistoryCardProps) {
    const { colors } = useTheme();
    const route = formatRideRoute(ride.origin.label, ride.destination.label);
    const details = [
        formatDayMonth(rideHistoryDate(ride)),
        rideHistoryCounterpart(ride),
        formatCents(rideHistoryAmountCents(ride)),
    ]
        .filter(Boolean)
        .join(' · ');
    const ratingStatus = rideHistoryRatingStatus(ride);
    const ratingBadge = ratingStatus ? RATING_BADGE[ratingStatus] : null;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver comprovante: ${route}, ${details}${ratingBadge ? `, ${ratingBadge.label.toLowerCase()}` : ''}`}
            onPress={() => onPress(ride)}
            className="active:opacity-80"
        >
            <Card className="flex-row items-center gap-3 p-4">
                <View className="size-12 items-center justify-center rounded-full bg-success-soft">
                    <Check size={ICON_SIZE} color={colors.success} />
                </View>
                <View className="flex-1 gap-0.5">
                    <Text className="font-bold" numberOfLines={1}>
                        {route}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                        {details}
                    </Text>
                    {ratingBadge ? (
                        <Badge
                            label={ratingBadge.label}
                            variant={ratingBadge.variant}
                            className="mt-1"
                        />
                    ) : null}
                </View>
                <View className="flex-row items-center gap-1 rounded-full bg-secondary px-3 py-2">
                    <FileText size={BADGE_ICON_SIZE} color={colors['secondary-foreground']} />
                    <Text variant="label" className="text-secondary-foreground">
                        Ver
                    </Text>
                </View>
            </Card>
        </Pressable>
    );
}
