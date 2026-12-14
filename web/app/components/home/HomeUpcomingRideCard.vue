<script setup lang="ts">
import { formatCents } from '@/lib/money';
import { formatRideDate, formatSeats, toTimeInput } from '@/lib/ride-form';
import type { Ride } from '@/lib/rides-api';
import { ChevronRight, Clock, Users } from '@lucide/vue';

const props = defineProps<{ ride: Ride; driverName: string; driverAvatarUrl: string | null }>();

const inProgress = computed(() => props.ride.status === 'in_progress');
const schedule = computed(
    () => `${formatRideDate(props.ride.departureAt)}, ${toTimeInput(props.ride.departureAt)}`
);
</script>

<template>
    <NuxtLink
        to="/caronas"
        class="flex h-full flex-col gap-4 rounded-3xl p-5 glass-card transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
        :aria-label="`Carona de ${ride.origin.label} para ${ride.destination.label}, ${schedule}`"
    >
        <div class="flex items-start gap-3">
            <UserAvatar :name="driverName" :avatar-url="driverAvatarUrl" />
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <p class="truncate text-base font-bold text-foreground">{{ driverName }}</p>
                <p class="line-clamp-2 text-xs text-muted-foreground">
                    {{ ride.vehicle.model }} · {{ ride.vehicle.plate }}
                </p>
            </div>
            <Badge :variant="inProgress ? 'live' : 'warning'">
                {{ inProgress ? 'Em andamento' : 'Aguardando início' }}
            </Badge>
        </div>

        <RouteStops :origin="ride.origin.label" :destination="ride.destination.label" />

        <div class="mt-auto flex items-center gap-3 border-t border-border pt-3">
            <div class="flex flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                <span class="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock class="size-4" aria-hidden="true" />{{ schedule }}
                </span>
                <span class="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users class="size-4" aria-hidden="true" />{{ formatSeats(ride.seats) }}
                </span>
            </div>
            <span class="text-base font-extrabold text-foreground">
                {{ formatCents(ride.price.totalCents) }}
            </span>
            <ChevronRight class="size-5 text-muted-foreground" aria-hidden="true" />
        </div>
    </NuxtLink>
</template>
