import { View } from 'react-native';

import { StarRating } from '@/components/rides/star-rating';

import { Avatar } from '@/components/ui/avatar';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { canPayRideRequest, requestStatusKey } from '@/lib/payments-api';
import { formatRideDate, toTimeInput } from '@/lib/ride-form';
import { canRateRideRequest, type Rating } from '@/lib/ratings-api';
import {
    canCancelRideRequest,
    formatRideRoute,
    NO_SHOW_NOTICE,
    wasCancelledForNoShow,
    type RideRequest,
} from '@/lib/ride-requests-api';
import { canTrackRideRequest } from '@/lib/tracking-api';

export interface MyRideRequestCardProps {
    request: RideRequest;
    now?: number;
    onCancel: (request: RideRequest) => void;
    onPay: (request: RideRequest) => void;
    onTrack?: (request: RideRequest) => void;
    onRate?: (request: RideRequest) => void;
    rating?: Rating | null;
}

export function MyRideRequestCard({
    request,
    now,
    onCancel,
    onPay,
    onTrack,
    onRate,
    rating,
}: MyRideRequestCardProps) {
    const payable = canPayRideRequest(request);
    const trackable = !!onTrack && canTrackRideRequest(request, now);
    const rateable = !!onRate && !rating && canRateRideRequest(request);
    const cancellable = canCancelRideRequest(request);
    const route = formatRideRoute(request.ride.origin.label, request.ride.destination.label);
    const schedule = `${formatRideDate(request.ride.departureAt)}, ${toTimeInput(request.ride.departureAt)}`;

    return (
        <Card>
            <View className="flex-row items-start gap-3">
                <Avatar
                    name={request.ride.driver.name}
                    avatarUrl={request.ride.driver.avatarUrl}
                    size={48}
                />
                <View className="flex-1 gap-0.5">
                    <Text className="font-bold" numberOfLines={1}>
                        {request.ride.driver.name}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                        {request.ride.driver.university}
                    </Text>
                </View>
                {rating ? (
                    <Badge label="Avaliada" variant="success" />
                ) : (
                    <StatusBadge status={requestStatusKey(request)} />
                )}
            </View>

            <View className="gap-1">
                <Text className="font-bold" numberOfLines={2}>
                    {route}
                </Text>
                <Text tone="muted">{schedule}</Text>
            </View>

            {rating ? (
                <View className="gap-1">
                    <Text variant="caption" tone="muted">
                        Sua avaliação
                    </Text>
                    <View className="flex-row items-center gap-2">
                        <StarRating
                            value={rating.score}
                            label={`Sua nota: ${rating.score}`}
                            size={20}
                        />
                    </View>
                    {rating.comment ? <Text>{rating.comment}</Text> : null}
                </View>
            ) : null}

            {wasCancelledForNoShow(request) ? <Text tone="danger">{NO_SHOW_NOTICE}</Text> : null}

            {trackable ? (
                <Button label="Acompanhar motorista" onPress={() => onTrack(request)} />
            ) : null}

            {rateable ? <Button label="Avaliar motorista" onPress={() => onRate(request)} /> : null}

            {payable ? <Button label="Pagar com PIX" onPress={() => onPay(request)} /> : null}

            {cancellable ? (
                <Button label="Cancelar" variant="destructive" onPress={() => onCancel(request)} />
            ) : null}
        </Card>
    );
}
