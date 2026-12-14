import { fireEvent, render, screen } from '@testing-library/react-native';

import { PendingRatingCard } from '@/components/rides/pending-rating-card';
import type { PendingRating } from '@/lib/ratings-api';

const pending = (names: string[]): PendingRating => ({
    rideId: 'ride-1',
    origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
    destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
    departureAt: new Date(2026, 10, 9, 8, 10).toISOString(),
    completedAt: null,
    targets: names.map((name, index) => ({
        user: { id: `u${index}`, name, university: 'PUC Minas', avatarUrl: null },
        role: 'passenger' as const,
        rating: null,
    })),
});

describe('PendingRatingCard', () => {
    it('lists who is missing and opens the rating for the ride', async () => {
        const onRate = jest.fn();
        const item = pending(['Duda Vieira', 'Pedro Lima']);
        await render(<PendingRatingCard pending={item} onRate={onRate} />);

        expect(screen.getByText('Avaliações pendentes: Duda Vieira, Pedro Lima')).toBeTruthy();
        await fireEvent.press(screen.getByText('Avaliar passageiros'));

        expect(onRate).toHaveBeenCalledWith(item);
    });

    it('uses the singular for one passenger', async () => {
        await render(<PendingRatingCard pending={pending(['Duda Vieira'])} onRate={jest.fn()} />);

        expect(screen.getByText('Avaliar passageiro')).toBeTruthy();
        expect(screen.getByText('Avaliação pendente: Duda Vieira')).toBeTruthy();
    });
});
