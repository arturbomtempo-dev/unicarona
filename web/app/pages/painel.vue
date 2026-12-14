<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import type { MetricsRole } from '@/lib/metrics-api';
import type { RideHistoryState } from '@/lib/ride-history';
import { fetchRideHistory, type RideHistoryEntry } from '@/lib/rides-api';
import { History } from '@lucide/vue';

definePageMeta({ layout: false, headerHasTitle: true });
useHead({ title: 'Meu resumo | UniCarona' });

const api = useApi();
const { user } = useAuth();
const userId = computed(() => user.value?.id);
const { state, refresh } = useUserMetrics(api, userId);
const role = ref<MetricsRole>(user.value?.offersRides ? 'driver' : 'passenger');
const history = shallowRef<RideHistoryState>({ phase: 'loading' });
const selected = shallowRef<RideHistoryEntry | null>(null);
const receiptOpen = ref(false);

watch(
    () => [user.value?.id, user.value?.offersRides],
    () => {
        role.value = user.value?.offersRides ? 'driver' : 'passenger';
    }
);

async function loadHistory() {
    history.value = { phase: 'loading' };
    try {
        history.value = { phase: 'done', rides: await fetchRideHistory(api) };
    } catch (cause) {
        history.value = { phase: 'error', message: getErrorMessage(cause) };
    }
}

onMounted(loadHistory);

function openReceipt(ride: RideHistoryEntry) {
    selected.value = ride;
    receiptOpen.value = true;
}
</script>

<template>
    <PageShell title="Meu resumo" description="Acompanhe suas caronas e suas avaliações.">
        <RideHistoryRoleSwitch v-model="role" label="Ver o resumo como" />

        <div class="grid items-start gap-6 xl:grid-cols-5">
            <div class="flex min-w-0 flex-col gap-4 xl:col-span-3">
                <LoadingState v-if="state.phase === 'loading'" label="Carregando seu resumo..." />
                <LoadError
                    v-else-if="state.phase === 'error'"
                    title="Não foi possível carregar seu resumo"
                    :message="state.message"
                    @retry="refresh"
                />
                <MetricsSummary v-else :data="state.data" :role="role" />
            </div>

            <div class="flex min-w-0 flex-col gap-4 xl:col-span-2">
                <RecentRides
                    :state="history"
                    :role="role"
                    @open="openReceipt"
                    @retry="loadHistory"
                />
                <Button as-child variant="outline">
                    <NuxtLink to="/historico">
                        <History aria-hidden="true" />
                        Ver histórico de caronas
                    </NuxtLink>
                </Button>
            </div>
        </div>

        <RideHistoryReceiptDialog
            v-model:open="receiptOpen"
            :ride="selected"
            :viewer-name="user?.name ?? ''"
        />
    </PageShell>
</template>
