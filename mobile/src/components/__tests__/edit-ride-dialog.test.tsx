import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { EditRideDialog } from '@/components/rides/edit-ride-dialog';
import type { Ride } from '@/lib/rides-api';

const departure = new Date(2030, 9, 11, 7, 20);

const ride: Ride = {
    id: 'r1',
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
    departureAt: departure.toISOString(),
    seats: 2,
    vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
    price: { fareCents: 525, feeCents: 75, totalCents: 600 },
    status: 'published',
    startedAt: null,
    completedAt: null,
    createdAt: '2030-10-01T12:00:00.000Z',
    updatedAt: '2030-10-01T12:00:00.000Z',
};

const ONLY_DATE: Parameters<typeof jest.useFakeTimers>[0] = {
    doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
    ],
};

async function renderDialog(
    onSave = jest.fn().mockResolvedValue(undefined),
    onClose = jest.fn(),
    current: Ride | null = ride
) {
    await render(<EditRideDialog ride={current} onClose={onClose} onSave={onSave} />);
    return { onSave, onClose };
}

async function chooseSeats(label: string) {
    await fireEvent.press(screen.getByRole('button', { name: 'Vagas' }));
    await fireEvent.press(screen.getByRole('radio', { name: label }));
}

const saveButton = () => screen.getByRole('button', { name: 'Salvar carona' });

describe('EditRideDialog', () => {
    afterEach(() => {
        jest.useRealTimers();
    });

    it('opens with the time and the seats of the ride and the fixed price', async () => {
        await renderDialog();

        expect(screen.getByRole('header', { name: 'Editar carona' })).toBeOnTheScreen();
        expect(screen.getByLabelText('Horário').props.value).toBe('07:20');
        expect(screen.getByText('2 vagas')).toBeOnTheScreen();
        expect(screen.getByText('R$ 6,00')).toBeOnTheScreen();
        expect(
            screen.getByText('Altere horário e vagas. O valor permanece fixo.')
        ).toBeOnTheScreen();
    });

    it('stays closed while no ride is being edited', async () => {
        await renderDialog(undefined, undefined, null);

        expect(screen.queryByText('Editar carona')).toBeNull();
    });

    it('sends only the seats when only the seats changed', async () => {
        const { onSave } = await renderDialog();

        await chooseSeats('3 vagas');
        await fireEvent.press(saveButton());

        await waitFor(() => expect(onSave).toHaveBeenCalledWith(ride, { seats: 3 }));
    });

    it('sends only the new time, on the same day of the ride', async () => {
        const { onSave } = await renderDialog();

        await fireEvent.changeText(screen.getByLabelText('Horário'), '0945');
        expect(screen.getByLabelText('Horário').props.value).toBe('09:45');
        await fireEvent.press(saveButton());

        await waitFor(() =>
            expect(onSave).toHaveBeenCalledWith(ride, {
                departureAt: new Date(2030, 9, 11, 9, 45).toISOString(),
            })
        );
    });

    it('sends the time and the seats together when both changed', async () => {
        const { onSave } = await renderDialog();

        await fireEvent.changeText(screen.getByLabelText('Horário'), '08:00');
        await chooseSeats('1 vaga');
        await fireEvent.press(saveButton());

        await waitFor(() =>
            expect(onSave).toHaveBeenCalledWith(ride, {
                departureAt: new Date(2030, 9, 11, 8, 0).toISOString(),
                seats: 1,
            })
        );
    });

    it('just closes when nothing changed', async () => {
        const { onSave, onClose } = await renderDialog();

        await fireEvent.press(saveButton());

        expect(onSave).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('refuses a time that is not in the 07:20 format', async () => {
        const { onSave } = await renderDialog();

        await fireEvent.changeText(screen.getByLabelText('Horário'), '7');
        await fireEvent.press(saveButton());

        expect(screen.getByText('Horário inválido. Use o formato 07:20.')).toBeOnTheScreen();
        expect(onSave).not.toHaveBeenCalled();
    });

    it('refuses a new time less than 30 minutes from now, as the API does', async () => {
        jest.useFakeTimers({ ...ONLY_DATE, now: new Date(2030, 9, 11, 6, 0) });
        const { onSave } = await renderDialog();

        await fireEvent.changeText(screen.getByLabelText('Horário'), '06:20');
        await fireEvent.press(saveButton());

        expect(
            screen.getByText('A partida precisa ser daqui a pelo menos 30 minutos.')
        ).toBeOnTheScreen();
        expect(onSave).not.toHaveBeenCalled();
    });

    it('lets the seats change even when the unchanged time is already less than 30 minutes away', async () => {
        jest.useFakeTimers({ ...ONLY_DATE, now: new Date(2030, 9, 11, 7, 0) });
        const { onSave } = await renderDialog();

        await chooseSeats('3 vagas');
        await fireEvent.press(saveButton());

        await waitFor(() => expect(onSave).toHaveBeenCalledWith(ride, { seats: 3 }));
    });

    it('shows the refusal of the API on the time and keeps the dialog open', async () => {
        const onSave = jest
            .fn()
            .mockResolvedValue('Não é possível reduzir as vagas abaixo das já aprovadas.');
        const { onClose } = await renderDialog(onSave);

        await chooseSeats('1 vaga');
        await fireEvent.press(saveButton());

        expect(
            await screen.findByText('Não é possível reduzir as vagas abaixo das já aprovadas.')
        ).toBeOnTheScreen();
        expect(onClose).not.toHaveBeenCalled();
        expect(saveButton()).toBeEnabled();
    });

    it('clears the error as soon as the person types another time', async () => {
        await renderDialog();

        await fireEvent.changeText(screen.getByLabelText('Horário'), '7');
        await fireEvent.press(saveButton());
        expect(screen.getByText('Horário inválido. Use o formato 07:20.')).toBeOnTheScreen();

        await fireEvent.changeText(screen.getByLabelText('Horário'), '08:00');

        expect(screen.queryByText('Horário inválido. Use o formato 07:20.')).toBeNull();
    });

    it('locks the dialog while saving, so it can neither close nor send twice', async () => {
        let finish: () => void = () => undefined;
        const onSave = jest.fn(
            () => new Promise<undefined>((resolve) => (finish = () => resolve(undefined)))
        );
        const { onClose } = await renderDialog(onSave);

        await chooseSeats('3 vagas');
        const saving = fireEvent.press(saveButton());

        await waitFor(() => expect(screen.getByLabelText('Horário').props.editable).toBe(false));
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
        await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
        expect(onClose).not.toHaveBeenCalled();
        await fireEvent.press(saveButton());
        expect(onSave).toHaveBeenCalledTimes(1);

        await act(async () => {
            finish();
            await saving;
        });
        expect(screen.getByLabelText('Horário').props.editable).toBe(true);
    });

    it.each(['Cancelar', 'Fechar'])('closes without saving with "%s"', async (name) => {
        const { onSave, onClose } = await renderDialog();

        await chooseSeats('3 vagas');
        await fireEvent.press(screen.getByRole('button', { name }));

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onSave).not.toHaveBeenCalled();
    });

    it('starts again from the data of the next ride opened', async () => {
        const onSave = jest.fn().mockResolvedValue(undefined);
        await render(<EditRideDialog ride={ride} onClose={jest.fn()} onSave={onSave} />);
        await fireEvent.changeText(screen.getByLabelText('Horário'), '09:00');

        const other = {
            ...ride,
            id: 'r2',
            departureAt: new Date(2030, 9, 12, 18, 30).toISOString(),
            seats: 4,
        };
        await screen.rerender(<EditRideDialog ride={other} onClose={jest.fn()} onSave={onSave} />);

        expect(screen.getByLabelText('Horário').props.value).toBe('18:30');
        expect(screen.getByText('4 vagas')).toBeOnTheScreen();
    });
});
