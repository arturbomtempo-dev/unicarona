import { act, renderHook } from '@testing-library/react-native';

import { ApiError } from '@/lib/api-client';
import type { RideTracking, TrackedLocation } from '@/lib/tracking-api';
import { useLiveTracking } from '../use-live-tracking';

const mockFetchRideTracking = jest.fn();
const mockSubscribe = jest.fn();
const mockUnsubscribe = jest.fn();

jest.mock('@/lib/api', () => ({
    ...jest.requireActual('@/lib/api-client'),
    api: {},
}));

jest.mock('@/lib/tracking-api', () => ({
    ...jest.requireActual('@/lib/tracking-api'),
    fetchRideTracking: (...args: unknown[]) => mockFetchRideTracking(...args),
}));

jest.mock('@/lib/ride-realtime', () => ({
    subscribeToRideLocations: (...args: unknown[]) => mockSubscribe(...args),
}));

const location = (latitude: number, recordedAt: string): TrackedLocation => ({
    latitude,
    longitude: -43.99,
    accuracyMeters: 8,
    recordedAt,
});

function tracking(overrides: Partial<RideTracking> = {}): RideTracking {
    return {
        rideId: 'ride-1',
        viewerRole: 'passenger',
        status: 'published',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt: '2030-10-11T10:20:00.000Z',
        startedAt: null,
        completedAt: null,
        sharing: true,
        sharingStartsAt: '2030-10-11T10:10:00.000Z',
        channel: 'ride:secret-token',
        event: 'location',
        realtime: { url: 'https://project.supabase.co', key: 'sb_publishable_key' },
        plannedRoute: null,
        rideRoute: null,
        tripDistanceMeters: null,
        driver: { name: 'Bruno Andrade', avatarUrl: null },
        vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
        lastLocation: location(-19.91, '2030-10-11T10:11:00.000Z'),
        path: [location(-19.91, '2030-10-11T10:11:00.000Z')],
        ...overrides,
    };
}

async function renderTracking(rideId = 'ride-1') {
    const rendered = await renderHook((props: { id: string }) => useLiveTracking(props.id), {
        initialProps: { id: rideId },
    });
    await act(async () => undefined);
    return rendered;
}

async function advance(ms: number) {
    await act(async () => {
        jest.advanceTimersByTime(ms);
    });
}

const onLocation = () => mockSubscribe.mock.calls.at(-1)![3] as (value: TrackedLocation) => void;

describe('useLiveTracking', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockFetchRideTracking.mockReset().mockResolvedValue(tracking());
        mockUnsubscribe.mockReset();
        mockSubscribe.mockReset().mockReturnValue(mockUnsubscribe);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('loads the tracking of the ride when the screen opens', async () => {
        mockFetchRideTracking.mockReturnValue(new Promise(() => undefined));
        const { result } = await renderHook(() => useLiveTracking('ride-1'));

        expect(result.current.state).toEqual({ phase: 'loading' });
        expect(mockFetchRideTracking).toHaveBeenCalledWith(expect.anything(), 'ride-1');
    });

    it('shows the tracking once the API answers', async () => {
        const { result } = await renderTracking();

        expect(result.current.state).toEqual({ phase: 'done', tracking: tracking() });
    });

    it('shows the error of the first load and loads again on retry', async () => {
        mockFetchRideTracking.mockRejectedValueOnce(new ApiError('network', 'offline'));
        const { result } = await renderTracking();

        expect(result.current.state).toEqual({
            phase: 'error',
            message:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });

        await act(async () => {
            result.current.reload();
        });

        expect(result.current.state).toEqual({ phase: 'done', tracking: tracking() });
    });

    it('goes back to loading while it retries', async () => {
        const { result } = await renderTracking();
        mockFetchRideTracking.mockReturnValue(new Promise(() => undefined));

        await act(async () => {
            result.current.reload();
        });

        expect(result.current.state).toEqual({ phase: 'loading' });
    });

    describe('with Supabase Realtime', () => {
        it('listens to the ride channel with the public connection sent by the API', async () => {
            await renderTracking();

            expect(mockSubscribe).toHaveBeenCalledWith(
                { url: 'https://project.supabase.co', key: 'sb_publishable_key' },
                'ride:secret-token',
                'location',
                expect.any(Function)
            );
        });

        it('moves the driver on the map as soon as a new position arrives', async () => {
            const { result } = await renderTracking();
            const newer = location(-19.92, '2030-10-11T10:11:05.000Z');

            await act(async () => {
                onLocation()(newer);
            });

            const state = result.current.state;
            expect(state.phase === 'done' && state.tracking.lastLocation).toEqual(newer);
            expect(state.phase === 'done' && state.tracking.path).toHaveLength(2);
        });

        it('checks the ride status every 30 seconds, since positions come from the channel', async () => {
            await renderTracking();
            mockFetchRideTracking.mockClear();

            await advance(29_999);
            expect(mockFetchRideTracking).not.toHaveBeenCalled();
            await advance(1);
            expect(mockFetchRideTracking).toHaveBeenCalledTimes(1);
        });
    });

    describe('without Supabase Realtime', () => {
        beforeEach(() => {
            mockFetchRideTracking.mockResolvedValue(tracking({ realtime: null }));
        });

        it('does not open any channel', async () => {
            await renderTracking();

            expect(mockSubscribe).not.toHaveBeenCalled();
        });

        it('asks the API for the positions every 5 seconds instead', async () => {
            await renderTracking();
            mockFetchRideTracking.mockClear();

            await advance(5_000);
            await advance(5_000);

            expect(mockFetchRideTracking).toHaveBeenCalledTimes(2);
        });
    });

    it('keeps the map on screen when a background check fails', async () => {
        const { result } = await renderTracking();
        mockFetchRideTracking.mockRejectedValue(new ApiError('network', 'offline'));

        await advance(30_000);

        expect(result.current.state).toEqual({ phase: 'done', tracking: tracking() });
    });

    it.each(['completed', 'cancelled', 'cancelled_no_show'] as const)(
        'neither listens nor checks again once the ride is %s',
        async (status) => {
            mockFetchRideTracking.mockResolvedValue(tracking({ status }));
            await renderTracking();
            mockFetchRideTracking.mockClear();

            await advance(60_000);

            expect(mockSubscribe).not.toHaveBeenCalled();
            expect(mockFetchRideTracking).not.toHaveBeenCalled();
        }
    );

    it('stops listening and checking when the ride ends while the screen is open', async () => {
        await renderTracking();
        mockFetchRideTracking.mockResolvedValue(tracking({ status: 'completed' }));

        await advance(30_000);
        mockFetchRideTracking.mockClear();
        await advance(60_000);

        expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
        expect(mockFetchRideTracking).not.toHaveBeenCalled();
    });

    it('stops listening and checking when the person leaves the screen', async () => {
        const { unmount } = await renderTracking();
        mockFetchRideTracking.mockClear();

        await act(async () => {
            unmount();
        });
        await advance(60_000);

        expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
        expect(mockFetchRideTracking).not.toHaveBeenCalled();
    });

    it('ignores an old answer that arrives after a newer one', async () => {
        let answerOld: (value: RideTracking) => void = () => undefined;
        mockFetchRideTracking.mockReturnValueOnce(
            new Promise<RideTracking>((resolve) => (answerOld = resolve))
        );
        const { result } = await renderTracking();
        const newer = tracking({ status: 'in_progress' });
        mockFetchRideTracking.mockResolvedValueOnce(newer);

        await act(async () => {
            result.current.reload();
        });
        await act(async () => {
            answerOld(tracking({ status: 'published' }));
        });

        expect(result.current.state).toEqual({ phase: 'done', tracking: newer });
    });

    it('lets the screen change the tracking after starting or completing the ride', async () => {
        const { result } = await renderTracking();

        await act(async () => {
            result.current.update((current) => ({ ...current, status: 'in_progress' }));
        });

        const state = result.current.state;
        expect(state.phase === 'done' && state.tracking.status).toBe('in_progress');
    });

    it('ignores a change while there is no tracking yet', async () => {
        mockFetchRideTracking.mockReturnValue(new Promise(() => undefined));
        const { result } = await renderHook(() => useLiveTracking('ride-1'));

        await act(async () => {
            result.current.update((current) => ({ ...current, status: 'in_progress' }));
        });

        expect(result.current.state).toEqual({ phase: 'loading' });
    });
});
