import { z } from 'zod';
import { PASSWORD_MAX_BYTES } from '../../users/dto/create-user.dto.js';

export const loginSchema = z.object({
    email: z
        .string({ error: 'Informe o e-mail.' })
        .transform((value) => value.trim().toLowerCase())
        .pipe(z.string().min(1, 'Informe o e-mail.').max(254, 'Informe um e-mail válido.')),
    password: z
        .string({ error: 'Informe a senha.' })
        .min(1, 'Informe a senha.')
        .refine(
            (value) => Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES,
            'Informe uma senha válida.'
        ),
});

export type LoginDto = z.infer<typeof loginSchema>;
