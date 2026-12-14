import { getErrorMessage, type ApiError } from './api-client';
import type { PlaceSuggestion } from './places-api';
import type { PublishRideInput, Ride, UpdateRideInput } from './rides-api';

export const MAX_SEATS = 4;
export const SEAT_OPTIONS = Array.from({ length: MAX_SEATS }, (_, index) => index + 1);
export const MIN_DEPARTURE_LEAD_MINUTES = 30;
export const PLATE_PLACEHOLDER = 'ABC1D23';

const PLATE_PATTERN = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const TIME_PLACEHOLDER = '07:20';

export interface RideValues {
    origin: PlaceSuggestion | null;
    destination: PlaceSuggestion | null;
    date: string;
    time: string;
    seats: number | null;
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
    date: '',
    time: '',
    seats: null,
    vehicleModel: '',
    vehiclePlate: '',
});

export function normalizePlate(value: string): string {
    return value.replace(/[\s-]/g, '').toUpperCase();
}

export function maskTime(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

export function localDeparture(date: string, time: string): Date | null {
    if (!DATE_PATTERN.test(date) || !TIME_PATTERN.test(time)) return null;
    const departure = new Date(`${date}T${time}:00`);
    return Number.isNaN(departure.getTime()) ? null : departure;
}

export function validateTime(time: string): string | undefined {
    if (!time) return 'Informe o horário de partida.';
    return TIME_PATTERN.test(time) ? undefined : 'Horário inválido. Use o formato 07:20.';
}

export function validateDeparture(
    date: string,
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

export function validateSeats(seats: number | null): string | undefined {
    if (seats === null) return 'Escolha quantas vagas a carona oferece.';
    if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS) {
        return `A carona pode ter de 1 a ${MAX_SEATS} vagas.`;
    }
    return undefined;
}

function validateVehicleModel(model: string): string | undefined {
    if (model.length < 2) return 'Informe o modelo do carro.';
    if (model.length > 60) return 'O modelo do carro deve ter no máximo 60 caracteres.';
    return undefined;
}

export function validateRide(values: RideValues, now = new Date()): RideErrors {
    const model = values.vehicleModel.trim();
    const plate = normalizePlate(values.vehiclePlate);
    const errors: RideErrors = {
        origin: values.origin ? undefined : 'Escolha a origem.',
        destination: values.destination ? undefined : 'Escolha o destino.',
        date: values.date ? undefined : 'Informe a data de partida.',
        time: values.date
            ? validateDeparture(values.date, values.time, now)
            : validateTime(values.time),
        seats: validateSeats(values.seats),
        vehicleModel: validateVehicleModel(model),
        vehiclePlate: !plate
            ? 'Informe a placa do carro.'
            : PLATE_PATTERN.test(plate)
              ? undefined
              : 'Placa inválida. Use o formato ABC1D23 ou ABC1234.',
    };
    if (
        values.origin &&
        values.destination &&
        values.origin.latitude === values.destination.latitude &&
        values.origin.longitude === values.destination.longitude
    ) {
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
    if (!values.origin || !values.destination || !departure || values.seats === null) {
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

export function toDateInput(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function withNewTime(iso: string, time: string): string | null {
    const departure = localDeparture(toDateInput(new Date(iso)), time);
    return departure ? departure.toISOString() : null;
}

export function buildRideUpdate(ride: Ride, time: string, seats: number): UpdateRideInput {
    const update: UpdateRideInput = {};
    if (time !== toTimeInput(ride.departureAt)) {
        const departureAt = withNewTime(ride.departureAt, time);
        if (departureAt) update.departureAt = departureAt;
    }
    if (seats !== ride.seats) update.seats = seats;
    return update;
}

const DATE_LABEL = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });

export function formatRideDate(iso: string): string {
    return DATE_LABEL.format(new Date(iso)).replace('.', '').replace(' de ', ' ');
}

export function formatSeats(seats: number): string {
    return seats === 1 ? '1 vaga' : `${seats} vagas`;
}

export function formatRideSchedule(ride: Pick<Ride, 'departureAt' | 'seats'>): string {
    return `${formatRideDate(ride.departureAt)}, ${toTimeInput(ride.departureAt)} · ${formatSeats(ride.seats)}`;
}

const WEEKDAYS = [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
] as const;

const MONTHS = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
] as const;

export function formatLongDate(isoDate: string): string {
    const [year = 0, month = 1, day = 1] = isoDate.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return `${WEEKDAYS[date.getDay()]}, ${day} de ${MONTHS[month - 1]} de ${year}`;
}
