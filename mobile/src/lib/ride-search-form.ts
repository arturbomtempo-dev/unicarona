import { getErrorMessage, type ApiError } from './api-client';
import { startOfDay, toIsoDate } from './calendar';
import { isSamePlace, type PlaceSuggestion } from './places-api';
import type { SearchRidesInput } from './rides-api';

export interface RideSearchValues {
    origin: PlaceSuggestion | null;
    destination: PlaceSuggestion | null;
    date: Date | null;
}

export type RideSearchField = keyof RideSearchValues;
export type RideSearchErrors = Partial<Record<RideSearchField, string>>;

export interface RideSearchServerErrors {
    fields: RideSearchErrors;
    general?: string;
}

export const emptyRideSearchValues = (today = new Date()): RideSearchValues => ({
    origin: null,
    destination: null,
    date: startOfDay(today),
});

function validateDate(date: Date | null, today: Date): string | undefined {
    if (!date) return 'Informe a data da carona.';
    if (startOfDay(date).getTime() < startOfDay(today).getTime()) {
        return 'Escolha uma data a partir de hoje.';
    }
    return undefined;
}

export function validateRideSearch(values: RideSearchValues, today = new Date()): RideSearchErrors {
    const errors: RideSearchErrors = {
        origin: values.origin ? undefined : 'Escolha a origem.',
        destination: values.destination ? undefined : 'Escolha o destino.',
        date: validateDate(values.date, today),
    };
    if (values.origin && values.destination && isSamePlace(values.origin, values.destination)) {
        errors.destination = 'O destino precisa ser diferente da origem.';
    }

    return Object.fromEntries(
        Object.entries(errors).filter(([, message]) => message !== undefined)
    ) as RideSearchErrors;
}

export function isPastSearchDay(
    input: Pick<SearchRidesInput, 'date'>,
    today = new Date()
): boolean {
    return input.date < toIsoDate(today);
}

export function toSearchRidesInput(values: RideSearchValues): SearchRidesInput {
    if (!values.origin || !values.destination || !values.date) {
        throw new Error('Ride search values must be validated before building the request');
    }
    return {
        originLatitude: values.origin.latitude,
        originLongitude: values.origin.longitude,
        destinationLatitude: values.destination.latitude,
        destinationLongitude: values.destination.longitude,
        date: toIsoDate(values.date),
    };
}

const SERVER_FIELDS: Record<string, RideSearchField> = {
    originLatitude: 'origin',
    originLongitude: 'origin',
    destinationLatitude: 'destination',
    destinationLongitude: 'destination',
    date: 'date',
};

export function mapRideSearchApiError(error: ApiError): RideSearchServerErrors {
    const fields: RideSearchErrors = {};
    for (const { field, message } of error.fieldErrors) {
        const target = SERVER_FIELDS[field];
        if (target && !fields[target]) fields[target] = message;
    }
    const hasFields = Object.keys(fields).length > 0;
    return { fields, general: hasFields ? undefined : getErrorMessage(error) };
}
