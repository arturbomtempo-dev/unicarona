<script setup lang="ts">
import { formatAverageRating, type MetricsRole, type UserMetrics } from '@/lib/metrics-api';
import { formatCents } from '@/lib/money';
import { Car, CircleDollarSign, Star, Users } from '@lucide/vue';

const props = defineProps<{ data: UserMetrics; role: MetricsRole }>();

const isDriver = computed(() => props.role === 'driver');
const metrics = computed(() => props.data[props.role]);
const total = computed(() =>
    isDriver.value ? props.data.driver.totalEarnedCents : props.data.passenger.totalSpentCents
);
const cards = computed(() => [
    {
        label: isDriver.value ? 'Caronas oferecidas' : 'Caronas realizadas',
        value: String(metrics.value.completedRides),
        detail: 'Trajetos concluídos',
        icon: Car,
        tint: 'bg-primary/10 text-primary',
        muted: false,
    },
    ...(isDriver.value
        ? [
              {
                  label: 'Passageiros transportados',
                  value: String(props.data.driver.passengersTransported),
                  detail: 'Nas caronas concluídas',
                  icon: Users,
                  tint: 'bg-sky-soft text-sky',
                  muted: false,
              },
          ]
        : []),
    {
        label: 'Nota média recebida',
        value: formatAverageRating(metrics.value.averageRating),
        detail: `${metrics.value.ratingCount} ${metrics.value.ratingCount === 1 ? 'avaliação recebida' : 'avaliações recebidas'}`,
        icon: Star,
        tint: 'bg-live text-live-foreground',
        muted: metrics.value.averageRating === null,
    },
]);
</script>

<template>
    <div class="flex flex-col gap-4">
        <section
            class="flex flex-col gap-3 rounded-3xl border border-primary/20 bg-primary/10 p-6 sm:flex-row sm:items-center sm:gap-6 sm:p-8"
            aria-labelledby="metrics-total"
        >
            <span
                class="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
                aria-hidden="true"
            >
                <CircleDollarSign class="size-7" />
            </span>
            <div class="flex flex-col gap-1">
                <h2 id="metrics-total" class="text-sm font-bold text-primary">
                    {{ isDriver ? 'Total arrecadado' : 'Total gasto em caronas' }}
                </h2>
                <p class="text-3xl font-extrabold text-foreground sm:text-4xl">
                    {{ formatCents(total) }}
                </p>
                <p class="text-sm text-muted-foreground">
                    Em todo o seu histórico de caronas concluídas.
                </p>
            </div>
        </section>

        <dl class="grid gap-3" :class="isDriver ? 'sm:grid-cols-3' : 'sm:grid-cols-2'">
            <div
                v-for="card in cards"
                :key="card.label"
                class="flex flex-col gap-4 rounded-3xl p-5 glass-card"
            >
                <span
                    class="flex size-10 shrink-0 items-center justify-center rounded-full"
                    :class="card.tint"
                    aria-hidden="true"
                >
                    <component :is="card.icon" class="size-5" />
                </span>
                <div class="flex flex-col gap-0.5">
                    <dt class="text-xs font-bold text-muted-foreground">{{ card.label }}</dt>
                    <dd
                        class="order-first pb-1 font-extrabold text-foreground"
                        :class="card.muted ? 'text-base' : 'text-2xl'"
                    >
                        {{ card.value }}
                    </dd>
                    <dd class="text-xs text-muted-foreground">{{ card.detail }}</dd>
                </div>
            </div>
        </dl>

        <NoticeCard
            v-if="metrics.completedRides === 0"
            :icon="Car"
            title="Seu histórico começa na primeira carona"
            :description="
                isDriver
                    ? 'Conclua uma carona como motorista para acompanhar seus resultados aqui.'
                    : 'Pegue uma carona e, quando a corrida for concluída, seus resultados aparecem aqui.'
            "
        />
    </div>
</template>
