<script setup lang="ts">
import { Check, GraduationCap, MapPin, Navigation, Star, TriangleAlert } from '@lucide/vue';

const SAFEGUARDS = [
    {
        icon: GraduationCap,
        text: 'Acesso restrito a quem tem e-mail institucional .edu.br verificado.',
    },
    {
        icon: Star,
        text: 'Nota e histórico de avaliações visíveis antes de aprovar ou solicitar uma vaga.',
    },
    {
        icon: Navigation,
        text: 'Mapa em tempo real com o trajeto e a posição do veículo durante a corrida.',
    },
    {
        icon: TriangleAlert,
        text: 'Botão de SOS sempre acessível durante o acompanhamento da viagem.',
    },
];
</script>

<template>
    <section
        id="seguranca"
        aria-labelledby="titulo-seguranca"
        class="grid scroll-mt-20 items-center gap-10 lg:grid-cols-2 lg:gap-12"
    >
        <div class="flex flex-col gap-6">
            <LandingSectionHeading
                id="titulo-seguranca"
                title="Segurança em cada etapa da viagem"
                description="Da verificação de quem entra até o acompanhamento em tempo real, o UniCarona foi construído para reduzir a incerteza de quem dirige e de quem pega a carona."
            />
            <ul class="flex flex-col gap-4">
                <li v-for="item in SAFEGUARDS" :key="item.text" class="flex items-start gap-3">
                    <span
                        class="flex size-8 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"
                    >
                        <component :is="item.icon" class="size-4" aria-hidden="true" />
                    </span>
                    <span class="pt-1 text-sm text-foreground">{{ item.text }}</span>
                </li>
            </ul>
        </div>

        <div class="flex flex-col gap-4 rounded-3xl p-4 glass-card sm:p-5">
            <span class="flex items-center gap-2 text-sm font-bold text-foreground">
                <MapPin class="size-4 text-primary" aria-hidden="true" />
                Acompanhamento ao vivo
            </span>
            <div class="aspect-5/2 overflow-hidden rounded-2xl border sm:aspect-3/1">
                <LandingRouteMap />
            </div>
            <div class="flex items-center justify-between gap-4 text-xs">
                <span class="flex items-center gap-2 font-bold text-foreground">
                    <Check class="size-4 text-success" aria-hidden="true" />
                    Motorista a caminho
                </span>
                <span class="text-muted-foreground">Faltam 8 min</span>
            </div>
        </div>
    </section>
</template>
