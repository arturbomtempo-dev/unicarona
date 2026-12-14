import { act, fireEvent, render, screen } from '@testing-library/react-native';

import MetricsScreen from '@/app/(tabs)/painel';
import { api } from '@/lib/api';
import type { UserMetrics } from '@/lib/metrics-api';

let mockUserId = 'me';
let mockMode = 'passenger';

jest.mock('expo-router', () => ({
    router: { back: jest.fn(), push: jest.fn() },
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/lib/api', () => ({
    api: { get: jest.fn() },
    getErrorMessage: () => 'Confira sua conexão.',
}));
jest.mock('@/hooks/use-mode', () => ({ useMode: () => ({ mode: mockMode }) }));
jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: { id: mockUserId } }),
}));
jest.mock('@/hooks/use-ride-history', () => ({
    useRideHistory: () => ({
        state: { phase: 'done', rides: [] },
        refresh: jest.fn(),
    }),
}));
jest.mock('@/lib/ride-history', () => ({
    ...jest.requireActual('@/lib/ride-history'),
    rideHistoryHref: () => jest.requireActual('@/lib/routes').RIDE_HISTORY_ROUTE,
}));
jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const get = api.get as jest.Mock;
const metrics: UserMetrics = {
    driver: {
        completedRides: 7,
        passengersTransported: 12,
        averageRating: 4.75,
        ratingCount: 4,
        totalEarnedCents: 4500,
        monthlyEarningsCents: 1700,
    },
    passenger: { completedRides: 3, averageRating: 4.5, ratingCount: 2, totalSpentCents: 1800 },
    month: {
        startAt: '2026-11-01T03:00:00.000Z',
        endAt: '2026-12-01T03:00:00.000Z',
        timeZone: 'America/Sao_Paulo',
    },
};

describe('MetricsScreen', () => {
    beforeEach(() => {
        get.mockReset().mockResolvedValue(metrics);
        mockUserId = 'me';
        mockMode = 'passenger';
    });

    it('shows both perspectives from the same response', async () => {
        await render(<MetricsScreen />);
        expect(await screen.findByText('R$ 18,00')).toBeTruthy();
        expect(screen.getByText('3')).toBeTruthy();
        expect(screen.getByText('4,5')).toBeTruthy();
        await fireEvent.press(screen.getByRole('radio', { name: 'Motorista' }));
        expect(screen.getByText('R$ 45,00')).toBeTruthy();
        expect(screen.getByText('7')).toBeTruthy();
        expect(screen.getByText('12')).toBeTruthy();
        expect(screen.getByText('4,75')).toBeTruthy();
        expect(get).toHaveBeenCalledTimes(1);
    });

    it('shows empty history and absence of ratings explicitly', async () => {
        get.mockResolvedValue({
            ...metrics,
            passenger: {
                completedRides: 0,
                averageRating: null,
                ratingCount: 0,
                totalSpentCents: 0,
            },
        });
        await render(<MetricsScreen />);
        expect(await screen.findByText('R$ 0,00')).toBeTruthy();
        expect(screen.getByText('Sem avaliações')).toBeTruthy();
        expect(screen.getByText('Seu histórico começa na primeira carona')).toBeTruthy();
    });

    it('shows loading, an error and a successful retry', async () => {
        let reject!: (error: Error) => void;
        get.mockReturnValueOnce(
            new Promise((_resolve, rejectPromise) => {
                reject = rejectPromise;
            })
        );
        await render(<MetricsScreen />);
        expect(screen.getByLabelText('Carregando métricas')).toBeTruthy();
        await act(async () => reject(new Error('offline')));
        await fireEvent.press(await screen.findByRole('button', { name: 'Tentar novamente' }));
        expect(await screen.findByText('R$ 18,00')).toBeTruthy();
    });

    it('ignores another account response after switching users', async () => {
        let resolveOld!: (data: UserMetrics) => void;
        get.mockReturnValueOnce(
            new Promise((resolve) => {
                resolveOld = resolve;
            })
        );
        const { rerender } = await render(<MetricsScreen />);
        mockUserId = 'other';
        get.mockResolvedValueOnce({
            ...metrics,
            passenger: { ...metrics.passenger, totalSpentCents: 900 },
        });
        await rerender(<MetricsScreen />);
        expect(await screen.findByText('R$ 9,00')).toBeTruthy();
        await act(async () => resolveOld(metrics));
        expect(screen.queryByText('R$ 18,00')).toBeNull();
    });

    it('counts a single rating in the singular', async () => {
        get.mockResolvedValue({
            ...metrics,
            passenger: { ...metrics.passenger, ratingCount: 1 },
        });
        await render(<MetricsScreen />);
        expect(await screen.findByText('1 avaliação recebida')).toBeTruthy();
    });

    it('explains the empty history to a driver', async () => {
        mockMode = 'driver';
        get.mockResolvedValue({
            ...metrics,
            driver: { ...metrics.driver, completedRides: 0 },
        });
        await render(<MetricsScreen />);
        expect(
            await screen.findByText(
                'Conclua uma carona como motorista para acompanhar seus resultados aqui.'
            )
        ).toBeTruthy();
    });
});
