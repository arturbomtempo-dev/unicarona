<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import {
    fetchPendingRatings,
    pendingRatingsFor,
    withoutTarget,
    type RatingTarget,
    type PendingRating,
    type Rating,
} from '@/lib/ratings-api';
import { formatRideDate, toTimeInput } from '@/lib/ride-form';
import { LoaderCircle, RotateCw, Star } from '@lucide/vue';

type PendingState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; rides: PendingRating[] };

const props = defineProps<{ targetRole?: RatingTarget['role'] }>();

const api = useApi();
const state = shallowRef<PendingState>({ phase: 'loading' });

async function load() {
    state.value = { phase: 'loading' };
    try {
        const pending = await fetchPendingRatings(api);
        state.value = {
            phase: 'done',
            rides: props.targetRole ? pendingRatingsFor(pending, props.targetRole) : pending,
        };
    } catch (cause) {
        state.value = { phase: 'error', message: getErrorMessage(cause) };
    }
}

onMounted(load);

function onRated(ride: PendingRating, rating: Rating) {
    if (state.value.phase !== 'done') return;
    state.value = {
        phase: 'done',
        rides: withoutTarget(state.value.rides, ride.rideId, rating.rateeId),
    };
}
</script>

<template>
    <section
        id="avaliacoes"
        class="flex scroll-mt-28 flex-col gap-4"
        aria-labelledby="avaliacoes-pendentes"
    >
        <div class="flex flex-col gap-1">
            <h2 id="avaliacoes-pendentes" class="text-xl font-extrabold text-foreground">
                Avaliações pendentes
            </h2>
            <p class="text-sm text-muted-foreground">
                Avalie quem dividiu a corrida com você. Sua nota ajuda outros estudantes a saber em
                quem confiar.
            </p>
        </div>

        <p
            v-if="state.phase === 'loading'"
            class="flex items-center gap-3 text-muted-foreground"
            role="status"
        >
            <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
            Carregando suas avaliações...
        </p>

        <div
            v-else-if="state.phase === 'error'"
            class="flex flex-col items-start gap-3 rounded-3xl p-5 glass-card"
            role="alert"
        >
            <p class="text-base text-foreground">{{ state.message }}</p>
            <Button variant="secondary" @click="load">
                <RotateCw aria-hidden="true" />
                Tentar de novo
            </Button>
        </div>

        <div
            v-else-if="state.rides.length === 0"
            class="flex flex-col items-start gap-2 rounded-3xl p-5 glass-card"
        >
            <Star class="size-6 text-primary" aria-hidden="true" />
            <p class="text-base font-bold text-foreground">Nenhuma avaliação pendente</p>
            <p class="text-sm text-muted-foreground">
                Quando uma corrida terminar, você poderá avaliar o motorista ou os passageiros aqui.
            </p>
        </div>

        <div v-else class="flex flex-col gap-6">
            <div v-for="ride in state.rides" :key="ride.rideId" class="flex flex-col gap-3">
                <div class="flex flex-col gap-0.5 px-1">
                    <h3 class="text-base font-bold text-foreground">
                        {{ ride.origin.label }} até {{ ride.destination.label }}
                    </h3>
                    <p class="text-sm text-muted-foreground">
                        {{ formatRideDate(ride.departureAt) }}, {{ toTimeInput(ride.departureAt) }}
                    </p>
                </div>
                <RatingTargetForm
                    v-for="target in ride.targets"
                    :key="target.user.id"
                    :ride-id="ride.rideId"
                    :target="target"
                    @rated="(rating) => onRated(ride, rating)"
                />
            </div>
        </div>
    </section>
</template>
