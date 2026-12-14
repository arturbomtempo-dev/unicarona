import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import RateRideScreen from '@/app/avaliar/[id]';
import { router } from 'expo-router';

import { toast } from '@/components/ui/toaster';
import { api } from '@/lib/api';
import type { RideRatings } from '@/lib/ratings-api';

jest.mock('expo-router', () => ({
    router: { back: jest.fn() },
    useLocalSearchParams: () => ({ id: 'ride-1' }),
}));
jest.mock('@/lib/api', () => ({
    api: { get: jest.fn(), post: jest.fn() },
    getErrorMessage: (cause: unknown) => (cause instanceof Error ? cause.message : 'erro'),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;

const passenger = (id: string, name: string) => ({
    user: { id, name, university: 'PUC Minas', avatarUrl: null },
    role: 'passenger' as const,
    rating: null,
});

const ratings = (canRate: boolean): RideRatings => ({
    rideId: 'ride-1',
    canRate,
    targets: [passenger('p1', 'Camila Rocha'), passenger('p2', 'Pedro Lima')],
});

describe('RateRideScreen', () => {
    beforeEach(() => jest.clearAllMocks());

    it('lets the driver rate each passenger of a completed ride', async () => {
        get.mockResolvedValue(ratings(true));
        post.mockResolvedValue({
            id: 'r1',
            rideId: 'ride-1',
            rateeId: 'p1',
            score: 5,
            comment: null,
            createdAt: '2026-11-09T10:00:00.000Z',
        });
        await render(<RateRideScreen />);

        expect(await screen.findByText('Camila Rocha')).toBeTruthy();
        expect(screen.getByText('Pedro Lima')).toBeTruthy();

        await fireEvent.press(screen.getAllByLabelText('5 estrelas')[0]);
        await fireEvent.press(screen.getAllByText('Enviar avaliação')[0]);

        await waitFor(() =>
            expect(post).toHaveBeenCalledWith('/rides/ride-1/ratings', {
                rateeId: 'p1',
                score: 5,
                comment: null,
            })
        );
        expect(await screen.findByText('Avaliação enviada')).toBeTruthy();
        expect(screen.getAllByText('Enviar avaliação')).toHaveLength(1);
    });

    it('explains that the ride has not finished yet', async () => {
        get.mockResolvedValue(ratings(false));
        await render(<RateRideScreen />);

        expect(await screen.findByText('A corrida ainda não terminou')).toBeTruthy();
        expect(screen.queryByText('Enviar avaliação')).toBeNull();
    });

    it('offers a retry when the ratings fail to load', async () => {
        get.mockRejectedValueOnce(new Error('Sem conexão')).mockResolvedValue(ratings(true));
        await render(<RateRideScreen />);

        expect(await screen.findByText('Sem conexão')).toBeTruthy();
        await fireEvent.press(screen.getByText('Tentar novamente'));

        expect(await screen.findByText('Camila Rocha')).toBeTruthy();
    });
    it('keeps the form and explains why a rating could not be sent', async () => {
        get.mockResolvedValue(ratings(true));
        post.mockRejectedValue(new Error('Você já avaliou esta pessoa.'));
        await render(<RateRideScreen />);

        await fireEvent.press((await screen.findAllByLabelText('4 estrelas'))[0]);
        await fireEvent.press(screen.getAllByText('Enviar avaliação')[0]);

        await waitFor(() =>
            expect(toast.error).toHaveBeenCalledWith('Não foi possível enviar a avaliação.', {
                description: 'Você já avaliou esta pessoa.',
            })
        );
        expect(toast.success).not.toHaveBeenCalled();
        expect(screen.getAllByText('Enviar avaliação')).toHaveLength(2);
    });

    it('says everything was rated once every person has a rating', async () => {
        const rated = {
            id: 'r1',
            rideId: 'ride-1',
            rateeId: 'p1',
            score: 5,
            comment: null,
            createdAt: '2026-11-09T10:00:00.000Z',
        };
        get.mockResolvedValue({
            ...ratings(true),
            targets: [
                { ...passenger('p1', 'Camila Rocha'), rating: rated },
                { ...passenger('p2', 'Pedro Lima'), rating: { ...rated, rateeId: 'p2' } },
            ],
        });
        await render(<RateRideScreen />);

        expect(await screen.findByText('Tudo avaliado')).toBeTruthy();
        expect(screen.queryByText('Enviar avaliação')).toBeNull();
    });

    it.each([
        ['the ratings', () => get.mockResolvedValue(ratings(true)), 'Camila Rocha'],
        [
            'the unfinished ride',
            () => get.mockResolvedValue(ratings(false)),
            'A corrida ainda não terminou',
        ],
        ['the loading error', () => get.mockRejectedValue(new Error('Sem conexão')), 'Sem conexão'],
    ])('goes back from %s', async (_state, arrange, visibleText) => {
        arrange();
        await render(<RateRideScreen />);

        await screen.findByText(visibleText);
        await fireEvent.press(screen.getByText('Voltar'));

        expect(router.back).toHaveBeenCalledTimes(1);
    });
});
