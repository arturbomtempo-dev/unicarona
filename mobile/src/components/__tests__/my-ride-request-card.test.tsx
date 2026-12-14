import { fireEvent, render, screen } from '@testing-library/react-native';

import { MyRideRequestCard } from '@/components/rides/my-ride-request-card';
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
        university: 'PUC Minas',
        avatarUrl: null,
    },
    payment: null,
};

describe('MyRideRequestCard', () => {
    it('lets an approved passenger follow the driver once sharing starts', async () => {
        const onTrack = jest.fn();
        const soon = new Date(Date.now() + 5 * 60_000).toISOString();
        const approved = {
            ...request,
            status: 'approved' as const,
            ride: { ...request.ride, departureAt: soon },
        };
        const { rerender } = await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={approved}
                onCancel={jest.fn()}
                onTrack={onTrack}
            />
        );

        await fireEvent.press(screen.getByRole('button', { name: 'Acompanhar motorista' }));
        expect(onTrack).toHaveBeenCalledWith(approved);

        await rerender(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{ ...approved, status: 'pending' }}
                onCancel={jest.fn()}
                onTrack={onTrack}
            />
        );
        expect(screen.queryByRole('button', { name: 'Acompanhar motorista' })).toBeNull();
    });

    it('shows the driver, the route, the departure and the status', async () => {
        await render(
            <MyRideRequestCard onPay={jest.fn()} request={request} onCancel={jest.fn()} />
        );

        expect(screen.getByText('Bruno Andrade')).toBeTruthy();
        expect(screen.getByText('PUC Minas')).toBeTruthy();
        expect(screen.getByText('Estação Gameleira → PUC Minas')).toBeTruthy();
        expect(screen.getByText('21 out, 07:20')).toBeTruthy();
        expect(screen.getByText('Pendente')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    });

    it('keeps cancel for approved published rides and hides it after the ride starts', async () => {
        const { rerender } = await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{ ...request, status: 'approved' }}
                onCancel={jest.fn()}
            />
        );

        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();

        await rerender(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{
                    ...request,
                    status: 'approved',
                    ride: { ...request.ride, status: 'in_progress' },
                }}
                onCancel={jest.fn()}
            />
        );

        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    });

    it('hides cancel for rejected and cancelled requests', async () => {
        const { rerender } = await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{ ...request, status: 'rejected' }}
                onCancel={jest.fn()}
            />
        );
        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();

        await rerender(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{ ...request, status: 'cancelled' }}
                onCancel={jest.fn()}
            />
        );
        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();

        await rerender(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{ ...request, status: 'pending' }}
                onCancel={jest.fn()}
            />
        );
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    });

    it('forwards cancel', async () => {
        const onCancel = jest.fn();
        await render(<MyRideRequestCard onPay={jest.fn()} request={request} onCancel={onCancel} />);

        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

        expect(onCancel).toHaveBeenCalledWith(request);
    });

    it('offers PIX payment while the charge is open and shows the awaiting payment status', async () => {
        const onPay = jest.fn();
        const approved: RideRequest = {
            ...request,
            status: 'approved',
            payment: {
                status: 'pending',
                amountCents: 600,
                expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
            },
        };
        await render(<MyRideRequestCard onPay={onPay} request={approved} onCancel={jest.fn()} />);

        expect(screen.getByText('Aguardando pagamento')).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Pagar com PIX' }));

        expect(onPay).toHaveBeenCalledWith(approved);
    });

    it('shows the confirmed status and no payment button after paying', async () => {
        await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{
                    ...request,
                    status: 'approved',
                    payment: {
                        status: 'paid',
                        amountCents: 600,
                        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
                    },
                }}
                onCancel={jest.fn()}
            />
        );

        expect(screen.getByText('Confirmada')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Pagar com PIX' })).toBeNull();
    });

    it('shows the expired status when the seat was released', async () => {
        await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{ ...request, status: 'expired' }}
                onCancel={jest.fn()}
            />
        );

        expect(screen.getByText('Expirada')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    });

    it('lets an approved passenger rate the driver only after the ride is completed', async () => {
        const onRate = jest.fn();
        const completed = {
            ...request,
            status: 'approved' as const,
            ride: { ...request.ride, status: 'completed' as const },
        };
        const { rerender } = await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                onCancel={jest.fn()}
                onRate={onRate}
                request={completed}
            />
        );

        await fireEvent.press(screen.getByText('Avaliar motorista'));
        expect(onRate).toHaveBeenCalledWith(completed);

        await rerender(
            <MyRideRequestCard
                onPay={jest.fn()}
                onCancel={jest.fn()}
                onRate={onRate}
                request={{ ...completed, ride: { ...completed.ride, status: 'in_progress' } }}
            />
        );
        expect(screen.queryByText('Avaliar motorista')).toBeNull();
    });

    it('explains a ride cancelled because the driver did not show up', async () => {
        await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{
                    ...request,
                    status: 'cancelled',
                    ride: { ...request.ride, status: 'cancelled_no_show' },
                }}
                onCancel={jest.fn()}
            />
        );

        expect(screen.getByText('Cancelada')).toBeTruthy();
        expect(
            screen.getByText(
                'O motorista não iniciou a corrida em até 15 minutos e a carona foi cancelada. Se você pagou, o valor será devolvido.'
            )
        ).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    });

    it('does not show the missing driver notice for other cancellations', async () => {
        await render(
            <MyRideRequestCard
                onPay={jest.fn()}
                request={{
                    ...request,
                    status: 'cancelled',
                    ride: { ...request.ride, status: 'cancelled' },
                }}
                onCancel={jest.fn()}
            />
        );

        expect(screen.queryByText(/não iniciou a corrida/)).toBeNull();
    });
});
