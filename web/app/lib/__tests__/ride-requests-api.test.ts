import { describe, expect, it, vi } from 'vitest';

import { rideRequest } from '@/components/rides/__tests__/ride-request';
import type { ApiClient } from '../api-client';
import { requestStatusKey } from '../payments-api';
import { fetchMyRideRequests, formatRideRoute } from '../ride-requests-api';

function fakeApi() {
    return {
        get: vi.fn().mockResolvedValue([]),
        post: vi.fn().mockResolvedValue({}),
    } as unknown as ApiClient & { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn> };
}

const openPayment = {
    status: 'pending' as const,
    amountCents: 600,
    expiresAt: '2030-10-10T12:10:00.000Z',
};

describe('ride requests api', () => {
    it('lists the requests of the passenger', async () => {
        const api = fakeApi();
        await fetchMyRideRequests(api);
        expect(api.get).toHaveBeenCalledWith('/ride-requests/mine');
    });

    it('writes the route with an arrow', () => {
        expect(formatRideRoute('A', 'B')).toBe('A → B');
    });
});

describe('requestStatusKey', () => {
    it('chooses the status shown to the passenger', () => {
        expect(requestStatusKey(rideRequest())).toBe('pending');
        expect(requestStatusKey(rideRequest({ status: 'approved', payment: openPayment }))).toBe(
            'awaiting-payment'
        );
        expect(
            requestStatusKey(
                rideRequest({ status: 'approved', payment: { ...openPayment, status: 'paid' } })
            )
        ).toBe('confirmed');
        expect(
            requestStatusKey(rideRequest({ status: 'approved', ride: { status: 'in_progress' } }))
        ).toBe('in-progress');
        expect(
            requestStatusKey(rideRequest({ status: 'approved', ride: { status: 'completed' } }))
        ).toBe('completed');
    });
});
