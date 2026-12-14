export const PASSWORD_MIN_LENGTH = 8;

export type PasswordStrengthLevel = 0 | 1 | 2 | 3;

export interface PasswordStrength {
    level: PasswordStrengthLevel;
    label: string;
    meetsRules: boolean;
}

const LABELS: Record<PasswordStrengthLevel, string> = {
    0: '',
    1: 'Fraca',
    2: 'Média',
    3: 'Forte',
};

export const passwordRules = {
    length: (value: string) => value.length >= PASSWORD_MIN_LENGTH,
    letter: (value: string) => /\p{L}/u.test(value),
    number: (value: string) => /\p{N}/u.test(value),
    special: (value: string) => /[^\p{L}\p{N}\s]/u.test(value),
};

export function evaluatePassword(password: string): PasswordStrength {
    if (!password) {
        return { level: 0, label: LABELS[0], meetsRules: false };
    }

    const passed = Object.values(passwordRules).filter((rule) => rule(password)).length;
    const meetsRules = passed === Object.keys(passwordRules).length;
    const level: PasswordStrengthLevel = meetsRules ? 3 : passed >= 3 ? 2 : 1;

    return { level, label: LABELS[level], meetsRules };
}
