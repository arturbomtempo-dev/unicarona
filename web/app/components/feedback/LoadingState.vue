<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';

defineProps<{ label: string }>();
</script>

<template>
    <p class="flex items-center gap-3 py-2 text-sm text-muted-foreground" role="status">
        <LoaderCircle class="size-5 animate-spin text-primary" aria-hidden="true" />
        {{ label }}
    </p>
</template>
