import type { Payment } from '../payments.table.js';

export interface PaymentResponse {
    requestId: string;
    status: Payment['status'];
    amountCents: number;
    expiresAt: string;
    paidAt: string | null;
    pixCopyPaste: string | null;
    pixQrCodeImage: string | null;
}

export interface PaymentSummary {
    status: Payment['status'];
    amountCents: number;
    expiresAt: string;
}

export function toPaymentResponse(payment: Payment): PaymentResponse {
    const showPix = payment.status === 'pending';
    return {
        requestId: payment.requestId,
        status: payment.status,
        amountCents: payment.amountCents,
        expiresAt: payment.expiresAt.toISOString(),
        paidAt: payment.paidAt?.toISOString() ?? null,
        pixCopyPaste: showPix ? payment.pixCopyPaste : null,
        pixQrCodeImage: showPix ? payment.pixQrCodeImage : null,
    };
}

export function toPaymentSummary(
    payment: Pick<Payment, 'status' | 'amountCents' | 'expiresAt'> | null
): PaymentSummary | null {
    if (!payment) return null;
    return {
        status: payment.status,
        amountCents: payment.amountCents,
        expiresAt: payment.expiresAt.toISOString(),
    };
}
