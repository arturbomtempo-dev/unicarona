import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import {
    PlacesGateway,
    PlacesLookupError,
    PlacesNotConfiguredError,
    type PlaceSuggestion,
} from './places-gateway.js';

const AUTOCOMPLETE_URL = 'https://api.locationiq.com/v1/autocomplete';
const REQUEST_TIMEOUT_MS = 6000;
const SUGGESTION_LIMIT = 5;
const REQUESTED_PLACES = SUGGESTION_LIMIT * 2;
const GREATER_BELO_HORIZONTE_VIEWBOX = '-43.70,-19.60,-44.30,-20.20';
const SAME_PLACE_METERS = 300;
const EARTH_RADIUS_METERS = 6_371_000;

interface LocationIqPlace {
    place_id: string;
    lat: string;
    lon: string;
    display_name: string;
    display_place?: string;
    display_address?: string;
    address?: {
        road?: string;
        house_number?: string;
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        state?: string;
    };
}

function toSuggestion(place: LocationIqPlace): PlaceSuggestion {
    const address = place.address ?? {};
    const street = [address.road, address.house_number].filter(Boolean).join(', ');
    const description = [
        street,
        address.suburb ?? address.neighbourhood,
        address.city ?? address.town,
    ]
        .filter(Boolean)
        .join(', ');

    return {
        id: place.place_id,
        label: place.display_place ?? place.display_name,
        description: description || (place.display_address ?? ''),
        latitude: Number(place.lat),
        longitude: Number(place.lon),
    };
}

function metersBetween(a: PlaceSuggestion, b: PlaceSuggestion): number {
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
    const latitudeDelta = toRadians(b.latitude - a.latitude);
    const longitudeDelta = toRadians(b.longitude - a.longitude);
    const haversine =
        Math.sin(latitudeDelta / 2) ** 2 +
        Math.cos(toRadians(a.latitude)) *
            Math.cos(toRadians(b.latitude)) *
            Math.sin(longitudeDelta / 2) ** 2;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(haversine));
}

const sameLabel = (a: PlaceSuggestion, b: PlaceSuggestion) =>
    a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' }) === 0;

function withoutRepeats(suggestions: PlaceSuggestion[]): PlaceSuggestion[] {
    return suggestions.reduce<PlaceSuggestion[]>((kept, suggestion) => {
        const repeated = kept.some(
            (other) =>
                sameLabel(other, suggestion) &&
                metersBetween(other, suggestion) <= SAME_PLACE_METERS
        );
        return repeated ? kept : [...kept, suggestion];
    }, []);
}

@Injectable()
export class LocationIqPlacesGateway extends PlacesGateway {
    constructor(private readonly config: ConfigService<Env, true>) {
        super();
    }

    async autocomplete(query: string): Promise<PlaceSuggestion[]> {
        const key = this.config.get('LOCATIONIQ_API_KEY', { infer: true });
        if (!key) {
            throw new PlacesNotConfiguredError();
        }

        const url = new URL(AUTOCOMPLETE_URL);
        url.search = new URLSearchParams({
            key,
            q: query,
            countrycodes: 'br',
            limit: String(REQUESTED_PLACES),
            'accept-language': 'pt',
            viewbox: GREATER_BELO_HORIZONTE_VIEWBOX,
            bounded: '1',
            dedupe: '1',
            normalizecity: '1',
        }).toString();

        let response: Response;
        try {
            response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        } catch (cause) {
            throw new PlacesLookupError('LocationIQ is unreachable', { cause });
        }

        if (response.status === 404) {
            return [];
        }
        if (!response.ok) {
            throw new PlacesLookupError(`LocationIQ responded ${response.status}`);
        }

        const body = (await response.json().catch(() => null)) as LocationIqPlace[] | null;
        if (!Array.isArray(body)) {
            throw new PlacesLookupError('LocationIQ returned an unreadable body');
        }
        return withoutRepeats(body.map(toSuggestion)).slice(0, SUGGESTION_LIMIT);
    }
}
