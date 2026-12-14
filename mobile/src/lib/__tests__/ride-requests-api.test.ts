import { ApiError, type ApiClient } from '../api-client';
import {
    APPROVE_TIMEOUT_MS,
    approveRideRequest,
    canCancelRideRequest,
    cancelRideRequest,
    createRideRequest,
    fetchIncomingRideRequests,
    fetchMyRideRequests,
    formatRideRoute,
    rejectRideRequest,
    type RideRequest,
} from '../ride-requests-api';

const request: RideRequest = {
    id: 'req-1',
    rideId: 'ride-1',
    passengerId: 'pass-1',
    status: 'pending',
    respondedAt: null,
    createdAt: '2026-10-20T12:00:00.000Z',
    updatedAt: '2026-10-20T12:00:00.000Z',
    ride: {
        id: 'ride-1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt: '2026-10-21T10:20:00.000Z',
        seats: 3,
        status: 'published',
        driver: {
            id: 'driver-1',
            name: 'Bruno Andrade',
            university: 'PUC Minas',
            avatarUrl: null,
        },
    },
    passenger: {
        id: 'pass-1',
        name: 'Camila Ribeiro',
        university: 'PUC Minas',
        avatarUrl: null,
    },
    payment: null,
};

function apiWith(methods: Partial<Record<'get' | 'post', jest.Mock>>) {
    return methods as unknown as ApiClient;
}

describe('ride requests api', () => {
    it('creates a request for the chosen ride', async () => {
        const post = jest.fn().mockResolvedValue(request);

        await expect(createRideRequest(apiWith({ post }), 'ride-1')).resolves.toEqual(request);
        expect(post).toHaveBeenCalledWith('/ride-requests', { rideId: 'ride-1' });
    });

    it('lists the passenger requests and the driver inbox', async () => {
        const get = jest.fn().mockResolvedValueOnce([request]).mockResolvedValueOnce([request]);

        await expect(fetchMyRideRequests(apiWith({ get }))).resolves.toEqual([request]);
        await expect(fetchIncomingRideRequests(apiWith({ get }))).resolves.toEqual([request]);
        expect(get).toHaveBeenNthCalledWith(1, '/ride-requests/mine');
        expect(get).toHaveBeenNthCalledWith(2, '/ride-requests/incoming');
    });

    it('approves, rejects and cancels by id', async () => {
        const post = jest
            .fn()
            .mockResolvedValueOnce({ ...request, status: 'approved' })
            .mockResolvedValueOnce({ ...request, status: 'rejected' })
            .mockResolvedValueOnce({ ...request, status: 'cancelled' });

        await expect(approveRideRequest(apiWith({ post }), 'req-1')).resolves.toMatchObject({
            status: 'approved',
        });
        await expect(rejectRideRequest(apiWith({ post }), 'req-1')).resolves.toMatchObject({
            status: 'rejected',
        });
        await expect(cancelRideRequest(apiWith({ post }), 'req-1')).resolves.toMatchObject({
            status: 'cancelled',
        });
        expect(post).toHaveBeenNthCalledWith(1, '/ride-requests/req-1/approve', undefined, {
            timeoutMs: APPROVE_TIMEOUT_MS,
        });
        expect(post).toHaveBeenNthCalledWith(2, '/ride-requests/req-1/reject');
        expect(post).toHaveBeenNthCalledWith(3, '/ride-requests/req-1/cancel');
    });

    it('waits for every PIX charge attempt the API makes while approving', () => {
        const asaasCallsPerApproval = 3;
        const attemptsPerCall = 3;
        const secondsPerAttempt = 3;

        expect(APPROVE_TIMEOUT_MS).toBeGreaterThan(
            asaasCallsPerApproval * attemptsPerCall * secondsPerAttempt * 1000
        );
    });

    it('keeps failing so the screen can show the server message', async () => {
        const error = new ApiError('http', 'Conflict', {
            status: 409,
            serverMessage: 'Você já tem uma solicitação ativa para esta carona.',
        });
        const post = jest.fn().mockRejectedValue(error);

        await expect(createRideRequest(apiWith({ post }), 'ride-1')).rejects.toBe(error);
    });

    it('allows cancel only while pending or approved and the ride is still published', () => {
        expect(canCancelRideRequest(request)).toBe(true);
        expect(canCancelRideRequest({ ...request, status: 'approved' })).toBe(true);
        expect(canCancelRideRequest({ ...request, status: 'rejected' })).toBe(false);
        expect(canCancelRideRequest({ ...request, status: 'cancelled' })).toBe(false);
        expect(
            canCancelRideRequest({
                ...request,
                status: 'approved',
                ride: { ...request.ride, status: 'in_progress' },
            })
        ).toBe(false);
    });

    it('formats the route for the request cards', () => {
        expect(formatRideRoute('Estação Gameleira', 'PUC Minas')).toBe(
            'Estação Gameleira → PUC Minas'
        );
    });
});
