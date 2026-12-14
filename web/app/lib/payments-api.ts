import type { designTokens } from './design-tokens';
import type { RideRequest } from './ride-requests-api';

export type StatusKey = keyof typeof designTokens.status;

export type PaymentStatus =
    'pending' | 'paid' | 'expired' | 'cancelled' | 'refund_pending' | 'refunded';

export interface PaymentSummary {
    status: PaymentStatus;
    amountCents: number;
    expiresAt: string;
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
