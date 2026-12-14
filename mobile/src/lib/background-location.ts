import * as Location from 'expo-location';
import Storage from 'expo-sqlite/kv-store';
import * as TaskManager from 'expo-task-manager';

import { api } from './api';
import type { LocationPermission } from './device-location';
import { SEND_INTERVAL_MS, sendLocation } from './tracking-api';

export const BACKGROUND_LOCATION_TASK = 'unicarona-ride-location';
const FOLLOWED_RIDE_KEY = 'unicarona.followed-ride';

export type BackgroundSendResult = { sentAt: number } | { error: unknown };

const listeners = new Set<(result: BackgroundSendResult) => void>();
let lastSentAt = 0;

export function onBackgroundSend(listener: (result: BackgroundSendResult) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function readFollowedRide(): string | null {
    try {
        return Storage.getItemSync(FOLLOWED_RIDE_KEY);
    } catch {
        return null;
    }
}

export async function sendBackgroundLocations(locations: Location.LocationObject[]): Promise<void> {
    const rideId = readFollowedRide();
    const latest = locations.at(-1);
    const now = Date.now();
    if (!rideId || !latest || now - lastSentAt < SEND_INTERVAL_MS - 500) return;
    lastSentAt = now;
    try {
        await sendLocation(api, rideId, {
            latitude: latest.coords.latitude,
            longitude: latest.coords.longitude,
            accuracyMeters: latest.coords.accuracy ?? null,
        });
        listeners.forEach((listener) => listener({ sentAt: now }));
    } catch (error) {
        listeners.forEach((listener) => listener({ error }));
    }
}

if (!TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
    TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(
        BACKGROUND_LOCATION_TASK,
        async ({ data, error }) => {
            if (error || !data?.locations) return;
            await sendBackgroundLocations(data.locations);
        }
    );
}

function toPermission(response: Location.LocationPermissionResponse): LocationPermission {
    return response.granted ? 'granted' : response.canAskAgain ? 'denied' : 'blocked';
}

let backgroundAsked = false;

export async function askBackgroundLocationOnce(): Promise<LocationPermission> {
    const current = toPermission(await Location.getBackgroundPermissionsAsync());
    if (current !== 'denied' || backgroundAsked) return current;
    backgroundAsked = true;
    return toPermission(await Location.requestBackgroundPermissionsAsync());
}

export async function startBackgroundLocation(rideId: string): Promise<void> {
    Storage.setItemSync(FOLLOWED_RIDE_KEY, rideId);
    if (await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK)) return;
    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: SEND_INTERVAL_MS,
        distanceInterval: 0,
        pausesUpdatesAutomatically: false,
        foregroundService: {
            notificationTitle: 'Corrida em andamento',
            notificationBody: 'O UniCarona está enviando sua localização aos passageiros.',
        },
    });
}

export async function stopBackgroundLocation(): Promise<void> {
    try {
        Storage.removeItemSync(FOLLOWED_RIDE_KEY);
    } catch {
        return;
    }
    if (await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK)) {
        await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
}
