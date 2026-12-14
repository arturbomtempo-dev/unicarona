import { fireEvent, render, screen } from '@testing-library/react-native';

import { IncomingRideRequestCard } from '@/components/rides/incoming-ride-request-card';
import type { RideRequest } from '@/lib/ride-requests-api';

const departureAt = new Date(2026, 9, 21, 7, 20).toISOString();

const request: RideRequest = {
    id: 'req-1',
    rideId: 'ride-1',
    passengerId: 'pass-1',
    status: 'pending',
    respondedAt: null,
    createdAt: departureAt,
    updatedAt: departureAt,
    ride: {
        id: 'ride-1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt,
        seats: 2,
        status: 'published',
        driver: {
            id: 'driver-1',
            name: 'Bruno Andrade',
            university: 'PUC Minas',
            avatarUrl: null,
        },
    },
    passenger: {
        id: 'pass-1',
        name: 'Camila Ribeiro',
        university: 'Arquitetura e Urbanismo',
        avatarUrl: null,
    },
    payment: null,
};

describe('IncomingRideRequestCard', () => {
    it('shows the passenger, the route, the departure and the pending status', async () => {
        await render(
            <IncomingRideRequestCard
                request={request}
                onPassengerPress={jest.fn()}
                onApprove={jest.fn()}
                onReject={jest.fn()}
            />
        );

        expect(screen.getByText('Camila Ribeiro')).toBeTruthy();
        expect(screen.getByText('Arquitetura e Urbanismo')).toBeTruthy();
        expect(screen.getByText('07:20')).toBeTruthy();
        expect(screen.getByText('Estação Gameleira → PUC Minas')).toBeTruthy();
        expect(screen.getByText('Pendente')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Aprovar vaga' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Recusar' })).toBeTruthy();
    });

    it('hides approve and reject after the request is answered', async () => {
        await render(
            <IncomingRideRequestCard
                request={{ ...request, status: 'approved' }}
                onPassengerPress={jest.fn()}
                onApprove={jest.fn()}
                onReject={jest.fn()}
            />
        );

        expect(screen.getByText('Aprovada')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Aprovar vaga' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Recusar' })).toBeNull();
    });

    it('opens the passenger profile and forwards approve and reject', async () => {
        const onPassengerPress = jest.fn();
        const onApprove = jest.fn();
        const onReject = jest.fn();
        await render(
            <IncomingRideRequestCard
                request={request}
                onPassengerPress={onPassengerPress}
                onApprove={onApprove}
                onReject={onReject}
            />
        );

        await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil de Camila Ribeiro' }));
        await fireEvent.press(screen.getByRole('button', { name: 'Aprovar vaga' }));
        await fireEvent.press(screen.getByRole('button', { name: 'Recusar' }));

        expect(onPassengerPress).toHaveBeenCalledWith(request);
        expect(onApprove).toHaveBeenCalledWith(request);
        expect(onReject).toHaveBeenCalledWith(request);
    });

    it('disables both decisions without showing another request as loading', async () => {
        await render(
            <IncomingRideRequestCard
                request={request}
                disabled
                onPassengerPress={jest.fn()}
                onApprove={jest.fn()}
                onReject={jest.fn()}
            />
        );

        expect(
            screen.getByRole('button', { name: 'Aprovar vaga' }).props.accessibilityState
        ).toEqual({ disabled: true, busy: false });
        expect(screen.getByRole('button', { name: 'Recusar' }).props.accessibilityState).toEqual({
            disabled: true,
            busy: false,
        });
    });
});
