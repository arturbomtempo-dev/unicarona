<script setup lang="ts">
import { formatCents } from '@/lib/money';
import {
    rideHistoryAmountCents,
    rideHistoryCounterpart,
    rideHistoryDate,
    rideHistoryRatingStatus,
} from '@/lib/ride-history';
import { formatRideDate } from '@/lib/ride-form';
import type { RideHistoryEntry } from '@/lib/rides-api';
import { Check, FileText } from '@lucide/vue';

const props = defineProps<{ ride: RideHistoryEntry }>();
defineEmits<{ open: [ride: RideHistoryEntry] }>();

const RATING_BADGE = {
    rated: { label: 'Avaliada', variant: 'success' },
    pending: { label: 'Avaliação pendente', variant: 'warning' },
} as const;

const ratingBadge = computed(() => {
    const status = rideHistoryRatingStatus(props.ride);
    return status ? RATING_BADGE[status] : null;
});

const route = computed(() => `${props.ride.origin.label} → ${props.ride.destination.label}`);
const details = computed(() =>
    [
        formatRideDate(rideHistoryDate(props.ride).toISOString()),
        rideHistoryCounterpart(props.ride),
        formatCents(rideHistoryAmountCents(props.ride)),
    ]
        .filter(Boolean)
        .join(' · ')
);
const ariaLabel = computed(() =>
    [`Ver comprovante: ${route.value}`, details.value, ratingBadge.value?.label.toLowerCase()]
        .filter(Boolean)
        .join(', ')
);
</script>

<template>
    <button
        type="button"
        class="flex w-full items-center gap-4 rounded-3xl p-4 text-left glass-card transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="ariaLabel"
        @click="$emit('open', ride)"
    >
        <span
            class="flex size-12 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"
            aria-hidden="true"
        >
            <Check class="size-5" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="truncate text-base font-bold text-foreground">{{ route }}</span>
            <span class="text-sm text-muted-foreground">{{ details }}</span>
            <Badge v-if="ratingBadge" :variant="ratingBadge.variant" class="mt-1">
                {{ ratingBadge.label }}
            </Badge>
        </span>
        <span
            class="flex shrink-0 items-center gap-1.5 rounded-full bg-secondary px-3 py-2 text-sm font-bold text-secondary-foreground"
            aria-hidden="true"
        >
            <FileText class="size-4" />
            Ver
        </span>
    </button>
</template>
