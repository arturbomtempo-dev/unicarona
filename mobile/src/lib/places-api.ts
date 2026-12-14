import { ApiError, type ApiClient } from './api-client';

export const MIN_PLACE_QUERY_LENGTH = 3;

export interface PlaceSuggestion {
    id: string;
    label: string;
    description: string;
    latitude: number;
    longitude: number;
}

export type PlaceSearch =
    | { status: 'found'; suggestions: PlaceSuggestion[] }
    | { status: 'unavailable'; message: string };

export function isSamePlace(
    a: Pick<PlaceSuggestion, 'latitude' | 'longitude'>,
    b: Pick<PlaceSuggestion, 'latitude' | 'longitude'>
): boolean {
    return a.latitude === b.latitude && a.longitude === b.longitude;
}

export async function searchPlaces(api: ApiClient, query: string): Promise<PlaceSearch> {
    try {
        const suggestions = await api.get<PlaceSuggestion[]>(
            `/places/autocomplete?q=${encodeURIComponent(query.trim())}`
        );
        return { status: 'found', suggestions };
    } catch (error) {
        const message =
            error instanceof ApiError && error.serverMessage
                ? error.serverMessage
                : 'Não foi possível buscar o endereço agora. Tente novamente em instantes.';
        return { status: 'unavailable', message };
    }
}

export async function searchPlaceSuggestions(
    api: ApiClient,
    query: string
): Promise<PlaceSuggestion[]> {
    const result = await searchPlaces(api, query);
    if (result.status === 'unavailable') throw new Error(result.message);
    return result.suggestions;
}
