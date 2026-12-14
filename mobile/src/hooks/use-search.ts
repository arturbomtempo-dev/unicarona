import { useCallback, useEffect, useRef, useState } from 'react';

import { useDebouncedValue } from './use-debounce';

export interface Suggestion {
    id: string;
    title: string;
    subtitle?: string;
}

export type SearchStatus = 'idle' | 'searching' | 'ready' | 'empty' | 'error';

export interface SearchOptions {
    search: (term: string) => Promise<Suggestion[]>;
    delayMs?: number;
    minLength?: number;
    initialQuery?: string;
}

interface SearchResult {
    key: string;
    suggestions: Suggestion[];
    error: boolean;
}

export function useSearch({
    search,
    delayMs = 350,
    minLength = 2,
    initialQuery = '',
}: SearchOptions) {
    const [query, setQuery] = useState(initialQuery);
    const [selected, setSelected] = useState<string | null>(initialQuery.trim() || null);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<SearchResult | null>(null);

    const trimmed = query.trim();
    const term = useDebouncedValue(trimmed, delayMs);
    const active = term.length >= minLength && term !== selected;
    const key = `${term}#${attempt}`;

    const searchRef = useRef(search);
    useEffect(() => {
        searchRef.current = search;
    });

    useEffect(() => {
        if (!active) return;
        let isCurrent = true;
        searchRef
            .current(term)
            .then((suggestions) => {
                if (isCurrent) setResult({ key, suggestions, error: false });
            })
            .catch(() => {
                if (isCurrent) setResult({ key, suggestions: [], error: true });
            });
        return () => {
            isCurrent = false;
        };
    }, [active, term, key]);

    let status: SearchStatus = 'idle';
    if (trimmed.length >= minLength && trimmed !== selected && active) {
        if (!result || result.key !== key) status = 'searching';
        else if (result.error) status = 'error';
        else if (result.suggestions.length === 0) status = 'empty';
        else status = 'ready';
    }

    const suggestions = status === 'ready' && result ? result.suggestions : [];

    const changeQuery = useCallback((value: string) => {
        setQuery(value);
        setSelected((current) => (current !== null && value.trim() !== current ? null : current));
    }, []);

    const select = useCallback((suggestion: Suggestion) => {
        setQuery(suggestion.title);
        setSelected(suggestion.title.trim());
    }, []);

    const clear = useCallback(() => {
        setQuery('');
        setSelected(null);
    }, []);

    const retry = useCallback(() => setAttempt((n) => n + 1), []);

    return {
        query,
        setQuery: changeQuery,
        selected,
        status,
        suggestions,
        term,
        select,
        clear,
        retry,
    };
}
