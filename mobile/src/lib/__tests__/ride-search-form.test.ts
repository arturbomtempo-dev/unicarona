import { ApiError } from '../api-client';
import type { PlaceSuggestion } from '../places-api';
import {
    emptyRideSearchValues,
    mapRideSearchApiError,
    toSearchRidesInput,
    isPastSearchDay,
    validateRideSearch,
    type RideSearchValues,
} from '../ride-search-form';

const TODAY = new Date(2026, 9, 20, 22, 30);

const gameleira: PlaceSuggestion = {
    id: '1',
    label: 'Estação Gameleira',
    description: 'Gameleira, Belo Horizonte',
    latitude: -19.9372,
    longitude: -43.9879,
};
const puc: PlaceSuggestion = {
    id: '2',
    label: 'PUC Minas',
    description: 'Coração Eucarístico, Belo Horizonte',
    latitude: -19.9227,
    longitude: -43.9925,
};

const filled = (overrides: Partial<RideSearchValues> = {}): RideSearchValues => ({
    origin: gameleira,
    destination: puc,
    date: new Date(2026, 9, 21),
    ...overrides,
});

describe('ride search form', () => {
    it('starts empty, searching for today', () => {
        expect(emptyRideSearchValues(TODAY)).toEqual({
            origin: null,
            destination: null,
            date: new Date(2026, 9, 20),
        });
    });

    it('accepts a complete search for today or a later day', () => {
        expect(validateRideSearch(filled(), TODAY)).toEqual({});
        expect(validateRideSearch(filled({ date: new Date(2026, 9, 20) }), TODAY)).toEqual({});
    });

    it('asks for the places chosen from the suggestions', () => {
        expect(validateRideSearch(emptyRideSearchValues(TODAY), TODAY)).toEqual({
            origin: 'Escolha a origem.',
            destination: 'Escolha o destino.',
        });
    });

    it('rejects a missing date and a day in the past', () => {
        expect(validateRideSearch(filled({ date: null }), TODAY)).toEqual({
            date: 'Informe a data da carona.',
        });
        expect(validateRideSearch(filled({ date: new Date(2026, 9, 19, 23, 59) }), TODAY)).toEqual({
            date: 'Escolha uma data a partir de hoje.',
        });
    });

    it('rejects the same place as origin and destination', () => {
        expect(validateRideSearch(filled({ destination: gameleira }), TODAY)).toEqual({
            destination: 'O destino precisa ser diferente da origem.',
        });
    });

    it('builds the request with the coordinates and the local day', () => {
        expect(toSearchRidesInput(filled({ date: new Date(2026, 9, 21, 23, 30) }))).toEqual({
            originLatitude: -19.9372,
            originLongitude: -43.9879,
            destinationLatitude: -19.9227,
            destinationLongitude: -43.9925,
            date: '2026-10-21',
        });
    });

    it('refuses to build the request before validation', () => {
        expect(() => toSearchRidesInput(filled({ origin: null }))).toThrow();
    });

    it('maps the API errors to the form fields or a general message', () => {
        const fieldErrors = new ApiError('http', 'Bad request', {
            status: 400,
            fieldErrors: [
                { field: 'originLatitude', message: 'Escolha o endereço de origem.' },
                { field: 'originLongitude', message: 'Longitude inválida.' },
                { field: 'date', message: 'Escolha uma data a partir de hoje.' },
            ],
        });
        expect(mapRideSearchApiError(fieldErrors)).toEqual({
            fields: {
                origin: 'Escolha o endereço de origem.',
                date: 'Escolha uma data a partir de hoje.',
            },
            general: undefined,
        });

        const offline = new ApiError('network', 'offline');
        expect(mapRideSearchApiError(offline)).toEqual({
            fields: {},
            general:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
    });

    it('tells when a searched day has already passed', () => {
        const today = new Date(2026, 10, 23, 0, 5);

        expect(isPastSearchDay({ date: '2026-11-22' }, today)).toBe(true);
        expect(isPastSearchDay({ date: '2026-11-23' }, today)).toBe(false);
        expect(isPastSearchDay({ date: '2026-11-24' }, today)).toBe(false);
        expect(isPastSearchDay({ date: '2026-12-01' }, new Date(2026, 10, 30, 23, 59))).toBe(false);
    });
});
