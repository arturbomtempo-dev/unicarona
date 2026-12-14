export const PAYMENT_EXPIRE_EVENT = 'expire';
export const PAYMENT_REFUND_EVENT = 'refund';

export interface PaymentEventPayload {
    paymentId: string;
}
