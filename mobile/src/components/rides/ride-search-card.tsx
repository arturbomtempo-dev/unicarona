import { Clock, Users } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { RouteDots } from '@/components/rides/route-dots';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { formatCents } from '@/lib/money';
import { formatAvailableSeats, toTimeInput } from '@/lib/ride-form';
import type { MyRequestStatus, RideSearchResult } from '@/lib/rides-api';

export interface RideSearchCardProps {
    ride: RideSearchResult;
    onPress: (ride: RideSearchResult) => void;
    onDriverPress?: (ride: RideSearchResult) => void;
}

const REQUEST_BADGE: Record<MyRequestStatus, { label: string; variant: 'warning' | 'success' }> = {
    pending: { label: 'Pedido enviado', variant: 'warning' },
    approved: { label: 'Vaga aprovada', variant: 'success' },
};

function RouteStop({
    kind,
    label,
    dotClassName,
    leadsToNext,
}: {
    kind: string;
    label: string;
    dotClassName: string;
    leadsToNext?: boolean;
}) {
    return (
        <View className="flex-row gap-3">
            <View className="w-3 items-center pt-1">
                <View className={cn('size-3 rounded-full', dotClassName)} />
                {leadsToNext ? <RouteDots className="flex-1 justify-evenly" /> : null}
            </View>
            <View className={cn('flex-1 gap-0.5', leadsToNext && 'pb-3')}>
                <Text variant="caption" tone="muted">
                    {kind}
                </Text>
                <Text className="font-bold" numberOfLines={2}>
                    {label}
                </Text>
            </View>
        </View>
    );
}

export function RideSearchCard({ ride, onPress, onDriverPress }: RideSearchCardProps) {
    const { colors } = useTheme();
    const time = toTimeInput(ride.departureAt);
    const seats = formatAvailableSeats(ride.seats);
    const total = formatCents(ride.price.totalCents);
    const requested = ride.myRequestStatus ? REQUEST_BADGE[ride.myRequestStatus] : null;
    const rideSummary =
        `${ride.driver.name}, de ${ride.origin.label} até ${ride.destination.label}, ` +
        `às ${time}, ${seats}, ${total}`;

    return (
        <Pressable accessible={false} onPress={() => onPress(ride)} className="active:opacity-80">
            <Card>
                <View className="flex-row items-start gap-3">
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Ver perfil de ${ride.driver.name}`}
                        onPress={() => onDriverPress?.(ride)}
                        className="flex-1 flex-row items-start gap-3 active:opacity-80"
                    >
                        <Avatar
                            name={ride.driver.name}
                            avatarUrl={ride.driver.avatarUrl}
                            size={48}
                        />
                        <View className="flex-1 gap-0.5">
                            <Text className="font-bold" numberOfLines={1}>
                                {ride.driver.name}
                            </Text>
                            <Text variant="caption" tone="muted" numberOfLines={2}>
                                {ride.vehicle.model}
                            </Text>
                        </View>
                    </Pressable>
                    <Badge
                        variant={requested?.variant ?? 'success'}
                        label={requested?.label ?? 'Aceitando pedidos'}
                    />
                </View>

                <View>
                    <RouteStop
                        kind="Origem"
                        label={ride.origin.label}
                        dotClassName="bg-primary"
                        leadsToNext
                    />
                    <RouteStop
                        kind="Destino"
                        label={ride.destination.label}
                        dotClassName="bg-success"
                    />
                </View>

                <View className="flex-row items-center gap-4 border-t border-border pt-4">
                    <View className="flex-row items-center gap-1.5">
                        <Clock size={16} color={colors['muted-foreground']} />
                        <Text variant="caption" tone="muted">
                            {time}
                        </Text>
                    </View>
                    <View className="flex-1 flex-row items-center gap-1.5">
                        <Users size={16} color={colors['muted-foreground']} />
                        <Text variant="caption" tone="muted" numberOfLines={1}>
                            {seats}
                        </Text>
                    </View>
                    <Text className="font-extrabold">{total}</Text>
                </View>

                {requested ? (
                    <Button
                        label="Acompanhar em Viagens"
                        variant="outline"
                        accessibilityLabel={`${requested.label} para a carona de ${rideSummary}. Acompanhar em Viagens`}
                        onPress={() => onPress(ride)}
                    />
                ) : (
                    <Button
                        label="Solicitar carona"
                        accessibilityLabel={`Solicitar carona de ${rideSummary}`}
                        onPress={() => onPress(ride)}
                    />
                )}
            </Card>
        </Pressable>
    );
}
