import { fireEvent, render, screen } from '@testing-library/react-native';

import { RatingCard } from '@/components/rides/rating-card';
import type { RatingTarget } from '@/lib/ratings-api';

const target: RatingTarget = {
    user: { id: 'u1', name: 'Bruno Andrade', university: 'PUC Minas', avatarUrl: null },
    role: 'driver',
    rating: null,
};

describe('RatingCard', () => {
    it('asks for a score before sending', async () => {
        const onSubmit = jest.fn();
        await render(<RatingCard target={target} onSubmit={onSubmit} />);

        await fireEvent.press(screen.getByText('Enviar avaliação'));

        expect(screen.getByText('Escolha uma nota de 1 a 5.')).toBeTruthy();
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('sends the chosen score with the optional comment', async () => {
        const onSubmit = jest.fn().mockResolvedValue(undefined);
        await render(<RatingCard target={target} onSubmit={onSubmit} />);

        await fireEvent.press(screen.getByLabelText('4 estrelas'));
        await fireEvent.changeText(screen.getByLabelText('Comentário'), 'Chegou na hora');
        await fireEvent.press(screen.getByText('Enviar avaliação'));

        expect(screen.getByText('Bom')).toBeTruthy();
        expect(onSubmit).toHaveBeenCalledWith({
            rateeId: 'u1',
            score: 4,
            comment: 'Chegou na hora',
        });
    });

    it('shows the rating already sent and no form', async () => {
        await render(
            <RatingCard
                onSubmit={jest.fn()}
                target={{
                    ...target,
                    rating: {
                        id: 'r1',
                        rideId: 'ride-1',
                        rateeId: 'u1',
                        score: 5,
                        comment: 'Ótimo!',
                        createdAt: '2026-11-09T10:00:00.000Z',
                    },
                }}
            />
        );

        expect(screen.getByText('Avaliação enviada')).toBeTruthy();
        expect(screen.getByText('Ótimo!')).toBeTruthy();
        expect(screen.queryByText('Enviar avaliação')).toBeNull();
    });
});
