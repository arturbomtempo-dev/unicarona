<script setup lang="ts">
defineProps<{ id: string; title: string; description?: string }>();
</script>

<template>
    <section :id="id" class="flex scroll-mt-20 flex-col gap-4">
        <header class="flex flex-col gap-1">
            <h2 class="text-2xl font-extrabold text-foreground">{{ title }}</h2>
            <p v-if="description" class="text-sm text-muted-foreground">{{ description }}</p>
        </header>
        <slot />
    </section>
</template>
