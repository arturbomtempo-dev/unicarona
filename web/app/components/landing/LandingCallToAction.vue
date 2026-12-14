<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';

import { SIGN_UP_ROUTE } from '@/lib/auth-redirect';
</script>

<template>
    <section
        aria-labelledby="titulo-chamada"
        class="grain flex flex-col items-center gap-4 rounded-3xl hero-card px-6 py-12 text-center text-primary-foreground shadow-primary sm:px-12"
    >
        <h2 id="titulo-chamada" class="max-w-md text-3xl font-extrabold text-balance">
            Pronto para dividir sua próxima carona?
        </h2>
        <p class="max-w-md text-sm text-primary-foreground/85">
            Cadastre-se com seu e-mail acadêmico e comece a buscar ou oferecer caronas em poucos
            minutos.
        </p>
        <Button as-child variant="inverse" size="lg" class="mt-2">
            <NuxtLink :to="SIGN_UP_ROUTE">
                Criar conta grátis
                <ChevronRight aria-hidden="true" />
            </NuxtLink>
        </Button>
    </section>
</template>
