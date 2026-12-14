import { fireEvent, render, screen } from '@testing-library/react-native';

import { RideHistoryCard } from '@/components/rides/ride-history-card';
import type { RideHistoryEntry } from '@/lib/rides-api';

const completedAt = new Date(2026, 8, 15, 7, 55).toISOString();

const taken: RideHistoryEntry = {
    id: 'r1',
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
    departureAt: new Date(2026, 8, 15, 7, 20).toISOString(),
    seats: 3,
    vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
    price: { fareCents: 501, feeCents: 99, totalCents: 600 },
    status: 'completed',
    startedAt: completedAt,
    completedAt,
    createdAt: completedAt,
    updatedAt: completedAt,
    role: 'passenger',
    driver: { id: 'd1', name: 'Bruno Andrade', avatarUrl: null },
    passengers: [],
    earnedCents: null,
    myRatings: [],
    receivedRatings: [],
    pendingRatingCount: 0,
};

const offered: RideHistoryEntry = {
    ...taken,
    id: 'r2',
    role: 'driver',
    driver: { id: 'me', name: 'Artur Bomtempo', avatarUrl: null },
    passengers: [
        { id: 'p1', name: 'Camila Ribeiro', avatarUrl: null },
        { id: 'p2', name: 'Lucas Fernandes', avatarUrl: null },
    ],
    earnedCents: 1002,
};

describe('RideHistoryCard', () => {
    it('shows the route, the day, the driver and what the passenger paid', async () => {
        await render(<RideHistoryCard ride={taken} onPress={jest.fn()} />);

        expect(screen.getByText('Estação Gameleira → PUC Minas')).toBeTruthy();
        expect(screen.getByText('15 set · por Bruno Andrade · R$ 6,00')).toBeTruthy();
        expect(screen.getByText('Ver')).toBeTruthy();
    });

    it('shows the passengers and what the driver received', async () => {
        await render(<RideHistoryCard ride={offered} onPress={jest.fn()} />);

        expect(
            screen.getByText('15 set · com Camila Ribeiro e Lucas Fernandes · R$ 10,02')
        ).toBeTruthy();
    });

    it('opens the receipt from anywhere on the card, as a single button', async () => {
        const onPress = jest.fn();
        await render(<RideHistoryCard ride={taken} onPress={onPress} />);

        await fireEvent.press(
            screen.getByRole('button', {
                name: 'Ver comprovante: Estação Gameleira → PUC Minas, 15 set · por Bruno Andrade · R$ 6,00',
            })
        );

        expect(onPress).toHaveBeenCalledWith(taken);
    });

    it('shows whether the ride was already rated', async () => {
        const rated: RideHistoryEntry = {
            ...taken,
            myRatings: [{ rateeId: 'd1', score: 5, comment: null, createdAt: completedAt }],
        };
        const { rerender } = await render(<RideHistoryCard ride={rated} onPress={jest.fn()} />);
        expect(screen.getByText('Avaliada')).toBeTruthy();

        await rerender(
            <RideHistoryCard ride={{ ...taken, pendingRatingCount: 1 }} onPress={jest.fn()} />
        );
        expect(screen.getByText('Avaliação pendente')).toBeTruthy();
        expect(screen.queryByText('Avaliada')).toBeNull();
    });
});
