import { z } from 'zod';

const POSTAL_CODE_DIGITS = 8;

export const postalCodeParamsSchema = z.object({
    code: z
        .string()
        .transform((value) => value.replace(/\D/g, ''))
        .refine((value) => value.length === POSTAL_CODE_DIGITS, 'CEP inválido.'),
});

export type PostalCodeParams = z.infer<typeof postalCodeParamsSchema>;
