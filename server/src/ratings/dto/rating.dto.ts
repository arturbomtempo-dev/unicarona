import { z } from 'zod';
import { MAX_RATING_COMMENT_LENGTH } from '../ratings.table.js';

export const createRatingSchema = z.object({
    rateeId: z.uuid({ error: 'Identificador de usuário inválido.' }),
    score: z
        .number({ error: 'Informe a nota de 1 a 5.' })
        .int('A nota deve ser um número inteiro de 1 a 5.')
        .min(1, 'A nota deve ser de 1 a 5.')
        .max(5, 'A nota deve ser de 1 a 5.'),
    comment: z
        .string({ error: 'O comentário deve ser um texto.' })
        .trim()
        .max(
            MAX_RATING_COMMENT_LENGTH,
            `O comentário deve ter no máximo ${MAX_RATING_COMMENT_LENGTH} caracteres.`
        )
        .nullish()
        .transform((value) => (value ? value : null)),
});

export type CreateRatingDto = z.infer<typeof createRatingSchema>;
