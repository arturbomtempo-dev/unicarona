<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue';

const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === 'dark');

function toggle() {
    colorMode.preference = isDark.value ? 'light' : 'dark';
}
</script>

<template>
    <ClientOnly>
        <Button
            variant="ghost"
            size="icon"
            :aria-label="isDark ? 'Usar tema claro' : 'Usar tema escuro'"
            @click="toggle"
        >
            <Sun v-if="isDark" />
            <Moon v-else />
        </Button>
        <template #fallback>
            <span class="inline-block size-control-md" aria-hidden="true" />
        </template>
    </ClientOnly>
</template>
