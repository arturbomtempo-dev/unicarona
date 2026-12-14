<script setup lang="ts">
import { dockNavigation } from '@/lib/navigation';

const { user } = useAuth();
const items = computed(() => dockNavigation(user.value?.offersRides ?? false));
</script>

<template>
    <nav class="flex items-center gap-1 rounded-full p-1.5 glass-dock" aria-label="Menu principal">
        <NuxtLink
            v-for="item in items"
            :key="item.to"
            :to="item.to"
            class="flex h-control-xl min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-2xs font-bold text-muted-foreground transition-colors hover:text-foreground"
            exact-active-class="bg-primary-gradient text-primary-foreground shadow-primary hover:text-primary-foreground"
        >
            <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
            <span class="max-w-full truncate px-1">{{ item.shortLabel }}</span>
        </NuxtLink>
    </nav>
</template>
