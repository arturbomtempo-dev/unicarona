export const PHONE_PLACEHOLDER = '(31) 99999-9999';
const PHONE_DIGITS = 11;

export function phoneDigits(value: string): string {
    return value.replace(/\D/g, '');
}

export function maskPhone(value: string): string {
    const digits = phoneDigits(value).slice(0, PHONE_DIGITS);
    if (!digits) return '';
    if (digits.length <= 2) return `(${digits}`;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}
