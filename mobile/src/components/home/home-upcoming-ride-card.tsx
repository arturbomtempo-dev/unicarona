import { ChevronRight, Clock, Users } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { RouteDots } from '@/components/rides/route-dots';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatCents } from '@/lib/money';
import { formatRideDate, formatSeats, toTimeInput } from '@/lib/ride-form';
import type { Ride } from '@/lib/rides-api';

export interface HomeUpcomingRideCardProps {
    ride: Ride;
    driverName: string;
    driverAvatarUrl: string | null;
    onPress: (ride: Ride) => void;
}

export function HomeUpcomingRideCard({
    ride,
    driverName,
    driverAvatarUrl,
    onPress,
}: HomeUpcomingRideCardProps) {
    const { colors } = useTheme();
    const inProgress = ride.status === 'in_progress';
    const schedule = `${formatRideDate(ride.departureAt)}, ${toTimeInput(ride.departureAt)}`;

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Carona de ${ride.origin.label} para ${ride.destination.label}, ${schedule}`}
            onPress={() => onPress(ride)}
            className="active:opacity-80"
        >
            <Card className="gap-4">
                <View className="flex-row items-start gap-3">
                    <Avatar name={driverName} avatarUrl={driverAvatarUrl} size={48} />
                    <View className="flex-1 gap-0.5">
                        <Text className="font-bold" numberOfLines={1}>
                            {driverName}
                        </Text>
                        <Text variant="caption" tone="muted" numberOfLines={2}>
                            {ride.vehicle.model} · {ride.vehicle.plate}
                        </Text>
                    </View>
                    <Badge
                        variant={inProgress ? 'live' : 'warning'}
                        label={inProgress ? 'Em andamento' : 'Aguardando início'}
                    />
                </View>

                <View className="flex-row gap-3">
                    <View className="items-center pt-1.5">
                        <View className="size-3 rounded-full bg-primary" />
                        <RouteDots className="w-3" />
                        <View className="size-3 rounded-full bg-success" />
                    </View>
                    <View className="flex-1 gap-3">
                        <View className="gap-0.5">
                            <Text variant="caption" tone="muted">
                                Origem
                            </Text>
                            <Text className="font-bold" numberOfLines={2}>
                                {ride.origin.label}
                            </Text>
                        </View>
                        <View className="gap-0.5">
                            <Text variant="caption" tone="muted">
                                Destino
                            </Text>
                            <Text className="font-bold" numberOfLines={2}>
                                {ride.destination.label}
                            </Text>
                        </View>
                    </View>
                </View>

                <View className="flex-row items-center gap-3 border-t border-border pt-3">
                    <View className="flex-1 flex-row flex-wrap items-center gap-x-4 gap-y-1">
                        <View className="flex-row items-center gap-1.5">
                            <Clock size={16} color={colors['muted-foreground']} />
                            <Text variant="caption" tone="muted">
                                {schedule}
                            </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                            <Users size={16} color={colors['muted-foreground']} />
                            <Text variant="caption" tone="muted">
                                {formatSeats(ride.seats)}
                            </Text>
                        </View>
                    </View>
                    <Text variant="subtitle">{formatCents(ride.price.totalCents)}</Text>
                    <ChevronRight size={20} color={colors['muted-foreground']} />
                </View>
            </Card>
        </Pressable>
    );
}
