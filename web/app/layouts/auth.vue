<script setup lang="ts">
import { Car } from '@lucide/vue';
</script>

<template>
    <div class="grid min-h-screen lg:grid-cols-2">
        <AuthBrandPanel class="hidden lg:flex" />

        <div class="relative flex min-h-screen flex-col bg-background">
            <div
                class="flex items-center justify-between px-4 pt-4 lg:absolute lg:top-4 lg:right-4 lg:p-0"
            >
                <NuxtLink
                    to="/"
                    class="flex items-center gap-2 text-lg font-extrabold text-foreground lg:hidden"
                >
                    <span
                        class="flex size-9 items-center justify-center rounded-full bg-primary-gradient text-primary-foreground"
                    >
                        <Car class="size-4" aria-hidden="true" />
                    </span>
                    UniCarona
                </NuxtLink>
                <ThemeToggle />
            </div>
            <main class="flex flex-1 justify-center px-4 py-8 lg:p-12">
                <div class="w-full max-w-md">
                    <slot />
                </div>
            </main>
        </div>
    </div>
</template>
