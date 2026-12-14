import { createClient } from '@supabase/supabase-js';

import { subscribeToRideLocations } from '../ride-realtime';
import type { TrackedLocation } from '../tracking-api';

type BroadcastHandler = (message: { payload: unknown }) => void;

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));

const position: TrackedLocation = {
    latitude: -19.9301,
    longitude: -43.9901,
    accuracyMeters: 8,
    recordedAt: '2026-11-20T12:00:05.000Z',
};

function fakeClient() {
    const handlers: { filter: unknown; handler: BroadcastHandler }[] = [];
    const subscription = { topic: 'realtime:ride:secret' };
    const channel: { on: jest.Mock; subscribe: jest.Mock } = {
        on: jest.fn((type: string, filter: unknown, handler: BroadcastHandler) => {
            if (type === 'broadcast') handlers.push({ filter, handler });
            return channel;
        }),
        subscribe: jest.fn(() => subscription),
    };
    const client = {
        channel: jest.fn(() => channel),
        removeChannel: jest.fn(() => Promise.resolve('ok')),
    };
    return { client, channel, subscription, handlers };
}

let connectionId = 0;
const newConnection = () => ({
    url: `https://project-${++connectionId}.supabase.co`,
    key: `sb_publishable_${connectionId}`,
});

describe('subscribeToRideLocations', () => {
    let fake: ReturnType<typeof fakeClient>;

    beforeEach(() => {
        fake = fakeClient();
        jest.mocked(createClient)
            .mockReset()
            .mockReturnValue(fake.client as never);
    });

    it('connects with the public key only, without storing or renewing any session', () => {
        const connection = newConnection();

        subscribeToRideLocations(connection, 'ride:secret', 'location', jest.fn());

        expect(createClient).toHaveBeenCalledWith(connection.url, connection.key, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
    });

    it('listens to the location event of the ride channel', () => {
        subscribeToRideLocations(newConnection(), 'ride:secret', 'location', jest.fn());

        expect(fake.client.channel).toHaveBeenCalledWith('ride:secret');
        expect(fake.channel.on).toHaveBeenCalledWith(
            'broadcast',
            { event: 'location' },
            expect.any(Function)
        );
        expect(fake.channel.subscribe).toHaveBeenCalledTimes(1);
    });

    it('hands every position broadcast by the API to the map', () => {
        const onLocation = jest.fn();
        subscribeToRideLocations(newConnection(), 'ride:secret', 'location', onLocation);

        fake.handlers[0].handler({ payload: position });
        fake.handlers[0].handler({ payload: { ...position, recordedAt: 'later' } });

        expect(onLocation.mock.calls).toEqual([[position], [{ ...position, recordedAt: 'later' }]]);
    });

    it('leaves the channel when the screen stops following the ride', () => {
        const unsubscribe = subscribeToRideLocations(
            newConnection(),
            'ride:secret',
            'location',
            jest.fn()
        );

        unsubscribe();

        expect(fake.client.removeChannel).toHaveBeenCalledWith(fake.subscription);
    });

    it('reuses the same connection for the same Supabase project', () => {
        const connection = newConnection();

        subscribeToRideLocations(connection, 'ride:a', 'location', jest.fn());
        subscribeToRideLocations({ ...connection }, 'ride:b', 'location', jest.fn());

        expect(createClient).toHaveBeenCalledTimes(1);
        expect(fake.client.channel.mock.calls).toEqual([['ride:a'], ['ride:b']]);
    });

    it('opens a new connection when the API sends other credentials', () => {
        const first = newConnection();
        subscribeToRideLocations(first, 'ride:a', 'location', jest.fn());

        subscribeToRideLocations(
            { ...first, key: 'sb_publishable_rotated' },
            'ride:a',
            'location',
            jest.fn()
        );
        subscribeToRideLocations(newConnection(), 'ride:a', 'location', jest.fn());

        expect(createClient).toHaveBeenCalledTimes(3);
    });
});
