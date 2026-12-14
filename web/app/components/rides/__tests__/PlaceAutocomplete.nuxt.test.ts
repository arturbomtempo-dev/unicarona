import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { searchPlaces, type PlaceSuggestion } from '@/lib/places-api';
import PlaceAutocomplete from '../PlaceAutocomplete.vue';

vi.mock('@/lib/places-api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/places-api')>()),
    searchPlaces: vi.fn(),
}));

const gameleira: PlaceSuggestion = {
    id: 'gameleira',
    label: 'Estação Gameleira',
    description: 'Belo Horizonte, MG',
    latitude: -19.9372,
    longitude: -43.9879,
};

const praca: PlaceSuggestion = {
    id: 'praca',
    label: 'Praça da Estação',
    description: '',
    latitude: -19.9165,
    longitude: -43.9345,
};

type Field = Awaited<ReturnType<typeof mountSuspended<typeof PlaceAutocomplete>>>;
const mounted: { unmount: () => void }[] = [];

async function openField(initial: PlaceSuggestion | null = null): Promise<Field> {
    const field: Field = await mountSuspended(PlaceAutocomplete, {
        props: {
            id: 'origin',
            placeholder: 'De onde você sai?',
            modelValue: initial,
            'onUpdate:modelValue': (place: PlaceSuggestion | null) =>
                field.setProps({ modelValue: place }),
        },
        attachTo: document.body,
    });
    mounted.push(field);
    return field;
}

const input = (field: Field) => field.find('input');
const popup = (field: Field) => field.find('input + div');
const options = (field: Field) => field.findAll('[role="option"]');
const lastValue = (field: Field) => field.emitted('update:modelValue')?.at(-1)?.[0];

async function type(field: Field, text: string) {
    await input(field).setValue(text);
}

async function waitForSearch() {
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();
}

async function press(field: Field, key: string) {
    await input(field).trigger('keydown', { key });
}

describe('PlaceAutocomplete', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.mocked(searchPlaces)
            .mockReset()
            .mockResolvedValue({ status: 'found', suggestions: [gameleira, praca] });
    });

    afterEach(() => {
        mounted.splice(0).forEach((field) => field.unmount());
        vi.useRealTimers();
    });

    it('starts with the label of the chosen place and the list closed', async () => {
        const field = await openField(gameleira);

        expect((input(field).element as HTMLInputElement).value).toBe('Estação Gameleira');
        expect(input(field).attributes('role')).toBe('combobox');
        expect(input(field).attributes('aria-expanded')).toBe('false');
        expect(input(field).attributes('aria-controls')).toBe('origin-sugestoes');
        expect(input(field).attributes('placeholder')).toBe('De onde você sai?');
    });

    it('does not search with fewer than 3 letters', async () => {
        const field = await openField();

        await type(field, 'Es ');
        await waitForSearch();

        expect(searchPlaces).not.toHaveBeenCalled();
        expect(input(field).attributes('aria-expanded')).toBe('false');
    });

    it('waits 400 ms after the last key and searches once with the trimmed text', async () => {
        const field = await openField();

        await type(field, 'Est');
        await vi.advanceTimersByTimeAsync(300);
        await type(field, ' Estação ');
        await vi.advanceTimersByTimeAsync(399);
        expect(searchPlaces).not.toHaveBeenCalled();
        expect(field.find('[role="status"]').text()).toBe('Buscando endereços...');

        await waitForSearch();

        expect(searchPlaces).toHaveBeenCalledTimes(1);
        expect(searchPlaces).toHaveBeenCalledWith(expect.anything(), 'Estação');
        expect(options(field).map((option) => option.findAll('span').map((s) => s.text()))).toEqual(
            [['Estação Gameleira', 'Belo Horizonte, MG'], ['Praça da Estação']]
        );
        expect(input(field).attributes('aria-expanded')).toBe('true');
    });

    it('chooses a suggestion with the mouse', async () => {
        const field = await openField();
        await type(field, 'Estação');
        await waitForSearch();

        await options(field)[1]!.trigger('mousedown');

        expect(lastValue(field)).toEqual(praca);
        expect((input(field).element as HTMLInputElement).value).toBe('Praça da Estação');
        expect(input(field).attributes('aria-expanded')).toBe('false');
    });

    it('moves through the suggestions with the arrows, wrapping around, and chooses with Enter', async () => {
        const field = await openField();
        await type(field, 'Estação');
        await waitForSearch();

        await press(field, 'ArrowDown');
        expect(input(field).attributes('aria-activedescendant')).toBe('origin-sugestoes-0');
        expect(options(field)[0]!.attributes('aria-selected')).toBe('true');
        await press(field, 'ArrowDown');
        await press(field, 'ArrowDown');
        expect(input(field).attributes('aria-activedescendant')).toBe('origin-sugestoes-0');
        await press(field, 'ArrowUp');
        expect(input(field).attributes('aria-activedescendant')).toBe('origin-sugestoes-1');
        await press(field, 'Enter');

        expect(lastValue(field)).toEqual(praca);
        expect(input(field).attributes('aria-activedescendant')).toBeUndefined();
    });

    it('highlights the first suggestion when going up with nothing highlighted', async () => {
        const field = await openField();
        await type(field, 'Estação');
        await waitForSearch();

        await press(field, 'ArrowUp');

        expect(input(field).attributes('aria-activedescendant')).toBe('origin-sugestoes-0');
    });

    it('ignores Enter while no suggestion is highlighted and closes with Esc', async () => {
        const field = await openField();
        await type(field, 'Estação');
        await waitForSearch();

        await press(field, 'Enter');
        expect(field.emitted('update:modelValue')).toBeUndefined();
        await press(field, 'Tab');
        expect(input(field).attributes('aria-expanded')).toBe('true');

        await press(field, 'Escape');

        expect(input(field).attributes('aria-expanded')).toBe('false');
    });

    it('ignores the keys while the list is closed', async () => {
        const field = await openField();

        await press(field, 'ArrowDown');

        expect(input(field).attributes('aria-activedescendant')).toBeUndefined();
    });

    it('explains when no address was found', async () => {
        vi.mocked(searchPlaces).mockResolvedValue({ status: 'found', suggestions: [] });
        const field = await openField();
        await type(field, 'Rua inexistente');
        await waitForSearch();

        expect(field.find('[role="status"]').text()).toBe(
            'Nenhum endereço encontrado. Tente com o nome da rua ou do bairro.'
        );
        await press(field, 'ArrowDown');
        expect(input(field).attributes('aria-activedescendant')).toBeUndefined();
    });

    it('shows the message of an unavailable search inside the list', async () => {
        vi.mocked(searchPlaces).mockResolvedValue({
            status: 'unavailable',
            message: 'Não foi possível buscar o endereço agora. Tente novamente em instantes.',
        });
        const field = await openField();
        await type(field, 'Estação');
        await waitForSearch();

        expect(field.find('[role="status"]').text()).toBe(
            'Não foi possível buscar o endereço agora. Tente novamente em instantes.'
        );
        expect(options(field)).toHaveLength(0);
    });

    it('drops the answer of an older search once the text changed', async () => {
        let answerOld: (value: Awaited<ReturnType<typeof searchPlaces>>) => void = () => undefined;
        vi.mocked(searchPlaces).mockReturnValueOnce(
            new Promise((resolve) => (answerOld = resolve))
        );
        const field = await openField();
        await type(field, 'Estação');
        await waitForSearch();

        await type(field, 'Es');
        answerOld({ status: 'found', suggestions: [gameleira] });
        await flushPromises();

        expect(options(field)).toHaveLength(0);
        expect(input(field).attributes('aria-expanded')).toBe('false');
    });

    it('clears the chosen place as soon as the person types again', async () => {
        const field = await openField(gameleira);

        await type(field, 'Estação G');

        expect(lastValue(field)).toBeNull();
        expect((input(field).element as HTMLInputElement).value).toBe('Estação G');
    });

    it('follows a place chosen from outside and clears the text when it is removed', async () => {
        const field = await openField();

        await field.setProps({ modelValue: gameleira });
        expect((input(field).element as HTMLInputElement).value).toBe('Estação Gameleira');

        await field.setProps({ modelValue: null });
        expect((input(field).element as HTMLInputElement).value).toBe('');
    });

    it('keeps what the person typed when the place is removed by typing', async () => {
        const field = await openField(gameleira);

        await type(field, 'Outro lugar');

        expect((input(field).element as HTMLInputElement).value).toBe('Outro lugar');
    });

    it('closes the list and reports the blur after a short delay, so a click on a suggestion still counts', async () => {
        const field = await openField();
        await type(field, 'Estação');
        await waitForSearch();

        await input(field).trigger('blur');
        expect(popup(field).isVisible()).toBe(true);
        expect(field.emitted('blur')).toBeUndefined();

        await vi.advanceTimersByTimeAsync(150);

        expect(field.emitted('blur')).toHaveLength(1);
        expect(input(field).attributes('aria-expanded')).toBe('false');
    });

    it('passes the error state and the description to the field', async () => {
        const field = await mountSuspended(PlaceAutocomplete, {
            props: { id: 'destination', modelValue: null, invalid: true, describedBy: 'hint' },
        });
        mounted.push(field);

        expect(input(field).attributes('aria-invalid')).toBe('true');
        expect(input(field).attributes('aria-describedby')).toBe('hint');
    });

    it('cancels the pending search when it leaves the page', async () => {
        const field = await openField();
        await type(field, 'Estação');

        mounted.splice(mounted.indexOf(field), 1);
        field.unmount();
        await waitForSearch();

        expect(searchPlaces).not.toHaveBeenCalled();
    });
});
