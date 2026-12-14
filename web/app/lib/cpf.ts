import { phoneDigits as onlyDigits } from './phone';

const CPF_DIGITS = 11;

export const CPF_MASK = '###.###.###-##';
export const CPF_PLACEHOLDER = '000.000.000-00';

function checkDigit(digits: number[], weightStart: number): number {
    const sum = digits.reduce((total, digit, index) => total + digit * (weightStart - index), 0);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
}

export function isValidCpf(value: string): boolean {
    const digits = onlyDigits(value);
    if (digits.length !== CPF_DIGITS || /^(\d)\1{10}$/.test(digits)) return false;

    const numbers = digits.split('').map(Number);
    return (
        checkDigit(numbers.slice(0, 9), 10) === numbers[9] &&
        checkDigit(numbers.slice(0, 10), 11) === numbers[10]
    );
}

export function validateCpf(value: string): string | undefined {
    if (!onlyDigits(value)) return 'Informe o CPF.';
    return isValidCpf(value) ? undefined : 'CPF inválido.';
}

export function formatCpf(value: string): string {
    const digits = onlyDigits(value).slice(0, CPF_DIGITS);
    if (digits.length !== CPF_DIGITS) return digits;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}
