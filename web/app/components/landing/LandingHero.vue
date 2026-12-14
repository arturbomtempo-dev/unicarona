<script setup lang="ts">
import { ChevronRight, Clock, ShieldCheck, Star, Users } from '@lucide/vue';

import { SIGN_UP_ROUTE } from '@/lib/auth-redirect';
import { LAUNCH_UNIVERSITIES, SAMPLE_TOTAL_CENTS } from '@/lib/landing';
import { formatCents } from '@/lib/money';
</script>

<template>
    <section
        aria-labelledby="titulo-inicio"
        class="grid items-center gap-12 pt-8 lg:grid-cols-12 lg:pt-24"
    >
        <div class="flex flex-col gap-6 lg:col-span-7">
            <h1
                id="titulo-inicio"
                class="max-w-md text-4xl font-extrabold text-balance text-foreground lg:text-5xl"
            >
                Caronas entre estudantes, com preço justo e trajeto seguro.
            </h1>
            <p class="max-w-lg text-base text-muted-foreground">
                O UniCarona conecta quem estuda nos campi de Belo Horizonte para dividir o trajeto
                de casa até a faculdade. Tarifa fixa e tabelada, e-mail institucional verificado e
                rastreamento em tempo real, sem surpresas no preço nem no caminho.
            </p>
            <div class="flex flex-col gap-3 sm:flex-row">
                <Button as-child variant="gradient" size="lg">
                    <NuxtLink :to="SIGN_UP_ROUTE">
                        Criar conta grátis
                        <ChevronRight aria-hidden="true" />
                    </NuxtLink>
                </Button>
                <Button as-child variant="outline" size="lg">
                    <NuxtLink :to="{ hash: '#como-funciona' }">Ver como funciona</NuxtLink>
                </Button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-medium text-muted-foreground">Já disponível para</span>
                <ul class="flex flex-wrap gap-2">
                    <li
                        v-for="university in LAUNCH_UNIVERSITIES"
                        :key="university"
                        class="rounded-full border bg-card px-3 py-1 text-xs font-semibold text-foreground"
                    >
                        {{ university }}
                    </li>
                </ul>
            </div>
        </div>

        <figure
            class="relative mx-auto w-full max-w-md pb-4 lg:col-span-5 lg:mr-0"
            aria-label="Exemplo de carona aprovada no UniCarona"
        >
            <div class="flex flex-col gap-5 rounded-3xl p-5 glass-card">
                <div class="flex items-center gap-3">
                    <UserAvatar name="Bruno Andrade" class="size-control-md" />
                    <div class="flex min-w-0 flex-1 flex-col">
                        <span class="text-sm font-bold text-foreground">Bruno Andrade</span>
                        <span class="flex items-center gap-1 text-xs text-muted-foreground">
                            <Star class="size-3 fill-current text-warning" aria-hidden="true" />
                            <span>4,9 · Chevrolet Onix branco</span>
                        </span>
                    </div>
                    <StatusBadge status="approved" />
                </div>

                <ol class="relative flex flex-col gap-5">
                    <span
                        class="absolute top-4 bottom-4 left-1 border-l-2 border-dashed"
                        aria-hidden="true"
                    />
                    <li class="relative flex gap-3">
                        <span
                            class="mt-1 size-3 shrink-0 rounded-full bg-primary ring-4 ring-secondary"
                            aria-hidden="true"
                        />
                        <span class="flex flex-col">
                            <span class="text-xs text-muted-foreground">Origem</span>
                            <span class="text-sm font-semibold text-foreground"
                                >Estação Gameleira</span
                            >
                        </span>
                    </li>
                    <li class="relative flex gap-3">
                        <span
                            class="mt-1 size-3 shrink-0 rounded-full bg-success ring-4 ring-success-soft"
                            aria-hidden="true"
                        />
                        <span class="flex flex-col">
                            <span class="text-xs text-muted-foreground">Destino</span>
                            <span class="text-sm font-semibold text-foreground"
                                >PUC Minas · Coração Eucarístico</span
                            >
                        </span>
                    </li>
                </ol>

                <div class="flex items-center gap-4 border-t pt-4 text-xs text-muted-foreground">
                    <span class="flex items-center gap-1">
                        <Clock class="size-4" aria-hidden="true" />
                        07:20
                    </span>
                    <span class="flex items-center gap-1">
                        <Users class="size-4" aria-hidden="true" />
                        2 vagas
                    </span>
                    <span class="ml-auto text-lg font-extrabold text-foreground">
                        {{ formatCents(SAMPLE_TOTAL_CENTS) }}
                    </span>
                </div>
            </div>

            <div
                class="absolute bottom-0 left-4 flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-foreground glass-card sm:-left-6"
            >
                <ShieldCheck class="size-4 text-success" aria-hidden="true" />
                E-mail acadêmico verificado
            </div>
        </figure>
    </section>
</template>
