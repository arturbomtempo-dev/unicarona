<script setup lang="ts">
import { Car } from '@lucide/vue';
</script>

<template>
    <aside
        class="sticky top-0 isolate flex h-screen flex-col overflow-hidden p-12 text-primary-foreground"
    >
        <img
            src="/images/auth-background.jpg"
            alt=""
            class="absolute inset-0 -z-20 size-full object-cover"
            fetchpriority="high"
        />
        <div
            class="absolute inset-0 -z-10 bg-primary-gradient mix-blend-multiply"
            aria-hidden="true"
        />
        <div
            class="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-linear-to-t from-scrim to-transparent"
            aria-hidden="true"
        />

        <NuxtLink to="/" class="flex w-fit items-center gap-3 rounded-full">
            <span
                class="flex size-11 items-center justify-center rounded-full bg-primary-foreground/15"
            >
                <Car class="size-5" aria-hidden="true" />
            </span>
            <span class="flex flex-col">
                <span class="text-xl font-extrabold">UniCarona</span>
                <span class="text-sm text-primary-foreground/80">Mobilidade universitária</span>
            </span>
        </NuxtLink>

        <div class="mt-auto flex max-w-md flex-col gap-3">
            <h2 class="text-4xl font-extrabold">Caronas seguras entre estudantes de BH.</h2>
            <p class="text-lg text-primary-foreground/90">
                Divida o trajeto com colegas verificados.
            </p>
        </div>
    </aside>
</template>
