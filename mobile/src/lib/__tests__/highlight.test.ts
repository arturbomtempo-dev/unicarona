import { splitByTerm } from '../highlight';

describe('splitByTerm', () => {
    it('marks the segment that matches the term, case-insensitively', () => {
        expect(splitByTerm('PUC Minas Barreiro', 'minas')).toEqual([
            { text: 'PUC ', highlighted: false },
            { text: 'Minas', highlighted: true },
            { text: ' Barreiro', highlighted: false },
        ]);
    });

    it('finds an unaccented term in accented text and keeps the original text', () => {
        expect(splitByTerm('São Gabriel', 'sao')).toEqual([
            { text: 'São', highlighted: true },
            { text: ' Gabriel', highlighted: false },
        ]);
    });

    it('returns the whole text unhighlighted when there is no match or the term is empty', () => {
        expect(splitByTerm('Savassi', 'xyz')).toEqual([{ text: 'Savassi', highlighted: false }]);
        expect(splitByTerm('Savassi', '  ')).toEqual([{ text: 'Savassi', highlighted: false }]);
    });
});
