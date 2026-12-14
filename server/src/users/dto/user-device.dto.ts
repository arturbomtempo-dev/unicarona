import { z } from 'zod';

export const deviceTokenSchema = z.object({
    fcmToken: z
        .string({ error: 'Informe o token do dispositivo.' })
        .min(20, 'Token do dispositivo inválido.')
        .max(4096, 'Token do dispositivo inválido.')
        .regex(/^[A-Za-z0-9:_-]+$/, 'Token do dispositivo inválido.'),
});

export const registerDeviceSchema = deviceTokenSchema.extend({
    platform: z.literal('android', { error: 'Plataforma inválida.' }),
});

export type RegisterDeviceDto = z.infer<typeof registerDeviceSchema>;
export type DeviceTokenDto = z.infer<typeof deviceTokenSchema>;
