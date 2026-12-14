<script setup lang="ts">
import {
    Car,
    GraduationCap,
    Navigation,
    QrCode,
    Search,
    ShieldCheck,
    UserCheck,
    Wallet,
} from '@lucide/vue';
import type { Component } from 'vue';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';

type Role = 'passenger' | 'driver';

interface Step {
    icon: Component;
    title: string;
    text: string;
}

const ROLES: { value: Role; label: string }[] = [
    { value: 'passenger', label: 'Sou passageira' },
    { value: 'driver', label: 'Sou motorista' },
];

const STEPS: Record<Role, Step[]> = {
    passenger: [
        {
            icon: GraduationCap,
            title: 'Cadastre-se com e-mail acadêmico',
            text: 'Confirmamos seu vínculo com a universidade pelo domínio .edu.br antes de liberar o acesso.',
        },
        {
            icon: Search,
            title: 'Busque seu trajeto',
            text: 'Informe origem, destino e horário. Sugerimos campi e estações próximas automaticamente.',
        },
        {
            icon: QrCode,
            title: 'Solicite a vaga e pague pelo Pix',
            text: 'O motorista aprova o pedido e você paga o valor fixo com QR Code na hora.',
        },
        {
            icon: Navigation,
            title: 'Acompanhe em tempo real',
            text: 'Veja o motorista se aproximando no mapa, com botão de SOS sempre visível.',
        },
    ],
    driver: [
        {
            icon: ShieldCheck,
            title: 'Verifique seu e-mail acadêmico',
            text: 'Cadastro único: a mesma conta funciona como motorista e passageira.',
        },
        {
            icon: Wallet,
            title: 'Configure sua carteira digital',
            text: 'Antes de publicar uma carona, você cria a carteira que recebe os pagamentos pelo Pix.',
        },
        {
            icon: Car,
            title: 'Publique sua carona',
            text: 'Defina origem, destino, horário, vagas e dados do veículo. O preço já vem tabelado.',
        },
        {
            icon: UserCheck,
            title: 'Aprove passageiros e receba',
            text: 'Veja o perfil e a nota de quem solicitou, aprove com um toque e receba pelo Pix.',
        },
    ],
};

const role = ref<Role>('passenger');
</script>

<template>
    <section id="como-funciona" aria-labelledby="titulo-como-funciona" class="scroll-mt-20">
        <TabsRoot v-model="role" class="flex flex-col gap-8">
            <div class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <LandingSectionHeading
                    id="titulo-como-funciona"
                    title="Como funciona"
                    description="Uma única conta serve para os dois papéis. Escolha um dos lados para ver o passo a passo."
                />
                <TabsList
                    aria-label="Escolha o seu papel"
                    class="flex w-full shrink-0 rounded-full border bg-card p-1 sm:w-auto"
                >
                    <TabsTrigger
                        v-for="option in ROLES"
                        :key="option.value"
                        :value="option.value"
                        class="h-10 flex-1 rounded-full px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-primary sm:flex-none"
                    >
                        {{ option.label }}
                    </TabsTrigger>
                </TabsList>
            </div>

            <TabsContent v-for="option in ROLES" :key="option.value" :value="option.value">
                <ol class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
                    <li
                        v-for="(step, index) in STEPS[option.value]"
                        :key="step.title"
                        class="relative flex flex-col gap-3 rounded-3xl p-6 glass-card"
                    >
                        <span
                            class="absolute -top-3 -left-3 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-primary"
                            aria-hidden="true"
                        >
                            {{ index + 1 }}
                        </span>
                        <span
                            class="flex size-10 items-center justify-center rounded-full bg-secondary text-primary"
                        >
                            <component :is="step.icon" class="size-5" aria-hidden="true" />
                        </span>
                        <h3 class="text-sm font-bold text-foreground">
                            <span class="sr-only">Passo {{ index + 1 }}: </span>{{ step.title }}
                        </h3>
                        <p class="text-sm text-muted-foreground">{{ step.text }}</p>
                    </li>
                </ol>
            </TabsContent>
        </TabsRoot>
    </section>
</template>
