<script setup lang="ts">
import { cn } from '@/lib/utils';
import { Check, CircleAlert } from '@lucide/vue';
import type { HTMLAttributes } from 'vue';

const props = defineProps<{
    id: string;
    label: string;
    error?: string;
    success?: string;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div data-slot="form-field" :class="cn('flex flex-col gap-2', props.class)">
        <div class="flex items-center justify-between gap-3 px-1">
            <Label :for="id" class="text-sm font-bold text-foreground">{{ label }}</Label>
            <span
                v-if="success && !error"
                class="flex items-center gap-1 text-xs font-bold text-success"
                aria-live="polite"
            >
                <Check class="size-3.5" aria-hidden="true" />
                {{ success }}
            </span>
        </div>
        <slot />
        <p
            v-if="error"
            :id="`${id}-error`"
            class="flex items-center gap-1.5 px-1 text-xs font-medium text-destructive"
            role="alert"
        >
            <CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
            {{ error }}
        </p>
    </div>
</template>
