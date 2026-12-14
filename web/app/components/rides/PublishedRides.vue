<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import { fetchMyRides, type Ride } from '@/lib/rides-api';
import { Car } from '@lucide/vue';

withDefaults(defineProps<{ emptyDescription?: string; wide?: boolean }>(), {
    emptyDescription: 'Preencha o formulário para oferecer sua primeira carona.',
    wide: false,
});

type RidesState =
    { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'done'; rides: Ride[] };

const api = useApi();
const state = shallowRef<RidesState>({ phase: 'loading' });
const editing = ref<Ride | null>(null);
const cancelling = ref<Ride | null>(null);
const editOpen = ref(false);
const cancelOpen = ref(false);
const viewing = ref<Ride | null>(null);
const detailsOpen = ref(false);

async function load() {
    state.value = { phase: 'loading' };
    try {
        state.value = { phase: 'done', rides: await fetchMyRides(api) };
    } catch (cause) {
        state.value = { phase: 'error', message: getErrorMessage(cause) };
    }
}

onMounted(load);

function byDeparture(rides: Ride[]): Ride[] {
    return [...rides].sort((a, b) => a.departureAt.localeCompare(b.departureAt));
}

function add(ride: Ride) {
    if (state.value.phase !== 'done') return void load();
    state.value = { phase: 'done', rides: byDeparture([...state.value.rides, ride]) };
}

function replace(ride: Ride) {
    if (state.value.phase !== 'done') return;
    state.value = {
        phase: 'done',
        rides: byDeparture(state.value.rides.map((item) => (item.id === ride.id ? ride : item))),
    };
}

function remove(ride: Ride) {
    if (state.value.phase !== 'done') return;
    state.value = {
        phase: 'done',
        rides: state.value.rides.filter((item) => item.id !== ride.id),
    };
}

function openDetails(ride: Ride) {
    viewing.value = ride;
    detailsOpen.value = true;
}

function openEdit(ride: Ride) {
    editing.value = ride;
    editOpen.value = true;
}

function openCancel(ride: Ride) {
    cancelling.value = ride;
    cancelOpen.value = true;
}

defineExpose({ add });
</script>

<template>
    <section class="flex flex-col gap-4" aria-labelledby="caronas-publicadas">
        <div class="flex flex-col gap-1">
            <h2 id="caronas-publicadas" class="text-xl font-extrabold text-foreground">
                Caronas publicadas
            </h2>
            <p class="text-sm text-muted-foreground">
                Suas caronas que ainda vão acontecer, da mais próxima para a mais distante.
            </p>
        </div>

        <LoadingState v-if="state.phase === 'loading'" label="Carregando suas caronas..." />
        <LoadError
            v-else-if="state.phase === 'error'"
            title="Não foi possível carregar suas caronas"
            :message="state.message"
            retry-label="Tentar de novo"
            @retry="load"
        />
        <NoticeCard
            v-else-if="state.rides.length === 0"
            :icon="Car"
            tone="primary"
            title="Nenhuma carona publicada"
            :description="emptyDescription"
        />

        <div v-else class="grid gap-4" :class="{ 'xl:grid-cols-2': wide }">
            <PublishedRideCard
                v-for="ride in state.rides"
                :key="ride.id"
                :ride="ride"
                @open="openDetails"
                @edit="openEdit"
                @cancel="openCancel"
            />
        </div>

        <RideDetailsDialog
            v-model:open="detailsOpen"
            :ride="viewing"
            @edit="openEdit"
            @cancel="openCancel"
        />
        <EditRideDialog v-model:open="editOpen" :ride="editing" @updated="replace" />
        <CancelRideDialog v-model:open="cancelOpen" :ride="cancelling" @cancelled="remove" />
    </section>
</template>
