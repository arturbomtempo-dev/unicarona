import { ApiError } from '../api-client';
import type { PlaceSuggestion } from '../places-api';
import {
    buildRideUpdate,
    emptyRideValues,
    formatAvailableSeats,
    formatBoardingAt,
    formatRideSchedule,
    mapRideApiError,
    maskTime,
    toPublishRideInput,
    validateRide,
    type RideValues,
} from '../ride-form';
import type { Ride } from '../rides-api';

const NOW = new Date(2026, 9, 10, 8, 0);

const gameleira: PlaceSuggestion = {
    id: '1',
    label: 'Estação Gameleira',
    description: 'Gameleira, Belo Horizonte',
    latitude: -19.928,
    longitude: -43.9883,
};
const puc: PlaceSuggestion = {
    id: '2',
    label: 'PUC Minas',
    description: 'Coração Eucarístico, Belo Horizonte',
    latitude: -19.9231,
    longitude: -43.9934,
};

const filled = (overrides: Partial<RideValues> = {}): RideValues => ({
    origin: gameleira,
    destination: puc,
    date: new Date(2026, 9, 11),
    time: '07:20',
    seats: 2,
    vehicleModel: ' Chevrolet Onix 2022 ',
    vehiclePlate: 'rnu-4e19',
    ...overrides,
});

const ride: Ride = {
    id: 'r1',
    origin: { label: 'Estação Gameleira', latitude: -19.928, longitude: -43.9883 },
    destination: { label: 'PUC Minas', latitude: -19.9231, longitude: -43.9934 },
    departureAt: new Date(2026, 9, 11, 7, 20).toISOString(),
    seats: 2,
    vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
    price: { fareCents: 525, feeCents: 75, totalCents: 600 },
    status: 'published',
    startedAt: null,
    completedAt: null,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
};

describe('ride form', () => {
    it('accepts a complete ride', () => {
        expect(validateRide(filled(), NOW)).toEqual({});
    });

    it('lists every missing field of an empty form', () => {
        expect(Object.keys(validateRide(emptyRideValues(), NOW)).sort()).toEqual([
            'date',
            'destination',
            'origin',
            'time',
            'vehicleModel',
            'vehiclePlate',
        ]);
    });

    it('masks the time while typing', () => {
        expect(maskTime('7')).toBe('7');
        expect(maskTime('0720')).toBe('07:20');
        expect(maskTime('07:205')).toBe('07:20');
    });

    it('rejects an impossible time and a departure too soon', () => {
        expect(validateRide(filled({ time: '25:00' }), NOW).time).toBe(
            'Horário inválido. Use o formato 07:20.'
        );
        expect(validateRide(filled({ date: new Date(2026, 9, 10), time: '08:20' }), NOW).time).toBe(
            'A partida precisa ser daqui a pelo menos 30 minutos.'
        );
    });

    it('points the missing date and the missing time to their own fields', () => {
        expect(validateRide(filled({ date: emptyRideValues().date }), NOW)).toEqual({
            date: 'Informe a data de partida.',
        });
        expect(validateRide(filled({ time: '' }), NOW)).toEqual({
            time: 'Informe o horário de partida.',
        });
    });

    it('rejects the same place as origin and destination', () => {
        expect(validateRide(filled({ destination: gameleira }), NOW).destination).toBe(
            'O destino precisa ser diferente da origem.'
        );
    });

    it('rejects an invalid plate', () => {
        expect(validateRide(filled({ vehiclePlate: 'AB1234' }), NOW).vehiclePlate).toBe(
            'Placa inválida. Use o formato ABC1D23 ou ABC1234.'
        );
    });

    it('builds the request with the local departure and a normalized plate', () => {
        expect(toPublishRideInput(filled())).toMatchObject({
            departureAt: new Date(2026, 9, 11, 7, 20).toISOString(),
            seats: 2,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
            origin: { label: 'Estação Gameleira', latitude: -19.928, longitude: -43.9883 },
        });
    });

    it('maps the API errors to the form fields or a general message', () => {
        const fieldError = new ApiError('http', 'Bad request', {
            status: 400,
            fieldErrors: [{ field: 'departureAt', message: 'Partida muito cedo.' }],
        });
        expect(mapRideApiError(fieldError)).toEqual({
            fields: { time: 'Partida muito cedo.' },
            general: undefined,
        });

        const forbidden = new ApiError('http', 'Forbidden', {
            status: 403,
            serverMessage: 'Conclua a criação da sua carteira para publicar caronas.',
        });
        expect(mapRideApiError(forbidden).general).toBe(
            'Conclua a criação da sua carteira para publicar caronas.'
        );
    });

    it('sends only what changed when editing, keeping the date', () => {
        expect(buildRideUpdate(ride, '07:20', 2)).toEqual({});
        expect(buildRideUpdate(ride, '07:45', 3)).toEqual({
            departureAt: new Date(2026, 9, 11, 7, 45).toISOString(),
            seats: 3,
        });
    });

    it('describes the seats left for passengers', () => {
        expect(formatAvailableSeats(1)).toBe('1 vaga disponível');
        expect(formatAvailableSeats(3)).toBe('3 vagas disponíveis');
    });

    it('describes the schedule of a ride', () => {
        expect(formatRideSchedule(ride)).toBe('11 out, 07:20 · 2 vagas');
    });

    it('formats the boarding date for the request confirmation', () => {
        expect(formatBoardingAt(new Date(2026, 8, 15, 7, 20).toISOString())).toBe(
            '15/09/2026 às 07:20'
        );
    });
});
