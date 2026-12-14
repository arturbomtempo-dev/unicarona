import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RequestRideDialog } from '@/components/rides/request-ride-dialog';
import type { RideSearchResult } from '@/lib/rides-api';

const departureAt = new Date(2026, 8, 15, 7, 20).toISOString();

const ride: RideSearchResult = {
    id: 'r1',
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: {
        label: 'PUC Minas - Campus Coração Eucarístico',
        latitude: -19.9227,
        longitude: -43.9925,
    },
    departureAt,
    seats: 2,
    vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
    price: { fareCents: 525, feeCents: 75, totalCents: 600 },
    status: 'published',
    startedAt: null,
    completedAt: null,
    createdAt: departureAt,
    updatedAt: departureAt,
    driver: { id: 'd1', name: 'Bruno Andrade', university: 'PUC Minas', avatarUrl: null },
    originDistanceMeters: 100,
    destinationDistanceMeters: 50,
    myRequestStatus: null,
};

describe('RequestRideDialog', () => {
    it('shows the driver, the route, the boarding time and the total', async () => {
        await render(
            <RequestRideDialog
                ride={ride}
                onClose={jest.fn()}
                onConfirm={jest.fn()}
                onDriverPress={jest.fn()}
            />
        );

        expect(screen.getByText('Solicitar esta vaga?')).toBeTruthy();
        expect(screen.getByText('Bruno Andrade')).toBeTruthy();
        expect(screen.getByText('Estação Gameleira')).toBeTruthy();
        expect(screen.getByText('PUC Minas - Campus Coração Eucarístico')).toBeTruthy();
        expect(screen.getByText('15/09/2026 às 07:20')).toBeTruthy();
        expect(screen.getByText('R$ 6,00')).toBeTruthy();
    });

    it('sends the request and keeps the confirm button busy meanwhile', async () => {
        let resolveConfirm!: () => void;
        const onConfirm = jest.fn(
            () =>
                new Promise<void>((resolve) => {
                    resolveConfirm = resolve;
                })
        );
        await render(
            <RequestRideDialog
                ride={ride}
                onClose={jest.fn()}
                onConfirm={onConfirm}
                onDriverPress={jest.fn()}
            />
        );

        fireEvent.press(screen.getByRole('button', { name: 'Solicitar carona' }));

        await waitFor(() =>
            expect(
                screen.getByRole('button', { name: 'Solicitar carona' }).props.accessibilityState
            ).toMatchObject({ busy: true })
        );
        expect(onConfirm).toHaveBeenCalledWith(ride);

        await act(async () => {
            resolveConfirm();
        });

        await waitFor(() =>
            expect(
                screen.getByRole('button', { name: 'Solicitar carona' }).props.accessibilityState
            ).toMatchObject({ busy: false })
        );
    });

    it('closes from Agora não and from the close control', async () => {
        const onClose = jest.fn();
        await render(
            <RequestRideDialog
                ride={ride}
                onClose={onClose}
                onConfirm={jest.fn()}
                onDriverPress={jest.fn()}
            />
        );

        await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }));
        await fireEvent.press(screen.getByRole('button', { name: 'Fechar confirmação' }));

        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('opens the driver profile from the confirmation', async () => {
        const onDriverPress = jest.fn();
        await render(
            <RequestRideDialog
                ride={ride}
                onClose={jest.fn()}
                onConfirm={jest.fn()}
                onDriverPress={onDriverPress}
            />
        );

        await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil de Bruno Andrade' }));

        expect(onDriverPress).toHaveBeenCalledWith(ride);
    });
});
