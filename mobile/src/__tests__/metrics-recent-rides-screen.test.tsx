import { act, fireEvent, render, screen } from '@testing-library/react-native';

import MetricsScreen from '@/app/(tabs)/painel';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import type { UserMetrics } from '@/lib/metrics-api';
import type { RideHistoryEntry, RideHistoryRole } from '@/lib/rides-api';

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
jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const get = api.get as jest.Mock;
const push = router.push as jest.Mock;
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

function historyRide(id: string, role: RideHistoryRole = 'passenger', day = 5): RideHistoryEntry {
    return {
        id,
        origin: { label: `Origem ${id}`, latitude: -19.93, longitude: -43.98 },
        destination: { label: 'PUC Minas', latitude: -19.92, longitude: -43.99 },
        departureAt: `2026-12-${String(day).padStart(2, '0')}T10:00:00.000Z`,
        completedAt: `2026-12-${String(day).padStart(2, '0')}T11:00:00.000Z`,
        startedAt: null,
        seats: 3,
        vehicle: { model: 'Onix', plate: 'RNU4E19' },
        price: { fareCents: 501, feeCents: 99, totalCents: 600 },
        status: 'completed',
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-05T11:00:00.000Z',
        role,
        driver: { id: 'driver', name: 'Bruno Andrade', avatarUrl: null },
        passengers: [{ id: 'passenger', name: 'Camila Ribeiro', avatarUrl: null }],
        earnedCents: role === 'driver' ? 501 : null,
        myRatings: [],
        receivedRatings: [],
        pendingRatingCount: 0,
    };
}

function mockResponses(data = metrics, rides: RideHistoryEntry[] = []) {
    get.mockImplementation((path: string) =>
        Promise.resolve(path === '/metrics/me' ? data : rides)
    );
}

describe('MetricsScreen recent rides', () => {
    beforeEach(() => {
        get.mockReset();
        push.mockReset();
        mockResponses();
        mockUserId = 'me';
        mockMode = 'passenger';
    });

    it('shows three recent rides and opens the existing receipt without navigation', async () => {
        mockResponses(metrics, [
            historyRide('old', 'passenger', 1),
            historyRide('new', 'passenger', 5),
            historyRide('driver', 'driver', 5),
            historyRide('middle', 'passenger', 4),
            historyRide('third', 'passenger', 3),
        ]);
        await render(<MetricsScreen />);
        expect(await screen.findByText('Origem new → PUC Minas')).toBeTruthy();
        expect(screen.getByText('Origem middle → PUC Minas')).toBeTruthy();
        expect(screen.getByText('Origem third → PUC Minas')).toBeTruthy();
        expect(screen.queryByText('Origem old → PUC Minas')).toBeNull();
        expect(screen.queryByText('Origem driver → PUC Minas')).toBeNull();
        await fireEvent.press(screen.getByRole('button', { name: /^Ver comprovante: Origem new/ }));
        expect(screen.getByText('Comprovante da carona')).toBeTruthy();
        expect(screen.getByText('Total pago')).toBeTruthy();
        expect(push).not.toHaveBeenCalled();
        await fireEvent.press(screen.getByRole('button', { name: 'Fechar comprovante' }));
        expect(screen.queryByText('Comprovante da carona')).toBeNull();
        expect(screen.getByText('Origem new → PUC Minas')).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Ver mais viagens' }));
        expect(push).toHaveBeenLastCalledWith({
            pathname: '/historico',
            params: { role: 'passenger' },
        });
        await fireEvent.press(screen.getByRole('radio', { name: 'Motorista' }));
        expect(screen.getByText('Origem driver → PUC Minas')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Ver mais viagens' })).toBeNull();
        await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico de caronas' }));
        expect(push).toHaveBeenLastCalledWith({
            pathname: '/historico',
            params: { role: 'driver' },
        });
        expect(get).toHaveBeenCalledTimes(2);
    });

    it.each([0, 1, 2, 3])(
        'keeps the full history action with %i rides and no view more',
        async (count) => {
            mockResponses(
                metrics,
                Array.from({ length: count }, (_, index) => historyRide(String(index)))
            );
            await render(<MetricsScreen />);
            await screen.findByText('R$ 18,00');
            expect(screen.getByRole('button', { name: 'Ver histórico de caronas' })).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Ver mais viagens' })).toBeNull();
            if (count === 0) {
                expect(
                    screen.getByText(
                        'Suas viagens como passageiro aparecerão aqui depois de concluídas.'
                    )
                ).toBeTruthy();
            } else {
                expect(screen.getAllByRole('button', { name: /^Ver comprovante:/ })).toHaveLength(
                    count
                );
            }
        }
    );

    it('retries a history failure without hiding or refetching the metrics', async () => {
        get.mockImplementation((path: string) =>
            path === '/metrics/me' ? Promise.resolve(metrics) : Promise.reject(new Error('offline'))
        );
        await render(<MetricsScreen />);
        expect(
            await screen.findByText('Não foi possível carregar suas viagens recentes')
        ).toBeTruthy();
        expect(screen.getByText('R$ 18,00')).toBeTruthy();
        mockResponses(metrics, [historyRide('retry')]);
        await fireEvent.press(
            screen.getByRole('button', { name: 'Tentar carregar viagens recentes' })
        );
        expect(await screen.findByText('Origem retry → PUC Minas')).toBeTruthy();
        expect(get.mock.calls.filter(([path]) => path === '/metrics/me')).toHaveLength(1);
    });

    it('keeps recent rides usable when metrics fail and preserves the rating flow', async () => {
        get.mockImplementation((path: string) =>
            path === '/metrics/me'
                ? Promise.reject(new Error('offline'))
                : Promise.resolve([{ ...historyRide('rating'), pendingRatingCount: 1 }])
        );
        await render(<MetricsScreen />);
        await screen.findByText('Não foi possível carregar seu resumo');
        await fireEvent.press(
            screen.getByRole('button', { name: /^Ver comprovante: Origem rating/ })
        );
        await fireEvent.press(screen.getByText('Avaliar motorista'));
        expect(push).toHaveBeenCalledWith({ pathname: '/avaliar/[id]', params: { id: 'rating' } });
        expect(screen.queryByText('Comprovante da carona')).toBeNull();
    });

    it('hides a selected receipt when the account changes and ignores old history responses', async () => {
        mockResponses(metrics, [historyRide('first')]);
        const { rerender } = await render(<MetricsScreen />);
        await fireEvent.press(
            await screen.findByRole('button', { name: /^Ver comprovante: Origem first/ })
        );
        expect(screen.getByText('Comprovante da carona')).toBeTruthy();
        let resolveOld!: (rides: RideHistoryEntry[]) => void;
        get.mockImplementation((path: string) =>
            path === '/metrics/me'
                ? Promise.resolve(metrics)
                : new Promise((resolve) => {
                      resolveOld = resolve;
                  })
        );
        mockUserId = 'pending';
        await rerender(<MetricsScreen />);
        expect(screen.queryByText('Comprovante da carona')).toBeNull();
        expect(screen.queryByText('Origem first → PUC Minas')).toBeNull();
        expect(screen.getByLabelText('Carregando viagens recentes')).toBeTruthy();
        mockUserId = 'next';
        mockResponses(metrics, [historyRide('next')]);
        await rerender(<MetricsScreen />);
        expect(await screen.findByText('Origem next → PUC Minas')).toBeTruthy();
        await act(async () => resolveOld([historyRide('stale')]));
        expect(screen.queryByText('Origem stale → PUC Minas')).toBeNull();
    });
});
