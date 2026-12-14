<script setup lang="ts">
import {
    ChartColumn,
    CircleDollarSign,
    GraduationCap,
    Navigation,
    QrCode,
    Star,
} from '@lucide/vue';

const FEATURES = [
    {
        icon: GraduationCap,
        title: 'Verificação acadêmica',
        text: 'Só entra quem tem e-mail institucional válido, da PUC Minas, UFMG, CEFET-MG e outras.',
    },
    {
        icon: CircleDollarSign,
        title: 'Preço fixo e transparente',
        text: 'Tarifa municipal mais taxa de conveniência, sempre exibidas antes da confirmação. Sem tarifa dinâmica.',
    },
    {
        icon: Star,
        title: 'Avaliações em duas vias',
        text: 'Motoristas e passageiras se avaliam após cada corrida, construindo um histórico de confiança.',
    },
    {
        icon: Navigation,
        title: 'Rastreamento ao vivo',
        text: 'Mapa com o trajeto, posição do carro e status da viagem em tempo real, com botão de SOS.',
    },
    {
        icon: QrCode,
        title: 'Pagamento pelo Pix',
        text: 'QR Code gerado na aprovação da vaga, sem precisar sair do app ou lidar com dinheiro.',
    },
    {
        icon: ChartColumn,
        title: 'Painel de economia',
        text: 'Painéis mostram as caronas realizadas, a nota média e quanto você economizou no mês.',
    },
];
</script>

<template>
    <section
        id="recursos"
        aria-labelledby="titulo-recursos"
        class="flex scroll-mt-20 flex-col gap-8"
    >
        <LandingSectionHeading
            id="titulo-recursos"
            title="Tudo o que uma carona universitária precisa"
            description="Recursos pensados para dar confiança a quem oferece e a quem pega carona todo dia."
        />
        <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li
                v-for="feature in FEATURES"
                :key="feature.title"
                class="flex flex-col gap-3 rounded-3xl p-6 glass-card"
            >
                <span
                    class="flex size-10 items-center justify-center rounded-full bg-secondary text-primary"
                >
                    <component :is="feature.icon" class="size-5" aria-hidden="true" />
                </span>
                <h3 class="text-sm font-bold text-foreground">{{ feature.title }}</h3>
                <p class="text-sm text-muted-foreground">{{ feature.text }}</p>
            </li>
        </ul>
    </section>
</template>
