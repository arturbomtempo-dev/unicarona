<script setup lang="ts">
definePageMeta({ layout: 'landing', auth: 'guest' });

const description =
    'Caronas entre estudantes de Belo Horizonte, com preço fixo e tabelado, e-mail acadêmico ' +
    'verificado e acompanhamento da viagem em tempo real.';

useSeoMeta({
    title: 'UniCarona: caronas entre estudantes universitários',
    description,
    ogTitle: 'UniCarona: caronas entre estudantes universitários',
    ogDescription: description,
    ogType: 'website',
    ogLocale: 'pt_BR',
});
</script>

<template>
    <div class="flex flex-col gap-12 lg:gap-24">
        <LandingHero />
        <LandingHowItWorks />
        <LandingFeatures />
        <LandingPricing />
        <LandingSafety />
        <LandingCallToAction />
    </div>
</template>
