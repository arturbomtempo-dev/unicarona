import { z } from 'zod';

export const SEARCH_RADIUS_METERS = 1000;
export const MAX_SEARCH_RESULTS = 50;
export const RIDE_TIME_ZONE = 'America/Sao_Paulo';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayInRideTimeZone(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: RIDE_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
}

function isCalendarDate(value: string): boolean {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const coordinate = (place: string, limit: number) => {
    const message = `Escolha o endereço de ${place} entre as sugestões.`;
    return z
        .string({ error: message })
        .trim()
        .min(1, message)
        .pipe(z.coerce.number<string>({ error: message }).min(-limit, message).max(limit, message));
};

export const searchRidesQuerySchema = z.object({
    originLatitude: coordinate('origem', 90),
    originLongitude: coordinate('origem', 180),
    destinationLatitude: coordinate('destino', 90),
    destinationLongitude: coordinate('destino', 180),
    date: z
        .string({ error: 'Informe a data da carona.' })
        .regex(ISO_DATE, 'Informe a data no formato AAAA-MM-DD.')
        .pipe(z.string().refine(isCalendarDate, 'Informe uma data válida.'))
        .pipe(
            z
                .string()
                .refine(
                    (date) => date >= todayInRideTimeZone(),
                    'Escolha uma data a partir de hoje.'
                )
        ),
});

export type SearchRidesQuery = z.infer<typeof searchRidesQuerySchema>;
