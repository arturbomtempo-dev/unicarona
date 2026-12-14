import { Clock } from 'lucide-react-native';
import { View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatRideDate, toTimeInput } from '@/lib/ride-form';
import { canCancelRideRequest, formatRideRoute, type RideRequest } from '@/lib/ride-requests-api';

export interface HomePendingRequestCardProps {
    request: RideRequest;
    onCancel: (request: RideRequest) => void;
}

export function HomePendingRequestCard({ request, onCancel }: HomePendingRequestCardProps) {
    const { colors } = useTheme();
    const route = formatRideRoute(request.ride.origin.label, request.ride.destination.label);
    const schedule = `${formatRideDate(request.ride.departureAt)}, ${toTimeInput(request.ride.departureAt)}`;
    const cancellable = canCancelRideRequest(request);

    return (
        <Card className="gap-4">
            <View className="flex-row items-start gap-3">
                <View className="size-12 items-center justify-center rounded-full bg-warning-soft">
                    <Clock size={22} color={colors.warning} />
                </View>
                <View className="flex-1 gap-1">
                    <Badge variant="warning" label="Aguardando resposta do motorista" />
                    <Text className="font-bold" numberOfLines={2}>
                        {route}
                    </Text>
                    <Text tone="muted">{schedule}</Text>
                </View>
            </View>
            {cancellable ? (
                <Button
                    label="Cancelar solicitação"
                    variant="outline"
                    onPress={() => onCancel(request)}
                />
            ) : null}
        </Card>
    );
}
