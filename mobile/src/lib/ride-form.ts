import { getErrorMessage, type ApiError } from './api-client';
import { isSamePlace, type PlaceSuggestion } from './places-api';
import type { PublishRideInput, Ride, UpdateRideInput } from './rides-api';

export const MAX_SEATS = 4;
export const SEAT_OPTIONS = ['1', '2', '3', '4'] as const;
export const MIN_DEPARTURE_LEAD_MINUTES = 30;
export const TIME_PLACEHOLDER = '07:20';
export const PLATE_PLACEHOLDER = 'ABC1D23';

const PLATE_PATTERN = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface RideValues {
    origin: PlaceSuggestion | null;
    destination: PlaceSuggestion | null;
    date: Date | null;
    time: string;
    seats: number;
    vehicleModel: string;
    vehiclePlate: string;
}

export type RideField = keyof RideValues;
export type RideErrors = Partial<Record<RideField, string>>;

export interface RideServerErrors {
    fields: RideErrors;
    general?: string;
}

export const emptyRideValues = (): RideValues => ({
    origin: null,
    destination: null,
    date: null,
    time: '',
    seats: 1,
    vehicleModel: '',
    vehiclePlate: '',
});

export function maskTime(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

export function normalizePlate(value: string): string {
    return value.replace(/[\s-]/g, '').toUpperCase();
}

export function localDeparture(date: Date | null, time: string): Date | null {
    const match = TIME_PATTERN.exec(time);
    if (!date || !match) return null;
    const departure = new Date(date);
    departure.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return departure;
}

export function validateTime(time: string): string | undefined {
    if (!time) return 'Informe o horário de partida.';
    return TIME_PATTERN.test(time) ? undefined : 'Horário inválido. Use o formato 07:20.';
}

export function validateDeparture(
    date: Date | null,
    time: string,
    now = new Date()
): string | undefined {
    if (!date) return 'Informe a data de partida.';
    if (!time) return 'Informe o horário de partida.';
    const departure = localDeparture(date, time);
    if (!departure) return 'Horário inválido. Use o formato 07:20.';
    if (departure.getTime() < now.getTime() + MIN_DEPARTURE_LEAD_MINUTES * 60_000) {
        return `A partida precisa ser daqui a pelo menos ${MIN_DEPARTURE_LEAD_MINUTES} minutos.`;
    }
    return undefined;
}

function validateVehicleModel(model: string): string | undefined {
    if (model.length < 2) return 'Informe o modelo do carro.';
    if (model.length > 60) return 'O modelo do carro deve ter no máximo 60 caracteres.';
    return undefined;
}

function validatePlate(plate: string): string | undefined {
    if (!plate) return 'Informe a placa do carro.';
    return PLATE_PATTERN.test(plate)
        ? undefined
        : 'Placa inválida. Use o formato ABC1D23 ou ABC1234.';
}

export function validateRide(values: RideValues, now = new Date()): RideErrors {
    const errors: RideErrors = {
        origin: values.origin ? undefined : 'Escolha a origem.',
        destination: values.destination ? undefined : 'Escolha o destino.',
        date: values.date ? undefined : 'Informe a data de partida.',
        time: values.date
            ? validateDeparture(values.date, values.time, now)
            : validateTime(values.time),
        vehicleModel: validateVehicleModel(values.vehicleModel.trim()),
        vehiclePlate: validatePlate(normalizePlate(values.vehiclePlate)),
    };
    if (values.origin && values.destination && isSamePlace(values.origin, values.destination)) {
        errors.destination = 'O destino precisa ser diferente da origem.';
    }

    return Object.fromEntries(
        Object.entries(errors).filter(([, message]) => message !== undefined)
    ) as RideErrors;
}

const toRidePlace = (place: PlaceSuggestion) => ({
    label: place.label,
    latitude: place.latitude,
    longitude: place.longitude,
});

export function toPublishRideInput(values: RideValues): PublishRideInput {
    const departure = localDeparture(values.date, values.time);
    if (!values.origin || !values.destination || !departure) {
        throw new Error('Ride values must be validated before building the request');
    }
    return {
        origin: toRidePlace(values.origin),
        destination: toRidePlace(values.destination),
        departureAt: departure.toISOString(),
        seats: values.seats,
        vehicleModel: values.vehicleModel.trim(),
        vehiclePlate: normalizePlate(values.vehiclePlate),
    };
}

const SERVER_FIELDS: Record<string, RideField> = {
    origin: 'origin',
    destination: 'destination',
    departureAt: 'time',
    seats: 'seats',
    vehicleModel: 'vehicleModel',
    vehiclePlate: 'vehiclePlate',
};

export function mapRideApiError(error: ApiError): RideServerErrors {
    const fields: RideErrors = {};
    for (const { field, message } of error.fieldErrors) {
        const target = SERVER_FIELDS[field.split('.')[0] ?? ''];
        if (target && !fields[target]) fields[target] = message;
    }
    const hasFields = Object.keys(fields).length > 0;
    return { fields, general: hasFields ? undefined : getErrorMessage(error) };
}

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

export function toTimeInput(iso: string): string {
    const date = new Date(iso);
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function buildRideUpdate(ride: Ride, time: string, seats: number): UpdateRideInput {
    const update: UpdateRideInput = {};
    if (time !== toTimeInput(ride.departureAt)) {
        const departure = localDeparture(new Date(ride.departureAt), time);
        if (departure) update.departureAt = departure.toISOString();
    }
    if (seats !== ride.seats) update.seats = seats;
    return update;
}

const SHORT_MONTHS = [
    'jan',
    'fev',
    'mar',
    'abr',
    'mai',
    'jun',
    'jul',
    'ago',
    'set',
    'out',
    'nov',
    'dez',
];

export function formatRideDate(iso: string): string {
    const date = new Date(iso);
    return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

export function formatBoardingAt(iso: string): string {
    const date = new Date(iso);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${date.getFullYear()} às ${toTimeInput(iso)}`;
}

export function formatSeats(seats: number): string {
    return seats === 1 ? '1 vaga' : `${seats} vagas`;
}

export function formatAvailableSeats(seats: number): string {
    return seats === 1 ? '1 vaga disponível' : `${seats} vagas disponíveis`;
}

export function formatRideSchedule(ride: Pick<Ride, 'departureAt' | 'seats'>): string {
    return `${formatRideDate(ride.departureAt)}, ${toTimeInput(ride.departureAt)} · ${formatSeats(ride.seats)}`;
}
