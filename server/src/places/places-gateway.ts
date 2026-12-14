export interface PlaceSuggestion {
    id: string;
    label: string;
    description: string;
    latitude: number;
    longitude: number;
}

export class PlacesNotConfiguredError extends Error {}

export class PlacesLookupError extends Error {}

export abstract class PlacesGateway {
    abstract autocomplete(query: string): Promise<PlaceSuggestion[]>;
}
