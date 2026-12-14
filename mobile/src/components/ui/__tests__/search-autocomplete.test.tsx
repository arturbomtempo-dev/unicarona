import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Suggestion } from '@/hooks/use-search';

import { SearchAutocomplete } from '../search-autocomplete';

const places: Suggestion[] = [
    { id: '1', title: 'PUC Minas, Barreiro', subtitle: 'Belo Horizonte, MG' },
    { id: '2', title: 'PUC Minas, São Gabriel' },
];

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const typeQuery = async (query: string) => {
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar endereço'), query);
    await act(async () => {
        jest.advanceTimersByTime(400);
    });
};

describe('SearchAutocomplete', () => {
    it('shows the suggestions below the field and returns the tapped one', async () => {
        const search = jest.fn().mockResolvedValue(places);
        const onSelect = jest.fn();
        await render(
            <SearchAutocomplete
                placeholder="Buscar endereço"
                delayMs={300}
                search={search}
                onSelect={onSelect}
            />
        );

        await typeQuery('puc');
        expect(search).toHaveBeenCalledWith('puc');

        await fireEvent.press(
            screen.getByRole('button', { name: 'PUC Minas, Barreiro, Belo Horizonte, MG' })
        );

        expect(onSelect).toHaveBeenCalledWith(places[0]);
        expect(screen.getByPlaceholderText('Buscar endereço').props.value).toBe(
            'PUC Minas, Barreiro'
        );
        expect(screen.queryByRole('button', { name: 'PUC Minas, São Gabriel' })).toBeNull();
    });

    it('tells when there are no results', async () => {
        await render(
            <SearchAutocomplete
                placeholder="Buscar endereço"
                delayMs={300}
                search={jest.fn().mockResolvedValue([])}
                onSelect={jest.fn()}
            />
        );

        await typeQuery('zzz');

        expect(screen.getByText('Nenhum resultado para “zzz”.')).toBeTruthy();
    });

    it('shows the error and allows retrying', async () => {
        const search = jest
            .fn()
            .mockRejectedValueOnce(new Error('failure'))
            .mockResolvedValue(places);
        await render(
            <SearchAutocomplete
                placeholder="Buscar endereço"
                delayMs={300}
                search={search}
                onSelect={jest.fn()}
            />
        );

        await typeQuery('puc');
        expect(screen.getByText('Não foi possível buscar agora.')).toBeTruthy();

        await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

        expect(search).toHaveBeenCalledTimes(2);
        expect(screen.getByRole('button', { name: 'PUC Minas, São Gabriel' })).toBeTruthy();
    });

    it('clears the query with the field button', async () => {
        await render(
            <SearchAutocomplete
                placeholder="Buscar endereço"
                delayMs={300}
                search={jest.fn().mockResolvedValue(places)}
                onSelect={jest.fn()}
            />
        );

        await typeQuery('puc');
        await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }));

        expect(screen.getByPlaceholderText('Buscar endereço').props.value).toBe('');
    });

    describe('after a suggestion was picked', () => {
        const pickFirst = async (onDeselect: jest.Mock) => {
            await render(
                <SearchAutocomplete
                    placeholder="Buscar endereço"
                    delayMs={300}
                    search={jest.fn().mockResolvedValue(places)}
                    onSelect={jest.fn()}
                    onDeselect={onDeselect}
                />
            );
            await typeQuery('puc');
            await fireEvent.press(
                screen.getByRole('button', { name: 'PUC Minas, Barreiro, Belo Horizonte, MG' })
            );
        };

        it('warns when the text no longer matches the picked suggestion', async () => {
            const onDeselect = jest.fn();
            await pickFirst(onDeselect);

            await fireEvent.changeText(
                screen.getByPlaceholderText('Buscar endereço'),
                'PUC Minas, Barreir'
            );
            await fireEvent.changeText(screen.getByPlaceholderText('Buscar endereço'), 'PUC Mina');

            expect(onDeselect).toHaveBeenCalledTimes(1);
        });

        it('warns when the field is cleared', async () => {
            const onDeselect = jest.fn();
            await pickFirst(onDeselect);

            await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }));

            expect(onDeselect).toHaveBeenCalledTimes(1);
        });
    });

    it('does not warn while typing before anything was picked', async () => {
        const onDeselect = jest.fn();
        await render(
            <SearchAutocomplete
                placeholder="Buscar endereço"
                delayMs={300}
                search={jest.fn().mockResolvedValue(places)}
                onSelect={jest.fn()}
                onDeselect={onDeselect}
            />
        );

        await typeQuery('puc');
        await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }));

        expect(onDeselect).not.toHaveBeenCalled();
    });
});
