import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import type { PlaceSuggestion } from '@/lib/places-api';
import { fetchRidePricing, publishRide, type Ride } from '@/lib/rides-api';
import RideOfferForm from '../RideOfferForm.vue';

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/rides-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rides-api')>()),
    fetchRidePricing: vi.fn(),
    publishRide: vi.fn(),
}));

const gameleira: PlaceSuggestion = {
    id: 'gameleira',
    label: 'Estação Gameleira',
    description: 'Belo Horizonte, MG',
    latitude: -19.9372,
    longitude: -43.9879,
} as PlaceSuggestion;

const puc: PlaceSuggestion = {
    id: 'puc',
    label: 'PUC Minas Coração Eucarístico',
    description: 'Belo Horizonte, MG',
    latitude: -19.9227,
    longitude: -43.9925,
} as PlaceSuggestion;

const published = { id: 'r1', departureAt: '2030-10-11T10:20:00.000Z' } as Ride;

type Form = Awaited<ReturnType<typeof mountSuspended<typeof RideOfferForm>>>;
const mounted: { unmount: () => void }[] = [];

async function openForm(): Promise<Form> {
    const form = await mountSuspended(RideOfferForm, { attachTo: document.body });
    mounted.push(form);
    await flushPromises();
    return form;
}

function choosePlaces(form: Form, origin: PlaceSuggestion, destination: PlaceSuggestion) {
    const [originField, destinationField] = form.findAllComponents({ name: 'PlaceAutocomplete' });
    originField!.vm.$emit('update:modelValue', origin);
    destinationField!.vm.$emit('update:modelValue', destination);
}

async function fillValidForm(form: Form) {
    choosePlaces(form, gameleira, puc);
    form.findComponent({ name: 'DatePicker' }).vm.$emit('update:modelValue', '2030-10-11');
    await form.find('#ride-time').setValue('0720');
    await form.find('[role="radio"][aria-checked="false"]:nth-child(3)').trigger('click');
    await form.find('#ride-vehicleModel').setValue('  Chevrolet Onix 2022 ');
    await form.find('#ride-vehiclePlate').setValue('rnu-4e19');
}

async function submit(form: Form) {
    await form.find('form').trigger('submit');
    await flushPromises();
}

const errorOf = (form: Form, field: string) => form.find(`#ride-${field}-error`);

describe('RideOfferForm', () => {
    beforeEach(() => {
        vi.mocked(fetchRidePricing)
            .mockReset()
            .mockResolvedValue({ fareCents: 525, feeCents: 75, totalCents: 600 });
        vi.mocked(publishRide).mockReset().mockResolvedValue(published);
        vi.mocked(toast.success).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((form) => form.unmount());
    });

    it('shows the fixed price split into fare, fee and total', async () => {
        const form = await openForm();

        expect(form.text()).toMatch(/R\$\s5,25/);
        expect(form.text()).toMatch(/R\$\s0,75/);
        expect(form.text()).toMatch(/R\$\s6,00/);
    });

    it('offers to load the price again when it fails', async () => {
        vi.mocked(fetchRidePricing).mockRejectedValueOnce(new ApiError('network', 'offline'));
        const form = await openForm();
        expect(form.text()).toContain('Não foi possível carregar o preço.');

        await form
            .findAll('button')
            .find((button) => button.text() === 'Tentar de novo')!
            .trigger('click');
        await flushPromises();

        expect(form.text()).toMatch(/R\$\s6,00/);
        expect(fetchRidePricing).toHaveBeenCalledTimes(2);
    });

    it('shows every missing field when sending an empty form, without calling the API', async () => {
        const form = await openForm();

        await submit(form);

        expect(errorOf(form, 'origin').text()).toBe('Escolha a origem.');
        expect(errorOf(form, 'destination').text()).toBe('Escolha o destino.');
        expect(errorOf(form, 'date').text()).toBe('Informe a data de partida.');
        expect(errorOf(form, 'seats').text()).toBe('Escolha quantas vagas a carona oferece.');
        expect(errorOf(form, 'vehiclePlate').exists()).toBe(true);
        expect(publishRide).not.toHaveBeenCalled();
    });

    it('refuses the same place as origin and destination', async () => {
        const form = await openForm();

        choosePlaces(form, gameleira, gameleira);
        await submit(form);

        expect(errorOf(form, 'destination').text()).toBe(
            'O destino precisa ser diferente da origem.'
        );
    });

    it('publishes the ride with the local departure and the normalized plate, without any price', async () => {
        const form = await openForm();

        await fillValidForm(form);
        await submit(form);

        expect(publishRide).toHaveBeenCalledWith(expect.anything(), {
            origin: { label: gameleira.label, latitude: -19.9372, longitude: -43.9879 },
            destination: { label: puc.label, latitude: -19.9227, longitude: -43.9925 },
            departureAt: new Date(2030, 9, 11, 7, 20).toISOString(),
            seats: 3,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
        });
        expect(form.emitted('published')?.[0]).toEqual([published]);
        expect(toast.success).toHaveBeenCalledWith('Carona publicada.', {
            description: 'Ela já aparece para os passageiros na busca.',
        });
    });

    it('clears the form after publishing, ready for the next ride', async () => {
        const form = await openForm();

        await fillValidForm(form);
        await submit(form);

        expect((form.find('#ride-vehicleModel').element as HTMLInputElement).value).toBe('');
        expect((form.find('#ride-time').element as HTMLInputElement).value).toBe('');
        expect(form.findAll('[role="radio"][aria-checked="true"]')).toHaveLength(0);
        expect(errorOf(form, 'origin').exists()).toBe(false);
    });

    it('puts a field error of the API on its field', async () => {
        vi.mocked(publishRide).mockRejectedValue(
            new ApiError('http', 'x', {
                status: 400,
                fieldErrors: [
                    {
                        field: 'departureAt',
                        message: 'A partida precisa ser daqui a pelo menos 30 minutos.',
                    },
                ],
            })
        );
        const form = await openForm();

        await fillValidForm(form);
        await submit(form);

        expect(errorOf(form, 'time').text()).toBe(
            'A partida precisa ser daqui a pelo menos 30 minutos.'
        );
        expect(form.emitted('published')).toBeUndefined();
    });

    it('explains a failure without fields above the button and clears it when the form changes', async () => {
        vi.mocked(publishRide).mockRejectedValue(new ApiError('network', 'offline'));
        const form = await openForm();

        await fillValidForm(form);
        await submit(form);
        expect(form.find('[role="alert"]').text()).toContain(
            'Não foi possível falar com o servidor.'
        );

        await form.find('#ride-vehicleModel').setValue('Chevrolet Onix');

        expect(form.text()).not.toContain('Não foi possível falar com o servidor.');
    });

    it('locks the button while publishing, so the ride is never sent twice', async () => {
        let finish: () => void = () => undefined;
        vi.mocked(publishRide).mockReturnValue(
            new Promise((resolve) => (finish = () => resolve(published)))
        );
        const form = await openForm();

        await fillValidForm(form);
        await form.find('form').trigger('submit');
        await form.vm.$nextTick();

        const button = form.find('button[type="submit"]');
        expect(button.text()).toBe('Publicando...');
        expect(button.attributes('disabled')).toBeDefined();
        await form.find('form').trigger('submit');
        expect(publishRide).toHaveBeenCalledTimes(1);

        finish();
        await flushPromises();
    });

    it('shows the error of each field only after the person leaves it', async () => {
        const form = await openForm();
        const errorOf = (field: string) => form.find(`#ride-${field}-error`);
        const [originField, destinationField] = form.findAllComponents({
            name: 'PlaceAutocomplete',
        });

        expect(errorOf('origin').exists()).toBe(false);
        originField!.vm.$emit('blur');
        destinationField!.vm.$emit('blur');
        form.findComponent({ name: 'DatePicker' }).vm.$emit('blur');
        await form.find('#ride-time').trigger('blur');
        await form.find('#ride-vehicleModel').trigger('blur');
        await form.find('#ride-vehiclePlate').trigger('blur');
        await flushPromises();

        expect(errorOf('origin').text()).toBe('Escolha a origem.');
        expect(errorOf('destination').text()).toBe('Escolha o destino.');
        expect(errorOf('date').text()).toBe('Informe a data de partida.');
        expect(errorOf('time').text()).toBe('Informe o horário de partida.');
        expect(errorOf('vehicleModel').text()).toBe('Informe o modelo do carro.');
        expect(errorOf('vehiclePlate').text()).toBe('Informe a placa do carro.');
        expect(errorOf('seats').exists()).toBe(false);
    });
});
