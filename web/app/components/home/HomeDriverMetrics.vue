<script setup lang="ts">
import { formatCents } from '@/lib/money';
import { CircleDollarSign, Users } from '@lucide/vue';

const props = defineProps<{
    monthlyEarningsCents: number;
    passengersTransported: number;
}>();

const cards = computed(() => [
    {
        label: 'Arrecadado neste mês',
        value: formatCents(props.monthlyEarningsCents),
        icon: CircleDollarSign,
        tint: 'bg-live text-live-foreground',
    },
    {
        label: 'Passageiros transportados',
        value: String(props.passengersTransported),
        icon: Users,
        tint: 'bg-sky-soft text-sky',
    },
]);
</script>

<template>
    <dl class="grid grid-cols-2 gap-3">
        <div
            v-for="card in cards"
            :key="card.label"
            class="flex flex-col gap-3 rounded-3xl p-5 glass-card sm:flex-row sm:items-center sm:gap-4"
        >
            <span
                class="flex size-11 shrink-0 items-center justify-center rounded-full"
                :class="card.tint"
                aria-hidden="true"
            >
                <component :is="card.icon" class="size-5" />
            </span>
            <div class="flex min-w-0 flex-col-reverse gap-0.5">
                <dt class="text-xs text-muted-foreground">{{ card.label }}</dt>
                <dd class="text-xl font-extrabold text-foreground">{{ card.value }}</dd>
            </div>
        </div>
    </dl>
</template>
