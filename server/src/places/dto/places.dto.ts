import { z } from 'zod';

export const MIN_QUERY_LENGTH = 3;
export const MAX_QUERY_LENGTH = 120;

export const autocompleteQuerySchema = z.object({
    q: z
        .string({ error: `Digite pelo menos ${MIN_QUERY_LENGTH} letras do endereço.` })
        .trim()
        .min(MIN_QUERY_LENGTH, `Digite pelo menos ${MIN_QUERY_LENGTH} letras do endereço.`)
        .max(MAX_QUERY_LENGTH, `O endereço deve ter no máximo ${MAX_QUERY_LENGTH} caracteres.`),
});

export type AutocompleteQuery = z.infer<typeof autocompleteQuerySchema>;
