import { describe, expect, it } from 'vitest';

import { rideRequest, publishedRide } from '@/components/rides/__tests__/ride-request';
import {
    firstName,
    formatDepartureHeadline,
    pickApprovedPassengerRequest,
    pickInProgressPassengerRequest,
    pickNextDriverRide,
    pickPendingPassengerRequest,
    upcomingDriverRides,
} from '../home-data';
import type { Ride } from '../rides-api';

const at = (day: number, hour = 7) => new Date(2030, 9, day, hour, 20).toISOString();

function ride(id: string, departureAt: string, status: Ride['status'] = 'published'): Ride {
    return { ...publishedRide({ id, departureAt }), status };
}

describe('passenger home choices', () => {
    const later = rideRequest({ id: 'later', status: 'approved', ride: { departureAt: at(12) } });
    const sooner = rideRequest({ id: 'sooner', status: 'approved', ride: { departureAt: at(11) } });
    const waiting = rideRequest({
        id: 'waiting',
        status: 'pending',
        ride: { departureAt: at(13) },
    });
    const started = rideRequest({
        id: 'started',
        status: 'approved',
        ride: { status: 'in_progress' },
    });

    it('picks the approved ride that leaves first', () => {
        expect(pickApprovedPassengerRequest([later, waiting, sooner])?.id).toBe('sooner');
    });

    it('picks the pending request that leaves first', () => {
        expect(pickPendingPassengerRequest([later, waiting])?.id).toBe('waiting');
        expect(pickPendingPassengerRequest([later])).toBeNull();
    });

    it('finds the ride already on the way', () => {
        expect(pickInProgressPassengerRequest([later, started])?.id).toBe('started');
        expect(pickInProgressPassengerRequest([later])).toBeNull();
    });
});

describe('driver home choices', () => {
    const rides = [
        ride('done', at(9), 'completed'),
        ride('second', at(12)),
        ride('first', at(11)),
        ride('cancelled', at(10), 'cancelled'),
    ];

    it('lists the rides still to happen, from the first to leave', () => {
        expect(upcomingDriverRides(rides).map((item) => item.id)).toEqual(['first', 'second']);
        expect(pickNextDriverRide(rides)?.id).toBe('first');
    });
});

describe('home texts', () => {
    it('says today for a ride leaving today', () => {
        const now = new Date(2030, 9, 11, 6, 0);
        expect(formatDepartureHeadline(at(11), now)).toBe('Hoje, 07:20');
        expect(formatDepartureHeadline(at(12), now)).toBe('12 out, 07:20');
    });

    it('greets by the first name', () => {
        expect(firstName('  Camila Rocha Souza ')).toBe('Camila');
        expect(firstName(undefined)).toBe('');
    });
});
