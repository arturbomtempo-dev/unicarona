<script setup lang="ts">
import { Menu, X } from '@lucide/vue';
import { onKeyStroke } from '@vueuse/core';

import { LOGIN_ROUTE, SIGN_UP_ROUTE } from '@/lib/auth-redirect';
import { LANDING_SECTIONS } from '@/lib/landing';

const menuOpen = ref(false);
const route = useRoute();

watch(
    () => route.hash,
    () => (menuOpen.value = false)
);

onKeyStroke('Escape', () => (menuOpen.value = false));
</script>

<template>
    <header class="sticky top-0 z-30 glass-header">
        <div class="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6 lg:px-10">
            <NuxtLink to="/" class="rounded-full" aria-label="UniCarona, página inicial">
                <BrandMark compact />
            </NuxtLink>

            <nav aria-label="Seções da página" class="mx-auto hidden lg:block">
                <ul class="flex items-center gap-1">
                    <li v-for="section in LANDING_SECTIONS" :key="section.id">
                        <NuxtLink
                            :to="{ hash: `#${section.id}` }"
                            class="rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                            {{ section.label }}
                        </NuxtLink>
                    </li>
                </ul>
            </nav>

            <div class="ml-auto flex items-center gap-2 lg:ml-0">
                <ThemeToggle />
                <Button as-child variant="ghost" class="hidden sm:inline-flex">
                    <NuxtLink :to="LOGIN_ROUTE">Entrar</NuxtLink>
                </Button>
                <Button as-child variant="gradient" class="hidden sm:inline-flex">
                    <NuxtLink :to="SIGN_UP_ROUTE">Criar conta</NuxtLink>
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    class="lg:hidden"
                    :aria-label="menuOpen ? 'Fechar menu' : 'Abrir menu'"
                    :aria-expanded="menuOpen"
                    aria-controls="menu-da-pagina-inicial"
                    @click="menuOpen = !menuOpen"
                >
                    <X v-if="menuOpen" />
                    <Menu v-else />
                </Button>
            </div>
        </div>

        <nav
            v-show="menuOpen"
            id="menu-da-pagina-inicial"
            aria-label="Menu"
            class="border-t px-4 pt-3 pb-5 sm:px-6 lg:hidden"
        >
            <ul class="flex flex-col gap-1">
                <li v-for="section in LANDING_SECTIONS" :key="section.id">
                    <NuxtLink
                        :to="{ hash: `#${section.id}` }"
                        class="flex h-control-md items-center rounded-full px-4 text-base font-medium text-foreground hover:bg-accent"
                        @click="menuOpen = false"
                    >
                        {{ section.label }}
                    </NuxtLink>
                </li>
            </ul>
            <div class="mt-4 grid grid-cols-2 gap-3 sm:hidden">
                <Button as-child variant="outline">
                    <NuxtLink :to="LOGIN_ROUTE">Entrar</NuxtLink>
                </Button>
                <Button as-child variant="gradient">
                    <NuxtLink :to="SIGN_UP_ROUTE">Criar conta</NuxtLink>
                </Button>
            </div>
        </nav>
    </header>
</template>
