import { useCallback, useEffect, useRef, useState } from 'react';

import { api, getErrorMessage } from '@/lib/api';
import { subscribeToRideLocations } from '@/lib/ride-realtime';
import {
    fetchRideTracking,
    SEND_INTERVAL_MS,
    withLocation,
    type RideTracking,
} from '@/lib/tracking-api';

export type LiveTrackingState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; tracking: RideTracking };

const STATUS_REFRESH_MS = 30_000;
const FINISHED: RideTracking['status'][] = ['completed', 'cancelled', 'cancelled_no_show'];

export function useLiveTracking(rideId: string) {
    const [state, setState] = useState<LiveTrackingState>({ phase: 'loading' });
    const latestLoad = useRef(0);

    const load = useCallback(
        (silent: boolean) => {
            const loadId = ++latestLoad.current;
            fetchRideTracking(api, rideId)
                .then((tracking) => {
                    if (loadId === latestLoad.current) setState({ phase: 'done', tracking });
                })
                .catch((cause: unknown) => {
                    if (loadId === latestLoad.current && !silent) {
                        setState({ phase: 'error', message: getErrorMessage(cause) });
                    }
                });
        },
        [rideId]
    );

    useEffect(() => {
        load(false);
    }, [load]);

    const tracking = state.phase === 'done' ? state.tracking : null;
    const live = !!tracking && !FINISHED.includes(tracking.status);
    const realtimeUrl = tracking?.realtime?.url ?? null;
    const realtimeKey = tracking?.realtime?.key ?? null;
    const channel = tracking?.channel ?? null;
    const event = tracking?.event ?? null;
    const hasRealtime = realtimeUrl !== null && realtimeKey !== null;

    useEffect(() => {
        if (!live) return;
        const poll = setInterval(
            () => load(true),
            hasRealtime ? STATUS_REFRESH_MS : SEND_INTERVAL_MS
        );
        return () => clearInterval(poll);
    }, [live, hasRealtime, load]);

    useEffect(() => {
        if (!live || !realtimeUrl || !realtimeKey || !channel || !event) return;
        return subscribeToRideLocations(
            { url: realtimeUrl, key: realtimeKey },
            channel,
            event,
            (location) =>
                setState((current) =>
                    current.phase === 'done'
                        ? { phase: 'done', tracking: withLocation(current.tracking, location) }
                        : current
                )
        );
    }, [live, realtimeUrl, realtimeKey, channel, event]);

    const reload = useCallback(() => {
        setState({ phase: 'loading' });
        load(false);
    }, [load]);

    const update = useCallback((change: (tracking: RideTracking) => RideTracking) => {
        setState((current) =>
            current.phase === 'done'
                ? { phase: 'done', tracking: change(current.tracking) }
                : current
        );
    }, []);

    return { state, reload, update };
}
