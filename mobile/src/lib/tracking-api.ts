import type { ApiClient } from './api-client';
import type { RidePlace, RideStatus } from './rides-api';

export interface TrackedLocation {
    latitude: number;
    longitude: number;
    accuracyMeters: number | null;
    recordedAt: string;
}

export interface RealtimeConnection {
    url: string;
    key: string;
}

export interface PlannedRoute {
    target: 'pickup' | 'destination';
    path: { latitude: number; longitude: number }[];
    distanceMeters: number;
    durationSeconds: number;
}

export interface RideTracking {
    rideId: string;
    viewerRole: 'driver' | 'passenger';
    status: RideStatus;
    origin: RidePlace;
    destination: RidePlace;
    departureAt: string;
    startedAt: string | null;
    completedAt: string | null;
    sharing: boolean;
    sharingStartsAt: string;
    channel: string;
    event: string;
    realtime: RealtimeConnection | null;
    plannedRoute: PlannedRoute | null;
    rideRoute: Omit<PlannedRoute, 'target'> | null;
    tripDistanceMeters: number | null;
    driver: { name: string; avatarUrl: string | null } | null;
    vehicle: { model: string; plate: string };
    lastLocation: TrackedLocation | null;
    path: TrackedLocation[];
}

export interface LocationInput {
    latitude: number;
    longitude: number;
    accuracyMeters: number | null;
}

export const SEND_INTERVAL_MS = 5_000;
export const SHARING_LEAD_MINUTES = 10;

export function fetchRideTracking(api: ApiClient, rideId: string): Promise<RideTracking> {
    return api.get<RideTracking>(`/rides/${rideId}/tracking`);
}

export function sendLocation(
    api: ApiClient,
    rideId: string,
    location: LocationInput
): Promise<TrackedLocation> {
    return api.post<TrackedLocation>(`/rides/${rideId}/locations`, location);
}

export function isSharingWindowOpen(
    ride: { status: RideStatus; departureAt: string },
    now = Date.now()
): boolean {
    if (ride.status === 'in_progress') return true;
    return (
        ride.status === 'published' &&
        now >= new Date(ride.departureAt).getTime() - SHARING_LEAD_MINUTES * 60_000
    );
}

export function canTrackRideRequest(
    request: { status: string; ride: { status: RideStatus; departureAt: string } },
    now = Date.now()
): boolean {
    return request.status === 'approved' && isSharingWindowOpen(request.ride, now);
}

export function withLocation(tracking: RideTracking, location: TrackedLocation): RideTracking {
    if (tracking.path.some((point) => point.recordedAt === location.recordedAt)) return tracking;
    const path = [...tracking.path, location].sort((a, b) =>
        a.recordedAt.localeCompare(b.recordedAt)
    );
    return { ...tracking, path, lastLocation: path.at(-1) ?? null };
}

export function formatRouteDuration(route: Pick<PlannedRoute, 'durationSeconds'>): string {
    return `${Math.max(1, Math.round(route.durationSeconds / 60))} min`;
}

export function formatRouteSummary(
    route: Pick<PlannedRoute, 'distanceMeters' | 'durationSeconds'>
): string {
    const kilometers = (route.distanceMeters / 1000).toFixed(1).replace('.', ',');
    return `${kilometers} km, ${formatRouteDuration(route)}`;
}

const ROUTE_TARGET_LABEL: Record<PlannedRoute['target'], string> = {
    pickup: 'até o embarque',
    destination: 'até o destino',
};

export function describeRoute(route: PlannedRoute): string {
    return `${ROUTE_TARGET_LABEL[route.target]}: ${formatRouteSummary(route)}`;
}

export function trackingHeadline(tracking: RideTracking): string | null {
    if (tracking.status === 'completed') return 'Corrida concluída';
    if (tracking.status === 'cancelled' || tracking.status === 'cancelled_no_show') {
        return 'Carona cancelada';
    }
    if (!tracking.lastLocation) {
        return tracking.viewerRole === 'passenger' ? 'Aguardando o motorista' : null;
    }
    if (tracking.plannedRoute?.target === 'pickup') {
        return `A ${formatRouteDuration(tracking.plannedRoute)} do ponto de embarque`;
    }
    if (tracking.status === 'in_progress' && tracking.plannedRoute) {
        return `A ${formatRouteDuration(tracking.plannedRoute)} do destino`;
    }
    return null;
}

export function tripProgress(tracking: RideTracking): number | null {
    if (tracking.status === 'completed') return 1;
    if (
        tracking.status !== 'in_progress' ||
        !tracking.plannedRoute ||
        !tracking.tripDistanceMeters
    ) {
        return null;
    }
    const remaining = tracking.plannedRoute.distanceMeters / tracking.tripDistanceMeters;
    return Math.min(1, Math.max(0, 1 - remaining));
}

export function trackingHref(rideId: string) {
    return { pathname: '/trajeto/[id]', params: { id: rideId } } as const;
}

export function formatSecondsAgo(iso: number, now = Date.now()): string {
    const seconds = Math.max(0, Math.round((now - iso) / 1000));
    if (seconds < 5) return 'agora';
    if (seconds < 60) return `há ${seconds} s`;
    return `há ${Math.floor(seconds / 60)} min`;
}
