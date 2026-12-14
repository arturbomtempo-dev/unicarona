<script setup lang="ts">
import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'vue';

const props = defineProps<{
    title: string;
    subtitle?: string;
    class?: HTMLAttributes['class'];
    iconClass?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div :class="cn('flex items-center gap-4 rounded-3xl p-5 glass-card', props.class)">
        <span
            :class="
                cn(
                    'flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-primary',
                    iconClass
                )
            "
            aria-hidden="true"
        >
            <slot name="icon" />
        </span>
        <div class="min-w-0 flex-1">
            <p class="text-base font-bold text-foreground">{{ title }}</p>
            <p
                v-if="subtitle || $slots.subtitle"
                class="text-sm wrap-break-word text-muted-foreground"
            >
                <slot name="subtitle">{{ subtitle }}</slot>
            </p>
        </div>
        <slot name="trailing" />
    </div>
</template>
