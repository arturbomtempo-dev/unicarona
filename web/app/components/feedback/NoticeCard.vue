<script setup lang="ts">
import type { Component } from 'vue';

withDefaults(
    defineProps<{
        icon: Component;
        title: string;
        description: string;
        tone?: 'muted' | 'primary';
    }>(),
    { tone: 'muted' }
);
</script>

<template>
    <div class="flex items-start gap-4 rounded-3xl p-5 glass-card sm:p-6">
        <span
            class="flex size-11 shrink-0 items-center justify-center rounded-full"
            :class="
                tone === 'primary' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
            "
            aria-hidden="true"
        >
            <component :is="icon" class="size-5" />
        </span>
        <div class="flex min-w-0 flex-1 flex-col gap-1">
            <p class="text-base font-bold text-foreground">{{ title }}</p>
            <p class="text-sm text-muted-foreground">{{ description }}</p>
            <div v-if="$slots.default" class="mt-2 flex flex-wrap gap-3">
                <slot />
            </div>
        </div>
    </div>
</template>
