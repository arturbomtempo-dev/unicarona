import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import type { GeoPoint } from '../rides/geography-point.js';

export interface PlannedRoute {
    path: GeoPoint[];
    distanceMeters: number;
    durationSeconds: number;
}

export abstract class RoutePlanner {
    abstract plan(from: GeoPoint, to: GeoPoint): Promise<PlannedRoute | null>;
}

const DIRECTIONS_URL = 'https://us1.locationiq.com/v1/directions/driving';
const REQUEST_TIMEOUT_MS = 6000;

interface LocationIqDirections {
    code?: string;
    routes?: {
        distance: number;
        duration: number;
        geometry?: { coordinates?: [number, number][] };
    }[];
}

@Injectable()
export class LocationIqRoutePlanner extends RoutePlanner {
    private readonly logger = new Logger(LocationIqRoutePlanner.name);

    constructor(private readonly config: ConfigService<Env, true>) {
        super();
    }

    async plan(from: GeoPoint, to: GeoPoint): Promise<PlannedRoute | null> {
        const key = this.config.get('LOCATIONIQ_API_KEY', { infer: true });
        if (!key) return null;

        const url = new URL(
            `${DIRECTIONS_URL}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}`
        );
        url.search = new URLSearchParams({
            key,
            overview: 'full',
            geometries: 'geojson',
            steps: 'false',
        }).toString();

        try {
            const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
            if (!response.ok) {
                this.logger.warn(`LocationIQ directions responded ${response.status}`);
                return null;
            }
            const body = (await response.json()) as LocationIqDirections;
            const route = body.routes?.[0];
            const coordinates = route?.geometry?.coordinates;
            if (body.code !== 'Ok' || !route || !coordinates?.length) return null;
            return {
                path: coordinates.map(([longitude, latitude]) => ({ latitude, longitude })),
                distanceMeters: Math.round(route.distance),
                durationSeconds: Math.round(route.duration),
            };
        } catch {
            this.logger.warn('LocationIQ directions is unreachable');
            return null;
        }
    }
}
