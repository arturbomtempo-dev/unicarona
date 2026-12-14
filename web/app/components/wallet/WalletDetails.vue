<script setup lang="ts">
import { formatCents } from '@/lib/money';
import type { WalletDetails } from '@/lib/wallet-api';
import { ExternalLink, ShieldCheck } from '@lucide/vue';

const props = defineProps<{ details: WalletDetails }>();

const accountRows = computed(() => {
    const { holder, account, asaasWalletId } = props.details;
    return [
        { label: 'Titular', value: holder.name },
        { label: 'CPF', value: holder.cpf },
        { label: 'E-mail', value: holder.email },
        { label: 'Agência', value: account?.agency ?? 'Em geração' },
        {
            label: 'Conta',
            value: account ? `${account.number}-${account.digit}` : 'Em geração',
        },
        { label: 'ID da carteira', value: asaasWalletId },
    ];
});
</script>

<template>
    <div class="flex flex-col gap-5">
        <div class="flex items-center gap-4">
            <span
                class="flex size-14 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"
                aria-hidden="true"
            >
                <ShieldCheck class="size-6" />
            </span>
            <div class="min-w-0">
                <h2 class="text-xl font-bold text-foreground">Carteira ativa</h2>
                <p class="truncate text-base text-muted-foreground">{{ details.holder.name }}</p>
            </div>
        </div>

        <section class="flex flex-col gap-3 rounded-2xl bg-muted p-5" aria-label="Valores">
            <p class="text-sm font-bold text-muted-foreground">Recebido pelas caronas</p>
            <p class="text-3xl font-extrabold text-foreground">
                {{ formatCents(details.earnings.receivedCents) }}
            </p>
            <div class="h-px bg-border" />
            <div class="flex items-center justify-between gap-4">
                <span class="flex items-center gap-1 text-base text-muted-foreground">
                    A liberar
                    <InfoTip label="O que é o valor a liberar">
                        Pagamentos de passageiros que já foram confirmados e que o Asaas ainda vai
                        creditar na sua conta. Quando o crédito acontece, o valor passa para
                        "Recebido pelas caronas".
                    </InfoTip>
                </span>
                <span class="text-base font-bold text-foreground">
                    {{ formatCents(details.earnings.toReleaseCents) }}
                </span>
            </div>
        </section>

        <section class="flex flex-col gap-3" aria-label="Conta no Asaas">
            <p class="text-sm font-bold text-muted-foreground">Conta no Asaas</p>
            <dl class="flex flex-col gap-3">
                <div
                    v-for="row in accountRows"
                    :key="row.label"
                    class="flex items-start justify-between gap-4"
                >
                    <dt class="shrink-0 text-base text-muted-foreground">{{ row.label }}</dt>
                    <dd class="min-w-0 text-right text-base font-bold break-all text-foreground">
                        {{ row.value }}
                    </dd>
                </div>
            </dl>
        </section>

        <Button as-child variant="outline" size="lg" class="lg:self-end">
            <a :href="details.panelUrl" target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" />
                Ver saldo e sacar no Asaas
            </a>
        </Button>
    </div>
</template>
