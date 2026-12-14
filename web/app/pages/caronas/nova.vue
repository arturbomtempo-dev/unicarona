<script setup lang="ts">
import { fetchWallet, type Wallet } from '@/lib/wallet-api';
import { CarFront, ListChecks, Wallet as WalletIcon } from '@lucide/vue';

type WalletCheck = { phase: 'loading' } | { phase: 'done'; wallet: Wallet | null };

definePageMeta({ layout: false, headerHasTitle: true });

useHead({ title: 'Oferecer carona | UniCarona' });

const api = useApi();
const { user } = useAuth();

const check = shallowRef<WalletCheck>({ phase: 'loading' });
const needsWallet = computed(() => user.value?.offersRides ?? false);
const blocked = computed(
    () =>
        needsWallet.value &&
        (check.value.phase === 'loading' || check.value.wallet?.status !== 'active')
);
const wallet = computed(() => (check.value.phase === 'done' ? check.value.wallet : null));

onMounted(async () => {
    if (!needsWallet.value) return;
    check.value = { phase: 'done', wallet: await fetchWallet(api).catch(() => null) };
});

function onPublished() {
    void navigateTo('/caronas');
}
</script>

<template>
    <PageShell
        title="Oferecer carona"
        description="Publique um novo trajeto para estudantes da sua rota."
    >
        <NoticeCard
            v-if="!needsWallet"
            :icon="CarFront"
            tone="primary"
            title="Ative o modo motorista para oferecer caronas"
            description="No perfil, escolha a perspectiva Motorista. Depois crie sua carteira para receber o valor de cada carona."
        >
            <Button as-child variant="gradient">
                <NuxtLink to="/perfil">
                    <CarFront aria-hidden="true" />
                    Ir para o perfil
                </NuxtLink>
            </Button>
        </NoticeCard>

        <template v-else-if="blocked">
            <LoadingState v-if="check.phase === 'loading'" label="Verificando a carteira..." />
            <NoticeCard
                v-else
                :icon="WalletIcon"
                tone="primary"
                title="Crie a sua carteira para oferecer caronas"
                :description="
                    wallet
                        ? 'O cadastro da sua carteira ainda está em andamento. Acompanhe até ele terminar.'
                        : 'Você precisa de uma carteira para receber o valor de cada carona.'
                "
            >
                <Button as-child variant="gradient">
                    <NuxtLink to="/carteira/nova">
                        <WalletIcon aria-hidden="true" />
                        {{ wallet ? 'Acompanhar cadastro' : 'Criar carteira' }}
                    </NuxtLink>
                </Button>
            </NoticeCard>
        </template>

        <div v-else class="grid items-start gap-6 lg:grid-cols-5">
            <section
                class="flex flex-col gap-5 rounded-3xl p-5 glass-card sm:p-6 lg:col-span-3"
                aria-labelledby="nova-carona"
            >
                <div class="flex flex-col gap-1">
                    <h2 id="nova-carona" class="text-xl font-extrabold text-foreground">
                        Nova carona
                    </h2>
                    <p class="text-sm text-muted-foreground">
                        Compartilhe seu trajeto com estudantes verificados.
                    </p>
                </div>
                <RideOfferForm @published="onPublished" />
            </section>
            <NoticeCard
                class="lg:sticky lg:top-28 lg:col-span-2"
                :icon="ListChecks"
                tone="primary"
                title="Suas caronas publicadas"
                description="Depois de publicar, você acompanha, edita e cancela suas caronas em Minhas caronas. É lá também que você avalia os passageiros."
            >
                <Button as-child variant="outline">
                    <NuxtLink to="/caronas">Ver minhas caronas</NuxtLink>
                </Button>
            </NoticeCard>
        </div>
    </PageShell>
</template>
