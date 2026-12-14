<script setup lang="ts">
import { toApiError } from '@/lib/api-client';
import { formatCents } from '@/lib/money';
import {
    buildRideUpdate,
    formatSeats,
    maskTime,
    mapRideApiError,
    SEAT_OPTIONS,
    TIME_PLACEHOLDER,
    toDateInput,
    toTimeInput,
    validateDeparture,
} from '@/lib/ride-form';
import { updateRide, type Ride } from '@/lib/rides-api';
import { LoaderCircle } from '@lucide/vue';
import { toast } from 'vue-sonner';

const props = defineProps<{ ride: Ride | null }>();
const emit = defineEmits<{ updated: [ride: Ride] }>();
const open = defineModel<boolean>('open', { required: true });

const api = useApi();
const time = ref('');
const seats = ref('');
const saving = ref(false);
const timeError = ref<string>();
const generalError = ref('');

watch(
    () => [open.value, props.ride] as const,
    ([isOpen, ride]) => {
        if (!isOpen || !ride) return;
        time.value = toTimeInput(ride.departureAt);
        seats.value = String(ride.seats);
        timeError.value = undefined;
        generalError.value = '';
    },
    { immediate: true }
);

watch(time, () => {
    timeError.value = undefined;
});

async function onSubmit() {
    const ride = props.ride;
    if (!ride || saving.value) return;

    if (time.value !== toTimeInput(ride.departureAt)) {
        timeError.value = validateDeparture(toDateInput(new Date(ride.departureAt)), time.value);
        if (timeError.value) return;
    }
    const update = buildRideUpdate(ride, time.value, Number(seats.value));
    if (!update.departureAt && update.seats === undefined) {
        open.value = false;
        return;
    }

    saving.value = true;
    generalError.value = '';
    try {
        const updated = await updateRide(api, ride.id, update);
        toast.success('Carona atualizada.');
        emit('updated', updated);
        open.value = false;
    } catch (cause) {
        const mapped = mapRideApiError(toApiError(cause));
        timeError.value = mapped.fields.time;
        generalError.value = mapped.general ?? mapped.fields.seats ?? '';
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Dialog v-model:open="open">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Editar carona</DialogTitle>
                <DialogDescription
                    >Altere horário e vagas. O valor permanece fixo.</DialogDescription
                >
            </DialogHeader>

            <form v-if="ride" class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
                <FormField id="edit-ride-time" label="Horário" :error="timeError">
                    <Input
                        id="edit-ride-time"
                        :model-value="time"
                        inputmode="numeric"
                        maxlength="5"
                        :placeholder="TIME_PLACEHOLDER"
                        :aria-invalid="!!timeError"
                        :aria-describedby="timeError ? 'edit-ride-time-error' : undefined"
                        @update:model-value="time = maskTime(String($event))"
                    />
                </FormField>

                <FormField id="edit-ride-seats" label="Vagas">
                    <Select v-model="seats">
                        <SelectTrigger id="edit-ride-seats" class="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem
                                v-for="option in SEAT_OPTIONS"
                                :key="option"
                                :value="String(option)"
                            >
                                {{ formatSeats(option) }}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </FormField>

                <div
                    class="flex items-center justify-between gap-4 rounded-2xl bg-accent px-4 py-3"
                >
                    <span class="text-base text-foreground">Total por passageiro</span>
                    <span class="text-lg font-extrabold text-primary">
                        {{ formatCents(ride.price.totalCents) }}
                    </span>
                </div>

                <p
                    v-if="generalError"
                    class="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    role="alert"
                >
                    {{ generalError }}
                </p>

                <DialogFooter class="gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        :disabled="saving"
                        @click="open = false"
                    >
                        Cancelar
                    </Button>
                    <Button type="submit" variant="gradient" :disabled="saving" :aria-busy="saving">
                        <LoaderCircle v-if="saving" class="animate-spin" aria-hidden="true" />
                        {{ saving ? 'Salvando...' : 'Salvar carona' }}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>
</template>
