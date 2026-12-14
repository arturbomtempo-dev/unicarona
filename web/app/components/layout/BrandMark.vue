<script setup lang="ts">
import { Car } from '@lucide/vue';

defineProps<{ compact?: boolean }>();
</script>

<template>
    <span class="flex items-center gap-3">
        <span
            class="flex shrink-0 items-center justify-center rounded-full bg-primary-gradient text-primary-foreground shadow-primary"
            :class="compact ? 'size-9' : 'size-12'"
        >
            <Car :class="compact ? 'size-4' : 'size-6'" aria-hidden="true" />
        </span>
        <span class="flex flex-col">
            <span
                class="font-extrabold text-foreground"
                :class="compact ? 'text-lg' : 'text-xl leading-tight'"
                >UniCarona</span
            >
            <span v-if="!compact" class="text-sm text-muted-foreground"
                >Mobilidade universitária</span
            >
        </span>
    </span>
</template>
