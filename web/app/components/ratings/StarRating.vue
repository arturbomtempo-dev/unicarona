<script setup lang="ts">
import { MAX_SCORE } from '@/lib/ratings-api';
import { Star } from '@lucide/vue';

withDefaults(defineProps<{ label?: string; readonly?: boolean }>(), { label: 'Nota' });
const model = defineModel<number | null>({ default: null });

const scores = Array.from({ length: MAX_SCORE }, (_, index) => index + 1);
</script>

<template>
    <div role="radiogroup" :aria-label="label" class="flex items-center gap-1">
        <button
            v-for="score in scores"
            :key="score"
            type="button"
            role="radio"
            :aria-checked="model === score"
            :aria-label="`${score} ${score === 1 ? 'estrela' : 'estrelas'}`"
            :disabled="readonly"
            class="rounded-full p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            @click="model = score"
        >
            <Star
                class="size-8"
                :class="
                    model !== null && score <= model
                        ? 'fill-primary text-primary'
                        : 'text-muted-foreground'
                "
                aria-hidden="true"
            />
        </button>
    </div>
</template>
