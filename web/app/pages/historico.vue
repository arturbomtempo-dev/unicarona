<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import {
    filterRideHistory,
    groupRideHistoryByMonth,
    type RideHistoryState,
} from '@/lib/ride-history';
import { fetchRideHistory, type RideHistoryEntry, type RideHistoryRole } from '@/lib/rides-api';
import { History } from '@lucide/vue';

const EMPTY_MESSAGE: Record<RideHistoryRole, { title: string; description: string }> = {
    passenger: {
        title: 'Nenhuma viagem como passageiro',
        description:
            'As caronas que você pegar aparecem aqui depois que o motorista concluir a corrida.',
    },
    driver: {
        title: 'Nenhuma carona oferecida concluída',
        description:
            'As caronas que você oferecer aparecem aqui assim que você concluir a corrida.',
    },
};

definePageMeta({ layout: false, headerHasTitle: true });

useHead({ title: 'Histórico de caronas | UniCarona' });

const api = useApi();
const { user } = useAuth();

const role = ref<RideHistoryRole>(user.value?.offersRides ? 'driver' : 'passenger');
const state = shallowRef<RideHistoryState>({ phase: 'loading' });
const selected = shallowRef<RideHistoryEntry | null>(null);
const receiptOpen = ref(false);

const months = computed(() =>
    state.value.phase === 'done'
        ? groupRideHistoryByMonth(filterRideHistory(state.value.rides, role.value))
        : []
);
const empty = computed(() => EMPTY_MESSAGE[role.value]);

async function load() {
    state.value = { phase: 'loading' };
    try {
        state.value = { phase: 'done', rides: await fetchRideHistory(api) };
    } catch (cause) {
        state.value = { phase: 'error', message: getErrorMessage(cause) };
    }
}

onMounted(load);

function openReceipt(ride: RideHistoryEntry) {
    selected.value = ride;
    receiptOpen.value = true;
}
</script>

<template>
    <PageShell
        title="Histórico de caronas"
        description="Suas caronas concluídas como passageiro e como motorista, agrupadas por mês."
    >
        <RideHistoryRoleSwitch v-model="role" />

        <LoadingState v-if="state.phase === 'loading'" label="Carregando seu histórico..." />
        <LoadError
            v-else-if="state.phase === 'error'"
            title="Não foi possível carregar seu histórico"
            :message="state.message"
            @retry="load"
        />
        <NoticeCard
            v-else-if="months.length === 0"
            :icon="History"
            tone="primary"
            :title="empty.title"
            :description="empty.description"
        />
        <template v-else>
            <section
                v-for="month in months"
                :key="month.key"
                class="flex flex-col gap-3"
                :aria-labelledby="`historico-${month.key}`"
            >
                <h2
                    :id="`historico-${month.key}`"
                    class="px-1 text-sm font-bold tracking-wide text-primary uppercase"
                >
                    {{ month.title }}
                </h2>
                <ul class="grid grid-cols-1 gap-3 xl:grid-cols-2">
                    <li v-for="ride in month.rides" :key="ride.id" class="min-w-0">
                        <RideHistoryCard :ride="ride" @open="openReceipt" />
                    </li>
                </ul>
            </section>
        </template>

        <RideHistoryReceiptDialog
            v-model:open="receiptOpen"
            :ride="selected"
            :viewer-name="user?.name ?? ''"
        />
    </PageShell>
</template>
