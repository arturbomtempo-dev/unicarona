import { initialOf, indexForLetter, letterAtPosition, sortByName } from '../alphabet-index';

const names = (list: { name: string }[]) => list.map((item) => item.name);

describe('sortByName', () => {
    it('sorts by name ignoring case and accents, without changing the original list', () => {
        const original = [
            { name: 'Text' },
            { name: 'árvore' },
            { name: 'Badge' },
            { name: 'Avatar' },
        ];

        expect(names(sortByName(original))).toEqual(['árvore', 'Avatar', 'Badge', 'Text']);
        expect(names(original)).toEqual(['Text', 'árvore', 'Badge', 'Avatar']);
    });
});

describe('initialOf', () => {
    it('returns the first letter uppercased and without accents', () => {
        expect(initialOf('botão')).toBe('B');
        expect(initialOf('Órfão')).toBe('O');
    });
});

describe('letterAtPosition', () => {
    it('splits the bar into equal parts, one per letter', () => {
        expect(letterAtPosition(0, 260)).toBe('A');
        expect(letterAtPosition(259, 260)).toBe('Z');
        expect(letterAtPosition(130, 260)).toBe('N');
    });

    it('clamps the finger to the bar when it goes past the ends', () => {
        expect(letterAtPosition(-50, 260)).toBe('A');
        expect(letterAtPosition(900, 260)).toBe('Z');
    });

    it('does not break if the bar was not measured yet', () => {
        expect(letterAtPosition(10, 0)).toBe('A');
    });
});

describe('indexForLetter', () => {
    const items = sortByName([
        { name: 'Badge' },
        { name: 'Button' },
        { name: 'Card' },
        { name: 'Text' },
    ]);

    it('finds the first item for the letter', () => {
        expect(indexForLetter(items, 'B')).toBe(0);
        expect(indexForLetter(items, 'C')).toBe(2);
    });

    it('jumps to the next item when the letter has no component', () => {
        expect(indexForLetter(items, 'D')).toBe(3);
        expect(indexForLetter(items, 'A')).toBe(0);
    });

    it('stays on the last item when the letter is past all of them', () => {
        expect(indexForLetter(items, 'Z')).toBe(3);
    });

    it('returns -1 for an empty list', () => {
        expect(indexForLetter([], 'A')).toBe(-1);
    });
});
