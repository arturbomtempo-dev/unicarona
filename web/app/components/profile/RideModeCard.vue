<script setup lang="ts">
import { Car, LoaderCircle, User } from '@lucide/vue';

const props = defineProps<{ offersRides: boolean; busy?: boolean }>();
const emit = defineEmits<{ change: [offersRides: boolean] }>();

const options = [
    { value: true, label: 'Motorista', icon: Car },
    { value: false, label: 'Passageiro', icon: User },
] as const;

function choose(value: boolean) {
    if (props.busy || value === props.offersRides) return;
    emit('change', value);
}
</script>

<template>
    <section
        class="flex flex-col gap-4 rounded-3xl p-5 glass-card"
        aria-labelledby="perspectiva-titulo"
    >
        <div class="flex flex-col gap-1">
            <p class="text-xs font-bold tracking-wide text-primary uppercase">Visualização</p>
            <h2 id="perspectiva-titulo" class="text-lg font-extrabold text-foreground">
                Escolha uma perspectiva
            </h2>
            <p class="text-sm text-muted-foreground">
                Alterne sua visão entre motorista e passageiro quando quiser.
            </p>
        </div>
        <div
            class="grid grid-cols-2 gap-1 rounded-full bg-muted p-1.5"
            role="radiogroup"
            aria-labelledby="perspectiva-titulo"
        >
            <button
                v-for="option in options"
                :key="option.label"
                type="button"
                role="radio"
                :aria-checked="offersRides === option.value"
                :disabled="busy"
                class="flex h-control-lg items-center justify-center gap-2 rounded-full text-sm font-medium transition-all disabled:opacity-70"
                :class="
                    offersRides === option.value
                        ? 'bg-card text-primary shadow-glass-card'
                        : 'text-muted-foreground hover:text-foreground'
                "
                @click="choose(option.value)"
            >
                <LoaderCircle
                    v-if="busy && offersRides !== option.value"
                    class="size-4 animate-spin"
                    aria-hidden="true"
                />
                <component :is="option.icon" v-else class="size-4" aria-hidden="true" />
                {{ option.label }}
            </button>
        </div>
    </section>
</template>
