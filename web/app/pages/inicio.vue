<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import {
    firstName,
    formatDepartureHeadline,
    HOME_RIDE_LIMIT,
    pickApprovedPassengerRequest,
    pickInProgressPassengerRequest,
    pickNextDriverRide,
    pickPendingPassengerRequest,
    upcomingDriverRides,
} from '@/lib/home-data';
import { fetchMyRideRequests, formatRideRoute, type RideRequest } from '@/lib/ride-requests-api';
import { designTokens } from '@/lib/design-tokens';
import { requestStatusKey } from '@/lib/payments-api';
import { fetchMyRides, type Ride } from '@/lib/rides-api';
import { CarFront, Smartphone } from '@lucide/vue';

definePageMeta({ layout: false, headerHasTitle: true });
useHead({ title: 'Início | UniCarona' });

type LoadState<T> =
    { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'done'; data: T };

interface PassengerHome {
    requests: RideRequest[];
}

interface DriverHome {
    rides: Ride[];
}

const api = useApi();
const { user } = useAuth();
const isDriver = computed(() => user.value?.offersRides ?? false);
const { state: metricsState, refresh: refreshMetrics } = useUserMetrics(
    api,
    computed(() => user.value?.id)
);

const passenger = shallowRef<LoadState<PassengerHome>>({ phase: 'loading' });
const driver = shallowRef<LoadState<DriverHome>>({ phase: 'loading' });
let latestLoad = 0;

const greeting = computed(() => {
    const name = firstName(user.value?.name);
    return name ? `Olá, ${name}!` : 'Olá!';
});

async function loadPassenger() {
    const loadId = ++latestLoad;
    if (passenger.value.phase !== 'done') passenger.value = { phase: 'loading' };
    try {
        const requests = await fetchMyRideRequests(api);
        if (loadId === latestLoad) passenger.value = { phase: 'done', data: { requests } };
    } catch (cause) {
        if (loadId === latestLoad) {
            passenger.value = { phase: 'error', message: getErrorMessage(cause) };
        }
    }
}

async function loadDriver() {
    const loadId = ++latestLoad;
    if (driver.value.phase !== 'done') driver.value = { phase: 'loading' };
    try {
        const rides = await fetchMyRides(api);
        if (loadId === latestLoad) driver.value = { phase: 'done', data: { rides } };
    } catch (cause) {
        if (loadId === latestLoad)
            driver.value = { phase: 'error', message: getErrorMessage(cause) };
    }
}

function load() {
    if (isDriver.value) void loadDriver();
    else void loadPassenger();
}

onMounted(load);
watch(isDriver, load);

const passengerView = computed(() => {
    if (passenger.value.phase !== 'done') return null;
    const { requests } = passenger.value.data;
    const inProgress = pickInProgressPassengerRequest(requests);
    return {
        inProgress,
        approved: inProgress ? null : pickApprovedPassengerRequest(requests),
        pending: pickPendingPassengerRequest(requests),
    };
});

const driverView = computed(() => {
    if (driver.value.phase !== 'done') return null;
    const { rides } = driver.value.data;
    return {
        nextRide: pickNextDriverRide(rides),
        upcoming: upcomingDriverRides(rides).slice(0, HOME_RIDE_LIMIT),
    };
});

function requestStatusLabel(request: RideRequest): string {
    return designTokens.status[requestStatusKey(request)].label;
}
</script>

<template>
    <PageShell title="Início">
        <template #header>
            <div class="flex min-w-0 flex-col gap-0.5">
                <h1 class="truncate text-lg font-extrabold text-foreground lg:text-2xl">
                    {{ greeting }}
                </h1>
                <p class="truncate text-sm text-muted-foreground lg:text-base">
                    {{ isDriver ? 'Pronto para dirigir?' : 'Para onde vamos hoje?' }}
                </p>
            </div>
            <div class="ml-auto flex shrink-0 items-center gap-2">
                <ThemeToggle />
                <NuxtLink
                    to="/perfil"
                    class="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    aria-label="Abrir perfil"
                >
                    <UserAvatar :name="user?.name" :avatar-url="user?.avatarUrl" class="size-11" />
                </NuxtLink>
            </div>
        </template>

        <template v-if="isDriver">
            <LoadingState v-if="driver.phase === 'loading'" label="Carregando o início..." />
            <LoadError
                v-else-if="driver.phase === 'error'"
                title="Não foi possível carregar o início"
                :message="driver.message"
                @retry="loadDriver"
            />
            <template v-else-if="driverView">
                <HeroCard v-if="driverView.nextRide" :icon="CarFront">
                    <h2 class="text-2xl font-extrabold">Sua próxima saída está publicada</h2>
                    <p class="text-primary-foreground">
                        {{
                            formatRideRoute(
                                driverView.nextRide.origin.label,
                                driverView.nextRide.destination.label
                            )
                        }}
                    </p>
                    <p class="text-sm font-bold text-primary-foreground">
                        {{ formatDepartureHeadline(driverView.nextRide.departureAt) }}
                    </p>
                    <Button as-child variant="inverse" class="mt-1">
                        <NuxtLink to="/caronas">Ver minhas caronas</NuxtLink>
                    </Button>
                </HeroCard>
                <HeroCard v-else :icon="CarFront">
                    <h2 class="text-2xl font-extrabold">Nenhuma saída publicada</h2>
                    <p class="text-primary-foreground">
                        Publique um horário e receba pedidos de passageiros da sua rota.
                    </p>
                    <Button as-child variant="inverse" class="mt-1">
                        <NuxtLink to="/caronas/nova">Oferecer carona</NuxtLink>
                    </Button>
                </HeroCard>

                <div class="grid items-start gap-6 lg:grid-cols-3">
                    <section
                        class="flex flex-col gap-3 lg:col-span-2"
                        aria-labelledby="suas-caronas"
                    >
                        <div class="flex items-end justify-between gap-3">
                            <div class="flex flex-col gap-0.5">
                                <h2
                                    id="suas-caronas"
                                    class="text-xl font-extrabold text-foreground"
                                >
                                    Suas caronas
                                </h2>
                                <p class="text-sm text-muted-foreground">
                                    Acompanhe as próximas saídas
                                </p>
                            </div>
                            <Button as-child variant="ghost" class="px-3 text-primary">
                                <NuxtLink to="/caronas">Ver todas</NuxtLink>
                            </Button>
                        </div>
                        <NoticeCard
                            v-if="driverView.upcoming.length === 0"
                            :icon="CarFront"
                            title="Nenhuma carona publicada"
                            description="Use Oferecer para publicar sua próxima saída."
                        />
                        <div v-else class="grid gap-3 xl:grid-cols-2">
                            <HomeUpcomingRideCard
                                v-for="ride in driverView.upcoming"
                                :key="ride.id"
                                :ride="ride"
                                :driver-name="user?.name ?? ''"
                                :driver-avatar-url="user?.avatarUrl ?? null"
                            />
                        </div>
                    </section>

                    <aside class="flex flex-col gap-3" aria-labelledby="seus-numeros">
                        <h2 id="seus-numeros" class="text-xl font-extrabold text-foreground">
                            Seus números
                        </h2>
                        <HomeDriverMetrics
                            v-if="metricsState.phase === 'done'"
                            class="lg:grid-cols-1"
                            :monthly-earnings-cents="metricsState.data.driver.monthlyEarningsCents"
                            :passengers-transported="metricsState.data.driver.passengersTransported"
                        />
                        <LoadError
                            v-else-if="metricsState.phase === 'error'"
                            title="Não foi possível carregar suas métricas"
                            :message="metricsState.message"
                            retry-label="Tentar carregar métricas"
                            @retry="refreshMetrics"
                        />
                        <LoadingState v-else label="Carregando métricas..." />
                        <Button as-child variant="outline">
                            <NuxtLink to="/painel">Ver meu resumo</NuxtLink>
                        </Button>
                    </aside>
                </div>
            </template>
        </template>

        <template v-else>
            <LoadingState v-if="passenger.phase === 'loading'" label="Carregando o início..." />
            <LoadError
                v-else-if="passenger.phase === 'error'"
                title="Não foi possível carregar o início"
                :message="passenger.message"
                @retry="loadPassenger"
            />
            <template v-else-if="passengerView">
                <HeroCard v-if="passengerView.inProgress" :icon="CarFront" badge="Em andamento">
                    <h2 class="text-2xl font-extrabold">A caminho do destino</h2>
                    <p class="text-primary-foreground">
                        {{
                            formatRideRoute(
                                passengerView.inProgress.ride.origin.label,
                                passengerView.inProgress.ride.destination.label
                            )
                        }}
                    </p>
                    <p class="text-sm text-primary-foreground">
                        Acompanhe o trajeto ao vivo pelo app UniCarona.
                    </p>
                </HeroCard>
                <HeroCard
                    v-else-if="passengerView.approved"
                    :icon="CarFront"
                    :badge="requestStatusLabel(passengerView.approved)"
                >
                    <h2 class="text-2xl font-extrabold">Sua próxima carona</h2>
                    <p class="text-primary-foreground">
                        {{
                            formatRideRoute(
                                passengerView.approved.ride.origin.label,
                                passengerView.approved.ride.destination.label
                            )
                        }}
                    </p>
                    <p class="text-sm font-bold text-primary-foreground">
                        {{ formatDepartureHeadline(passengerView.approved.ride.departureAt) }} · com
                        {{ passengerView.approved.ride.driver.name }}
                    </p>
                    <p
                        v-if="passengerView.approved.payment?.status === 'pending'"
                        class="text-sm text-primary-foreground"
                    >
                        Pague o PIX pelo app UniCarona para garantir a sua vaga.
                    </p>
                </HeroCard>
                <HeroCard v-else :icon="CarFront">
                    <h2 class="text-2xl font-extrabold">Nenhuma carona marcada</h2>
                    <p class="text-primary-foreground">
                        Busque rotas perto de você e peça uma vaga pelo app UniCarona.
                    </p>
                </HeroCard>

                <HomePendingRequestCard
                    v-if="passengerView.pending"
                    :request="passengerView.pending"
                />

                <div class="grid items-start gap-6 lg:grid-cols-3">
                    <section class="flex flex-col gap-3 lg:col-span-2" aria-labelledby="no-app">
                        <h2 id="no-app" class="text-xl font-extrabold text-foreground">
                            Pelo app UniCarona
                        </h2>
                        <NoticeCard
                            :icon="Smartphone"
                            title="Busque e peça caronas pelo celular"
                            description="A busca de caronas, o pedido de vaga, o pagamento PIX e o acompanhamento da viagem ficam no app UniCarona. Aqui no site você acompanha sua próxima carona, seus comprovantes e seu resumo."
                        />
                    </section>
                    <HomeQuickAccess />
                </div>
            </template>
        </template>
    </PageShell>
</template>
