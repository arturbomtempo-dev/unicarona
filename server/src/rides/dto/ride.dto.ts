import { z } from 'zod';

export const MIN_DEPARTURE_LEAD_MINUTES = 30;
export const MAX_SEATS = 4;

const placeSchema = (name: string) =>
    z.object(
        {
            label: z
                .string({ error: `Informe o endereço de ${name}.` })
                .trim()
                .min(3, `Informe o endereço de ${name}.`)
                .max(255, `O endereço de ${name} deve ter no máximo 255 caracteres.`),
            latitude: z
                .number({ error: `Escolha o endereço de ${name} entre as sugestões.` })
                .min(-90, `Escolha o endereço de ${name} entre as sugestões.`)
                .max(90, `Escolha o endereço de ${name} entre as sugestões.`),
            longitude: z
                .number({ error: `Escolha o endereço de ${name} entre as sugestões.` })
                .min(-180, `Escolha o endereço de ${name} entre as sugestões.`)
                .max(180, `Escolha o endereço de ${name} entre as sugestões.`),
        },
        { error: `Informe o endereço de ${name}.` }
    );

const departureAtSchema = z.iso
    .datetime({ offset: true, error: 'Informe a data e o horário de partida.' })
    .transform((value) => new Date(value))
    .refine(
        (date) => date.getTime() >= Date.now() + MIN_DEPARTURE_LEAD_MINUTES * 60_000,
        `A partida precisa ser daqui a pelo menos ${MIN_DEPARTURE_LEAD_MINUTES} minutos.`
    );

const seatsSchema = z
    .number({ error: 'Escolha quantas vagas a carona oferece.' })
    .int('Escolha quantas vagas a carona oferece.')
    .min(1, 'A carona precisa de pelo menos 1 vaga.')
    .max(MAX_SEATS, `A carona pode ter no máximo ${MAX_SEATS} vagas.`);

export const createRideSchema = z.object({
    origin: placeSchema('origem'),
    destination: placeSchema('destino'),
    departureAt: departureAtSchema,
    seats: seatsSchema,
    vehicleModel: z
        .string({ error: 'Informe o modelo do carro.' })
        .trim()
        .min(2, 'Informe o modelo do carro.')
        .max(60, 'O modelo do carro deve ter no máximo 60 caracteres.'),
    vehiclePlate: z
        .string({ error: 'Informe a placa do carro.' })
        .transform((value) => value.replace(/[\s-]/g, '').toUpperCase())
        .pipe(
            z
                .string()
                .regex(
                    /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/,
                    'Placa inválida. Use o formato ABC1D23 ou ABC1234.'
                )
        ),
});

export const updateRideSchema = z.object({
    departureAt: departureAtSchema.optional(),
    seats: seatsSchema.optional(),
});

export const rideParamsSchema = z.object({
    id: z.uuid({ error: 'Identificador de carona inválido.' }),
});

export type CreateRideDto = z.infer<typeof createRideSchema>;
export type UpdateRideDto = z.infer<typeof updateRideSchema>;
