import { act, renderHook } from '@testing-library/react-native';

import { useDebouncedValue } from '../use-debounce';
import { useSearch, type Suggestion } from '../use-search';

const places: Suggestion[] = [
    { id: '1', title: 'PUC Minas' },
    { id: '2', title: 'Savassi' },
];

const advance = (ms: number) =>
    act(async () => {
        jest.advanceTimersByTime(ms);
    });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('useDebouncedValue', () => {
    it('only returns the new value after the delay, restarting the wait on every change', async () => {
        const { result, rerender } = await renderHook(
            ({ value }: { value: string }) => useDebouncedValue(value, 300),
            {
                initialProps: { value: 'a' },
            }
        );

        await rerender({ value: 'ab' });
        await advance(200);
        await rerender({ value: 'abc' });
        await advance(200);
        expect(result.current).toBe('a');

        await advance(150);
        expect(result.current).toBe('abc');
    });
});

describe('useSearch', () => {
    it('does not search with a short query', async () => {
        const search = jest.fn().mockResolvedValue(places);
        const { result } = await renderHook(() =>
            useSearch({ search, delayMs: 300, minLength: 2 })
        );

        await act(async () => result.current.setQuery('p'));
        await advance(500);

        expect(search).not.toHaveBeenCalled();
        expect(result.current.status).toBe('idle');
    });

    it('waits for the delay, searches once with the final query and returns the suggestions', async () => {
        const search = jest.fn().mockResolvedValue(places);
        const { result } = await renderHook(() => useSearch({ search, delayMs: 300 }));

        await act(async () => result.current.setQuery('pu'));
        await advance(100);
        await act(async () => result.current.setQuery('puc'));
        await advance(300);

        expect(search).toHaveBeenCalledTimes(1);
        expect(search).toHaveBeenCalledWith('puc');
        expect(result.current.status).toBe('ready');
        expect(result.current.suggestions).toEqual(places);
    });

    it('shows the searching status while waiting for the response', async () => {
        const search = jest.fn(() => new Promise<Suggestion[]>(() => {}));
        const { result } = await renderHook(() => useSearch({ search, delayMs: 300 }));

        await act(async () => result.current.setQuery('puc'));
        await advance(300);

        expect(result.current.status).toBe('searching');
    });

    it('reports when nothing was found', async () => {
        const search = jest.fn().mockResolvedValue([]);
        const { result } = await renderHook(() => useSearch({ search, delayMs: 300 }));

        await act(async () => result.current.setQuery('zzz'));
        await advance(300);

        expect(result.current.status).toBe('empty');
    });

    it('shows the error and searches again on retry', async () => {
        const search = jest
            .fn()
            .mockRejectedValueOnce(new Error('failure'))
            .mockResolvedValue(places);
        const { result } = await renderHook(() => useSearch({ search, delayMs: 300 }));

        await act(async () => result.current.setQuery('puc'));
        await advance(300);
        expect(result.current.status).toBe('error');

        await act(async () => result.current.retry());
        expect(search).toHaveBeenCalledTimes(2);
        expect(result.current.status).toBe('ready');
    });

    it('closes the suggestions after picking one and does not search the picked text again', async () => {
        const search = jest.fn().mockResolvedValue(places);
        const { result } = await renderHook(() => useSearch({ search, delayMs: 300 }));

        await act(async () => result.current.setQuery('puc'));
        await advance(300);
        await act(async () => result.current.select(places[0]!));
        await advance(500);

        expect(result.current.query).toBe('PUC Minas');
        expect(result.current.status).toBe('idle');
        expect(search).toHaveBeenCalledTimes(1);
    });

    it('forgets the picked suggestion once the text changes and searches the new text', async () => {
        const search = jest.fn().mockResolvedValue(places);
        const { result } = await renderHook(() => useSearch({ search, delayMs: 300 }));

        await act(async () => result.current.setQuery('puc'));
        await advance(300);
        await act(async () => result.current.select(places[0]!));
        expect(result.current.selected).toBe('PUC Minas');

        await act(async () => result.current.setQuery('PUC Minas '));
        expect(result.current.selected).toBe('PUC Minas');

        await act(async () => result.current.setQuery('Savas'));
        await advance(300);

        expect(result.current.selected).toBeNull();
        expect(search).toHaveBeenLastCalledWith('Savas');
        expect(result.current.status).toBe('ready');
    });

    it('starts with an already chosen place without searching it', async () => {
        const search = jest.fn().mockResolvedValue(places);
        const { result } = await renderHook(() =>
            useSearch({ search, delayMs: 300, initialQuery: 'PUC Minas' })
        );

        await advance(500);

        expect(result.current.query).toBe('PUC Minas');
        expect(result.current.selected).toBe('PUC Minas');
        expect(result.current.status).toBe('idle');
        expect(search).not.toHaveBeenCalled();
    });

    it('clear empties the query and hides the suggestions', async () => {
        const search = jest.fn().mockResolvedValue(places);
        const { result } = await renderHook(() => useSearch({ search, delayMs: 300 }));

        await act(async () => result.current.setQuery('puc'));
        await advance(300);
        await act(async () => result.current.clear());

        expect(result.current.query).toBe('');
        expect(result.current.status).toBe('idle');
    });
});
