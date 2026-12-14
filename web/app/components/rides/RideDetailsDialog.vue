<script setup lang="ts">
import { formatCents } from '@/lib/money';
import { formatLongDate, formatSeats, toDateInput, toTimeInput } from '@/lib/ride-form';
import type { Ride } from '@/lib/rides-api';
import { Pencil, X } from '@lucide/vue';

const props = defineProps<{ ride: Ride | null }>();
const emit = defineEmits<{ edit: [ride: Ride]; cancel: [ride: Ride] }>();
const open = defineModel<boolean>('open', { required: true });

const status = computed(() => (props.ride?.status === 'in_progress' ? 'in-progress' : 'pending'));
const editable = computed(() => props.ride?.status === 'published');

const details = computed(() => {
    const ride = props.ride;
    if (!ride) return [];
    return [
        { label: 'Data', value: formatLongDate(toDateInput(new Date(ride.departureAt))) },
        { label: 'Horário de saída', value: toTimeInput(ride.departureAt) },
        { label: 'Vagas', value: formatSeats(ride.seats) },
        { label: 'Carro', value: `${ride.vehicle.model} · ${ride.vehicle.plate}` },
    ];
});

const prices = computed(() => {
    const price = props.ride?.price;
    if (!price) return [];
    return [
        { label: 'Tarifa', value: formatCents(price.fareCents) },
        { label: 'Taxa de serviço', value: formatCents(price.feeCents) },
    ];
});

function act(action: 'edit' | 'cancel') {
    const ride = props.ride;
    if (!ride) return;
    open.value = false;
    if (action === 'edit') emit('edit', ride);
    else emit('cancel', ride);
}
</script>

<template>
    <Dialog v-model:open="open">
        <DialogContent>
            <DialogHeader>
                <div class="flex items-center gap-3">
                    <DialogTitle>Detalhes da carona</DialogTitle>
                    <StatusBadge :status="status" />
                </div>
                <DialogDescription>Tudo sobre esta carona que você oferece.</DialogDescription>
            </DialogHeader>

            <template v-if="ride">
                <RouteStops
                    full
                    class="rounded-2xl bg-muted/50 p-4"
                    :origin="ride.origin.label"
                    :destination="ride.destination.label"
                />

                <dl class="grid grid-cols-2 gap-4">
                    <div v-for="item in details" :key="item.label" class="flex flex-col gap-0.5">
                        <dt class="text-xs text-muted-foreground">{{ item.label }}</dt>
                        <dd class="text-sm font-bold wrap-break-word text-foreground">
                            {{ item.value }}
                        </dd>
                    </div>
                </dl>

                <dl class="flex flex-col gap-2 border-t border-border pt-4">
                    <div
                        v-for="item in prices"
                        :key="item.label"
                        class="flex items-center justify-between gap-3 text-sm"
                    >
                        <dt class="text-muted-foreground">{{ item.label }}</dt>
                        <dd class="text-foreground">{{ item.value }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                        <dt class="text-base font-bold text-foreground">Cada passageiro paga</dt>
                        <dd class="text-lg font-extrabold text-foreground">
                            {{ formatCents(ride.price.totalCents) }}
                        </dd>
                    </div>
                </dl>

                <DialogFooter v-if="editable" class="grid grid-cols-2 gap-3">
                    <Button variant="outline" @click="act('edit')">
                        <Pencil aria-hidden="true" />
                        Editar
                    </Button>
                    <Button variant="destructive" @click="act('cancel')">
                        <X aria-hidden="true" />
                        Cancelar
                    </Button>
                </DialogFooter>
            </template>
        </DialogContent>
    </Dialog>
</template>
