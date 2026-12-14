export function onlyDigits(value: string): string {
    return value.replace(/\D/g, '');
}

function checkDigit(digits: number[], weightStart: number): number {
    const sum = digits.reduce((total, digit, index) => total + digit * (weightStart - index), 0);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
}

export function isValidCpf(value: string): boolean {
    const digits = onlyDigits(value);

    if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
        return false;
    }

    const numbers = digits.split('').map(Number);
    return (
        checkDigit(numbers.slice(0, 9), 10) === numbers[9] &&
        checkDigit(numbers.slice(0, 10), 11) === numbers[10]
    );
}
