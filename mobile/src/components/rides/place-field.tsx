import { MapPin } from 'lucide-react-native';
import { useRef } from 'react';

import { SearchAutocomplete } from '@/components/ui/search-autocomplete';
import type { Suggestion } from '@/hooks/use-search';
import { MIN_PLACE_QUERY_LENGTH, type PlaceSuggestion } from '@/lib/places-api';
import { text } from '@/theme/tokens';

export interface PlaceFieldProps {
    search: (term: string) => Promise<PlaceSuggestion[]>;
    onChange: (place: PlaceSuggestion) => void;
    onClear: () => void;
    placeholder: string;
    initialPlace?: PlaceSuggestion | null;
}

export function PlaceField({
    search,
    onChange,
    onClear,
    placeholder,
    initialPlace,
}: PlaceFieldProps) {
    const found = useRef(new Map<string, PlaceSuggestion>());

    async function searchSuggestions(term: string): Promise<Suggestion[]> {
        const places = await search(term);
        for (const place of places) found.current.set(place.id, place);
        return places.map((place) => ({
            id: place.id,
            title: place.label,
            subtitle: place.description,
        }));
    }

    function select(suggestion: Suggestion) {
        const place = found.current.get(suggestion.id);
        if (place) onChange(place);
    }

    return (
        <SearchAutocomplete
            search={searchSuggestions}
            onSelect={select}
            onDeselect={onClear}
            initialValue={initialPlace?.label}
            inputIcon={(color) => <MapPin size={text.base.size} color={color} />}
            placeholder={placeholder}
            minLength={MIN_PLACE_QUERY_LENGTH}
            delayMs={400}
        />
    );
}
