<script setup lang="ts">
import { Car } from '@lucide/vue';
import type { Component } from 'vue';

withDefaults(defineProps<{ icon?: Component; badge?: string }>(), {
    icon: () => Car,
    badge: undefined,
});
</script>

<template>
    <section
        class="grain relative overflow-hidden rounded-3xl hero-card p-6 text-primary-foreground shadow-primary sm:p-8"
    >
        <component
            :is="icon"
            class="pointer-events-none absolute -right-8 -bottom-8 size-48 -rotate-12 opacity-10"
            aria-hidden="true"
        />
        <div class="relative z-10 flex max-w-xl flex-col items-start gap-3">
            <Badge v-if="badge" variant="live">{{ badge }}</Badge>
            <slot />
        </div>
    </section>
</template>
