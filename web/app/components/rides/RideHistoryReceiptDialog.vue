<script setup lang="ts">
import { formatCents } from '@/lib/money';
import {
    formatFullDate,
    rideHistoryDate,
    rideHistoryRateeName,
    rideHistoryRateLabel,
} from '@/lib/ride-history';
import { toTimeInput } from '@/lib/ride-form';
import type { RideHistoryEntry } from '@/lib/rides-api';
import { MAX_SCORE } from '@/lib/ratings-api';
import { Star } from '@lucide/vue';

const props = defineProps<{ ride: RideHistoryEntry | null; viewerName: string }>();
const open = defineModel<boolean>('open', { required: true });

const STARS = Array.from({ length: MAX_SCORE }, (_, index) => index + 1);

const ratings = computed(() => {
    const ride = props.ride;
    if (!ride) return null;
    return {
        given: ride.myRatings.map((rating) => ({
            ...rating,
            name: ride.role === 'driver' ? rideHistoryRateeName(ride, rating.rateeId) : null,
        })),
        received: ride.receivedRatings,
        rateLabel:
            ride.role === 'driver' && ride.pendingRatingCount > 0
                ? rideHistoryRateLabel(ride)
                : null,
    };
});

interface ReceiptRow {
    label: string;
    value: string;
}

const receipt = computed(() => {
    const ride = props.ride;
    if (!ride) return null;

    const route = `${ride.origin.label} → ${ride.destination.label}`;
    const departure = toTimeInput(ride.departureAt);
    const date = formatFullDate(rideHistoryDate(ride));

    if (ride.role === 'driver') {
        const passengers = ride.passengers.map((passenger) => passenger.name);
        const rows: ReceiptRow[] = [
            { label: 'Motorista', value: ride.driver.name },
            {
                label: passengers.length === 1 ? 'Passageiro' : 'Passageiros',
                value: passengers.length > 0 ? passengers.join(', ') : 'Nenhum',
            },
            { label: 'Trajeto', value: route },
            { label: 'Saída', value: departure },
            { label: 'Tarifa por passageiro', value: formatCents(ride.price.fareCents) },
        ];
        return {
            date,
            rows,
            totalLabel: 'Total recebido',
            total: formatCents(ride.earnedCents ?? 0),
            note: 'Soma dos pagamentos confirmados, já sem a taxa do PIX.',
        };
    }

    const rows: ReceiptRow[] = [
        { label: 'Passageiro', value: props.viewerName },
        { label: 'Motorista', value: ride.driver.name },
        { label: 'Trajeto', value: route },
        { label: 'Saída', value: departure },
        { label: 'Tarifa fixa', value: formatCents(ride.price.fareCents) },
        { label: 'Taxa de serviço', value: formatCents(ride.price.feeCents) },
    ];
    return {
        date,
        rows,
        totalLabel: 'Total pago',
        total: formatCents(ride.price.totalCents),
        note: null,
    };
});
</script>

<template>
    <Dialog v-model:open="open">
        <DialogScrollContent>
            <DialogHeader>
                <DialogTitle>Comprovante da carona</DialogTitle>
                <DialogDescription>
                    <template v-if="receipt">Viagem em {{ receipt.date }}.</template>
                </DialogDescription>
            </DialogHeader>

            <div
                v-if="receipt"
                class="flex flex-col gap-3 rounded-2xl border border-border bg-muted px-5 py-4"
            >
                <dl class="flex flex-col gap-3">
                    <div
                        v-for="row in receipt.rows"
                        :key="row.label"
                        class="flex items-start justify-between gap-4"
                    >
                        <dt class="text-base text-muted-foreground">{{ row.label }}</dt>
                        <dd class="text-right text-base font-bold text-foreground">
                            {{ row.value }}
                        </dd>
                    </div>
                </dl>
                <div class="flex items-center justify-between gap-4 border-t border-border pt-3">
                    <span class="text-lg font-extrabold text-foreground">
                        {{ receipt.totalLabel }}
                    </span>
                    <span class="text-lg font-extrabold text-primary">{{ receipt.total }}</span>
                </div>
                <p v-if="receipt.note" class="text-sm text-muted-foreground">
                    {{ receipt.note }}
                </p>
            </div>

            <section
                v-if="ratings"
                class="flex flex-col gap-4 rounded-2xl border border-border px-5 py-4"
                aria-label="Avaliações da corrida"
            >
                <div class="flex flex-col gap-2">
                    <h3 class="text-sm font-bold text-foreground">
                        {{ ratings.given.length > 1 ? 'Suas avaliações' : 'Sua avaliação' }}
                    </h3>
                    <p v-if="ratings.given.length === 0" class="text-sm text-muted-foreground">
                        Você ainda não avaliou esta corrida.
                    </p>
                    <div
                        v-for="rating in ratings.given"
                        :key="rating.rateeId"
                        class="flex flex-col gap-1"
                    >
                        <div class="flex items-center justify-between gap-3">
                            <span
                                v-if="rating.name"
                                class="truncate text-base font-bold text-foreground"
                            >
                                {{ rating.name }}
                            </span>
                            <span
                                class="flex shrink-0 gap-0.5"
                                role="img"
                                :aria-label="`Nota ${rating.score} de ${MAX_SCORE}`"
                            >
                                <Star
                                    v-for="star in STARS"
                                    :key="star"
                                    class="size-4"
                                    :class="
                                        star <= rating.score
                                            ? 'fill-primary text-primary'
                                            : 'text-muted-foreground'
                                    "
                                    aria-hidden="true"
                                />
                            </span>
                        </div>
                        <p v-if="rating.comment" class="text-sm text-muted-foreground">
                            {{ rating.comment }}
                        </p>
                    </div>
                </div>

                <div class="flex flex-col gap-2">
                    <h3 class="text-sm font-bold text-foreground">
                        {{
                            ratings.received.length > 1
                                ? 'Avaliações recebidas'
                                : 'Avaliação recebida'
                        }}
                    </h3>
                    <p v-if="ratings.received.length === 0" class="text-sm text-muted-foreground">
                        Ninguém avaliou você nesta corrida ainda.
                    </p>
                    <div
                        v-for="rating in ratings.received"
                        :key="rating.createdAt"
                        class="flex flex-col gap-1"
                    >
                        <span
                            class="flex gap-0.5"
                            role="img"
                            :aria-label="`Nota ${rating.score} de ${MAX_SCORE}`"
                        >
                            <Star
                                v-for="star in STARS"
                                :key="star"
                                class="size-4"
                                :class="
                                    star <= rating.score
                                        ? 'fill-primary text-primary'
                                        : 'text-muted-foreground'
                                "
                                aria-hidden="true"
                            />
                        </span>
                        <p v-if="rating.comment" class="text-sm text-muted-foreground">
                            {{ rating.comment }}
                        </p>
                    </div>
                </div>
            </section>

            <DialogFooter class="gap-2">
                <Button type="button" variant="outline" @click="open = false">Fechar</Button>
                <Button v-if="ratings?.rateLabel" as-child>
                    <NuxtLink :to="{ path: '/caronas', hash: '#avaliacoes' }" @click="open = false">
                        {{ ratings.rateLabel }}
                    </NuxtLink>
                </Button>
            </DialogFooter>
        </DialogScrollContent>
    </Dialog>
</template>
