import { ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { toTimeInput } from '@/lib/ride-form';
import { formatRideRoute, type RideRequest } from '@/lib/ride-requests-api';

export interface IncomingRideRequestCardProps {
    request: RideRequest;
    busy?: boolean;
    disabled?: boolean;
    onPassengerPress: (request: RideRequest) => void;
    onApprove: (request: RideRequest) => void;
    onReject: (request: RideRequest) => void;
}

export function IncomingRideRequestCard({
    request,
    busy,
    disabled,
    onPassengerPress,
    onApprove,
    onReject,
}: IncomingRideRequestCardProps) {
    const { colors } = useTheme();
    const pending = request.status === 'pending';
    const route = formatRideRoute(request.ride.origin.label, request.ride.destination.label);
    const time = toTimeInput(request.ride.departureAt);

    return (
        <Card>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ver perfil de ${request.passenger.name}`}
                onPress={() => onPassengerPress(request)}
                className="flex-row items-center gap-3 active:opacity-80"
            >
                <Avatar
                    name={request.passenger.name}
                    avatarUrl={request.passenger.avatarUrl}
                    size={48}
                />
                <View className="flex-1 gap-0.5">
                    <Text className="font-bold" numberOfLines={1}>
                        {request.passenger.name}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                        {request.passenger.university}
                    </Text>
                </View>
                <ChevronRight size={20} color={colors['muted-foreground']} />
            </Pressable>

            <View className="gap-1 rounded-2xl bg-muted px-4 py-3">
                <Text className="font-extrabold">{time}</Text>
                <Text variant="caption" tone="muted" numberOfLines={2}>
                    {route}
                </Text>
            </View>

            <StatusBadge status={request.status} />

            {pending ? (
                <View className="flex-row flex-wrap gap-3">
                    <Button
                        label="Recusar"
                        variant="outline"
                        disabled={busy || disabled}
                        className="flex-1"
                        onPress={() => onReject(request)}
                    />
                    <Button
                        label="Aprovar vaga"
                        loading={busy}
                        disabled={disabled}
                        className="flex-1"
                        onPress={() => onApprove(request)}
                    />
                </View>
            ) : null}
        </Card>
    );
}
