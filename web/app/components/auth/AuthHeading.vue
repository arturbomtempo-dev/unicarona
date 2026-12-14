<script setup lang="ts">
defineProps<{
    eyebrow: string;
    title: string;
    description: string;
}>();
</script>

<template>
    <header class="flex flex-col gap-2">
        <p class="text-sm font-bold text-primary">{{ eyebrow }}</p>
        <h1 class="text-3xl font-extrabold text-foreground lg:text-4xl">{{ title }}</h1>
        <p class="text-base text-muted-foreground">{{ description }}</p>
    </header>
</template>
