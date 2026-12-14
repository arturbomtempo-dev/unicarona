import OfferRideScreen from '@/app/(tabs)/publicar';
import type { Wallet } from '@/lib/wallet-api';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

const mockPush = jest.fn();
const mockFetchWallet = jest.fn();
let mockOffersRides = true;

jest.mock('expo-router', () => ({
    router: {
        push: (...args: unknown[]) => mockPush(...args),
        navigate: jest.fn(),
    },
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: { id: '1', offersRides: mockOffersRides } }),
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

const mockFetchMyRides = jest.fn();
const mockCancelRide = jest.fn();

const mockStartRide = jest.fn();
const mockCompleteRide = jest.fn();

jest.mock('@/lib/rides-api', () => ({
    ...jest.requireActual('@/lib/rides-api'),
    fetchRidePricing: () => Promise.resolve({ fareCents: 525, feeCents: 75, totalCents: 600 }),
    fetchMyRides: (...args: unknown[]) => mockFetchMyRides(...args),
    publishRide: jest.fn(),
    updateRide: jest.fn(),
    cancelRide: (...args: unknown[]) => mockCancelRide(...args),
    startRide: (...args: unknown[]) => mockStartRide(...args),
    completeRide: (...args: unknown[]) => mockCompleteRide(...args),
}));

jest.mock('@/lib/places-api', () => ({
    ...jest.requireActual('@/lib/places-api'),
    searchPlaces: jest.fn(),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('@/lib/wallet-api', () => ({
    fetchWallet: (...args: unknown[]) => mockFetchWallet(...args),
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const wallet = (status: Wallet['status']) => ({ status }) as Wallet;

describe('offer ride screen', () => {
    beforeEach(() => {
        mockOffersRides = true;
        mockPush.mockReset();
        mockFetchWallet.mockReset();
        mockFetchMyRides.mockReset().mockResolvedValue([]);
        mockCancelRide.mockReset();
        mockStartRide.mockReset();
        mockCompleteRide.mockReset();
    });

    it('asks a driver without a wallet to create one before offering rides', async () => {
        mockFetchWallet.mockResolvedValue(null);
        await render(<OfferRideScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Criar carteira' }));

        expect(mockPush).toHaveBeenCalledWith('/carteira/nova');
        expect(screen.queryByRole('button', { name: 'Publicar carona' })).toBeNull();
    });

    it('sends a driver whose signup is still running to follow it', async () => {
        mockFetchWallet.mockResolvedValue(wallet('in_progress'));
        await render(<OfferRideScreen />);

        expect(await screen.findByRole('button', { name: 'Acompanhar cadastro' })).toBeTruthy();
    });

    it('lets a driver with an active wallet offer rides', async () => {
        mockFetchWallet.mockResolvedValue(wallet('active'));
        await render(<OfferRideScreen />);

        expect(await screen.findByRole('button', { name: 'Publicar carona' })).toBeTruthy();
        expect(await screen.findByText('R$ 6,00')).toBeTruthy();
        expect(await screen.findByText('Nenhuma carona publicada')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Criar carteira' })).toBeNull();
    });

    it('shows the validation errors when publishing an empty form', async () => {
        mockFetchWallet.mockResolvedValue(wallet('active'));
        await render(<OfferRideScreen />);

        await fireEvent.press(await screen.findByRole('button', { name: 'Publicar carona' }));

        expect(await screen.findByText('Escolha a origem.')).toBeTruthy();
        expect(screen.getByText('Informe a placa do carro.')).toBeTruthy();
    });

    it('jumps from the top of the page to the published rides', async () => {
        const ride = {
            id: 'r1',
            origin: { label: 'Estação Gameleira', latitude: -19.9, longitude: -43.9 },
            destination: { label: 'PUC Minas', latitude: -19.8, longitude: -43.8 },
            departureAt: new Date(2030, 9, 11, 7, 20).toISOString(),
            seats: 2,
            vehicle: { model: 'Onix', plate: 'RNU4E19' },
            price: { fareCents: 525, feeCents: 75, totalCents: 600 },
            status: 'published',
        };
        mockFetchWallet.mockResolvedValue(wallet('active'));
        mockFetchMyRides.mockResolvedValue([ride, { ...ride, id: 'r2' }]);
        await render(<OfferRideScreen />);

        const jump = await screen.findByRole('button', { name: 'Ver caronas publicadas (2)' });
        await fireEvent(
            screen.getByRole('header', { name: 'Caronas publicadas' }).parent!,
            'layout',
            {
                nativeEvent: { layout: { x: 0, y: 1480, width: 360, height: 48 } },
            }
        );
        const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
        await fireEvent.press(jump);

        expect(scrollTo).toHaveBeenCalledWith({ y: 1480, animated: true });
    });

    it('offers the jump to the published rides before they load', async () => {
        mockFetchWallet.mockResolvedValue(wallet('active'));
        mockFetchMyRides.mockReturnValue(new Promise(() => undefined));
        await render(<OfferRideScreen />);

        expect(await screen.findByRole('button', { name: 'Ver caronas publicadas' })).toBeTruthy();
    });

    it('cancels a published ride after the confirmation', async () => {
        const ride = {
            id: 'r1',
            origin: { label: 'Estação Gameleira', latitude: -19.9, longitude: -43.9 },
            destination: { label: 'PUC Minas', latitude: -19.8, longitude: -43.8 },
            departureAt: new Date(2030, 9, 11, 7, 20).toISOString(),
            seats: 2,
            vehicle: { model: 'Onix', plate: 'RNU4E19' },
            price: { fareCents: 525, feeCents: 75, totalCents: 600 },
            status: 'published',
        };
        mockFetchWallet.mockResolvedValue(wallet('active'));
        mockFetchMyRides.mockResolvedValue([ride]);
        mockCancelRide.mockResolvedValue({ ...ride, status: 'cancelled' });
        await render(<OfferRideScreen />);

        expect(await screen.findByText('11 out, 07:20 · 2 vagas')).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
        await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar carona' }));

        expect(mockCancelRide).toHaveBeenCalledWith(expect.anything(), 'r1');
        expect(await screen.findByText('Nenhuma carona publicada')).toBeTruthy();
    });

    describe('ride execution', () => {
        const rideDepartingIn = (minutes: number, status = 'published') => ({
            id: 'r1',
            origin: { label: 'Estação Gameleira', latitude: -19.9, longitude: -43.9 },
            destination: { label: 'PUC Minas', latitude: -19.8, longitude: -43.8 },
            departureAt: new Date(Date.now() + minutes * 60_000).toISOString(),
            seats: 2,
            vehicle: { model: 'Onix', plate: 'RNU4E19' },
            price: { fareCents: 525, feeCents: 75, totalCents: 600 },
            status,
            startedAt: null,
            completedAt: null,
        });

        it('offers to start a ride departing tomorrow', async () => {
            mockFetchWallet.mockResolvedValue(wallet('active'));
            mockFetchMyRides.mockResolvedValue([rideDepartingIn(24 * 60)]);
            await render(<OfferRideScreen />);

            expect(await screen.findByRole('button', { name: 'Iniciar corrida' })).toBeTruthy();
        });

        it('still offers to start up to 15 minutes after departure', async () => {
            mockFetchWallet.mockResolvedValue(wallet('active'));
            mockFetchMyRides.mockResolvedValue([rideDepartingIn(-14)]);
            await render(<OfferRideScreen />);

            expect(await screen.findByRole('button', { name: 'Iniciar corrida' })).toBeTruthy();
        });

        it('stops offering to start 15 minutes after departure', async () => {
            mockFetchWallet.mockResolvedValue(wallet('active'));
            mockFetchMyRides.mockResolvedValue([rideDepartingIn(-16)]);
            await render(<OfferRideScreen />);

            expect(await screen.findByRole('button', { name: 'Editar' })).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Iniciar corrida' })).toBeNull();
        });

        it('starts the ride after the confirmation', async () => {
            const ride = rideDepartingIn(5);
            mockFetchWallet.mockResolvedValue(wallet('active'));
            mockFetchMyRides.mockResolvedValue([ride]);
            mockStartRide.mockResolvedValue({ ...ride, status: 'in_progress' });
            await render(<OfferRideScreen />);

            await fireEvent.press(await screen.findByRole('button', { name: 'Iniciar corrida' }));
            expect(await screen.findByText('Iniciar a corrida?')).toBeTruthy();
            const buttons = screen.getAllByRole('button', { name: 'Iniciar corrida' });
            await fireEvent.press(buttons[buttons.length - 1]);

            expect(mockStartRide).toHaveBeenCalledWith(expect.anything(), 'r1');
            expect(mockPush).toHaveBeenCalledWith({
                pathname: '/trajeto/[id]',
                params: { id: 'r1' },
            });
            expect(await screen.findByRole('button', { name: 'Abrir trajeto' })).toBeTruthy();
            expect(screen.getByRole('button', { name: 'Concluir corrida' })).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
        });

        it('lets the driver open the route before starting', async () => {
            mockFetchWallet.mockResolvedValue(wallet('active'));
            mockFetchMyRides.mockResolvedValue([
                rideDepartingIn(5),
                { ...rideDepartingIn(60), id: 'r2' },
            ]);
            await render(<OfferRideScreen />);

            const share = await screen.findAllByRole('button', {
                name: 'Abrir trajeto',
            });
            expect(share).toHaveLength(1);
            await fireEvent.press(share[0]);

            expect(mockPush).toHaveBeenCalledWith({
                pathname: '/trajeto/[id]',
                params: { id: 'r1' },
            });
        });

        it('completes an in-progress ride and removes it from the list', async () => {
            const ride = rideDepartingIn(-5, 'in_progress');
            mockFetchWallet.mockResolvedValue(wallet('active'));
            mockFetchMyRides.mockResolvedValue([ride]);
            mockCompleteRide.mockResolvedValue({ ...ride, status: 'completed' });
            await render(<OfferRideScreen />);

            await fireEvent.press(await screen.findByRole('button', { name: 'Concluir corrida' }));
            expect(await screen.findByText('Concluir a corrida?')).toBeTruthy();
            const buttons = screen.getAllByRole('button', { name: 'Concluir corrida' });
            await fireEvent.press(buttons[buttons.length - 1]);

            expect(mockCompleteRide).toHaveBeenCalledWith(expect.anything(), 'r1');
            expect(await screen.findByText('Nenhuma carona publicada')).toBeTruthy();
        });
    });

    it('keeps blocking when the wallet cannot be checked', async () => {
        mockFetchWallet.mockRejectedValue(new Error('offline'));
        await render(<OfferRideScreen />);

        expect(await screen.findByRole('button', { name: 'Criar carteira' })).toBeTruthy();
    });

    it('sends passengers to the profile to turn on the driver mode', async () => {
        mockOffersRides = false;
        await render(<OfferRideScreen />);

        expect(screen.getByText('Ative o modo motorista para oferecer caronas')).toBeTruthy();
        expect(mockFetchWallet).not.toHaveBeenCalled();
    });
});
