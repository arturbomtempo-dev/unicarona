export interface Segment {
    text: string;
    highlighted: boolean;
}

const removeAccents = (text: string) =>
    Array.from(text)
        .map((letter) => letter.normalize('NFD')[0] ?? letter)
        .join('')
        .toLowerCase();

export function splitByTerm(text: string, term: string): Segment[] {
    const needle = removeAccents(term.trim());
    if (!needle) return [{ text, highlighted: false }];

    const base = removeAccents(text);
    const start = base.indexOf(needle);
    if (start === -1) return [{ text, highlighted: false }];

    const end = start + needle.length;
    return [
        { text: text.slice(0, start), highlighted: false },
        { text: text.slice(start, end), highlighted: true },
        { text: text.slice(end), highlighted: false },
    ].filter((segment) => segment.text.length > 0);
}
