export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function sortKey(name: string): string {
    return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function initialOf(name: string): string {
    return sortKey(name).charAt(0).toUpperCase();
}

export function sortByName<T extends { name: string }>(items: readonly T[]): T[] {
    return [...items].sort((a, b) => {
        const ka = sortKey(a.name);
        const kb = sortKey(b.name);
        return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
}

export function letterAtPosition(y: number, height: number): string {
    if (height <= 0) return LETTERS[0]!;
    const index = Math.floor((y / height) * LETTERS.length);
    return LETTERS[Math.min(Math.max(index, 0), LETTERS.length - 1)]!;
}

export function indexForLetter(items: readonly { name: string }[], letter: string): number {
    if (items.length === 0) return -1;
    const found = items.findIndex((item) => initialOf(item.name) >= letter);
    return found === -1 ? items.length - 1 : found;
}
