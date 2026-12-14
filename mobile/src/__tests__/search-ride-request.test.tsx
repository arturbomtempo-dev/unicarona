import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SearchScreen from '@/app/(tabs)/buscar';
import { toast } from '@/components/ui/toaster';
import { ApiError } from '@/lib/api-client';
import * as rideSearchForm from '@/lib/ride-search-form';
import type { PlaceSuggestion } from '@/lib/places-api';
import type { RideSearchResult } from '@/lib/rides-api';

const mockSearchRides = jest.fn();
const mockNavigate = jest.fn();
const mockCreateRideRequest = jest.fn();
let mockRefreshDestination: string | undefined;
let mockRefreshResults: (() => void) | undefined;

const mockPlaces: Record<string, PlaceSuggestion> = {
    'Digite o endereço de origem': {
        id: '1',
        label: 'Estação Gameleira',
        description: 'Gameleira, Belo Horizonte',
        latitude: -19.9372,
        longitude: -43.9879,
    },
    'Digite o endereço de destino': {
        id: '2',
        label: 'PUC Minas',
        description: 'Coração Eucarístico, Belo Horizonte',
        latitude: -19.9227,
        longitude: -43.9925,
    },
};

jest.mock('@/components/rides/place-field', () => {
    const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return {
        PlaceField: ({
            placeholder,
            onChange,
        }: {
            placeholder: string;
            onChange: (place: PlaceSuggestion) => void;
        }) => (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={placeholder}
                onPress={() => onChange(mockPlaces[placeholder]!)}
            >
                <Text>{placeholder}</Text>
            </Pressable>
        ),
    };
});

jest.mock('expo-router', () => ({
    router: { push: jest.fn(), navigate: (...args: unknown[]) => mockNavigate(...args) },
}));

jest.mock('@/hooks/use-ride-request-refresh', () => ({
    useRideRequestRefresh: (destination: string, refresh: () => void) => {
        mockRefreshDestination = destination;
        mockRefreshResults = refresh;
    },
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

jest.mock('@/lib/rides-api', () => ({
    searchRides: (...args: unknown[]) => mockSearchRides(...args),
}));

jest.mock('@/lib/ride-requests-api', () => ({
    createRideRequest: (...args: unknown[]) => mockCreateRideRequest(...args),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const ride = (): RideSearchResult => {
    const departureAt = new Date(2030, 9, 21, 7, 20).toISOString();
    return {
        id: 'r1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt,
        seats: 2,
        vehicle: { model: 'Honda Fit 2020', plate: 'QWE2R34' },
        price: { fareCents: 525, feeCents: 75, totalCents: 600 },
        status: 'published',
        startedAt: null,
        completedAt: null,
        createdAt: departureAt,
        updatedAt: departureAt,
        driver: {
            id: 'driver-r1',
            name: 'Lucas Fernandes',
            university: 'PUC Minas',
            avatarUrl: null,
        },
        originDistanceMeters: 120,
        destinationDistanceMeters: 40,
        myRequestStatus: null,
    };
};

async function searchOne() {
    mockSearchRides.mockResolvedValue([ride()]);
    await render(<SearchScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Digite o endereço de origem' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Digite o endereço de destino' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar caronas' }));
    await fireEvent.press(
        await screen.findByRole('button', { name: /^Solicitar carona de Lucas/ })
    );
}

describe('search ride request flow', () => {
    beforeEach(() => {
        mockSearchRides.mockReset();
        mockCreateRideRequest.mockReset();
        mockNavigate.mockReset();
        jest.mocked(toast.success).mockReset();
        jest.mocked(toast.error).mockReset();
    });

    it('opens the confirmation dialog from a search result', async () => {
        await searchOne();

        expect(await screen.findByText('Solicitar esta vaga?')).toBeTruthy();
        expect(screen.getAllByText('Lucas Fernandes').length).toBeGreaterThan(0);
        expect(screen.getAllByText('R$ 6,00').length).toBeGreaterThan(0);
    });

    it('sends the request and shows success', async () => {
        mockCreateRideRequest.mockResolvedValue({ id: 'req-1' });
        await searchOne();

        await fireEvent.press(screen.getByRole('button', { name: 'Solicitar carona' }));

        await waitFor(() => expect(mockCreateRideRequest).toHaveBeenCalledWith({}, 'r1'));
        expect(toast.success).toHaveBeenCalledWith('Pedido enviado.', expect.any(Object));
        await waitFor(() => expect(screen.queryByText('Solicitar esta vaga?')).toBeNull());
    });

    it('shows duplicate and too-soon errors from the server', async () => {
        mockCreateRideRequest.mockRejectedValue(
            new ApiError('http', 'Conflict', {
                status: 409,
                serverMessage: 'Você já tem uma solicitação ativa para esta carona.',
            })
        );
        await searchOne();

        await fireEvent.press(screen.getByRole('button', { name: 'Solicitar carona' }));

        await waitFor(() =>
            expect(toast.error).toHaveBeenCalledWith('Não foi possível enviar o pedido.', {
                description: 'Você já tem uma solicitação ativa para esta carona.',
            })
        );
        expect(screen.getByText('Solicitar esta vaga?')).toBeTruthy();
    });

    it('sends a ride the passenger already requested to Viagens instead of the dialog', async () => {
        mockSearchRides.mockResolvedValue([{ ...ride(), myRequestStatus: 'pending' }]);
        await render(<SearchScreen />);
        await fireEvent.press(screen.getByRole('button', { name: 'Digite o endereço de origem' }));
        await fireEvent.press(screen.getByRole('button', { name: 'Digite o endereço de destino' }));
        await fireEvent.press(screen.getByRole('button', { name: 'Buscar caronas' }));

        await fireEvent.press(
            await screen.findByRole('button', { name: /Acompanhar em Viagens$/ })
        );

        expect(mockNavigate).toHaveBeenCalledWith('/corrida');
        expect(screen.queryByText('Solicitar esta vaga?')).toBeNull();
    });

    it('marks the ride as requested right after sending, without opening the dialog again', async () => {
        mockCreateRideRequest.mockResolvedValue({ id: 'req-1' });
        await searchOne();
        await fireEvent.press(screen.getByRole('button', { name: 'Solicitar carona' }));
        await waitFor(() => expect(screen.queryByText('Solicitar esta vaga?')).toBeNull());

        expect(screen.getByText('Pedido enviado')).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: /Acompanhar em Viagens$/ }));

        expect(mockNavigate).toHaveBeenCalledWith('/corrida');
        expect(screen.queryByText('Solicitar esta vaga?')).toBeNull();
    });

    describe('coming back to the search', () => {
        const deferred = <T,>() => {
            let resolve!: (value: T) => void;
            let reject!: (reason: unknown) => void;
            const promise = new Promise<T>((onResolve, onReject) => {
                resolve = onResolve;
                reject = onReject;
            });
            return { promise, resolve, reject };
        };

        const returnToSearch = () =>
            act(async () => {
                mockRefreshResults?.();
            });

        async function searchRequested() {
            mockSearchRides.mockResolvedValueOnce([{ ...ride(), myRequestStatus: 'pending' }]);
            await render(<SearchScreen />);
            await fireEvent.press(
                screen.getByRole('button', { name: 'Digite o endereço de origem' })
            );
            await fireEvent.press(
                screen.getByRole('button', { name: 'Digite o endereço de destino' })
            );
            await fireEvent.press(screen.getByRole('button', { name: 'Buscar caronas' }));
            expect(await screen.findByText('Pedido enviado')).toBeTruthy();
        }

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('listens to the same request updates as Viagens', async () => {
            await render(<SearchScreen />);

            expect(mockRefreshDestination).toBe('/corrida');
        });

        it('shows the ride as available again after the request is cancelled in Viagens', async () => {
            await searchRequested();
            mockSearchRides.mockResolvedValueOnce([{ ...ride(), seats: 3, myRequestStatus: null }]);

            await returnToSearch();

            expect(await screen.findByText('Aceitando pedidos')).toBeTruthy();
            expect(screen.queryByText('Pedido enviado')).toBeNull();
            expect(screen.getByText('3 vagas disponíveis')).toBeTruthy();
            expect(screen.queryByLabelText('Buscando caronas')).toBeNull();
            expect(mockSearchRides).toHaveBeenCalledTimes(2);
            expect(mockSearchRides.mock.calls[1]).toEqual(mockSearchRides.mock.calls[0]);

            await fireEvent.press(
                screen.getByRole('button', { name: /^Solicitar carona de Lucas/ })
            );
            expect(await screen.findByText('Solicitar esta vaga?')).toBeTruthy();
        });

        it('drops a ride that the search no longer returns', async () => {
            await searchRequested();
            mockSearchRides.mockResolvedValueOnce([]);

            await returnToSearch();

            expect(await screen.findByText('Nenhuma carona encontrada')).toBeTruthy();
        });

        it('keeps the results on screen when the refresh fails', async () => {
            await searchRequested();
            mockSearchRides.mockRejectedValueOnce(new ApiError('network', 'Network error'));

            await returnToSearch();

            expect(mockSearchRides).toHaveBeenCalledTimes(2);
            expect(screen.getByText('Pedido enviado')).toBeTruthy();
            expect(screen.queryByText('Não foi possível buscar as caronas')).toBeNull();
            expect(toast.error).not.toHaveBeenCalled();
        });

        it('does not search before the passenger searched once', async () => {
            await render(<SearchScreen />);

            await returnToSearch();

            expect(mockSearchRides).not.toHaveBeenCalled();
        });

        it('does not start a second refresh while one is still running', async () => {
            await searchRequested();
            const pending = deferred<RideSearchResult[]>();
            mockSearchRides.mockReturnValueOnce(pending.promise);

            await returnToSearch();
            await returnToSearch();

            expect(mockSearchRides).toHaveBeenCalledTimes(2);
            await act(async () => pending.resolve([{ ...ride(), myRequestStatus: null }]));
            expect(await screen.findByText('Aceitando pedidos')).toBeTruthy();
        });

        it('ignores a refresh that ends after a newer search', async () => {
            await searchRequested();
            const stale = deferred<RideSearchResult[]>();
            mockSearchRides.mockReturnValueOnce(stale.promise);
            await returnToSearch();

            mockSearchRides.mockResolvedValueOnce([
                {
                    ...ride(),
                    id: 'r2',
                    driver: { ...ride().driver, id: 'driver-r2', name: 'Ana Souza' },
                },
            ]);
            await fireEvent.press(screen.getByRole('button', { name: /^Editar busca/ }));
            await fireEvent.press(screen.getByRole('button', { name: 'Buscar caronas' }));
            expect(await screen.findByText('Ana Souza')).toBeTruthy();

            await act(async () => stale.resolve([{ ...ride(), myRequestStatus: null }]));

            expect(screen.getByText('Ana Souza')).toBeTruthy();
            expect(screen.queryByText('Lucas Fernandes')).toBeNull();
        });

        it('keeps a request sent while a refresh was still running', async () => {
            mockCreateRideRequest.mockResolvedValue({ id: 'req-1' });
            await searchOne();
            const stale = deferred<RideSearchResult[]>();
            mockSearchRides.mockReturnValueOnce(stale.promise);
            await returnToSearch();

            await fireEvent.press(screen.getByRole('button', { name: 'Solicitar carona' }));
            await waitFor(() => expect(screen.queryByText('Solicitar esta vaga?')).toBeNull());
            await act(async () => stale.resolve([{ ...ride(), myRequestStatus: null }]));

            expect(screen.getByText('Pedido enviado')).toBeTruthy();
        });

        it('does not search again for a day that has already passed', async () => {
            await searchRequested();
            jest.spyOn(rideSearchForm, 'isPastSearchDay').mockReturnValue(true);

            await returnToSearch();

            expect(mockSearchRides).toHaveBeenCalledTimes(1);
            expect(screen.getByText('Pedido enviado')).toBeTruthy();
        });
    });
});
