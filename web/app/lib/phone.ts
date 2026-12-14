export const PHONE_MASK = '(##) #####-####';

export function phoneDigits(value: string): string {
    return value.replace(/\D/g, '');
}
