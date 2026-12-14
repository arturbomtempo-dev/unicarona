<script setup lang="ts">
import { toApiError } from '@/lib/api-client';
import { formatCents } from '@/lib/money';
import {
    emptyRideValues,
    mapRideApiError,
    PLATE_PLACEHOLDER,
    SEAT_OPTIONS,
    maskTime,
    TIME_PLACEHOLDER,
    toPublishRideInput,
    validateRide,
    type RideErrors,
    type RideField,
} from '@/lib/ride-form';
import { fetchRidePricing, publishRide, type Ride, type RidePrice } from '@/lib/rides-api';
import { CircleDollarSign, LoaderCircle, Plus } from '@lucide/vue';
import { toast } from 'vue-sonner';

const emit = defineEmits<{ published: [ride: Ride] }>();

const api = useApi();
const values = reactive(emptyRideValues());
const serverErrors = reactive<RideErrors>({});
const touched = reactive(new Set<RideField>());
const submitAttempted = ref(false);
const saving = ref(false);
const generalError = ref('');
const price = ref<RidePrice | null>(null);
const priceFailed = ref(false);

const errors = computed(() => validateRide(values));
const isValid = computed(() => Object.keys(errors.value).length === 0);

for (const field of Object.keys(values) as RideField[]) {
    watch(
        () => values[field],
        () => {
            serverErrors[field] = undefined;
            generalError.value = '';
        }
    );
}

async function loadPrice() {
    priceFailed.value = false;
    try {
        price.value = await fetchRidePricing(api);
    } catch {
        priceFailed.value = true;
    }
}

onMounted(loadPrice);

function errorFor(field: RideField): string | undefined {
    const shown = touched.has(field) || submitAttempted.value;
    return (shown ? errors.value[field] : undefined) ?? serverErrors[field];
}

function describedBy(field: RideField): string | undefined {
    return errorFor(field) ? `ride-${field}-error` : undefined;
}

function reset() {
    Object.assign(values, emptyRideValues());
    touched.clear();
    submitAttempted.value = false;
}

async function onSubmit() {
    submitAttempted.value = true;
    if (!isValid.value || saving.value) return;

    saving.value = true;
    generalError.value = '';
    try {
        const ride = await publishRide(api, toPublishRideInput(values));
        toast.success('Carona publicada.', {
            description: 'Ela já aparece para os passageiros na busca.',
        });
        reset();
        emit('published', ride);
    } catch (cause) {
        const mapped = mapRideApiError(toApiError(cause));
        Object.assign(serverErrors, mapped.fields);
        generalError.value = mapped.general ?? '';
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <form class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
        <FormField id="ride-origin" label="Origem" :error="errorFor('origin')">
            <PlaceAutocomplete
                id="ride-origin"
                v-model="values.origin"
                placeholder="De onde você sai?"
                :invalid="!!errorFor('origin')"
                :described-by="describedBy('origin')"
                @blur="touched.add('origin')"
            />
        </FormField>

        <FormField id="ride-destination" label="Destino" :error="errorFor('destination')">
            <PlaceAutocomplete
                id="ride-destination"
                v-model="values.destination"
                placeholder="Para onde você vai?"
                :invalid="!!errorFor('destination')"
                :described-by="describedBy('destination')"
                @blur="touched.add('destination')"
            />
        </FormField>

        <div class="grid gap-5 sm:grid-cols-2">
            <FormField id="ride-date" label="Data" :error="errorFor('date')">
                <DatePicker
                    id="ride-date"
                    v-model="values.date"
                    :invalid="!!errorFor('date')"
                    :described-by="describedBy('date')"
                    @blur="touched.add('date')"
                />
            </FormField>
            <FormField id="ride-time" label="Horário" :error="errorFor('time')">
                <Input
                    id="ride-time"
                    :model-value="values.time"
                    inputmode="numeric"
                    maxlength="5"
                    :placeholder="TIME_PLACEHOLDER"
                    :aria-invalid="!!errorFor('time')"
                    :aria-describedby="describedBy('time')"
                    @update:model-value="values.time = maskTime(String($event))"
                    @blur="touched.add('time')"
                />
            </FormField>
        </div>

        <fieldset class="flex flex-col gap-2">
            <legend class="mb-2 px-1 text-sm font-bold text-foreground">Vagas</legend>
            <div class="grid grid-cols-4 gap-3" role="radiogroup" aria-label="Vagas">
                <button
                    v-for="seats in SEAT_OPTIONS"
                    :key="seats"
                    type="button"
                    role="radio"
                    :aria-checked="values.seats === seats"
                    :class="[
                        'h-control-md rounded-full border text-base font-bold transition-colors',
                        values.seats === seats
                            ? 'border-primary bg-primary text-primary-foreground shadow-primary'
                            : 'border-input bg-card text-foreground hover:bg-accent',
                    ]"
                    @click="values.seats = seats"
                >
                    {{ seats }}
                </button>
            </div>
            <p
                v-if="errorFor('seats')"
                id="ride-seats-error"
                class="px-1 text-xs font-medium text-destructive"
                role="alert"
            >
                {{ errorFor('seats') }}
            </p>
        </fieldset>

        <FormField id="ride-vehicleModel" label="Modelo do carro" :error="errorFor('vehicleModel')">
            <Input
                id="ride-vehicleModel"
                v-model="values.vehicleModel"
                placeholder="Ex.: Chevrolet Onix 2022"
                :aria-invalid="!!errorFor('vehicleModel')"
                :aria-describedby="describedBy('vehicleModel')"
                @blur="touched.add('vehicleModel')"
            />
        </FormField>

        <FormField id="ride-vehiclePlate" label="Placa" :error="errorFor('vehiclePlate')">
            <Input
                id="ride-vehiclePlate"
                v-model="values.vehiclePlate"
                class="uppercase"
                maxlength="8"
                autocomplete="off"
                :placeholder="PLATE_PLACEHOLDER"
                :aria-invalid="!!errorFor('vehiclePlate')"
                :aria-describedby="describedBy('vehiclePlate')"
                @blur="touched.add('vehiclePlate')"
            />
        </FormField>

        <div class="rounded-2xl bg-accent p-4 text-sm">
            <dl v-if="price" class="flex flex-col gap-2">
                <div class="flex items-center justify-between gap-4 text-foreground">
                    <dt>Tarifa fixa</dt>
                    <dd class="font-bold">{{ formatCents(price.fareCents) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-4 text-foreground">
                    <dt>Taxa de serviço</dt>
                    <dd class="font-bold">{{ formatCents(price.feeCents) }}</dd>
                </div>
                <div
                    class="mt-1 flex items-center justify-between gap-4 border-t border-border pt-3"
                >
                    <dt class="text-base font-bold text-foreground">Total do passageiro</dt>
                    <dd class="flex items-center gap-2 text-xl font-extrabold text-primary">
                        {{ formatCents(price.totalCents) }}
                        <CircleDollarSign class="size-5 text-foreground" aria-hidden="true" />
                    </dd>
                </div>
            </dl>
            <div
                v-else-if="priceFailed"
                class="flex items-center justify-between gap-4 text-muted-foreground"
            >
                <span>Não foi possível carregar o preço.</span>
                <Button type="button" variant="ghost" size="sm" @click="loadPrice">
                    Tentar de novo
                </Button>
            </div>
            <p v-else class="flex items-center gap-2 text-muted-foreground" role="status">
                <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
                Carregando o preço...
            </p>
        </div>

        <p
            v-if="generalError"
            class="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
            role="alert"
        >
            {{ generalError }}
        </p>

        <Button type="submit" variant="gradient" size="lg" :disabled="saving" :aria-busy="saving">
            <LoaderCircle v-if="saving" class="animate-spin" aria-hidden="true" />
            <Plus v-else aria-hidden="true" />
            {{ saving ? 'Publicando...' : 'Publicar carona' }}
        </Button>
    </form>
</template>
