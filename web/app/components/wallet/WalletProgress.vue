<script setup lang="ts">
import type { WalletStep, WalletStepKey, WalletStepState } from '@/lib/wallet-api';
import { Check, LoaderCircle } from '@lucide/vue';

defineProps<{ steps: readonly WalletStep[] }>();

const STEP_COPY: Record<WalletStepKey, { title: string; description: string }> = {
    data_sent: {
        title: 'Dados enviados',
        description: 'Seus dados foram enviados ao Asaas.',
    },
    activation_email: {
        title: 'E-mail de ativação',
        description: 'O Asaas envia um e-mail para você ativar o seu acesso.',
    },
    asaas_access: {
        title: 'Acesso ao Asaas',
        description: 'Você cria a sua senha no site do Asaas.',
    },
    documents: {
        title: 'Documentos',
        description: 'Você envia os documentos de identidade no site do Asaas.',
    },
    release: {
        title: 'Carteira liberada',
        description: 'O Asaas conclui a análise e libera os recebimentos.',
    },
};

const STATE_LABEL: Record<WalletStepState, string> = {
    done: 'Concluída',
    in_progress: 'Em andamento',
    pending: 'Aguardando',
};

const INDICATOR_CLASS: Record<WalletStepState, string> = {
    done: 'bg-success-soft text-success',
    in_progress: 'bg-accent text-primary',
    pending: 'bg-muted text-muted-foreground',
};
</script>

<template>
    <ol class="flex flex-col gap-4">
        <li
            v-for="step in steps"
            :key="step.key"
            class="flex items-start gap-3"
            :aria-label="`${STEP_COPY[step.key].title}: ${STATE_LABEL[step.state].toLowerCase()}`"
        >
            <span
                :class="[
                    'flex size-9 shrink-0 items-center justify-center rounded-full',
                    INDICATOR_CLASS[step.state],
                ]"
                aria-hidden="true"
            >
                <Check v-if="step.state === 'done'" class="size-4.5" />
                <LoaderCircle
                    v-else-if="step.state === 'in_progress'"
                    class="size-4.5 animate-spin"
                />
            </span>
            <div class="min-w-0 flex-1">
                <p
                    :class="[
                        'text-base font-bold text-foreground',
                        step.state === 'pending' && 'opacity-60',
                    ]"
                >
                    {{ STEP_COPY[step.key].title }}
                </p>
                <p class="text-sm text-muted-foreground">{{ STEP_COPY[step.key].description }}</p>
            </div>
        </li>
    </ol>
</template>
