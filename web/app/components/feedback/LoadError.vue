<script setup lang="ts">
import { RotateCw } from '@lucide/vue';

defineProps<{ title: string; message: string; retryLabel?: string }>();
defineEmits<{ retry: [] }>();
</script>

<template>
    <div class="flex flex-col items-start gap-3 rounded-3xl p-5 glass-card sm:p-6" role="alert">
        <p class="text-base font-bold text-foreground">{{ title }}</p>
        <p class="text-sm text-muted-foreground">{{ message }}</p>
        <Button variant="outline" @click="$emit('retry')">
            <RotateCw aria-hidden="true" />
            {{ retryLabel ?? 'Tentar novamente' }}
        </Button>
    </div>
</template>
