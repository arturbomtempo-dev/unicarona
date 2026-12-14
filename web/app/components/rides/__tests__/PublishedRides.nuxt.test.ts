import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';

import { ApiError } from '@/lib/api-client';
import { cancelRide, fetchMyRides, updateRide, type Ride } from '@/lib/rides-api';
import PublishedRides from '../PublishedRides.vue';

vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/rides-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rides-api')>()),
    fetchMyRides: vi.fn(),
    updateRide: vi.fn(),
    cancelRide: vi.fn(),
}));

function ride(id: string, departure: Date, overrides: Partial<Ride> = {}): Ride {
    return {
        id,
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt: departure.toISOString(),
        seats: 3,
        vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
        price: { fareCents: 525, feeCents: 75, totalCents: 600 },
        status: 'published',
        startedAt: null,
        completedAt: null,
        createdAt: '2030-10-01T12:00:00.000Z',
        updatedAt: '2030-10-01T12:00:00.000Z',
        ...overrides,
    } as Ride;
}

const morning = ride('r1', new Date(2030, 9, 11, 7, 20));
const evening = ride('r2', new Date(2030, 9, 12, 18, 0), { seats: 2 });

type List = Awaited<ReturnType<typeof mountSuspended<typeof PublishedRides>>>;
const mounted: { unmount: () => void }[] = [];

async function openList(): Promise<List> {
    const list = await mountSuspended(PublishedRides, { attachTo: document.body });
    mounted.push(list);
    await flushPromises();
    return list;
}

function buttonNamed(name: string, root: ParentNode = document) {
    return [...root.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === name
    ) as HTMLButtonElement;
}

const schedules = () =>
    [...document.querySelectorAll('article span')]
        .map((element) => element.textContent?.trim() ?? '')
        .filter((text) => / · \d vagas?$/.test(text));

async function click(button: HTMLButtonElement) {
    button.click();
    await flushPromises();
}

describe('PublishedRides', () => {
    beforeEach(() => {
        vi.mocked(fetchMyRides).mockReset().mockResolvedValue([evening, morning]);
        vi.mocked(updateRide).mockReset();
        vi.mocked(cancelRide).mockReset();
        vi.mocked(toast.success).mockClear();
        vi.mocked(toast.error).mockClear();
    });

    afterEach(() => {
        mounted.splice(0).forEach((list) => list.unmount());
    });

    it('lists the published rides as the API returns them', async () => {
        await openList();

        expect(schedules()).toEqual(['12 out, 18:00 · 2 vagas', '11 out, 07:20 · 3 vagas']);
    });

    it('explains that there is no published ride yet', async () => {
        vi.mocked(fetchMyRides).mockResolvedValue([]);
        const list = await openList();

        expect(list.text()).toContain('Nenhuma carona publicada');
    });

    it('shows the error and loads the list again', async () => {
        vi.mocked(fetchMyRides)
            .mockRejectedValueOnce(new ApiError('network', 'offline'))
            .mockResolvedValue([morning]);
        const list = await openList();
        expect(list.text()).toContain('Não foi possível falar com o servidor.');

        await click(buttonNamed('Tentar de novo', list.element));

        expect(schedules()).toEqual(['11 out, 07:20 · 3 vagas']);
    });

    it('adds a newly published ride in departure order, without loading the list again', async () => {
        vi.mocked(fetchMyRides).mockResolvedValue([evening]);
        const list = await openList();

        (list.vm as unknown as { add: (value: Ride) => void }).add(morning);
        await flushPromises();

        expect(schedules()).toEqual(['11 out, 07:20 · 3 vagas', '12 out, 18:00 · 2 vagas']);
        expect(fetchMyRides).toHaveBeenCalledTimes(1);
    });

    it('loads the list again when a ride is published while it had failed', async () => {
        vi.mocked(fetchMyRides)
            .mockRejectedValueOnce(new ApiError('network', 'offline'))
            .mockResolvedValue([morning]);
        const list = await openList();

        (list.vm as unknown as { add: (value: Ride) => void }).add(morning);
        await flushPromises();

        expect(fetchMyRides).toHaveBeenCalledTimes(2);
        expect(schedules()).toEqual(['11 out, 07:20 · 3 vagas']);
    });

    describe('details', () => {
        const longRide = ride('r3', new Date(2030, 9, 13, 6, 40), {
            destination: {
                label: 'PUC Minas - Campus Barreiro, Avenida Afonso Vaz de Melo, 1200',
                latitude: -19.976,
                longitude: -44.025,
            },
        });

        async function openDetails() {
            vi.mocked(fetchMyRides).mockResolvedValue([longRide]);
            await openList();
            const card = document.querySelector(
                'button[aria-label^="Ver detalhes da carona"]'
            ) as HTMLButtonElement;
            await click(card);
            return document.querySelector('[role="dialog"]') as HTMLElement;
        }

        it('opens the full ride when the card is clicked', async () => {
            const dialog = await openDetails();

            expect(dialog.textContent).toContain('Detalhes da carona');
            expect(dialog.textContent).toContain(longRide.destination.label);
            expect(dialog.textContent).toContain('domingo, 13 de outubro de 2030');
            expect(dialog.textContent).toContain('06:40');
            expect(dialog.textContent).toContain('Chevrolet Onix 2022 · RNU4E19');
            expect(dialog.textContent?.replace(/\u00a0/g, ' ')).toContain('R$ 6,00');
        });

        it('edits the ride from the details', async () => {
            const dialog = await openDetails();

            await click(buttonNamed('Editar', dialog));

            expect(document.body.textContent).toContain('Editar carona');
            expect(document.body.textContent).not.toContain('Detalhes da carona');
        });
    });

    describe('editing', () => {
        async function openEdit() {
            const list = await openList();
            await click(buttonNamed('Editar'));
            return list;
        }

        const editDialog = () => document.querySelector('[role="dialog"]') as HTMLElement;
        const timeField = () => document.getElementById('edit-ride-time') as HTMLInputElement;

        async function typeTime(value: string) {
            timeField().value = value;
            timeField().dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
        }

        async function save() {
            editDialog()
                .querySelector('form')!
                .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            await flushPromises();
        }

        it('opens with the time and the fixed price of the ride', async () => {
            await openEdit();

            expect(timeField().value).toBe('18:00');
            expect(editDialog().textContent).toMatch(/R\$\s6,00/);
        });

        it('sends only the new time on the same day and shows the updated ride', async () => {
            vi.mocked(updateRide).mockResolvedValue(
                ride('r2', new Date(2030, 9, 12, 6, 30), { seats: 2 })
            );
            await openEdit();

            await typeTime('0630');
            await save();

            expect(updateRide).toHaveBeenCalledWith(expect.anything(), 'r2', {
                departureAt: new Date(2030, 9, 12, 6, 30).toISOString(),
            });
            expect(toast.success).toHaveBeenCalledWith('Carona atualizada.');
            expect(schedules()).toEqual(['11 out, 07:20 · 3 vagas', '12 out, 06:30 · 2 vagas']);
            expect(document.querySelector('[role="dialog"]')).toBeNull();
        });

        it('just closes when nothing changed', async () => {
            await openEdit();

            await save();

            expect(updateRide).not.toHaveBeenCalled();
            expect(document.querySelector('[role="dialog"]')).toBeNull();
        });

        it('keeps the dialog open and explains an invalid time', async () => {
            await openEdit();

            await typeTime('7');
            await save();

            expect(editDialog().textContent).toContain('Horário inválido. Use o formato 07:20.');
            expect(updateRide).not.toHaveBeenCalled();
        });

        it('refuses a new time less than 30 minutes from now, as the API does', async () => {
            vi.useFakeTimers({ toFake: ['Date'], now: new Date(2030, 9, 12, 17, 0) });
            try {
                await openEdit();

                await typeTime('17:10');
                await save();

                expect(editDialog().textContent).toContain(
                    'A partida precisa ser daqui a pelo menos 30 minutos.'
                );
                expect(updateRide).not.toHaveBeenCalled();
            } finally {
                vi.useRealTimers();
            }
        });

        it('shows the refusal of the API and keeps the ride as it was', async () => {
            vi.mocked(updateRide).mockRejectedValue(
                new ApiError('http', 'x', {
                    status: 400,
                    fieldErrors: [
                        { field: 'seats', message: 'Já existem 2 passageiros aprovados.' },
                    ],
                })
            );
            await openEdit();

            await typeTime('19:00');
            await save();

            expect(editDialog().textContent).toContain('Já existem 2 passageiros aprovados.');
            expect(schedules()).toContain('12 out, 18:00 · 2 vagas');
            expect(toast.success).not.toHaveBeenCalled();
        });

        it('sends only the new number of seats', async () => {
            vi.mocked(updateRide).mockResolvedValue({ ...evening, seats: 4 });
            const list = await openEdit();

            list.findComponent({ name: 'EditRideDialog' })
                .findComponent({ name: 'Select' })
                .vm.$emit('update:modelValue', '4');
            await flushPromises();
            await save();

            expect(updateRide).toHaveBeenCalledWith(expect.anything(), 'r2', { seats: 4 });
            expect(schedules()).toContain('12 out, 18:00 · 4 vagas');
        });

        it('saves only once when the form is sent twice in a row', async () => {
            let finish: (value: Ride) => void = () => undefined;
            vi.mocked(updateRide).mockReturnValue(new Promise((resolve) => (finish = resolve)));
            await openEdit();
            await typeTime('19:00');

            const form = editDialog().querySelector('form')!;
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            await flushPromises();

            expect(updateRide).toHaveBeenCalledTimes(1);
            finish(evening);
            await flushPromises();
        });

        it('closes without saving with Cancelar and with Esc', async () => {
            await openEdit();

            await click(buttonNamed('Cancelar', editDialog()));
            expect(document.querySelector('[role="dialog"]')).toBeNull();

            await click(buttonNamed('Editar'));
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();

            expect(document.querySelector('[role="dialog"]')).toBeNull();
            expect(updateRide).not.toHaveBeenCalled();
        });
    });

    describe('cancelling', () => {
        const confirmation = () => document.querySelector('[role="alertdialog"]') as HTMLElement;

        async function askToCancel() {
            const list = await openList();
            await click(buttonNamed('Cancelar'));
            return list;
        }

        it('explains that the ride leaves the search and cannot be undone', async () => {
            await askToCancel();

            expect(confirmation().textContent).toContain('Cancelar esta carona?');
            expect(confirmation().textContent).toContain(
                'Ela deixa de aparecer na busca e não pode mais ser solicitada nem editada. Não é possível desfazer.'
            );
            expect(cancelRide).not.toHaveBeenCalled();
        });

        it('keeps the ride when the driver goes back', async () => {
            await askToCancel();

            await click(buttonNamed('Voltar', confirmation()));

            expect(cancelRide).not.toHaveBeenCalled();
            expect(schedules()).toHaveLength(2);
        });

        it('keeps the confirmation open while cancelling and blocks Escape until a failure', async () => {
            let fail: (error: Error) => void = () => undefined;
            vi.mocked(cancelRide).mockReturnValue(
                new Promise<Ride>((_resolve, reject) => (fail = reject))
            );
            await askToCancel();
            await click(buttonNamed('Cancelar carona', confirmation()));

            expect(confirmation()).not.toBeNull();
            const cancelling = buttonNamed('Cancelando...', confirmation());
            expect(cancelling.disabled).toBe(true);
            expect(cancelling.getAttribute('aria-busy')).toBe('true');
            expect(buttonNamed('Voltar', confirmation()).disabled).toBe(true);
            cancelling.click();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();

            expect(confirmation()).not.toBeNull();
            expect(cancelRide).toHaveBeenCalledTimes(1);
            fail(new ApiError('network', 'offline'));
            await flushPromises();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();

            expect(confirmation()).toBeNull();
            expect(schedules()).toHaveLength(2);
        });

        it('clears cancellation errors on reopening and retry and removes the ride after success', async () => {
            vi.mocked(cancelRide).mockRejectedValueOnce(new ApiError('network', 'offline'));
            await askToCancel();
            await click(buttonNamed('Cancelar carona', confirmation()));

            expect(confirmation()?.querySelector('[role="alert"]')).not.toBeNull();
            await click(buttonNamed('Voltar', confirmation()));
            await click(buttonNamed('Cancelar'));
            expect(confirmation()?.querySelector('[role="alert"]')).toBeNull();
            vi.mocked(cancelRide).mockRejectedValueOnce(new ApiError('network', 'offline'));
            await click(buttonNamed('Cancelar carona', confirmation()));
            let finish: (value: Ride) => void = () => undefined;
            vi.mocked(cancelRide).mockReturnValue(new Promise((resolve) => (finish = resolve)));
            await click(buttonNamed('Cancelar carona', confirmation()));

            expect(confirmation()?.querySelector('[role="alert"]')).toBeNull();
            expect(buttonNamed('Cancelando...', confirmation()).disabled).toBe(true);
            finish({ ...evening, status: 'cancelled' });
            await flushPromises();

            expect(confirmation()).toBeNull();
            expect(schedules()).toEqual(['11 out, 07:20 · 3 vagas']);
            expect(cancelRide).toHaveBeenCalledTimes(3);
        });

        it('cancels the ride and takes it out of the list', async () => {
            vi.mocked(cancelRide).mockResolvedValue({ ...evening, status: 'cancelled' });
            await askToCancel();

            await click(buttonNamed('Cancelar carona', confirmation()));

            expect(cancelRide).toHaveBeenCalledWith(expect.anything(), 'r2');
            expect(toast.success).toHaveBeenCalledWith('Carona cancelada.');
            expect(schedules()).toEqual(['11 out, 07:20 · 3 vagas']);
        });

        it('keeps the ride in the list and explains why when the cancellation fails', async () => {
            vi.mocked(cancelRide).mockRejectedValue(
                new ApiError('http', 'x', {
                    status: 409,
                    serverMessage: 'Esta carona já começou e não pode ser cancelada.',
                })
            );
            await askToCancel();

            await click(buttonNamed('Cancelar carona', confirmation()));

            expect(toast.error).not.toHaveBeenCalled();
            expect(schedules()).toHaveLength(2);
            expect(confirmation()?.querySelector('[role="alert"]')?.textContent).toContain(
                'Esta carona já começou e não pode ser cancelada.'
            );
            expect(buttonNamed('Cancelar carona', confirmation()).disabled).toBe(false);
        });

        it('cancels only once when the confirmation is clicked twice in a row', async () => {
            let finish: (value: Ride) => void = () => undefined;
            vi.mocked(cancelRide).mockReturnValue(new Promise((resolve) => (finish = resolve)));
            await askToCancel();

            const confirm = buttonNamed('Cancelar carona', confirmation());
            confirm.click();
            confirm.click();
            await flushPromises();

            expect(cancelRide).toHaveBeenCalledTimes(1);
            finish({ ...evening, status: 'cancelled' });
            await flushPromises();
        });
    });
});
