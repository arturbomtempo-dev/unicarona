<script setup lang="ts">
import { HOME_ROUTE } from '@/lib/auth-redirect';

const { collapsed } = useSidebar();
const route = useRoute();
const mainPadding = computed(() => (route.meta.headerHasTitle ? 'pt-6 lg:pt-8' : 'pt-6 lg:pt-12'));
</script>

<template>
    <div class="min-h-screen bg-app">
        <a
            href="#conteudo"
            class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
            Pular para o conteúdo
        </a>
        <AppSidebar
            class="fixed inset-y-0 left-0 z-30 hidden lg:flex"
            :class="collapsed ? 'w-20' : 'w-72'"
        />
        <div
            class="transition-[padding] duration-200 ease-out"
            :class="collapsed ? 'lg:pl-20' : 'lg:pl-72'"
        >
            <header
                class="sticky top-0 z-20 flex items-center gap-4 px-4 py-3 glass-header lg:px-10 lg:py-4"
            >
                <slot name="header">
                    <NuxtLink
                        :to="HOME_ROUTE"
                        class="rounded-full lg:hidden"
                        aria-label="UniCarona, ir para o início"
                    >
                        <BrandMark compact />
                    </NuxtLink>
                    <ThemeToggle class="ml-auto" />
                </slot>
            </header>
            <main
                id="conteudo"
                class="mx-auto w-full max-w-6xl px-4 pb-28 sm:px-6 lg:px-10 lg:pb-12"
                :class="mainPadding"
            >
                <slot />
            </main>
        </div>
        <AppDock class="fixed inset-x-4 bottom-4 z-30 lg:hidden" />
    </div>
</template>
