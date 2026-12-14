import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, ApiError } from '@/lib/api';
import {
    askBackgroundLocationOnce,
    onBackgroundSend,
    startBackgroundLocation,
    stopBackgroundLocation,
} from '@/lib/background-location';
import { requestLocationPermission } from '@/lib/device-location';
import { SEND_INTERVAL_MS, sendLocation } from '@/lib/tracking-api';

export type LocationSharingState =
    | { phase: 'off' }
    | { phase: 'starting' }
    | { phase: 'denied' }
    | { phase: 'blocked' }
    | { phase: 'sharing'; lastSentAt: number | null; failing: boolean; background: boolean }
    | { phase: 'closed'; message: string };

export function useLocationSharing(rideId: string | null, enabled: boolean) {
    const [state, setState] = useState<LocationSharingState>({ phase: 'starting' });
    const [attempt, setAttempt] = useState(0);
    const lastSentAt = useRef(0);
    const sending = useRef(false);
    const active = enabled && rideId !== null;

    useEffect(() => {
        if (!active || rideId === null) return;
        const followedRideId = rideId;

        let cancelled = false;
        let stopWatching: (() => void) | null = null;
        let background = false;

        function markSent(sentAt: number) {
            if (!cancelled) {
                setState({ phase: 'sharing', lastSentAt: sentAt, failing: false, background });
            }
        }

        function markFailed(cause: unknown) {
            if (cancelled) return;
            if (cause instanceof ApiError && cause.status === 409) {
                stopWatching?.();
                stopWatching = null;
                setState({
                    phase: 'closed',
                    message: cause.serverMessage ?? 'O acompanhamento foi encerrado.',
                });
                return;
            }
            setState((current) =>
                current.phase === 'sharing'
                    ? { ...current, failing: true }
                    : { phase: 'sharing', lastSentAt: null, failing: true, background }
            );
        }

        function publish(position: Location.LocationObject) {
            const now = Date.now();
            if (sending.current || now - lastSentAt.current < SEND_INTERVAL_MS - 500) return;
            sending.current = true;
            lastSentAt.current = now;
            sendLocation(api, followedRideId, {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracyMeters: position.coords.accuracy ?? null,
            })
                .then(() => markSent(now))
                .catch(markFailed)
                .finally(() => {
                    sending.current = false;
                });
        }

        async function start() {
            const permission = await requestLocationPermission();
            if (cancelled) return;
            if (permission !== 'granted') {
                setState({ phase: permission });
                return;
            }

            background = (await askBackgroundLocationOnce()) === 'granted';
            if (cancelled) return;
            setState({ phase: 'sharing', lastSentAt: null, failing: false, background });

            if (background) {
                const unsubscribe = onBackgroundSend((result) =>
                    'sentAt' in result ? markSent(result.sentAt) : markFailed(result.error)
                );
                await startBackgroundLocation(followedRideId);
                stopWatching = () => {
                    unsubscribe();
                    void stopBackgroundLocation();
                };
            } else {
                const watch = await Location.watchPositionAsync(
                    {
                        accuracy: Location.Accuracy.High,
                        timeInterval: SEND_INTERVAL_MS,
                        distanceInterval: 0,
                    },
                    publish
                );
                stopWatching = () => watch.remove();
            }
            if (cancelled) {
                stopWatching();
                stopWatching = null;
            }
        }

        start().catch(() => {
            if (!cancelled) setState({ phase: 'denied' });
        });

        return () => {
            cancelled = true;
            stopWatching?.();
            setState({ phase: 'starting' });
        };
    }, [rideId, active, attempt]);

    const retry = useCallback(() => setAttempt((value) => value + 1), []);

    return {
        state: active ? state : ({ phase: 'off' } as const),
        retry,
    };
}
