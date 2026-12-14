import { router, useFocusEffect } from 'expo-router';
import { CarFront, MapPinned, Search } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { HomeDriverMetrics } from '@/components/home/home-driver-metrics';
import { HomeHeader } from '@/components/home/home-header';
import { HomePendingRequestCard } from '@/components/home/home-pending-request-card';
import { HomeQuickAccess } from '@/components/home/home-quick-access';
import { HomeUpcomingRideCard } from '@/components/home/home-upcoming-ride-card';
import { CancelRideRequestDialog } from '@/components/rides/cancel-ride-request-dialog';
import { MyRideRequestCard } from '@/components/rides/my-ride-request-card';
import { RequestRideDialog } from '@/components/rides/request-ride-dialog';
import { RideSearchCard } from '@/components/rides/ride-search-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { HeroCard } from '@/components/ui/hero-card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useMetrics, type MetricsState } from '@/hooks/use-metrics';
import { useMode } from '@/hooks/use-mode';
import { useRideRequestRefresh } from '@/hooks/use-ride-request-refresh';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import {
    countPendingIncoming,
    formatDepartureHeadline,
    mergeSuggestions,
    pendingIncomingLabel,
    pickApprovedPassengerRequest,
    pickDriverRideInProgress,
    pickLivePassengerRequest,
    pickNextDriverRide,
    pickPendingPassengerRequest,
    recentRoutes,
    suggestionSearches,
    upcomingDriverRides,
} from '@/lib/home-screen-data';
import { paymentHref } from '@/lib/payments-api';
import { driverProfileHref } from '@/lib/public-profile';
import {
    cancelRideRequest,
    createRideRequest,
    fetchIncomingRideRequests,
    fetchMyRideRequests,
    formatRideRoute,
    type RideRequest,
} from '@/lib/ride-requests-api';
import { fetchMyRides, searchRides, type Ride, type RideSearchResult } from '@/lib/rides-api';
import { METRICS_ROUTE, OFFER_RIDE_ROUTE, RIDE_REQUESTS_ROUTE, SEARCH_ROUTE } from '@/lib/routes';
import { trackingHref } from '@/lib/tracking-api';

const HOME_RIDE_LIMIT = 3;
const CLOCK_TICK_MS = 30_000;

type LoadState<T> =
    { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'done'; data: T };

interface PassengerHomeData {
    requests: RideRequest[];
    suggestedRides: RideSearchResult[];
}

interface DriverHomeData {
    incoming: RideRequest[];
    rides: Ride[];
}

const keepWhileReloading = <T,>(current: LoadState<T>): LoadState<T> =>
    current.phase === 'done' ? current : { phase: 'loading' };

async function loadPassengerHome(): Promise<PassengerHomeData> {
    const requests = await fetchMyRideRequests(api);
    const results = await Promise.all(
        suggestionSearches(requests).map((input) => searchRides(api, input))
    );
    return { requests, suggestedRides: mergeSuggestions(results) };
}

async function loadDriverHome(): Promise<DriverHomeData> {
    const [incoming, rides] = await Promise.all([
        fetchIncomingRideRequests(api),
        fetchMyRides(api),
    ]);
    return { incoming, rides };
}

export default function HomeScreen() {
    const { mode } = useMode();
    const { user } = useSession();
    const isPassenger = mode === 'passenger';
    const firstName = user?.name?.split(' ')[0] ?? '';
    const { state: metricsState, refresh: refreshMetrics } = useMetrics(!isPassenger, {
        refreshOnFocus: false,
    });

    const [passenger, setPassenger] = useState<LoadState<PassengerHomeData>>({ phase: 'loading' });
    const [driver, setDriver] = useState<LoadState<DriverHomeData>>({ phase: 'loading' });
    const [cancelling, setCancelling] = useState<RideRequest | null>(null);
    const [selectedRide, setSelectedRide] = useState<RideSearchResult | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const latestLoad = useRef(0);

    const loadPassenger = useCallback(() => {
        const loadId = ++latestLoad.current;
        setPassenger(keepWhileReloading);
        loadPassengerHome()
            .then((data) => {
                if (loadId === latestLoad.current) setPassenger({ phase: 'done', data });
            })
            .catch((cause: unknown) => {
                if (loadId === latestLoad.current) {
                    setPassenger({ phase: 'error', message: getErrorMessage(cause) });
                }
            });
    }, []);

    const loadDriver = useCallback(() => {
        const loadId = ++latestLoad.current;
        setDriver(keepWhileReloading);
        loadDriverHome()
            .then((data) => {
                if (loadId === latestLoad.current) setDriver({ phase: 'done', data });
            })
            .catch((cause: unknown) => {
                if (loadId === latestLoad.current) {
                    setDriver({ phase: 'error', message: getErrorMessage(cause) });
                }
            });
    }, []);

    const refresh = useCallback(() => {
        setNow(Date.now());
        if (isPassenger) loadPassenger();
        else {
            loadDriver();
            void refreshMetrics();
        }
    }, [isPassenger, loadDriver, loadPassenger, refreshMetrics]);

    useRideRequestRefresh('/inicio', refresh);

    useFocusEffect(
        useCallback(() => {
            const clock = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
            return () => clearInterval(clock);
        }, [])
    );

    function replacePassengerRequest(updated: RideRequest) {
        setPassenger((current) =>
            current.phase === 'done'
                ? {
                      phase: 'done',
                      data: {
                          ...current.data,
                          requests: current.data.requests.map((item) =>
                              item.id === updated.id ? updated : item
                          ),
                      },
                  }
                : current
        );
    }

    async function confirmCancel() {
        if (!cancelling) return;
        try {
            replacePassengerRequest(await cancelRideRequest(api, cancelling.id));
            setCancelling(null);
            toast.success('Solicitação cancelada.');
        } catch (cause) {
            toast.error('Não foi possível cancelar.', { description: getErrorMessage(cause) });
        }
    }

    function openDriverProfile(ride: RideSearchResult) {
        setSelectedRide(null);
        router.push(driverProfileHref({ ...ride.driver, rating: null, ridesCount: 0 }));
    }

    async function confirmRideRequest(ride: RideSearchResult) {
        try {
            await createRideRequest(api, ride.id);
            setSelectedRide(null);
            loadPassenger();
            toast.success('Pedido enviado.', { description: 'Aguarde a resposta do motorista.' });
        } catch (cause) {
            toast.error('Não foi possível enviar o pedido.', {
                description: getErrorMessage(cause),
            });
        }
    }

    return (
        <Screen
            title="Início"
            header={
                <HomeHeader
                    greeting={firstName ? `Olá, ${firstName}!` : 'Olá!'}
                    subtitle={isPassenger ? 'Para onde vamos hoje?' : 'Pronto para dirigir?'}
                    userName={user?.name ?? ''}
                    avatarUrl={user?.avatarUrl ?? null}
                />
            }
        >
            {isPassenger ? (
                <PassengerHomeBody
                    state={passenger}
                    now={now}
                    onRetry={loadPassenger}
                    onCancel={setCancelling}
                    onOpenRide={setSelectedRide}
                    onDriverPress={openDriverProfile}
                />
            ) : (
                <DriverHomeBody
                    state={driver}
                    driverName={user?.name ?? ''}
                    driverAvatarUrl={user?.avatarUrl ?? null}
                    onRetry={loadDriver}
                    metricsState={metricsState}
                    onRetryMetrics={() => void refreshMetrics()}
                />
            )}

            <CancelRideRequestDialog
                request={cancelling}
                onClose={() => setCancelling(null)}
                onConfirm={confirmCancel}
            />
            <RequestRideDialog
                ride={selectedRide}
                onClose={() => setSelectedRide(null)}
                onConfirm={confirmRideRequest}
                onDriverPress={openDriverProfile}
            />
        </Screen>
    );
}

function HomeLoading() {
    const { colors } = useTheme();
    return <ActivityIndicator accessibilityLabel="Carregando início" color={colors.primary} />;
}

function HomeError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <Card className="gap-3">
            <Text className="font-bold">Não foi possível carregar o início</Text>
            <Text tone="muted">{message}</Text>
            <Button label="Tentar novamente" variant="outline" onPress={onRetry} />
        </Card>
    );
}

function HomeNotice({ title, description }: { title: string; description: string }) {
    const { colors } = useTheme();
    return (
        <Card className="flex-row items-start gap-3">
            <MapPinned size={24} color={colors['muted-foreground']} />
            <View className="flex-1 gap-1">
                <Text className="font-bold">{title}</Text>
                <Text tone="muted">{description}</Text>
            </View>
        </Card>
    );
}

function PassengerHero({ live }: { live: RideRequest | null }) {
    if (!live) {
        return (
            <HeroCard icon={Search}>
                <View className="gap-3">
                    <Text className="text-xl text-primary-foreground font-extrabold">
                        Encontre sua próxima carona
                    </Text>
                    <Text className="text-primary-foreground/90">
                        Busque rotas perto de você e peça uma vaga em segundos.
                    </Text>
                    <Button
                        label="Buscar caronas"
                        variant="secondary"
                        onPress={() => router.navigate(SEARCH_ROUTE)}
                    />
                </View>
            </HeroCard>
        );
    }

    const inProgress = live.ride.status === 'in_progress';
    return (
        <HeroCard icon={CarFront}>
            <View className="gap-3">
                <Badge variant="live" label={inProgress ? 'Em andamento' : 'Motorista a caminho'} />
                <Text className="text-xl text-primary-foreground font-extrabold">
                    {inProgress ? 'A caminho do destino' : 'Seu motorista está a caminho'}
                </Text>
                <Text className="text-primary-foreground/90">
                    {formatRideRoute(live.ride.origin.label, live.ride.destination.label)}
                </Text>
                <Text className="text-primary-foreground/80">
                    {formatDepartureHeadline(live.ride.departureAt)}
                </Text>
                <Button
                    label="Acompanhar ao vivo"
                    variant="secondary"
                    onPress={() => router.push(trackingHref(live.rideId))}
                />
            </View>
        </HeroCard>
    );
}

function PassengerHomeBody({
    state,
    now,
    onRetry,
    onCancel,
    onOpenRide,
    onDriverPress,
}: {
    state: LoadState<PassengerHomeData>;
    now: number;
    onRetry: () => void;
    onCancel: (request: RideRequest) => void;
    onOpenRide: (ride: RideSearchResult) => void;
    onDriverPress: (ride: RideSearchResult) => void;
}) {
    if (state.phase === 'loading') return <HomeLoading />;
    if (state.phase === 'error') return <HomeError message={state.message} onRetry={onRetry} />;

    const { requests, suggestedRides } = state.data;
    const live = pickLivePassengerRequest(requests, now);
    const approved = live ? null : pickApprovedPassengerRequest(requests);
    const pending = pickPendingPassengerRequest(requests);
    const hasRoutes = recentRoutes(requests).length > 0;

    return (
        <>
            {approved ? (
                <View className="gap-3">
                    <Text variant="subtitle" accessibilityRole="header">
                        Sua próxima carona
                    </Text>
                    <MyRideRequestCard
                        request={approved}
                        now={now}
                        onCancel={onCancel}
                        onPay={(item) => router.push(paymentHref(item.id))}
                        onTrack={(item) => router.push(trackingHref(item.rideId))}
                    />
                </View>
            ) : (
                <PassengerHero live={live} />
            )}

            {pending ? <HomePendingRequestCard request={pending} onCancel={onCancel} /> : null}

            <HomeQuickAccess />

            <View className="gap-3">
                <Text variant="subtitle" accessibilityRole="header">
                    Rotas escolhidas para você
                </Text>
                {!hasRoutes ? (
                    <HomeNotice
                        title="Suas rotas aparecem aqui"
                        description="Peça sua primeira vaga na aba Buscar. Depois, as caronas nos trajetos que você usa aparecem nesta lista."
                    />
                ) : suggestedRides.length === 0 ? (
                    <HomeNotice
                        title="Nenhuma carona nova nas suas rotas"
                        description="Não encontramos outras caronas hoje ou amanhã nos trajetos que você costuma fazer. As que você já pediu ficam na aba Viagens. Tente a aba Buscar com outro endereço ou outro dia."
                    />
                ) : (
                    suggestedRides.map((ride) => (
                        <RideSearchCard
                            key={ride.id}
                            ride={ride}
                            onPress={onOpenRide}
                            onDriverPress={onDriverPress}
                        />
                    ))
                )}
            </View>
        </>
    );
}

function DriverHero({ incoming, rides }: DriverHomeData) {
    const inProgress = pickDriverRideInProgress(rides);
    const nextRide = pickNextDriverRide(rides);

    if (inProgress) {
        return (
            <HeroCard icon={CarFront} size="wide">
                <View className="gap-3">
                    <Badge variant="live" label="Em andamento" />
                    <Text className="text-xl text-primary-foreground font-extrabold">
                        Corrida em andamento
                    </Text>
                    <Text className="text-primary-foreground/90">
                        {formatRideRoute(inProgress.origin.label, inProgress.destination.label)}
                    </Text>
                    <Button
                        label="Abrir trajeto"
                        variant="secondary"
                        onPress={() => router.push(trackingHref(inProgress.id))}
                    />
                </View>
            </HeroCard>
        );
    }

    if (nextRide) {
        const pendingCount = countPendingIncoming(incoming);
        return (
            <HeroCard icon={CarFront} size="wide">
                <View className="gap-3">
                    <Badge variant="live" label={pendingIncomingLabel(pendingCount)} />
                    <Text className="text-xl text-primary-foreground font-extrabold">
                        {pendingCount > 0
                            ? 'Sua próxima saída está quase completa'
                            : 'Sua próxima saída está publicada'}
                    </Text>
                    <Text className="text-primary-foreground/90">
                        {formatRideRoute(nextRide.origin.label, nextRide.destination.label)}
                    </Text>
                    <Text className="text-primary-foreground/80">
                        {formatDepartureHeadline(nextRide.departureAt)}
                    </Text>
                    <Button
                        label="Ver solicitações"
                        variant="secondary"
                        onPress={() => router.navigate(RIDE_REQUESTS_ROUTE)}
                    />
                </View>
            </HeroCard>
        );
    }

    return (
        <HeroCard icon={CarFront} size="wide">
            <View className="gap-3">
                <Text className="text-xl text-primary-foreground font-extrabold">
                    Nenhuma saída publicada
                </Text>
                <Text className="text-primary-foreground/90">
                    Publique um horário e receba pedidos de passageiros da sua rota.
                </Text>
                <Button
                    label="Oferecer carona"
                    variant="secondary"
                    onPress={() => router.navigate(OFFER_RIDE_ROUTE)}
                />
            </View>
        </HeroCard>
    );
}

function openDriverRide(ride: Ride) {
    if (ride.status === 'in_progress') router.push(trackingHref(ride.id));
    else router.navigate(OFFER_RIDE_ROUTE);
}

function DriverHomeBody({
    state,
    driverName,
    driverAvatarUrl,
    onRetry,
    metricsState,
    onRetryMetrics,
}: {
    state: LoadState<DriverHomeData>;
    driverName: string;
    driverAvatarUrl: string | null;
    onRetry: () => void;
    metricsState: MetricsState;
    onRetryMetrics: () => void;
}) {
    if (state.phase === 'loading') return <HomeLoading />;
    if (state.phase === 'error') return <HomeError message={state.message} onRetry={onRetry} />;

    const { incoming, rides } = state.data;
    const upcoming = upcomingDriverRides(rides).slice(0, HOME_RIDE_LIMIT);

    return (
        <>
            <DriverHero incoming={incoming} rides={rides} />

            {metricsState.phase === 'done' ? (
                <HomeDriverMetrics
                    monthlyEarningsCents={metricsState.data.driver.monthlyEarningsCents}
                    passengersTransported={metricsState.data.driver.passengersTransported}
                />
            ) : metricsState.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar suas métricas</Text>
                    <Text tone="muted">{metricsState.message}</Text>
                    <Button
                        label="Tentar carregar métricas"
                        variant="outline"
                        onPress={onRetryMetrics}
                    />
                </Card>
            ) : (
                <Text tone="muted">Carregando métricas...</Text>
            )}
            <Button
                label="Ver meu resumo"
                variant="outline"
                onPress={() => router.navigate(METRICS_ROUTE)}
            />

            <View className="gap-3">
                <View className="flex-row items-end justify-between gap-3">
                    <View className="flex-1 gap-0.5">
                        <Text variant="subtitle" accessibilityRole="header">
                            Suas caronas
                        </Text>
                        <Text tone="muted">Acompanhe as próximas saídas</Text>
                    </View>
                    <Pressable
                        accessibilityRole="link"
                        accessibilityLabel="Ver todas as caronas"
                        onPress={() => router.navigate(OFFER_RIDE_ROUTE)}
                        className="h-control-md justify-center active:opacity-80"
                    >
                        <Text tone="primary" className="font-bold">
                            Ver todas
                        </Text>
                    </Pressable>
                </View>

                {upcoming.length === 0 ? (
                    <Card className="gap-1">
                        <Text className="font-bold">Nenhuma carona publicada</Text>
                        <Text tone="muted">
                            Use a aba Oferecer para publicar sua próxima saída.
                        </Text>
                    </Card>
                ) : (
                    upcoming.map((ride) => (
                        <HomeUpcomingRideCard
                            key={ride.id}
                            ride={ride}
                            driverName={driverName}
                            driverAvatarUrl={driverAvatarUrl}
                            onPress={openDriverRide}
                        />
                    ))
                )}
            </View>
        </>
    );
}
