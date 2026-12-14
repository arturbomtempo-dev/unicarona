import type { ApiClient } from './api-client';
import type { RideRequest } from './ride-requests-api';
import type { StatusKey } from '@/theme/tokens';

export type PaymentStatus =
    'pending' | 'paid' | 'expired' | 'cancelled' | 'refund_pending' | 'refunded';

export interface PaymentSummary {
    status: PaymentStatus;
    amountCents: number;
    expiresAt: string;
}

export interface Payment {
    requestId: string;
    status: PaymentStatus;
    amountCents: number;
    expiresAt: string;
    paidAt: string | null;
    pixCopyPaste: string | null;
    pixQrCodeImage: string | null;
}

export function fetchPayment(api: ApiClient, requestId: string): Promise<Payment> {
    return api.get<Payment>(`/payments/ride-requests/${requestId}`);
}

export function paymentHref(requestId: string) {
    return { pathname: '/pagamento/[id]', params: { id: requestId } } as const;
}

export function canPayRideRequest(request: RideRequest, now = Date.now()): boolean {
    return (
        request.status === 'approved' &&
        request.payment?.status === 'pending' &&
        new Date(request.payment.expiresAt).getTime() > now
    );
}

export function requestStatusKey(request: RideRequest): StatusKey {
    if (request.status === 'approved') {
        if (request.ride.status === 'in_progress') return 'in-progress';
        if (request.ride.status === 'completed') return 'completed';
        if (request.payment?.status === 'pending') return 'awaiting-payment';
        if (request.payment?.status === 'paid') return 'confirmed';
    }
    return request.status;
}

export function secondsUntil(iso: string, now = Date.now()): number {
    return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 1000));
}

export function formatCountdown(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export const PAYMENT_STATE_MESSAGE: Record<Exclude<PaymentStatus, 'pending'>, string> = {
    paid: 'Pagamento confirmado. Sua vaga está garantida.',
    expired: 'O prazo de 15 minutos acabou e a vaga foi liberada. Peça uma nova vaga na busca.',
    cancelled: 'Esta cobrança foi cancelada junto com a solicitação.',
    refund_pending: 'Estamos devolvendo o valor pago. O Asaas pode levar até 10 dias úteis.',
    refunded: 'O valor foi devolvido. O Asaas pode levar até 10 dias úteis para liquidar.',
};
