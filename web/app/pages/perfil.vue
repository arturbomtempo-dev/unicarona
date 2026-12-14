<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import type { RoleMetrics } from '@/lib/metrics-api';
import { formatPhone } from '@/lib/user-display';
import { setOffersRides, type User } from '@/lib/users-api';
import { fetchWallet, type Wallet as DriverWallet } from '@/lib/wallet-api';
import { ChevronRight, LayoutDashboard, Mail, Phone, Wallet } from '@lucide/vue';
import { toast } from 'vue-sonner';

definePageMeta({ layout: false, headerHasTitle: true });

useHead({ title: 'Perfil | UniCarona' });

const api = useApi();
const { user: sessionUser, reload, mergeUser } = useAuth();
const { state: metricsState, refresh: refreshMetrics } = useUserMetrics(
    api,
    computed(() => sessionUser.value?.id)
);
const profileMetrics = computed<RoleMetrics | null>(() =>
    metricsState.value.phase === 'done'
        ? metricsState.value.data[sessionUser.value?.offersRides ? 'driver' : 'passenger']
        : null
);

const user = shallowRef(sessionUser.value);
watch(sessionUser, (current) => {
    if (current) user.value = current;
});

const WALLET_BADGE = {
    none: { label: 'Não criada', variant: 'muted' },
    in_progress: { label: 'Em andamento', variant: 'warning' },
    active: { label: 'Ativa', variant: 'success' },
} as const;

const wallet = shallowRef<DriverWallet | null>(null);
const walletBadge = computed(() => WALLET_BADGE[wallet.value?.status ?? 'none']);
const walletLabel = computed(() =>
    wallet.value
        ? `Carteira digital, ${walletBadge.value.label.toLowerCase()}. Ver carteira`
        : 'Carteira digital, não criada. Criar carteira no Asaas'
);

const editOpen = ref(false);
const passwordOpen = ref(false);
const switching = ref(false);

const emailParts = computed(() => {
    const email = user.value?.email ?? '';
    const at = email.lastIndexOf('@');
    return { local: email.slice(0, at), domain: email.slice(at + 1) };
});

async function loadWallet() {
    wallet.value = await fetchWallet(api).catch(() => null);
}

watch(
    () => user.value?.offersRides,
    (offersRides) => {
        if (offersRides) void loadWallet();
    }
);

onMounted(async () => {
    try {
        await reload();
    } catch (error) {
        toast.error('Não foi possível atualizar seus dados.', {
            description: getErrorMessage(error),
        });
    }
    if (user.value?.offersRides) await loadWallet();
});

async function onPerspectiveChange(offersRides: boolean) {
    if (!user.value) return;
    switching.value = true;
    try {
        mergeUser(await setOffersRides(api, user.value.id, offersRides));
        toast.success(
            offersRides ? 'Você está no modo motorista.' : 'Você está no modo passageiro.'
        );
    } catch (error) {
        toast.error('Não foi possível trocar a perspectiva.', {
            description: getErrorMessage(error),
        });
    } finally {
        switching.value = false;
    }
}

function onProfileSaved(updated: User) {
    mergeUser(updated);
}
</script>

<template>
    <NuxtLayout name="default">
        <template #header>
            <div class="flex flex-col gap-1">
                <h1 class="text-lg font-extrabold text-foreground lg:text-2xl">Meu perfil</h1>
                <p class="hidden text-sm text-muted-foreground sm:block lg:text-base">
                    Sua identidade na comunidade UniCarona.
                </p>
            </div>
            <ThemeToggle class="ml-auto" />
        </template>

        <div v-if="user" class="flex flex-col gap-6">
            <div class="grid items-start gap-5 xl:grid-cols-5">
                <ProfileSummaryCard
                    :user="user"
                    :metrics="profileMetrics"
                    class="xl:col-span-2"
                    @edit="editOpen = true"
                    @change-password="passwordOpen = true"
                />

                <div class="grid gap-5 sm:grid-cols-2 xl:col-span-3">
                    <ProfileTile title="E-mail acadêmico">
                        <template #icon><Mail class="size-5" /></template>
                        <template #subtitle>
                            {{ emailParts.local }}@<wbr />{{ emailParts.domain }}
                        </template>
                    </ProfileTile>

                    <ProfileTile title="Telefone" :subtitle="formatPhone(user.phone)">
                        <template #icon><Phone class="size-5" /></template>
                    </ProfileTile>

                    <Transition
                        enter-active-class="animate-in fade-in-0 slide-in-from-top-2"
                        leave-active-class="animate-out fade-out-0 slide-out-to-top-2"
                    >
                        <NuxtLink
                            v-if="user.offersRides"
                            to="/carteira/nova"
                            class="rounded-3xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:col-span-2"
                            :aria-label="walletLabel"
                        >
                            <ProfileTile
                                title="Carteira digital"
                                subtitle="Recebimentos via Asaas"
                                icon-class="bg-sky-soft text-sky"
                                class="transition-colors hover:bg-accent"
                            >
                                <template #icon><Wallet class="size-5" /></template>
                                <template #trailing>
                                    <Badge :variant="walletBadge.variant">{{
                                        walletBadge.label
                                    }}</Badge>
                                    <ChevronRight
                                        class="size-5 shrink-0 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                </template>
                            </ProfileTile>
                        </NuxtLink>
                    </Transition>

                    <NuxtLink
                        to="/painel"
                        class="rounded-3xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:col-span-2"
                    >
                        <ProfileTile
                            title="Meu resumo"
                            subtitle="Seus números como motorista e passageiro"
                            class="transition-colors hover:bg-accent"
                        >
                            <template #icon><LayoutDashboard class="size-5" /></template>
                            <template #trailing>
                                <ChevronRight
                                    class="size-5 shrink-0 text-muted-foreground"
                                    aria-hidden="true"
                                />
                            </template>
                        </ProfileTile>
                    </NuxtLink>

                    <AppearanceTile class="sm:col-span-2" />
                    <div
                        v-if="metricsState.phase !== 'done'"
                        class="flex flex-col items-start gap-2 sm:col-span-2"
                    >
                        <p
                            v-if="metricsState.phase === 'loading'"
                            class="text-sm text-muted-foreground"
                            role="status"
                        >
                            Carregando métricas...
                        </p>
                        <p
                            v-else-if="metricsState.phase === 'error'"
                            class="text-sm text-muted-foreground"
                            role="alert"
                        >
                            Não foi possível carregar suas métricas.
                        </p>
                        <Button
                            v-if="metricsState.phase === 'error'"
                            variant="outline"
                            @click="refreshMetrics"
                            >Tentar carregar métricas</Button
                        >
                    </div>

                    <RideModeCard
                        :offers-rides="user.offersRides"
                        :busy="switching"
                        @change="onPerspectiveChange"
                    />

                    <AccountActionsCard :user-id="user.id" />
                </div>
            </div>

            <EditProfileDialog v-model:open="editOpen" :user="user" @saved="onProfileSaved" />
            <ChangePasswordDialog v-model:open="passwordOpen" :user-id="user.id" />
        </div>
    </NuxtLayout>
</template>
