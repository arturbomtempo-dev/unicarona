import type { ApiClient } from '../api-client';
import {
    canPayRideRequest,
    fetchPayment,
    formatCountdown,
    paymentHref,
    requestStatusKey,
    secondsUntil,
} from '../payments-api';
import type { RideRequest } from '../ride-requests-api';

const NOW = new Date('2026-11-05T14:00:00.000Z').getTime();

function requestWith(
    status: RideRequest['status'],
    payment: RideRequest['payment'],
    rideStatus: RideRequest['ride']['status'] = 'published'
): RideRequest {
    return { status, payment, ride: { status: rideStatus } } as RideRequest;
}

const pendingPayment = (expiresAt: string): RideRequest['payment'] => ({
    status: 'pending',
    amountCents: 600,
    expiresAt,
});

describe('payments api', () => {
    it('opens the payment screen of the request', () => {
        expect(paymentHref('req-1')).toEqual({
            pathname: '/pagamento/[id]',
            params: { id: 'req-1' },
        });
    });

    it('fetches the payment of a request', async () => {
        const get = jest.fn().mockResolvedValue({ status: 'pending' });

        await fetchPayment({ get } as unknown as ApiClient, 'req-1');

        expect(get).toHaveBeenCalledWith('/payments/ride-requests/req-1');
    });

    it('lets the passenger pay only an approved request with a charge still open', () => {
        const open = pendingPayment('2026-11-05T14:10:00.000Z');
        const closed = pendingPayment('2026-11-05T13:59:00.000Z');

        expect(canPayRideRequest(requestWith('approved', open), NOW)).toBe(true);
        expect(canPayRideRequest(requestWith('approved', closed), NOW)).toBe(false);
        expect(canPayRideRequest(requestWith('approved', null), NOW)).toBe(false);
        expect(canPayRideRequest(requestWith('pending', open), NOW)).toBe(false);
        expect(canPayRideRequest(requestWith('approved', { ...open!, status: 'paid' }), NOW)).toBe(
            false
        );
    });

    it('maps the request to the status badge the passenger should see', () => {
        const open = pendingPayment('2026-11-05T14:10:00.000Z');

        expect(requestStatusKey(requestWith('approved', open))).toBe('awaiting-payment');
        expect(requestStatusKey(requestWith('approved', { ...open!, status: 'paid' }))).toBe(
            'confirmed'
        );
        expect(requestStatusKey(requestWith('approved', null))).toBe('approved');
        expect(requestStatusKey(requestWith('expired', null))).toBe('expired');
        expect(requestStatusKey(requestWith('pending', null))).toBe('pending');
    });

    it('shows the ride progress once an approved ride starts and ends', () => {
        const paid = { ...pendingPayment('2026-11-05T14:10:00.000Z')!, status: 'paid' as const };

        expect(requestStatusKey(requestWith('approved', paid, 'in_progress'))).toBe('in-progress');
        expect(requestStatusKey(requestWith('approved', paid, 'completed'))).toBe('completed');
        expect(requestStatusKey(requestWith('rejected', null, 'in_progress'))).toBe('rejected');
    });

    it('counts the seconds left and never goes below zero', () => {
        expect(secondsUntil('2026-11-05T14:15:00.000Z', NOW)).toBe(900);
        expect(secondsUntil('2026-11-05T13:00:00.000Z', NOW)).toBe(0);
    });

    it('formats the countdown as minutes and seconds', () => {
        expect(formatCountdown(900)).toBe('15:00');
        expect(formatCountdown(65)).toBe('01:05');
        expect(formatCountdown(0)).toBe('00:00');
    });
});
