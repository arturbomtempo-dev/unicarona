import { fireEvent, render, screen } from '@testing-library/react-native';

import RideHistoryScreen from '@/app/historico';
import { api } from '@/lib/api';
import type { RideHistoryEntry } from '@/lib/rides-api';

let mockMode: 'passenger' | 'driver' = 'passenger';
let mockParams: { role?: string | string[] } = {};
const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
    router: { back: () => mockBack(), push: (...args: unknown[]) => mockPush(...args) },
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
    useLocalSearchParams: () => mockParams,
}));
jest.mock('@/lib/api', () => ({
    api: { get: jest.fn() },
    getErrorMessage: (cause: unknown) => (cause instanceof Error ? cause.message : 'erro'),
}));
jest.mock('@/hooks/use-mode', () => ({
    useMode: () => ({ mode: mockMode }),
}));
jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: { id: 'me', name: 'Artur Bomtempo', avatarUrl: null } }),
}));
jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const get = api.get as jest.Mock;

function entry(overrides: Partial<RideHistoryEntry>): RideHistoryEntry {
    return {
        id: 'r1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt: new Date(2026, 10, 12, 7, 20).toISOString(),
        seats: 3,
        vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
        price: { fareCents: 501, feeCents: 99, totalCents: 600 },
        status: 'completed',
        startedAt: new Date(2026, 10, 12, 7, 22).toISOString(),
        completedAt: new Date(2026, 10, 12, 7, 55).toISOString(),
        createdAt: new Date(2026, 10, 10).toISOString(),
        updatedAt: new Date(2026, 10, 12).toISOString(),
        role: 'passenger',
        driver: { id: 'd1', name: 'Bruno Andrade', avatarUrl: null },
        passengers: [],
        earnedCents: null,
        myRatings: [],
        receivedRatings: [],
        pendingRatingCount: 0,
        ...overrides,
    };
}

const novemberRide = entry({ id: 'nov' });
const octoberRide = entry({
    id: 'oct',
    destination: { label: 'UFMG', latitude: -19.87, longitude: -43.96 },
    completedAt: new Date(2026, 9, 14, 7, 55).toISOString(),
});
const offeredRide = entry({
    id: 'offered',
    role: 'driver',
    origin: { label: 'Praça Savassi', latitude: -19.9385, longitude: -43.9366 },
    driver: { id: 'me', name: 'Artur Bomtempo', avatarUrl: null },
    passengers: [{ id: 'p1', name: 'Camila Ribeiro', avatarUrl: null }],
    earnedCents: 480,
    completedAt: new Date(2026, 10, 13, 18, 35).toISOString(),
});

describe('RideHistoryScreen', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockMode = 'passenger';
        mockParams = {};
    });

    it('lists the rides taken as passenger, grouped by month', async () => {
        get.mockResolvedValue([offeredRide, novemberRide, octoberRide]);
        await render(<RideHistoryScreen />);

        expect(await screen.findByText('Novembro de 2026')).toBeTruthy();
        expect(screen.getByText('Outubro de 2026')).toBeTruthy();
        expect(screen.getByText('Estação Gameleira → PUC Minas')).toBeTruthy();
        expect(screen.getByText('Estação Gameleira → UFMG')).toBeTruthy();
        expect(screen.queryByText('Praça Savassi → PUC Minas')).toBeNull();
        expect(get).toHaveBeenCalledWith('/rides/history');
    });

    it('starts on the driver history in driver mode and switches between roles', async () => {
        mockMode = 'driver';
        get.mockResolvedValue([offeredRide, novemberRide]);
        await render(<RideHistoryScreen />);

        expect(await screen.findByText('Praça Savassi → PUC Minas')).toBeTruthy();
        expect(screen.queryByText('Estação Gameleira → PUC Minas')).toBeNull();

        await fireEvent.press(screen.getByRole('radio', { name: 'Passageiro' }));

        expect(screen.getByText('Estação Gameleira → PUC Minas')).toBeTruthy();
        expect(screen.queryByText('Praça Savassi → PUC Minas')).toBeNull();
    });

    it('opens the receipt of a ride and closes it', async () => {
        get.mockResolvedValue([novemberRide]);
        await render(<RideHistoryScreen />);

        await fireEvent.press(
            await screen.findByRole('button', { name: /^Ver comprovante: Estação Gameleira/ })
        );

        expect(screen.getByText('Comprovante da carona')).toBeTruthy();
        expect(screen.getByText('Artur Bomtempo')).toBeTruthy();
        expect(screen.getByText('Total pago')).toBeTruthy();

        await fireEvent.press(screen.getByRole('button', { name: 'Fechar comprovante' }));

        expect(screen.queryByText('Comprovante da carona')).toBeNull();
    });

    it.each(['driver', 'passenger'] as const)(
        'opens the requested %s perspective independently of the account mode',
        async (role) => {
            mockMode = role === 'driver' ? 'passenger' : 'driver';
            mockParams = { role };
            get.mockResolvedValue([offeredRide, novemberRide]);
            await render(<RideHistoryScreen />);

            const route =
                role === 'driver' ? 'Praça Savassi → PUC Minas' : 'Estação Gameleira → PUC Minas';
            expect(await screen.findByText(route)).toBeTruthy();
            await fireEvent.press(
                screen.getByRole('radio', { name: role === 'driver' ? 'Passageiro' : 'Motorista' })
            );
            expect(screen.queryByText(route)).toBeNull();
            expect(get).toHaveBeenCalledTimes(1);
        }
    );

    it.each(['invalid', ['driver', 'passenger']])(
        'falls back to the account mode for an invalid role parameter %j',
        async (role) => {
            mockMode = 'driver';
            mockParams = { role };
            get.mockResolvedValue([offeredRide, novemberRide]);
            await render(<RideHistoryScreen />);
            expect(await screen.findByText('Praça Savassi → PUC Minas')).toBeTruthy();
            expect(screen.queryByText('Estação Gameleira → PUC Minas')).toBeNull();
        }
    );

    it('accepts a new requested perspective without locking the local selector', async () => {
        mockParams = { role: 'passenger' };
        get.mockResolvedValue([offeredRide, novemberRide]);
        const { rerender } = await render(<RideHistoryScreen />);
        await screen.findByText('Estação Gameleira → PUC Minas');
        mockParams = { role: 'driver' };
        await rerender(<RideHistoryScreen />);
        expect(screen.getByText('Praça Savassi → PUC Minas')).toBeTruthy();
        await fireEvent.press(screen.getByRole('radio', { name: 'Passageiro' }));
        await rerender(<RideHistoryScreen />);
        expect(screen.getByText('Estação Gameleira → PUC Minas')).toBeTruthy();
    });

    it('explains an empty history for the chosen role', async () => {
        get.mockResolvedValue([novemberRide]);
        await render(<RideHistoryScreen />);
        await screen.findByText('Estação Gameleira → PUC Minas');

        await fireEvent.press(screen.getByRole('radio', { name: 'Motorista' }));

        expect(screen.getByText('Nenhuma carona oferecida concluída')).toBeTruthy();
    });

    it('shows the error and loads again on retry', async () => {
        get.mockRejectedValueOnce(new Error('Sem conexão com a internet.'));
        get.mockResolvedValueOnce([novemberRide]);
        await render(<RideHistoryScreen />);

        expect(await screen.findByText('Não foi possível carregar seu histórico')).toBeTruthy();
        expect(screen.getByText('Sem conexão com a internet.')).toBeTruthy();

        await fireEvent.press(screen.getByText('Tentar novamente'));

        expect(await screen.findByText('Estação Gameleira → PUC Minas')).toBeTruthy();
        expect(get).toHaveBeenCalledTimes(2);
    });

    it('goes back from the header', async () => {
        get.mockResolvedValue([]);
        await render(<RideHistoryScreen />);

        await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

        expect(mockBack).toHaveBeenCalled();
    });

    it('opens the rating from the receipt of a ride still waiting for it', async () => {
        get.mockResolvedValue([{ ...novemberRide, pendingRatingCount: 1 }]);
        await render(<RideHistoryScreen />);

        expect(await screen.findByText('Avaliação pendente')).toBeTruthy();
        await fireEvent.press(
            screen.getByRole('button', { name: /^Ver comprovante: Estação Gameleira/ })
        );
        await fireEvent.press(screen.getByText('Avaliar motorista'));

        expect(mockPush).toHaveBeenCalledWith({
            pathname: '/avaliar/[id]',
            params: { id: 'nov' },
        });
        expect(screen.queryByText('Comprovante da carona')).toBeNull();
    });
});
