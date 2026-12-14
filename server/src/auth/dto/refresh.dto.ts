import { z } from 'zod';

export const refreshSchema = z.object({
    refreshToken: z.string().max(100).optional(),
});

export type RefreshDto = z.infer<typeof refreshSchema>;
