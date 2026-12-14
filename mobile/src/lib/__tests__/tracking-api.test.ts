import type { ApiClient } from '../api-client';
import {
    canTrackRideRequest,
    describeRoute,
    fetchRideTracking,
    formatRouteSummary,
    formatSecondsAgo,
    isSharingWindowOpen,
    sendLocation,
    trackingHeadline,
    tripProgress,
    withLocation,
    type RideTracking,
} from '../tracking-api';

const NOW = new Date('2026-11-06T14:00:00.000Z').getTime();
const minutesFromNow = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

describe('tracking api', () => {
    it('reads the tracking and sends positions to the ride', async () => {
        const get = jest.fn().mockResolvedValue({});
        const post = jest.fn().mockResolvedValue({});
        const api = { get, post } as unknown as ApiClient;

        await fetchRideTracking(api, 'ride-1');
        await sendLocation(api, 'ride-1', { latitude: -19.9, longitude: -43.9, accuracyMeters: 5 });

        expect(get).toHaveBeenCalledWith('/rides/ride-1/tracking');
        expect(post).toHaveBeenCalledWith('/rides/ride-1/locations', {
            latitude: -19.9,
            longitude: -43.9,
            accuracyMeters: 5,
        });
    });

    it('opens the sharing window 10 minutes before departure and while in progress', () => {
        expect(
            isSharingWindowOpen({ status: 'published', departureAt: minutesFromNow(9) }, NOW)
        ).toBe(true);
        expect(
            isSharingWindowOpen({ status: 'published', departureAt: minutesFromNow(11) }, NOW)
        ).toBe(false);
        expect(
            isSharingWindowOpen({ status: 'in_progress', departureAt: minutesFromNow(-90) }, NOW)
        ).toBe(true);
        expect(
            isSharingWindowOpen({ status: 'completed', departureAt: minutesFromNow(-30) }, NOW)
        ).toBe(false);
    });

    it('lets only approved passengers follow the ride', () => {
        const ride = { status: 'in_progress' as const, departureAt: minutesFromNow(-5) };

        expect(canTrackRideRequest({ status: 'approved', ride }, NOW)).toBe(true);
        expect(canTrackRideRequest({ status: 'pending', ride }, NOW)).toBe(false);
    });

    it('adds a live position to the path once, in time order', () => {
        const point = (latitude: number, recordedAt: string) => ({
            latitude,
            longitude: -43.9,
            accuracyMeters: null,
            recordedAt,
        });
        const tracking = {
            path: [point(-19.1, '2026-11-06T14:00:05.000Z')],
            lastLocation: point(-19.1, '2026-11-06T14:00:05.000Z'),
        } as RideTracking;

        const updated = withLocation(tracking, point(-19.2, '2026-11-06T14:00:10.000Z'));

        expect(updated.path.map((item) => item.latitude)).toEqual([-19.1, -19.2]);
        expect(updated.lastLocation?.latitude).toBe(-19.2);
        expect(withLocation(updated, point(-19.2, '2026-11-06T14:00:10.000Z'))).toBe(updated);
    });

    it('summarizes the planned route in kilometers and minutes', () => {
        expect(formatRouteSummary({ distanceMeters: 8935, durationSeconds: 763 })).toBe(
            '8,9 km, 13 min'
        );
        expect(formatRouteSummary({ distanceMeters: 300, durationSeconds: 20 })).toBe(
            '0,3 km, 1 min'
        );
    });

    it('names where the route goes', () => {
        const route = { path: [], distanceMeters: 1100, durationSeconds: 190 };
        expect(describeRoute({ ...route, target: 'pickup' })).toBe('até o embarque: 1,1 km, 3 min');
        expect(describeRoute({ ...route, target: 'destination' })).toBe(
            'até o destino: 1,1 km, 3 min'
        );
    });

    it('describes how long ago a position was sent', () => {
        expect(formatSecondsAgo(NOW - 2_000, NOW)).toBe('agora');
        expect(formatSecondsAgo(NOW - 12_000, NOW)).toBe('há 12 s');
        expect(formatSecondsAgo(NOW - 125_000, NOW)).toBe('há 2 min');
    });
});

describe('tracking headline and progress', () => {
    const base = {
        viewerRole: 'passenger',
        status: 'published',
        lastLocation: { latitude: 0, longitude: 0, accuracyMeters: null, recordedAt: '' },
        plannedRoute: null,
        tripDistanceMeters: null,
    } as unknown as RideTracking;
    const leg = (target: 'pickup' | 'destination') => ({
        target,
        path: [],
        distanceMeters: 2500,
        durationSeconds: 300,
    });

    it('describes where the driver is heading', () => {
        expect(trackingHeadline({ ...base, plannedRoute: leg('pickup') })).toBe(
            'A 5 min do ponto de embarque'
        );
        expect(
            trackingHeadline({ ...base, status: 'in_progress', plannedRoute: leg('destination') })
        ).toBe('A 5 min do destino');
        expect(trackingHeadline({ ...base, lastLocation: null })).toBe('Aguardando o motorista');
        expect(trackingHeadline({ ...base, status: 'completed' })).toBe('Corrida concluída');
    });

    it('measures how much of the trip is done', () => {
        const riding = {
            ...base,
            status: 'in_progress',
            plannedRoute: leg('destination'),
            tripDistanceMeters: 10000,
        } as RideTracking;
        expect(tripProgress(riding)).toBe(0.75);
        expect(tripProgress({ ...riding, tripDistanceMeters: 1000 })).toBe(0);
        expect(tripProgress(base)).toBeNull();
        expect(tripProgress({ ...base, status: 'completed' })).toBe(1);
    });
});
