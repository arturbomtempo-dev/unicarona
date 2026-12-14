import { z } from 'zod';
import { isValidCpf, onlyDigits } from '../../wallets/cpf.js';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

const VALID_AREA_CODES = new Set([
    11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43,
    44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77,
    79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

const ACADEMIC_DOMAIN_SUFFIX = '.edu.br';

export function isAcademicEmail(email: string): boolean {
    const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
    return domain.endsWith(ACADEMIC_DOMAIN_SUFFIX) && domain.length > ACADEMIC_DOMAIN_SUFFIX.length;
}

const NAME_PATTERN = /^[\p{L}]+(?:['’.-][\p{L}]+)*\.?$/u;

const name = z
    .string({ error: 'Informe o nome completo.' })
    .transform((value) => value.trim().replace(/\s+/g, ' '))
    .pipe(
        z
            .string()
            .min(5, 'O nome completo deve ter pelo menos 5 caracteres.')
            .max(120, 'O nome completo deve ter no máximo 120 caracteres.')
            .refine(
                (value) => value.split(' ').every((word) => NAME_PATTERN.test(word)),
                'O nome deve conter apenas letras, espaços, apóstrofos e hífens.'
            )
            .refine((value) => {
                const words = value.split(' ');
                return words.length >= 2 && words[0].length >= 2 && words.at(-1)!.length >= 2;
            }, 'Informe nome e sobrenome.')
    );

const email = z
    .string({ error: 'Informe o e-mail acadêmico.' })
    .transform((value) => value.trim().toLowerCase())
    .pipe(
        z
            .email('Informe um e-mail válido.')
            .max(254, 'O e-mail deve ter no máximo 254 caracteres.')
            .pipe(z.string().refine(isAcademicEmail, 'E-mail institucional inválido.'))
    );

const phone = z
    .string({ error: 'Informe o telefone.' })
    .transform((value) => value.replace(/\D/g, '').replace(/^55(?=\d{11}$)/, ''))
    .refine((digits) => digits.length === 11, 'Informe um celular com DDD, como (31) 99999-9999.')
    .refine((digits) => VALID_AREA_CODES.has(Number(digits.slice(0, 2))), 'DDD inválido.')
    .refine((digits) => digits[2] === '9', 'Informe um número de celular (começa com 9).');

const cpf = z
    .string({ error: 'Informe o CPF.' })
    .transform(onlyDigits)
    .refine(isValidCpf, 'Informe um CPF válido.');

const password = z
    .string({ error: 'Informe a senha.' })
    .min(PASSWORD_MIN_LENGTH, `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
    .refine(
        (value) => Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES,
        `A senha deve ter no máximo ${PASSWORD_MAX_BYTES} caracteres.`
    )
    .refine((value) => value.trim() === value, 'A senha não pode começar nem terminar com espaço.')
    .refine((value) => /\p{L}/u.test(value), 'A senha deve ter pelo menos uma letra.')
    .refine((value) => /\p{N}/u.test(value), 'A senha deve ter pelo menos um número.')
    .refine(
        (value) => /[^\p{L}\p{N}\s]/u.test(value),
        'A senha deve ter pelo menos um caractere especial, como ! @ # $ %.'
    );

const university = z
    .string({ error: 'Informe a universidade.' })
    .transform((value) => value.trim().replace(/\s+/g, ' '))
    .pipe(
        z
            .string()
            .min(2, 'A universidade deve ter pelo menos 2 caracteres.')
            .max(120, 'A universidade deve ter no máximo 120 caracteres.')
            .refine((value) => /\p{L}/u.test(value), 'Informe o nome da universidade.')
    );

export const userFields = {
    name,
    email,
    phone,
    cpf,
    university,
    password,
};

export const createUserSchema = z.object(userFields);

export type CreateUserDto = z.infer<typeof createUserSchema>;
