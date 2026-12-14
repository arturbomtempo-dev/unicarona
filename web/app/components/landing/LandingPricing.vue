<script setup lang="ts">
import { CONVENIENCE_FEE_CENTS, SAMPLE_FARE_CENTS, SAMPLE_TOTAL_CENTS } from '@/lib/landing';
import { formatCents } from '@/lib/money';
</script>

<template>
    <section
        id="preco"
        aria-labelledby="titulo-preco"
        class="grain grid scroll-mt-20 items-center gap-8 rounded-3xl hero-card p-6 text-primary-foreground shadow-primary sm:p-10 lg:grid-cols-2 lg:gap-12 lg:p-12"
    >
        <div class="flex flex-col gap-4">
            <span class="w-fit rounded-full bg-primary-foreground/15 px-3 py-1 text-2xs font-bold">
                Tarifa municipal tabelada
            </span>
            <h2 id="titulo-preco" class="text-3xl font-extrabold text-balance">
                Preço fixo, sem surpresa e sem tarifa dinâmica.
            </h2>
            <p class="text-sm text-primary-foreground/85">
                O valor da carona segue a tarifa de transporte vigente no município. O motorista não
                escolhe o preço: ele já vem definido e fica travado no anúncio, igual para todos os
                passageiros.
            </p>
        </div>

        <dl class="flex flex-col gap-3 rounded-2xl bg-primary-foreground/15 p-6 text-sm">
            <div class="flex items-center justify-between gap-4 text-primary-foreground/85">
                <dt>Preço fixo da carona</dt>
                <dd>{{ formatCents(SAMPLE_FARE_CENTS) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-4 text-primary-foreground/85">
                <dt>Taxa de conveniência</dt>
                <dd>{{ formatCents(CONVENIENCE_FEE_CENTS) }}</dd>
            </div>
            <div
                class="mt-1 flex items-center justify-between gap-4 border-t border-primary-foreground/20 pt-4 text-base font-extrabold"
            >
                <dt>Total pago pela passageira</dt>
                <dd>{{ formatCents(SAMPLE_TOTAL_CENTS) }}</dd>
            </div>
        </dl>
    </section>
</template>
