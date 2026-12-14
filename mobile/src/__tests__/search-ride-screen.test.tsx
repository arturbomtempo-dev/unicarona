import { fireEvent, render, screen } from '@testing-library/react-native';

import SearchScreen from '@/app/(tabs)/buscar';
import { ApiError } from '@/lib/api-client';
import { driverProfileHref } from '@/lib/public-profile';
import { formatLongDate, toIsoDate } from '@/lib/calendar';
import type { PlaceSuggestion } from '@/lib/places-api';
import type { RideSearchResult } from '@/lib/rides-api';

const mockPush = jest.fn();
const mockSearchRides = jest.fn();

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
            onClear,
            initialPlace,
        }: {
            placeholder: string;
            onChange: (place: PlaceSuggestion) => void;
            onClear: () => void;
            initialPlace?: PlaceSuggestion | null;
        }) => (
            <>
                {initialPlace ? <Text>{`Preenchido: ${initialPlace.label}`}</Text> : null}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={placeholder}
                    onPress={() => onChange(mockPlaces[placeholder]!)}
                >
                    <Text>{placeholder}</Text>
                </Pressable>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Limpar ${placeholder}`}
                    onPress={onClear}
                >
                    <Text>Limpar</Text>
                </Pressable>
            </>
        ),
    };
});

jest.mock('expo-router', () => ({
    router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('@/hooks/use-ride-request-refresh', () => ({
    useRideRequestRefresh: jest.fn(),
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

jest.mock('@/lib/rides-api', () => ({
    searchRides: (...args: unknown[]) => mockSearchRides(...args),
}));

jest.mock('@/lib/ride-requests-api', () => ({
    createRideRequest: jest.fn(),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const ride = (id: string, driverName: string, minutes: number): RideSearchResult => {
    const departureAt = new Date(2030, 9, 21, 7, minutes).toISOString();
    return {
        id,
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
            id: `driver-${id}`,
            name: driverName,
            university: 'PUC Minas',
            avatarUrl: null,
        },
        originDistanceMeters: 120,
        destinationDistanceMeters: 40,
        myRequestStatus: null,
    };
};

async function chooseRoute() {
    await fireEvent.press(screen.getByRole('button', { name: 'Digite o endereço de origem' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Digite o endereço de destino' }));
}

const pressSearch = () => fireEvent.press(screen.getByRole('button', { name: 'Buscar caronas' }));

describe('search ride screen', () => {
    beforeEach(() => {
        mockPush.mockReset();
        mockSearchRides.mockReset();
    });

    it('explains the search before the first one, with today already chosen', async () => {
        await render(<SearchScreen />);

        expect(screen.getByText('Para onde vamos?')).toBeTruthy();
        expect(screen.getByRole('button', { name: /^Quando: / })).toBeTruthy();
        expect(screen.queryByText('Escolha uma data')).toBeNull();
    });

    it('asks for the places without calling the API', async () => {
        await render(<SearchScreen />);

        await pressSearch();

        expect(await screen.findByText('Escolha a origem.')).toBeTruthy();
        expect(screen.getByText('Escolha o destino.')).toBeTruthy();
        expect(mockSearchRides).not.toHaveBeenCalled();
    });

    it('forgets a place the person cleared instead of searching the old one', async () => {
        await render(<SearchScreen />);

        await chooseRoute();
        await fireEvent.press(
            screen.getByRole('button', { name: 'Limpar Digite o endereço de origem' })
        );
        await pressSearch();

        expect(await screen.findByText('Escolha a origem.')).toBeTruthy();
        expect(mockSearchRides).not.toHaveBeenCalled();
    });

    it('searches the chosen route on today and lists the rides in the order received', async () => {
        mockSearchRides.mockResolvedValue([
            ride('r1', 'Lucas Fernandes', 10),
            ride('r2', 'Marina Costa', 40),
        ]);
        await render(<SearchScreen />);

        await chooseRoute();
        await pressSearch();

        expect(await screen.findByText('2 caronas encontradas')).toBeTruthy();
        expect(mockSearchRides).toHaveBeenCalledWith(expect.anything(), {
            originLatitude: -19.9372,
            originLongitude: -43.9879,
            destinationLatitude: -19.9227,
            destinationLongitude: -43.9925,
            date: toIsoDate(new Date()),
        });
        const drivers = screen.getAllByText(/Lucas Fernandes|Marina Costa/);
        expect(drivers.map((node) => node.props.children)).toEqual([
            'Lucas Fernandes',
            'Marina Costa',
        ]);
    });

    it('uses the singular when a single ride is found', async () => {
        mockSearchRides.mockResolvedValue([ride('r1', 'Lucas Fernandes', 10)]);
        await render(<SearchScreen />);

        await chooseRoute();
        await pressSearch();

        expect(await screen.findByText('1 carona encontrada')).toBeTruthy();
    });

    it('says when no ride matches and how to widen the search', async () => {
        mockSearchRides.mockResolvedValue([]);
        await render(<SearchScreen />);

        await chooseRoute();
        await pressSearch();

        expect(await screen.findByText('Nenhuma carona encontrada')).toBeTruthy();
    });

    it('offers to try again after a failure and repeats the same search', async () => {
        mockSearchRides
            .mockRejectedValueOnce(new ApiError('network', 'offline'))
            .mockResolvedValueOnce([ride('r1', 'Lucas Fernandes', 10)]);
        await render(<SearchScreen />);

        await chooseRoute();
        await pressSearch();
        expect(await screen.findByText('Não foi possível buscar as caronas')).toBeTruthy();
        expect(
            screen.getByText(
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
            )
        ).toBeTruthy();

        await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));

        expect(await screen.findByText('1 carona encontrada')).toBeTruthy();
        expect(mockSearchRides).toHaveBeenCalledTimes(2);
        expect(mockSearchRides.mock.calls[1]).toEqual(mockSearchRides.mock.calls[0]);
    });

    it('shows the errors the API returns next to their fields', async () => {
        mockSearchRides.mockRejectedValue(
            new ApiError('http', 'Bad request', {
                status: 400,
                fieldErrors: [{ field: 'date', message: 'Escolha uma data a partir de hoje.' }],
            })
        );
        await render(<SearchScreen />);

        await chooseRoute();
        await pressSearch();

        expect(await screen.findByText('Escolha uma data a partir de hoje.')).toBeTruthy();
        expect(screen.queryByText('Não foi possível buscar as caronas')).toBeNull();
    });

    it('opens the request confirmation when a ride is pressed', async () => {
        mockSearchRides.mockResolvedValue([ride('r1', 'Lucas Fernandes', 10)]);
        await render(<SearchScreen />);

        await chooseRoute();
        await pressSearch();
        await fireEvent.press(
            await screen.findByRole('button', { name: /^Solicitar carona de Lucas/ })
        );

        expect(await screen.findByText('Solicitar esta vaga?')).toBeTruthy();
        expect(mockPush).not.toHaveBeenCalled();
    });

    it('opens the driver profile before confirming the request', async () => {
        mockSearchRides.mockResolvedValue([ride('r1', 'Lucas Fernandes', 10)]);
        await render(<SearchScreen />);

        await chooseRoute();
        await pressSearch();
        await fireEvent.press(
            await screen.findByRole('button', { name: 'Ver perfil de Lucas Fernandes' })
        );

        expect(mockPush).toHaveBeenCalledWith(
            driverProfileHref({
                id: 'driver-r1',
                name: 'Lucas Fernandes',
                university: 'PUC Minas',
                avatarUrl: null,
                rating: null,
                ridesCount: 0,
            })
        );
        expect(screen.queryByText('Solicitar esta vaga?')).toBeNull();
    });

    describe('after the results arrive', () => {
        const editSearch = () =>
            fireEvent.press(screen.getByRole('button', { name: /^Editar busca: / }));

        it('folds the form into a summary of the searched route', async () => {
            mockSearchRides.mockResolvedValue([ride('r1', 'Lucas Fernandes', 10)]);
            await render(<SearchScreen />);

            await chooseRoute();
            await pressSearch();

            expect(await screen.findByText('1 carona encontrada')).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Buscar caronas' })).toBeNull();
            expect(
                screen.getByRole('button', {
                    name: `Editar busca: de Estação Gameleira para PUC Minas, ${formatLongDate(new Date())}`,
                })
            ).toBeTruthy();
            expect(screen.getByText('Lucas Fernandes')).toBeTruthy();
        });

        it('folds the form also when no ride matches', async () => {
            mockSearchRides.mockResolvedValue([]);
            await render(<SearchScreen />);

            await chooseRoute();
            await pressSearch();

            expect(await screen.findByText('Nenhuma carona encontrada')).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Buscar caronas' })).toBeNull();
        });

        it('opens the form again with the searched places filled in', async () => {
            mockSearchRides.mockResolvedValue([ride('r1', 'Lucas Fernandes', 10)]);
            await render(<SearchScreen />);

            await chooseRoute();
            await pressSearch();
            await editSearch();

            expect(await screen.findByRole('button', { name: 'Buscar caronas' })).toBeTruthy();
            expect(screen.getByText('Editar busca')).toBeTruthy();
            expect(screen.getByText('Preenchido: Estação Gameleira')).toBeTruthy();
            expect(screen.getByText('Preenchido: PUC Minas')).toBeTruthy();
            expect(screen.getByText('1 carona encontrada')).toBeTruthy();
        });

        it('closes the form without searching and forgets the unsent changes', async () => {
            mockSearchRides.mockResolvedValue([ride('r1', 'Lucas Fernandes', 10)]);
            await render(<SearchScreen />);

            await chooseRoute();
            await pressSearch();
            await editSearch();
            await fireEvent.press(
                screen.getByRole('button', { name: 'Limpar Digite o endereço de origem' })
            );
            await fireEvent.press(screen.getByRole('button', { name: 'Fechar edição da busca' }));
            await editSearch();

            expect(screen.getByText('Preenchido: Estação Gameleira')).toBeTruthy();
            expect(mockSearchRides).toHaveBeenCalledTimes(1);
        });

        it('folds the form again after a new search', async () => {
            mockSearchRides.mockResolvedValue([ride('r1', 'Lucas Fernandes', 10)]);
            await render(<SearchScreen />);

            await chooseRoute();
            await pressSearch();
            await editSearch();
            await pressSearch();

            expect(await screen.findByRole('button', { name: /^Editar busca: / })).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Buscar caronas' })).toBeNull();
            expect(mockSearchRides).toHaveBeenCalledTimes(2);
        });

        it('keeps the form open when the search fails', async () => {
            mockSearchRides.mockRejectedValue(new ApiError('network', 'offline'));
            await render(<SearchScreen />);

            await chooseRoute();
            await pressSearch();

            expect(await screen.findByText('Não foi possível buscar as caronas')).toBeTruthy();
            expect(screen.getByRole('button', { name: 'Buscar caronas' })).toBeTruthy();
            expect(screen.queryByRole('button', { name: /^Editar busca: / })).toBeNull();
        });
    });
});
