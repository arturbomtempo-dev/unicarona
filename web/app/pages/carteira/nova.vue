<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import { fetchWallet, fetchWalletDetails, type Wallet, type WalletDetails } from '@/lib/wallet-api';
import { Hourglass, LoaderCircle } from '@lucide/vue';
import { toast } from 'vue-sonner';

type DetailsState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'ready'; details: WalletDetails };

type LoadState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'ready'; wallet: Wallet | null };

const POLL_INTERVAL_MS = 3000;

definePageMeta({ layout: false, headerHasTitle: true });

useHead({ title: 'Carteira digital | UniCarona' });

const api = useApi();

const state = shallowRef<LoadState>({ phase: 'loading' });
const wallet = computed(() => (state.value.phase === 'ready' ? state.value.wallet : null));
const inProgress = computed(() => wallet.value?.status === 'in_progress');

const detailsState = shallowRef<DetailsState>({ phase: 'loading' });

let pollTimer: ReturnType<typeof setInterval> | undefined;

async function load() {
    state.value = { phase: 'loading' };
    try {
        state.value = { phase: 'ready', wallet: await fetchWallet(api) };
    } catch (error) {
        state.value = { phase: 'error', message: getErrorMessage(error) };
    }
}

async function loadDetails() {
    detailsState.value = { phase: 'loading' };
    try {
        detailsState.value = { phase: 'ready', details: await fetchWalletDetails(api) };
    } catch (error) {
        detailsState.value = { phase: 'error', message: getErrorMessage(error) };
    }
}

function stopPolling() {
    clearInterval(pollTimer);
    pollTimer = undefined;
}

async function refreshWallet() {
    try {
        const latest = await fetchWallet(api);
        if (!latest) return;
        if (latest.status === 'active') toast.success('Sua carteira está ativa.');
        state.value = { phase: 'ready', wallet: latest };
    } catch {
        return;
    }
}

watch(inProgress, (running) => {
    stopPolling();
    if (running) pollTimer = setInterval(() => void refreshWallet(), POLL_INTERVAL_MS);
});

watch(
    () => wallet.value?.status,
    (status) => {
        if (status === 'active') void loadDetails();
    }
);

onMounted(load);
onBeforeUnmount(stopPolling);
</script>

<template>
    <PageShell
        title="Carteira digital"
        description="Crie sua carteira no Asaas para receber o pagamento das caronas que você oferece."
        back-to="/perfil"
        back-label="Voltar ao perfil"
    >
        <Card class="w-full max-w-3xl">
            <CardContent class="flex flex-col gap-4">
                <div
                    v-if="state.phase === 'loading'"
                    class="flex items-center gap-3 text-muted-foreground"
                    role="status"
                >
                    <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
                    Carregando a carteira...
                </div>

                <div v-else-if="state.phase === 'error'" class="flex flex-col items-start gap-4">
                    <p class="text-base text-foreground" role="alert">{{ state.message }}</p>
                    <Button variant="outline" @click="load">Tentar novamente</Button>
                </div>

                <WalletSignupForm
                    v-else-if="!wallet"
                    @created="state = { phase: 'ready', wallet: $event }"
                    @already-created="load"
                />

                <div v-else-if="wallet.status === 'in_progress'" class="flex flex-col gap-6">
                    <div class="flex flex-col items-center gap-3 text-center">
                        <span
                            class="flex size-16 items-center justify-center rounded-full bg-accent text-primary"
                            aria-hidden="true"
                        >
                            <Hourglass class="size-7" />
                        </span>
                        <h2 class="text-xl font-bold text-foreground">Cadastro em andamento</h2>
                        <p class="text-base text-muted-foreground">
                            O Asaas está preparando a sua carteira.
                        </p>
                    </div>

                    <WalletProgress :steps="wallet.steps" />
                </div>

                <template v-else>
                    <div
                        v-if="detailsState.phase === 'loading'"
                        class="flex items-center gap-3 text-muted-foreground"
                        role="status"
                    >
                        <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
                        Carregando os detalhes da carteira...
                    </div>

                    <div
                        v-else-if="detailsState.phase === 'error'"
                        class="flex flex-col items-start gap-4"
                    >
                        <p class="text-base text-foreground" role="alert">
                            {{ detailsState.message }}
                        </p>
                        <Button variant="outline" @click="loadDetails">Tentar novamente</Button>
                    </div>

                    <WalletDetails v-else :details="detailsState.details" />
                </template>
            </CardContent>
        </Card>
    </PageShell>
</template>
