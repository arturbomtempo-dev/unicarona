import { Car } from 'lucide-react-native';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { CancelRideRequestDialog } from '@/components/rides/cancel-ride-request-dialog';
import { MyRideRequestCard } from '@/components/rides/my-ride-request-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useTheme } from '@/hooks/use-theme';
import { useRideRequestRefresh } from '@/hooks/use-ride-request-refresh';
import { api, getErrorMessage } from '@/lib/api';
import { paymentHref } from '@/lib/payments-api';
import { fetchGivenRatings, givenRatingFor, ratingHref, type Rating } from '@/lib/ratings-api';
import { trackingHref } from '@/lib/tracking-api';
import { cancelRideRequest, fetchMyRideRequests, type RideRequest } from '@/lib/ride-requests-api';

type ListState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; requests: RideRequest[] };

export default function TripsScreen() {
    const { colors } = useTheme();
    const [list, setList] = useState<ListState>({ phase: 'loading' });
    const [cancelling, setCancelling] = useState<RideRequest | null>(null);
    const [givenRatings, setGivenRatings] = useState<Rating[]>([]);
    const latestLoad = useRef(0);

    const load = useCallback(() => {
        const loadId = ++latestLoad.current;
        setList({ phase: 'loading' });
        fetchGivenRatings(api)
            .then((given) => {
                if (loadId === latestLoad.current) setGivenRatings(given);
            })
            .catch(() => undefined);
        fetchMyRideRequests(api)
            .then((requests) => {
                if (loadId === latestLoad.current) setList({ phase: 'done', requests });
            })
            .catch((cause: unknown) => {
                if (loadId === latestLoad.current) {
                    setList({ phase: 'error', message: getErrorMessage(cause) });
                }
            });
    }, []);

    useRideRequestRefresh('/corrida', load);

    function replace(updated: RideRequest) {
        setList((current) =>
            current.phase === 'done'
                ? {
                      phase: 'done',
                      requests: current.requests.map((item) =>
                          item.id === updated.id ? updated : item
                      ),
                  }
                : current
        );
    }

    async function confirmCancel() {
        if (!cancelling) return;
        const request = cancelling;
        try {
            replace(await cancelRideRequest(api, request.id));
            setCancelling(null);
            toast.success('Solicitação cancelada.');
        } catch (cause) {
            toast.error('Não foi possível cancelar.', {
                description: getErrorMessage(cause),
            });
        }
    }

    return (
        <Screen
            title="Viagens"
            description="Acompanhe seus pedidos de vaga e a resposta do motorista."
        >
            {list.phase === 'loading' ? (
                <ActivityIndicator
                    accessibilityLabel="Carregando solicitações"
                    color={colors.primary}
                />
            ) : list.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar suas solicitações</Text>
                    <Text tone="muted">{list.message}</Text>
                    <Button label="Tentar novamente" variant="outline" onPress={load} />
                </Card>
            ) : list.requests.length === 0 ? (
                <Card className="flex-row items-start gap-3">
                    <Car size={24} color={colors['muted-foreground']} />
                    <View className="flex-1 gap-1">
                        <Text className="font-bold">Nenhuma solicitação ainda</Text>
                        <Text tone="muted">
                            Busque uma carona e peça uma vaga. Seus pedidos e as respostas do
                            motorista ficam aqui.
                        </Text>
                    </View>
                </Card>
            ) : (
                list.requests.map((request) => (
                    <MyRideRequestCard
                        key={request.id}
                        request={request}
                        onCancel={setCancelling}
                        onPay={(item) => router.push(paymentHref(item.id))}
                        onTrack={(item) => router.push(trackingHref(item.rideId))}
                        onRate={(item) => router.push(ratingHref(item.rideId))}
                        rating={givenRatingFor(
                            givenRatings,
                            request.rideId,
                            request.ride.driver.id
                        )}
                    />
                ))
            )}

            <CancelRideRequestDialog
                request={cancelling}
                onClose={() => setCancelling(null)}
                onConfirm={confirmCancel}
            />
        </Screen>
    );
}
