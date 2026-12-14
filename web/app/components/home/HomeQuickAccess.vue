<script setup lang="ts">
import { LayoutDashboard, ReceiptText } from '@lucide/vue';

const items = [
    { label: 'Comprovantes', to: '/historico', icon: ReceiptText },
    { label: 'Meu resumo', to: '/painel', icon: LayoutDashboard },
];
</script>

<template>
    <section class="flex flex-col gap-3" aria-labelledby="acesso-rapido">
        <h2 id="acesso-rapido" class="text-xl font-extrabold text-foreground">Acesso rápido</h2>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <NuxtLink
                v-for="item in items"
                :key="item.to"
                :to="item.to"
                class="flex flex-col items-center gap-2 rounded-3xl px-2 py-4 text-center glass-card transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:px-4 sm:text-left"
            >
                <span
                    class="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-primary"
                    aria-hidden="true"
                >
                    <component :is="item.icon" class="size-5" />
                </span>
                <span class="text-xs font-bold text-foreground sm:text-sm">{{ item.label }}</span>
            </NuxtLink>
        </div>
    </section>
</template>
