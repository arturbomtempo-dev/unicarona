<script setup lang="ts">
import { Navigation, ShieldCheck, Star } from '@lucide/vue';

import { LANDING_SECTIONS } from '@/lib/landing';

const TRUST_ITEMS = [
    { icon: ShieldCheck, text: 'E-mail acadêmico verificado' },
    { icon: Star, text: 'Avaliações após cada corrida' },
    { icon: Navigation, text: 'Rastreamento em tempo real' },
];

const config = useRuntimeConfig();
const year = new Date().getFullYear();
</script>

<template>
    <footer class="border-t">
        <div class="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-12 sm:px-6 lg:px-10">
            <div class="grid gap-10 md:grid-cols-3">
                <div class="flex flex-col gap-4">
                    <NuxtLink
                        to="/"
                        class="w-fit rounded-full"
                        aria-label="UniCarona, página inicial"
                    >
                        <BrandMark compact />
                    </NuxtLink>
                    <p class="max-w-xs text-sm text-muted-foreground">
                        Caronas entre estudantes de Belo Horizonte, com preço tabelado e e-mail
                        acadêmico verificado. Feito para a comunidade universitária.
                    </p>
                </div>

                <nav aria-labelledby="rodape-navegacao" class="flex flex-col gap-4">
                    <h2
                        id="rodape-navegacao"
                        class="text-xs font-bold text-muted-foreground uppercase"
                    >
                        Navegação
                    </h2>
                    <ul class="flex flex-col gap-3">
                        <li v-for="section in LANDING_SECTIONS" :key="section.id">
                            <NuxtLink
                                :to="{ hash: `#${section.id}` }"
                                class="text-sm text-foreground hover:text-primary"
                            >
                                {{ section.label }}
                            </NuxtLink>
                        </li>
                        <li v-if="config.public.designSystemEnabled">
                            <NuxtLink
                                to="/design-system"
                                class="text-sm text-foreground hover:text-primary"
                            >
                                Design system
                            </NuxtLink>
                        </li>
                    </ul>
                </nav>

                <div class="flex flex-col gap-4">
                    <h2 class="text-xs font-bold text-muted-foreground uppercase">Confiança</h2>
                    <ul class="flex flex-col gap-3">
                        <li
                            v-for="item in TRUST_ITEMS"
                            :key="item.text"
                            class="flex items-center gap-2 text-sm text-foreground"
                        >
                            <component
                                :is="item.icon"
                                class="size-4 shrink-0 text-primary"
                                aria-hidden="true"
                            />
                            {{ item.text }}
                        </li>
                    </ul>
                </div>
            </div>

            <div
                class="flex flex-col gap-2 border-t pt-6 text-xs text-muted-foreground sm:flex-row sm:justify-between"
            >
                <p>© {{ year }} UniCarona · Protótipo acadêmico de mobilidade universitária.</p>
                <p>Belo Horizonte, MG</p>
            </div>
        </div>
    </footer>
</template>
