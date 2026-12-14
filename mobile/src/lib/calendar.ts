export const MONTHS = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
] as const;

export const SHORT_MONTHS = [
    'jan',
    'fev',
    'mar',
    'abr',
    'mai',
    'jun',
    'jul',
    'ago',
    'set',
    'out',
    'nov',
    'dez',
] as const;

export const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

export const WEEKDAY_NAMES = [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
] as const;

export interface CalendarMonth {
    year: number;
    month: number;
}

export function startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function isSameDay(a?: Date | null, b?: Date | null): boolean {
    if (!a || !b) return false;
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

export function buildMonth({ year, month }: CalendarMonth): (Date | null)[][] {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();

    const cells: (Date | null)[] = [
        ...Array<null>(firstWeekday).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
    ];
    while (cells.length % 7 !== 0) cells.push(null);

    const weeks: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
}

export function addMonths({ year, month }: CalendarMonth, n: number): CalendarMonth {
    const total = year * 12 + month + n;
    return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

export function compareMonths(a: CalendarMonth, b: CalendarMonth): number {
    return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function monthOf(date: Date): CalendarMonth {
    return { year: date.getFullYear(), month: date.getMonth() };
}

export function isDayDisabled(date: Date, min?: Date, max?: Date): boolean {
    const day = startOfDay(date).getTime();
    if (min && day < startOfDay(min).getTime()) return true;
    if (max && day > startOfDay(max).getTime()) return true;
    return false;
}

export function toIsoDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

export function formatDayMonth(date: Date): string {
    return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

export function formatDate(date: Date): string {
    return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatFullDate(date: Date): string {
    return `${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

export function formatLongDate(date: Date): string {
    return `${WEEKDAY_NAMES[date.getDay()]}, ${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

export function formatMonthYear({ year, month }: CalendarMonth): string {
    const name = MONTHS[month]!;
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${year}`;
}
