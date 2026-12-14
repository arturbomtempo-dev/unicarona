<script setup lang="ts">
import type { RideHistoryRole } from '@/lib/rides-api';
import { Car, User } from '@lucide/vue';

withDefaults(defineProps<{ label?: string }>(), { label: 'Ver o histórico como' });
const role = defineModel<RideHistoryRole>({ required: true });

const options = [
    { value: 'passenger', label: 'Passageiro', icon: User },
    { value: 'driver', label: 'Motorista', icon: Car },
] as const;
</script>

<template>
    <div
        class="grid grid-cols-2 gap-1 rounded-full bg-muted p-1.5 sm:max-w-sm"
        role="radiogroup"
        :aria-label="label"
    >
        <button
            v-for="option in options"
            :key="option.value"
            type="button"
            role="radio"
            :aria-checked="role === option.value"
            class="flex h-control-lg items-center justify-center gap-2 rounded-full text-sm transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="
                role === option.value
                    ? 'bg-card font-bold text-primary shadow-glass-card'
                    : 'font-medium text-muted-foreground hover:text-foreground'
            "
            @click="role = option.value"
        >
            <component :is="option.icon" class="size-4" aria-hidden="true" />
            {{ option.label }}
        </button>
    </div>
</template>
