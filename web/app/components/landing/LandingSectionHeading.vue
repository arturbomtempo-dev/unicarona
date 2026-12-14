<script setup lang="ts">
defineProps<{ id: string; title: string; description: string }>();
</script>

<template>
    <div class="flex flex-col gap-2">
        <h2 :id="id" class="text-3xl font-extrabold text-balance text-foreground">{{ title }}</h2>
        <p class="max-w-xl text-sm text-muted-foreground">{{ description }}</p>
    </div>
</template>
