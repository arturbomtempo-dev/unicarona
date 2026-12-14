import { Injectable } from '@nestjs/common';
import { PlacesGateway, type PlaceSuggestion } from './places-gateway.js';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;

interface CachedSuggestions {
    expiresAt: number;
    suggestions: PlaceSuggestion[];
}

export function normalizeQuery(query: string): string {
    return query.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

@Injectable()
export class PlacesService {
    private readonly cache = new Map<string, CachedSuggestions>();

    constructor(private readonly gateway: PlacesGateway) {}

    async autocomplete(query: string): Promise<PlaceSuggestion[]> {
        const key = normalizeQuery(query);
        const cached = this.cache.get(key);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.suggestions;
        }

        const suggestions = await this.gateway.autocomplete(key);
        this.remember(key, suggestions);
        return suggestions;
    }

    private remember(key: string, suggestions: PlaceSuggestion[]): void {
        this.cache.delete(key);
        if (this.cache.size >= CACHE_MAX_ENTRIES) {
            const oldest = this.cache.keys().next().value;
            if (oldest !== undefined) {
                this.cache.delete(oldest);
            }
        }
        this.cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, suggestions });
    }
}
