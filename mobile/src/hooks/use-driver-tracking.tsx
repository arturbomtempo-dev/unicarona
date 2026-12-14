import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useLocationSharing, type LocationSharingState } from '@/hooks/use-location-sharing';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import { canStartRide, fetchMyRides, type Ride } from '@/lib/rides-api';
import { isSharingWindowOpen } from '@/lib/tracking-api';

const RIDES_REFRESH_MS = 120_000;
const CLOCK_TICK_MS = 30_000;

export interface DriverTracking {
    rideId: string | null;
    state: LocationSharingState;
    retry: () => void;
    refresh: () => void;
}

const DriverTrackingContext = createContext<DriverTracking>({
    rideId: null,
    state: { phase: 'off' },
    retry: () => undefined,
    refresh: () => undefined,
});

export function followedRide(rides: Ride[], now: number): Ride | null {
    const followable = rides.filter(
        (ride) =>
            ride.status === 'in_progress' ||
            (canStartRide(ride, now) && isSharingWindowOpen(ride, now))
    );
    return (
        followable.find((ride) => ride.status === 'in_progress') ??
        [...followable].sort((a, b) => a.departureAt.localeCompare(b.departureAt))[0] ??
        null
    );
}

export function DriverTrackingProvider({ children }: { children: ReactNode }) {
    const { status, user } = useSession();
    const enabled = status === 'signed-in' && !!user?.offersRides;
    const [rides, setRides] = useState<Ride[]>([]);
    const [now, setNow] = useState(() => Date.now());

    const refresh = useCallback(() => {
        if (!enabled) return;
        fetchMyRides(api)
            .then((list) => {
                setRides(list);
                setNow(Date.now());
            })
            .catch(() => undefined);
    }, [enabled]);

    useEffect(() => {
        if (!enabled) return;
        refresh();
        const poll = setInterval(refresh, RIDES_REFRESH_MS);
        const clock = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
        const appState = AppState.addEventListener('change', (next) => {
            if (next === 'active') refresh();
        });
        return () => {
            clearInterval(poll);
            clearInterval(clock);
            appState.remove();
        };
    }, [enabled, refresh]);

    const rideId = enabled ? (followedRide(rides, now)?.id ?? null) : null;
    const { state, retry } = useLocationSharing(rideId, rideId !== null);

    return (
        <DriverTrackingContext.Provider value={{ rideId, state, retry, refresh }}>
            {children}
        </DriverTrackingContext.Provider>
    );
}

export function useDriverTracking(): DriverTracking {
    return useContext(DriverTrackingContext);
}
