import { X } from 'lucide-react-native';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { RideDialog } from '@/components/rides/ride-dialog';
import { StarRating } from '@/components/rides/star-rating';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatFullDate } from '@/lib/calendar';
import { formatCents } from '@/lib/money';
import { toTimeInput } from '@/lib/ride-form';
import { rideHistoryDate, rideHistoryRateeName, rideHistoryRateLabel } from '@/lib/ride-history';
import { formatRideRoute } from '@/lib/ride-requests-api';
import type { RideHistoryEntry } from '@/lib/rides-api';

const CLOSE_ICON_SIZE = 22;
const RATING_STAR_SIZE = 18;
const BODY_MAX_HEIGHT_RATIO = 0.6;

export interface RideHistoryReceiptDialogProps {
    ride: RideHistoryEntry | null;
    viewerName: string;
    onClose: () => void;
    onRate?: (ride: RideHistoryEntry) => void;
}

function ReceiptRow({ label, value }: { label: string; value: string }) {
    return (
        <View className="flex-row items-start justify-between gap-4">
            <Text tone="muted">{label}</Text>
            <Text className="flex-1 text-right font-bold">{value}</Text>
        </View>
    );
}

function ReceiptTotal({ label, value }: { label: string; value: string }) {
    return (
        <View className="flex-row items-center justify-between gap-3 border-t border-border pt-3">
            <Text className="text-lg font-extrabold">{label}</Text>
            <Text tone="primary" className="text-lg font-extrabold">
                {value}
            </Text>
        </View>
    );
}

function PassengerReceipt({ ride, viewerName }: { ride: RideHistoryEntry; viewerName: string }) {
    return (
        <>
            <ReceiptRow label="Passageiro" value={viewerName} />
            <ReceiptRow label="Motorista" value={ride.driver.name} />
            <ReceiptRow
                label="Trajeto"
                value={formatRideRoute(ride.origin.label, ride.destination.label)}
            />
            <ReceiptRow label="Saída" value={toTimeInput(ride.departureAt)} />
            <ReceiptRow label="Tarifa fixa" value={formatCents(ride.price.fareCents)} />
            <ReceiptRow label="Taxa de serviço" value={formatCents(ride.price.feeCents)} />
            <ReceiptTotal label="Total pago" value={formatCents(ride.price.totalCents)} />
        </>
    );
}

function DriverReceipt({ ride }: { ride: RideHistoryEntry }) {
    const passengers = ride.passengers.map((passenger) => passenger.name);
    return (
        <>
            <ReceiptRow label="Motorista" value={ride.driver.name} />
            <ReceiptRow
                label={passengers.length === 1 ? 'Passageiro' : 'Passageiros'}
                value={passengers.length > 0 ? passengers.join(', ') : 'Nenhum'}
            />
            <ReceiptRow
                label="Trajeto"
                value={formatRideRoute(ride.origin.label, ride.destination.label)}
            />
            <ReceiptRow label="Saída" value={toTimeInput(ride.departureAt)} />
            <ReceiptRow label="Tarifa por passageiro" value={formatCents(ride.price.fareCents)} />
            <ReceiptTotal label="Total recebido" value={formatCents(ride.earnedCents ?? 0)} />
            <Text variant="caption" tone="muted">
                Soma dos pagamentos confirmados, já sem a taxa do PIX.
            </Text>
        </>
    );
}

function RatingLine({
    title,
    score,
    comment,
}: {
    title?: string;
    score: number;
    comment: string | null;
}) {
    return (
        <View className="gap-1">
            <View className="flex-row items-center justify-between gap-3">
                {title ? (
                    <Text className="flex-1 font-bold" numberOfLines={1}>
                        {title}
                    </Text>
                ) : null}
                <StarRating value={score} size={RATING_STAR_SIZE} label={`Nota ${score} de 5`} />
            </View>
            {comment ? <Text tone="muted">{comment}</Text> : null}
        </View>
    );
}

function ReceiptRatings({ ride }: { ride: RideHistoryEntry }) {
    const showRateeName = ride.role === 'driver';
    return (
        <View className="gap-4 rounded-2xl border border-border px-4 py-4">
            <View className="gap-2">
                <Text variant="label">
                    {ride.myRatings.length > 1 ? 'Suas avaliações' : 'Sua avaliação'}
                </Text>
                {ride.myRatings.length === 0 ? (
                    <Text tone="muted">Você ainda não avaliou esta corrida.</Text>
                ) : (
                    ride.myRatings.map((rating) => (
                        <RatingLine
                            key={rating.rateeId}
                            title={
                                showRateeName
                                    ? rideHistoryRateeName(ride, rating.rateeId)
                                    : undefined
                            }
                            score={rating.score}
                            comment={rating.comment}
                        />
                    ))
                )}
            </View>
            <View className="gap-2">
                <Text variant="label">
                    {ride.receivedRatings.length > 1
                        ? 'Avaliações recebidas'
                        : 'Avaliação recebida'}
                </Text>
                {ride.receivedRatings.length === 0 ? (
                    <Text tone="muted">Ninguém avaliou você nesta corrida ainda.</Text>
                ) : (
                    ride.receivedRatings.map((rating) => (
                        <RatingLine
                            key={rating.createdAt}
                            score={rating.score}
                            comment={rating.comment}
                        />
                    ))
                )}
            </View>
        </View>
    );
}

export function RideHistoryReceiptDialog({
    ride,
    viewerName,
    onClose,
    onRate,
}: RideHistoryReceiptDialogProps) {
    const { colors } = useTheme();
    const { height } = useWindowDimensions();

    return (
        <RideDialog visible={ride !== null} onClose={onClose}>
            {ride ? (
                <>
                    <View className="relative gap-1 px-8">
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Fechar comprovante"
                            onPress={onClose}
                            className="absolute -right-2 -top-2 size-11 items-center justify-center"
                        >
                            <X size={CLOSE_ICON_SIZE} color={colors['muted-foreground']} />
                        </Pressable>
                        <Text variant="subtitle" accessibilityRole="header" className="text-center">
                            Comprovante da carona
                        </Text>
                        <Text tone="muted" className="text-center">
                            Viagem em {formatFullDate(rideHistoryDate(ride))}.
                        </Text>
                    </View>
                    <ScrollView
                        style={{ maxHeight: height * BODY_MAX_HEIGHT_RATIO }}
                        contentContainerClassName="gap-4"
                        showsVerticalScrollIndicator={false}
                    >
                        <View className="gap-3 rounded-2xl border border-border bg-muted px-4 py-4">
                            {ride.role === 'driver' ? (
                                <DriverReceipt ride={ride} />
                            ) : (
                                <PassengerReceipt ride={ride} viewerName={viewerName} />
                            )}
                        </View>
                        <ReceiptRatings ride={ride} />
                    </ScrollView>
                    {onRate && ride.pendingRatingCount > 0 ? (
                        <Button label={rideHistoryRateLabel(ride)} onPress={() => onRate(ride)} />
                    ) : null}
                    <Button label="Fechar" variant="outline" onPress={onClose} />
                </>
            ) : null}
        </RideDialog>
    );
}
