import { router } from 'expo-router';
import { Inbox } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { IncomingRideRequestCard } from '@/components/rides/incoming-ride-request-card';
import { PendingRatingsCallout } from '@/components/rides/pending-ratings-callout';
import { PendingRatingCard } from '@/components/rides/pending-rating-card';
import { RejectRideRequestDialog } from '@/components/rides/reject-ride-request-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useTheme } from '@/hooks/use-theme';
import { useRideRequestRefresh } from '@/hooks/use-ride-request-refresh';
import { api, getErrorMessage } from '@/lib/api';
import { passengerProfileHref } from '@/lib/public-profile';
import {
    driverPendingRatings,
    fetchPendingRatings,
    ratingHref,
    type PendingRating,
} from '@/lib/ratings-api';
import {
    approveRideRequest,
    fetchIncomingRideRequests,
    rejectRideRequest,
    type RideRequest,
} from '@/lib/ride-requests-api';

type ListState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; requests: RideRequest[] };

export default function RequestsScreen() {
    const { colors } = useTheme();
    const [list, setList] = useState<ListState>({ phase: 'loading' });
    const [busyId, setBusyId] = useState<string | null>(null);
    const [rejecting, setRejecting] = useState<RideRequest | null>(null);
    const [pendingRatings, setPendingRatings] = useState<PendingRating[]>([]);
    const scrollRef = useRef<ScrollView>(null);
    const pendingRatingsY = useRef(0);
    const busyRef = useRef(false);
    const latestLoad = useRef(0);

    const load = useCallback(() => {
        const loadId = ++latestLoad.current;
        setList({ phase: 'loading' });
        fetchPendingRatings(api)
            .then((pending) => {
                if (loadId === latestLoad.current) setPendingRatings(driverPendingRatings(pending));
            })
            .catch(() => undefined);
        fetchIncomingRideRequests(api)
            .then((requests) => {
                if (loadId === latestLoad.current) setList({ phase: 'done', requests });
            })
            .catch((cause: unknown) => {
                if (loadId === latestLoad.current) {
                    setList({ phase: 'error', message: getErrorMessage(cause) });
                }
            });
    }, []);

    useRideRequestRefresh('/solicitacoes', load);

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

    async function approve(request: RideRequest) {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusyId(request.id);
        try {
            replace(await approveRideRequest(api, request.id));
            toast.success('Vaga aprovada.');
        } catch (cause) {
            toast.error('Não foi possível aprovar.', {
                description: getErrorMessage(cause),
            });
        } finally {
            busyRef.current = false;
            setBusyId(null);
        }
    }

    function askReject(request: RideRequest) {
        if (busyRef.current) return;
        setRejecting(request);
    }

    async function confirmReject() {
        if (!rejecting || busyRef.current) return;
        const request = rejecting;
        busyRef.current = true;
        setBusyId(request.id);
        try {
            replace(await rejectRideRequest(api, request.id));
            setRejecting(null);
            toast.success('Solicitação recusada.');
        } catch (cause) {
            toast.error('Não foi possível recusar.', {
                description: getErrorMessage(cause),
            });
        } finally {
            busyRef.current = false;
            setBusyId(null);
        }
    }

    function reviewPendingRatings() {
        const [only] = pendingRatings;
        if (pendingRatings.length === 1 && only) {
            router.push(ratingHref(only.rideId));
            return;
        }
        scrollRef.current?.scrollTo({ y: pendingRatingsY.current, animated: true });
    }

    function openPassenger(request: RideRequest) {
        router.push(
            passengerProfileHref({
                ...request.passenger,
                rating: null,
                ridesCount: 0,
            })
        );
    }

    return (
        <Screen
            title="Central de solicitações"
            description="Conheça cada estudante antes de confirmar a vaga."
            scrollRef={scrollRef}
        >
            {pendingRatings.length > 0 ? (
                <PendingRatingsCallout
                    count={pendingRatings.length}
                    onPress={reviewPendingRatings}
                />
            ) : null}

            {list.phase === 'loading' ? (
                <ActivityIndicator accessibilityLabel="Carregando pedidos" color={colors.primary} />
            ) : list.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar os pedidos</Text>
                    <Text tone="muted">{list.message}</Text>
                    <Button label="Tentar novamente" variant="outline" onPress={load} />
                </Card>
            ) : list.requests.length === 0 ? (
                <Card className="flex-row items-start gap-3">
                    <Inbox size={24} color={colors['muted-foreground']} />
                    <View className="flex-1 gap-1">
                        <Text className="font-bold">Nenhum pedido por enquanto</Text>
                        <Text tone="muted">
                            Quando alguém pedir vaga nas suas caronas, o pedido aparece aqui para
                            você aprovar ou recusar.
                        </Text>
                    </View>
                </Card>
            ) : (
                list.requests.map((request) => (
                    <IncomingRideRequestCard
                        key={request.id}
                        request={request}
                        busy={busyId === request.id}
                        disabled={busyId !== null}
                        onPassengerPress={openPassenger}
                        onApprove={approve}
                        onReject={askReject}
                    />
                ))
            )}

            {pendingRatings.length > 0 ? (
                <View
                    className="gap-3"
                    onLayout={(event) => {
                        pendingRatingsY.current = event.nativeEvent.layout.y;
                    }}
                >
                    <Text variant="subtitle" accessibilityRole="header">
                        Avaliações pendentes
                    </Text>
                    {pendingRatings.map((pending) => (
                        <PendingRatingCard
                            key={pending.rideId}
                            pending={pending}
                            onRate={(item) => router.push(ratingHref(item.rideId))}
                        />
                    ))}
                </View>
            ) : null}

            <RejectRideRequestDialog
                visible={rejecting !== null}
                onClose={() => setRejecting(null)}
                onConfirm={confirmReject}
            />
        </Screen>
    );
}
