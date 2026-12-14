<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue';

const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === 'dark');

function setDark(dark: boolean) {
    colorMode.preference = dark ? 'dark' : 'light';
}
</script>

<template>
    <ProfileTile title="Aparência">
        <template #icon>
            <ClientOnly>
                <Moon v-if="isDark" class="size-5" />
                <Sun v-else class="size-5" />
                <template #fallback><Sun class="size-5" /></template>
            </ClientOnly>
        </template>
        <template #subtitle>
            <ClientOnly>
                {{ isDark ? 'Tema escuro' : 'Tema claro' }}
                <template #fallback>Tema do sistema</template>
            </ClientOnly>
        </template>
        <template #trailing>
            <ClientOnly>
                <Switch
                    :model-value="isDark"
                    aria-label="Usar tema escuro"
                    @update:model-value="setDark"
                />
                <template #fallback>
                    <span class="inline-block h-6 w-11" aria-hidden="true" />
                </template>
            </ClientOnly>
        </template>
    </ProfileTile>
</template>
