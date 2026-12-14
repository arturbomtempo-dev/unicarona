import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import OfferRideScreen from '@/app/(tabs)/publicar';
import { ApiError } from '@/lib/api-client';
import type { PlaceSuggestion } from '@/lib/places-api';
import type { Ride } from '@/lib/rides-api';

const mockFetchMyRides = jest.fn();
const mockPublishRide = jest.fn();
const mockUpdateRide = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

const mockGameleira: PlaceSuggestion = {
    id: 'gameleira',
    label: 'Estação Gameleira',
    description: 'Belo Horizonte, MG',
    latitude: -19.9372,
    longitude: -43.9879,
};

const mockPuc: PlaceSuggestion = {
    id: 'puc',
    label: 'PUC Minas Coração Eucarístico',
    description: 'Belo Horizonte, MG',
    latitude: -19.9227,
    longitude: -43.9925,
};

const mockDepartureDay = new Date(2030, 9, 11);

jest.mock('expo-router', () => ({
    router: { push: jest.fn(), navigate: jest.fn() },
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: { id: 'driver-1', offersRides: true } }),
}));

jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));

jest.mock('@/lib/rides-api', () => ({
    ...jest.requireActual('@/lib/rides-api'),
    fetchRidePricing: () => Promise.resolve({ fareCents: 525, feeCents: 75, totalCents: 600 }),
    fetchMyRides: (...args: unknown[]) => mockFetchMyRides(...args),
    publishRide: (...args: unknown[]) => mockPublishRide(...args),
    updateRide: (...args: unknown[]) => mockUpdateRide(...args),
}));

jest.mock('@/lib/wallet-api', () => ({
    fetchWallet: () => Promise.resolve({ status: 'active' }),
}));

jest.mock('@/components/ui/toaster', () => ({
    toast: {
        success: (...args: unknown[]) => mockToastSuccess(...args),
        error: (...args: unknown[]) => mockToastError(...args),
    },
}));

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
                onPress={() =>
                    onChange(placeholder === 'De onde você sai?' ? mockGameleira : mockPuc)
                }
            >
                <Text>{placeholder}</Text>
            </Pressable>
        ),
    };
});

jest.mock('@/components/ui/date-picker', () => {
    const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return {
        DatePicker: ({ onChange }: { onChange: (date: Date) => void }) => (
            <Pressable accessibilityRole="button" onPress={() => onChange(mockDepartureDay)}>
                <Text>Escolher data</Text>
            </Pressable>
        ),
    };
});

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

function publishedRide(overrides: Partial<Ride> = {}): Ride {
    return {
        id: 'r1',
        origin: { label: mockGameleira.label, latitude: -19.9372, longitude: -43.9879 },
        destination: { label: mockPuc.label, latitude: -19.9227, longitude: -43.9925 },
        departureAt: new Date(2030, 9, 11, 7, 20).toISOString(),
        seats: 3,
        vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
        price: { fareCents: 525, feeCents: 75, totalCents: 600 },
        status: 'published',
        startedAt: null,
        completedAt: null,
        createdAt: '2030-10-01T12:00:00.000Z',
        updatedAt: '2030-10-01T12:00:00.000Z',
        ...overrides,
    };
}

const publishButton = () => screen.getByRole('button', { name: 'Publicar carona' });

async function fillValidForm() {
    await fireEvent.press(await screen.findByRole('button', { name: 'De onde você sai?' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Para onde você vai?' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher data' }));
    await fireEvent.changeText(screen.getByLabelText('Horário'), '0720');
    await fireEvent.press(screen.getByRole('radio', { name: '3 vagas' }));
    await fireEvent.changeText(screen.getByLabelText('Modelo do carro'), '  Chevrolet Onix 2022 ');
    await fireEvent.changeText(screen.getByLabelText('Placa'), 'rnu-4e19');
}

describe('offer ride screen: publishing and editing', () => {
    beforeEach(() => {
        mockFetchMyRides.mockReset().mockResolvedValue([]);
        mockPublishRide.mockReset().mockImplementation(() => Promise.resolve(publishedRide()));
        mockUpdateRide.mockReset();
        mockToastSuccess.mockReset();
        mockToastError.mockReset();
    });

    describe('publishing', () => {
        it('sends the ride with the chosen places, the local departure and the normalized plate', async () => {
            await render(<OfferRideScreen />);

            await fillValidForm();
            await fireEvent.press(publishButton());

            await waitFor(() => expect(mockPublishRide).toHaveBeenCalledTimes(1));
            expect(mockPublishRide).toHaveBeenCalledWith(expect.anything(), {
                origin: { label: mockGameleira.label, latitude: -19.9372, longitude: -43.9879 },
                destination: { label: mockPuc.label, latitude: -19.9227, longitude: -43.9925 },
                departureAt: new Date(2030, 9, 11, 7, 20).toISOString(),
                seats: 3,
                vehicleModel: 'Chevrolet Onix 2022',
                vehiclePlate: 'RNU4E19',
            });
        });

        it('confirms, adds the ride to the list without loading it again and clears the form', async () => {
            await render(<OfferRideScreen />);
            expect(await screen.findByText('Nenhuma carona publicada')).toBeOnTheScreen();

            await fillValidForm();
            await fireEvent.press(publishButton());

            expect(await screen.findByText('11 out, 07:20 · 3 vagas')).toBeOnTheScreen();
            expect(mockToastSuccess).toHaveBeenCalledWith('Carona publicada.', {
                description: 'Ela já aparece para os passageiros na busca.',
            });
            expect(
                screen.getByRole('button', { name: 'Ver caronas publicadas (1)' })
            ).toBeOnTheScreen();
            expect(mockFetchMyRides).toHaveBeenCalledTimes(1);
            expect(screen.getByLabelText('Modelo do carro').props.value).toBe('');
            expect(screen.getByLabelText('Placa').props.value).toBe('');
            expect(screen.getByLabelText('Horário').props.value).toBe('');
        });

        it('puts the new ride in departure order among the published ones', async () => {
            mockFetchMyRides.mockResolvedValue([
                publishedRide({
                    id: 'later',
                    departureAt: new Date(2030, 9, 12, 18, 0).toISOString(),
                    seats: 2,
                }),
            ]);
            await render(<OfferRideScreen />);
            expect(await screen.findByText('12 out, 18:00 · 2 vagas')).toBeOnTheScreen();

            await fillValidForm();
            await fireEvent.press(publishButton());

            await screen.findByText('11 out, 07:20 · 3 vagas');
            const schedules = screen
                .getAllByText(/ out, \d\d:\d\d · \d vagas?$/)
                .map((node) => node.props.children);
            expect(schedules).toEqual(['11 out, 07:20 · 3 vagas', '12 out, 18:00 · 2 vagas']);
        });

        it('loads the list again when it had failed before the ride was published', async () => {
            mockFetchMyRides
                .mockRejectedValueOnce(new ApiError('network', 'offline'))
                .mockResolvedValue([publishedRide()]);
            await render(<OfferRideScreen />);
            expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen();

            await fillValidForm();
            await fireEvent.press(publishButton());

            expect(await screen.findByText('11 out, 07:20 · 3 vagas')).toBeOnTheScreen();
            expect(mockFetchMyRides).toHaveBeenCalledTimes(2);
        });

        it('puts a field error of the API on its field and keeps what was typed', async () => {
            mockPublishRide.mockRejectedValue(
                new ApiError('http', 'Dados inválidos.', {
                    status: 400,
                    fieldErrors: [{ field: 'vehiclePlate', message: 'Placa já usada hoje.' }],
                })
            );
            await render(<OfferRideScreen />);

            await fillValidForm();
            await fireEvent.press(publishButton());

            expect(await screen.findByText('Placa já usada hoje.')).toBeOnTheScreen();
            expect(mockToastError).not.toHaveBeenCalled();
            expect(screen.getByLabelText('Placa').props.value).toBe('RNU-4E19');
        });

        it('warns in a toast when the API cannot be reached and lets the driver try again', async () => {
            mockPublishRide.mockRejectedValueOnce(new ApiError('network', 'offline'));
            await render(<OfferRideScreen />);

            await fillValidForm();
            await fireEvent.press(publishButton());

            await waitFor(() =>
                expect(mockToastError).toHaveBeenCalledWith('Não foi possível publicar a carona.', {
                    description:
                        'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
                })
            );
            await fireEvent.press(publishButton());
            expect(await screen.findByText('11 out, 07:20 · 3 vagas')).toBeOnTheScreen();
        });
    });

    describe('editing', () => {
        async function openEdit() {
            mockFetchMyRides.mockResolvedValue([publishedRide()]);
            await render(<OfferRideScreen />);
            await screen.findByText('11 out, 07:20 · 3 vagas');
            await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
            return screen.getByRole('header', { name: 'Editar carona' });
        }

        async function chooseSeats(label: string) {
            await fireEvent.press(screen.getByRole('button', { name: 'Vagas' }));
            await fireEvent.press(screen.getAllByRole('radio', { name: label }).at(-1)!);
        }

        it('opens the dialog with the ride time and seats', async () => {
            await openEdit();

            expect(screen.getAllByLabelText('Horário').at(-1)!.props.value).toBe('07:20');
        });

        it('sends only what changed and shows the updated ride without loading the list again', async () => {
            mockUpdateRide.mockResolvedValue(publishedRide({ seats: 2 }));
            await openEdit();

            await chooseSeats('2 vagas');
            await fireEvent.press(screen.getByRole('button', { name: 'Salvar carona' }));

            expect(await screen.findByText('11 out, 07:20 · 2 vagas')).toBeOnTheScreen();
            expect(mockUpdateRide).toHaveBeenCalledWith(expect.anything(), 'r1', { seats: 2 });
            expect(mockToastSuccess).toHaveBeenCalledWith('Carona atualizada.');
            expect(screen.queryByRole('header', { name: 'Editar carona' })).toBeNull();
            expect(mockFetchMyRides).toHaveBeenCalledTimes(1);
        });

        it('shows the refusal of the API inside the dialog and keeps the ride as it was', async () => {
            mockUpdateRide.mockRejectedValue(
                new ApiError('http', 'Conflito.', {
                    status: 409,
                    serverMessage: 'Não é possível reduzir as vagas abaixo das já aprovadas.',
                })
            );
            await openEdit();

            await chooseSeats('1 vaga');
            await fireEvent.press(screen.getByRole('button', { name: 'Salvar carona' }));

            expect(
                await screen.findByText('Não é possível reduzir as vagas abaixo das já aprovadas.')
            ).toBeOnTheScreen();
            expect(screen.getByRole('header', { name: 'Editar carona' })).toBeOnTheScreen();
            expect(screen.getByText('11 out, 07:20 · 3 vagas')).toBeOnTheScreen();
            expect(mockToastSuccess).not.toHaveBeenCalled();
        });

        it('shows a field error of the API about the departure inside the dialog', async () => {
            mockUpdateRide.mockRejectedValue(
                new ApiError('http', 'Dados inválidos.', {
                    status: 400,
                    fieldErrors: [
                        { field: 'departureAt', message: 'A data da carona não pode mudar.' },
                    ],
                })
            );
            await openEdit();

            await fireEvent.changeText(screen.getAllByLabelText('Horário').at(-1)!, '08:00');
            await fireEvent.press(screen.getByRole('button', { name: 'Salvar carona' }));

            expect(await screen.findByText('A data da carona não pode mudar.')).toBeOnTheScreen();
        });

        it('closes the dialog without saving', async () => {
            await openEdit();

            await fireEvent.press(screen.getAllByRole('button', { name: 'Cancelar' }).at(-1)!);

            expect(screen.queryByRole('header', { name: 'Editar carona' })).toBeNull();
            expect(mockUpdateRide).not.toHaveBeenCalled();
        });
    });
});
