import { z } from 'zod';

export const createRideRequestSchema = z.object({
    rideId: z.uuid({ error: 'Identificador de carona inválido.' }),
});

export const rideRequestParamsSchema = z.object({
    id: z.uuid({ error: 'Identificador de solicitação inválido.' }),
});

export type CreateRideRequestDto = z.infer<typeof createRideRequestSchema>;
