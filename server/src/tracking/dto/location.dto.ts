import { z } from 'zod';

export const MAX_ACCURACY_METERS = 10_000;

export const recordLocationSchema = z.object({
    latitude: z
        .number({ error: 'Informe a latitude.' })
        .min(-90, 'A latitude deve estar entre -90 e 90.')
        .max(90, 'A latitude deve estar entre -90 e 90.'),
    longitude: z
        .number({ error: 'Informe a longitude.' })
        .min(-180, 'A longitude deve estar entre -180 e 180.')
        .max(180, 'A longitude deve estar entre -180 e 180.'),
    accuracyMeters: z
        .number({ error: 'A precisão deve ser um número em metros.' })
        .min(0, 'A precisão não pode ser negativa.')
        .max(MAX_ACCURACY_METERS, `A precisão deve ser de até ${MAX_ACCURACY_METERS} metros.`)
        .nullish()
        .transform((value) => value ?? null),
});

export type RecordLocationDto = z.infer<typeof recordLocationSchema>;
