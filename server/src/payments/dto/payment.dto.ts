import { z } from 'zod';

export const asaasWebhookSchema = z.object({
    event: z.string().min(1),
    payment: z.object({ id: z.string().min(1) }).optional(),
});

export const asaasAuthorizationSchema = z.looseObject({
    type: z.string().min(1),
    pixRefund: z.looseObject({ value: z.unknown().optional() }).nullish(),
});

export type AsaasAuthorizationDto = z.infer<typeof asaasAuthorizationSchema>;

export interface AsaasAuthorizationResponse {
    status: 'APPROVED' | 'REFUSED';
    refuseReason?: string;
}

export type AsaasWebhookDto = z.infer<typeof asaasWebhookSchema>;
