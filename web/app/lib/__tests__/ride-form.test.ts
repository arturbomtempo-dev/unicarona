import { describe, expect, it } from 'vitest';

import { ApiError } from '../api-client';
import type { PlaceSuggestion } from '../places-api';
import {
    buildRideUpdate,
    emptyRideValues,
    formatLongDate,
    formatRideSchedule,
    localDeparture,
    mapRideApiError,
    maskTime,
    normalizePlate,
    toPublishRideInput,
    type RideValues,
    validateDeparture,
    validateRide,
    validateSeats,
    validateTime,
    withNewTime,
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
    date: '2026-10-11',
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
            'seats',
            'time',
            'vehicleModel',
            'vehiclePlate',
        ]);
    });

    it('requires the departure at least 30 minutes ahead', () => {
        expect(validateRide(filled({ date: '2026-10-10', time: '08:20' }), NOW).time).toBe(
            'A partida precisa ser daqui a pelo menos 30 minutos.'
        );
        expect(
            validateRide(filled({ date: '2026-10-10', time: '08:30' }), NOW).time
        ).toBeUndefined();
    });

    it('masks the time and rejects an impossible one', () => {
        expect(maskTime('0720')).toBe('07:20');
        expect(maskTime('07:205')).toBe('07:20');
        expect(validateRide(filled({ time: '25:00' }), NOW).time).toBe(
            'Horário inválido. Use o formato 07:20.'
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

    it.each(['RNU4E19', 'rnu 4e19', 'HMG-1234'])('accepts the plate %s', (plate) => {
        expect(validateRide(filled({ vehiclePlate: plate }), NOW).vehiclePlate).toBeUndefined();
    });

    it.each(['AB1234', 'RNU4E1', '1234ABC'])('rejects the plate %s', (plate) => {
        expect(validateRide(filled({ vehiclePlate: plate }), NOW).vehiclePlate).toBe(
            'Placa inválida. Use o formato ABC1D23 ou ABC1234.'
        );
    });

    it('builds the request with the local departure in ISO and a normalized plate', () => {
        expect(normalizePlate(' hmg-1234 ')).toBe('HMG1234');
        expect(toPublishRideInput(filled())).toEqual({
            origin: { label: 'Estação Gameleira', latitude: -19.928, longitude: -43.9883 },
            destination: { label: 'PUC Minas', latitude: -19.9231, longitude: -43.9934 },
            departureAt: new Date(2026, 9, 11, 7, 20).toISOString(),
            seats: 2,
            vehicleModel: 'Chevrolet Onix 2022',
            vehiclePlate: 'RNU4E19',
        });
    });

    it('maps the API field errors to the form fields', () => {
        const error = new ApiError('http', 'Bad request', {
            status: 400,
            fieldErrors: [
                {
                    field: 'origin.latitude',
                    message: 'Escolha o endereço de origem entre as sugestões.',
                },
                { field: 'origin.longitude', message: 'repetida' },
                {
                    field: 'departureAt',
                    message: 'A partida precisa ser daqui a pelo menos 30 minutos.',
                },
            ],
        });

        expect(mapRideApiError(error)).toEqual({
            fields: {
                origin: 'Escolha o endereço de origem entre as sugestões.',
                time: 'A partida precisa ser daqui a pelo menos 30 minutos.',
            },
            general: undefined,
        });
    });

    it('turns a refusal without fields into a general message', () => {
        const error = new ApiError('http', 'Forbidden', {
            status: 403,
            serverMessage: 'Conclua a criação da sua carteira para publicar caronas.',
        });

        expect(mapRideApiError(error)).toEqual({
            fields: {},
            general: 'Conclua a criação da sua carteira para publicar caronas.',
        });
    });

    it('sends only what changed when editing, keeping the date', () => {
        expect(buildRideUpdate(ride, '07:20', 2)).toEqual({});
        expect(buildRideUpdate(ride, '07:20', 3)).toEqual({ seats: 3 });
        expect(buildRideUpdate(ride, '07:45', 2)).toEqual({
            departureAt: new Date(2026, 9, 11, 7, 45).toISOString(),
        });
    });

    it('describes the schedule of a ride', () => {
        expect(formatRideSchedule(ride)).toBe('11 out, 07:20 · 2 vagas');
        expect(formatRideSchedule({ ...ride, seats: 1 })).toBe('11 out, 07:20 · 1 vaga');
    });
});

describe('ride field rules', () => {
    it('keeps up to two digits of the time without the colon', () => {
        expect(maskTime('7')).toBe('7');
        expect(maskTime('07')).toBe('07');
    });

    it('asks for the time and refuses one out of the format', () => {
        expect(validateTime('')).toBe('Informe o horário de partida.');
        expect(validateTime('24:00')).toBe('Horário inválido. Use o formato 07:20.');
        expect(validateTime('07:20')).toBeUndefined();
    });

    it('asks for the date and the time of the departure', () => {
        expect(validateDeparture('', '07:20', NOW)).toBe('Informe a data de partida.');
        expect(validateDeparture('2026-10-10', '', NOW)).toBe('Informe o horário de partida.');
        expect(validateDeparture('2026-10-10', '7', NOW)).toBe(
            'Horário inválido. Use o formato 07:20.'
        );
    });

    it('refuses a date that does not exist', () => {
        expect(localDeparture('2026-13-45', '07:20')).toBeNull();
    });

    it('refuses a number of seats that is not whole', () => {
        expect(validateSeats(null)).toBe('Escolha quantas vagas a carona oferece.');
        expect(validateSeats(1.5)).toBe('A carona pode ter de 1 a 4 vagas.');
        expect(validateSeats(5)).toBe('A carona pode ter de 1 a 4 vagas.');
    });

    it('limits the car model to 60 characters', () => {
        expect(
            validateRide({ ...emptyRideValues(), vehicleModel: 'C'.repeat(61) }, NOW).vehicleModel
        ).toBe('O modelo do carro deve ter no máximo 60 caracteres.');
    });

    it('refuses to build a request from values that were not validated', () => {
        expect(() => toPublishRideInput(emptyRideValues())).toThrow(
            'Ride values must be validated before building the request'
        );
    });

    it('keeps the first message of each field, reading nested fields by their root', () => {
        const error = new ApiError('http', 'invalid', {
            status: 400,
            fieldErrors: [
                { field: 'origin.latitude', message: 'Origem inválida.' },
                { field: 'origin.longitude', message: 'Ignorada.' },
                { field: '', message: 'Ignorada.' },
            ],
        });

        expect(mapRideApiError(error)).toEqual({
            fields: { origin: 'Origem inválida.' },
            general: undefined,
        });
    });

    it('does not change the departure to an invalid time', () => {
        expect(withNewTime('2026-10-10T10:20:00.000Z', '99:99')).toBeNull();
    });
});

describe('formatLongDate', () => {
    it('writes the day in full', () => {
        expect(formatLongDate('2030-10-11')).toBe('sexta-feira, 11 de outubro de 2030');
    });
});
