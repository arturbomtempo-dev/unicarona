import { z } from 'zod';
import { PASSWORD_MAX_BYTES, userFields } from './create-user.dto.js';

export const CURRENT_PASSWORD_REQUIRED_MESSAGE = 'Informe a senha atual para alterar a senha.';

const booleanFlag = z.union([
    z.boolean(),
    z.enum(['true', 'false']).transform((value) => value === 'true'),
]);

const currentPassword = z
    .string()
    .min(1, CURRENT_PASSWORD_REQUIRED_MESSAGE)
    .refine(
        (value) => Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES,
        'Senha atual incorreta.'
    );

export const updateUserSchema = z
    .object({
        name: userFields.name.optional(),
        email: userFields.email.optional(),
        phone: userFields.phone.optional(),
        cpf: userFields.cpf.optional(),
        university: userFields.university.optional(),
        password: userFields.password.optional(),
        currentPassword: currentPassword.optional(),
        removeAvatar: booleanFlag.optional(),
        offersRides: booleanFlag.optional(),
    })
    .superRefine((dto, ctx) => {
        if (dto.password !== undefined && dto.currentPassword === undefined) {
            ctx.addIssue({
                code: 'custom',
                path: ['currentPassword'],
                message: CURRENT_PASSWORD_REQUIRED_MESSAGE,
            });
        }

        if (dto.password !== undefined && dto.password === dto.currentPassword) {
            ctx.addIssue({
                code: 'custom',
                path: ['password'],
                message: 'A nova senha deve ser diferente da atual.',
            });
        }
    });

export type UpdateUserDto = z.infer<typeof updateUserSchema>;
