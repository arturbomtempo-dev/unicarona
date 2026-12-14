import { z } from 'zod';
import { onlyDigits } from '../cpf.js';

const MINIMUM_AGE_YEARS = 18;
const MAXIMUM_AGE_YEARS = 120;
const POSTAL_CODE_LENGTH = 8;

function ageInYears(birthDate: string, today: Date): number {
    const [year, month, day] = birthDate.split('-').map(Number);
    const hadBirthday =
        today.getUTCMonth() + 1 > month ||
        (today.getUTCMonth() + 1 === month && today.getUTCDate() >= day);
    return today.getUTCFullYear() - year - (hadBirthday ? 0 : 1);
}

function isRealDate(value: string): boolean {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export const walletFields = {
    birthDate: z
        .string({ error: 'Informe a data de nascimento.' })
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data de nascimento inválida.')
        .refine(isRealDate, 'Data de nascimento inválida.')
        .refine(
            (value) => ageInYears(value, new Date()) >= MINIMUM_AGE_YEARS,
            'Você precisa ter 18 anos ou mais.'
        )
        .refine(
            (value) => ageInYears(value, new Date()) <= MAXIMUM_AGE_YEARS,
            'Data de nascimento inválida.'
        ),
    postalCode: z
        .string({ error: 'Informe o CEP.' })
        .transform(onlyDigits)
        .refine((value) => value.length === POSTAL_CODE_LENGTH, 'CEP inválido.'),
    address: z
        .string({ error: 'Informe o endereço.' })
        .trim()
        .min(3, 'Informe o endereço.')
        .max(120, 'O endereço deve ter no máximo 120 caracteres.'),
    addressNumber: z
        .string({ error: 'Informe o número.' })
        .trim()
        .min(1, 'Informe o número.')
        .max(20, 'O número deve ter no máximo 20 caracteres.'),
    complement: z
        .string()
        .trim()
        .max(80, 'O complemento deve ter no máximo 80 caracteres.')
        .optional()
        .transform((value) => value || undefined),
    province: z
        .string({ error: 'Informe o bairro.' })
        .trim()
        .min(2, 'Informe o bairro.')
        .max(80, 'O bairro deve ter no máximo 80 caracteres.'),
};

export const createWalletSchema = z.object(walletFields);

export type CreateWalletDto = z.infer<typeof createWalletSchema>;
