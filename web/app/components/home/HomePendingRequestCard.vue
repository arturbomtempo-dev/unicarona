<script setup lang="ts">
import { formatRideDate, toTimeInput } from '@/lib/ride-form';
import { formatRideRoute, type RideRequest } from '@/lib/ride-requests-api';
import { Clock } from '@lucide/vue';

const props = defineProps<{ request: RideRequest }>();

const route = computed(() =>
    formatRideRoute(props.request.ride.origin.label, props.request.ride.destination.label)
);
const schedule = computed(
    () =>
        `${formatRideDate(props.request.ride.departureAt)}, ${toTimeInput(props.request.ride.departureAt)}`
);
</script>

<template>
    <article class="flex flex-col gap-4 rounded-3xl p-5 glass-card sm:p-6">
        <div class="flex min-w-0 flex-1 items-start gap-3">
            <span
                class="flex size-12 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning"
                aria-hidden="true"
            >
                <Clock class="size-5" />
            </span>
            <div class="flex min-w-0 flex-1 flex-col items-start gap-1">
                <Badge variant="warning">Aguardando resposta do motorista</Badge>
                <p class="line-clamp-2 text-base font-bold text-foreground">{{ route }}</p>
                <p class="text-sm text-muted-foreground">{{ schedule }}</p>
            </div>
        </div>
    </article>
</template>
