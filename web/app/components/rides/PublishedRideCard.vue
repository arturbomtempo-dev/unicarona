<script setup lang="ts">
import { formatCents } from '@/lib/money';
import { formatRideSchedule } from '@/lib/ride-form';
import type { Ride } from '@/lib/rides-api';
import { ChevronRight, Clock, Pencil, X } from '@lucide/vue';

const props = defineProps<{ ride: Ride }>();
defineEmits<{ open: [ride: Ride]; edit: [ride: Ride]; cancel: [ride: Ride] }>();

const status = computed(() => (props.ride.status === 'in_progress' ? 'in-progress' : 'pending'));
const editable = computed(() => props.ride.status === 'published');
</script>

<template>
    <article
        class="flex h-full flex-col gap-4 rounded-3xl p-5 glass-card transition-colors hover:bg-accent/40 sm:p-6"
    >
        <button
            type="button"
            class="-m-2 flex flex-1 flex-col gap-4 rounded-2xl p-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            :aria-label="`Ver detalhes da carona ${ride.origin.label} até ${ride.destination.label}`"
            @click="$emit('open', ride)"
        >
            <span class="flex w-full items-start justify-between gap-3">
                <RouteStops
                    class="min-w-0 flex-1"
                    :origin="ride.origin.label"
                    :destination="ride.destination.label"
                />
                <StatusBadge :status="status" class="shrink-0" />
            </span>

            <span class="mt-auto flex w-full items-center gap-3 border-t border-border pt-3">
                <span class="flex flex-1 items-center gap-1.5 text-sm font-bold text-foreground">
                    <Clock class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{{
                        formatRideSchedule(ride)
                    }}
                </span>
                <span class="text-base font-extrabold text-foreground">
                    {{ formatCents(ride.price.totalCents) }}
                </span>
            </span>

            <span class="flex items-center gap-1 text-sm font-bold text-primary" aria-hidden="true">
                Ver detalhes
                <ChevronRight class="size-4" />
            </span>
        </button>

        <div v-if="editable" class="grid grid-cols-2 gap-3">
            <Button variant="outline" @click="$emit('edit', ride)">
                <Pencil aria-hidden="true" />
                Editar
            </Button>
            <Button variant="destructive" @click="$emit('cancel', ride)">
                <X aria-hidden="true" />
                Cancelar
            </Button>
        </div>
    </article>
</template>
