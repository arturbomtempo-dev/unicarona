import { getErrorMessage, type ApiError } from './api-client';
import { evaluatePassword, passwordRules } from './password-strength';
import { validateCpf } from './cpf';
import { phoneDigits } from './phone';
import { OTHER_UNIVERSITY } from './universities';

export interface SignUpValues {
    name: string;
    phone: string;
    cpf: string;
    universityOption: string;
    customUniversity: string;
    email: string;
    password: string;
    confirmPassword: string;
}

export type SignUpField = keyof SignUpValues;
export type SignUpErrors = Partial<Record<SignUpField, string>>;

const NAME_PATTERN = /^[\p{L}]+(?:['’.-][\p{L}]+)*\.?$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACADEMIC_SUFFIX = '.edu.br';
const PASSWORD_MAX_BYTES = 72;
const VALID_AREA_CODES = new Set([
    11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43,
    44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77,
    79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

export const emptySignUpValues = (): SignUpValues => ({
    name: '',
    phone: '',
    cpf: '',
    universityOption: '',
    customUniversity: '',
    email: '',
    password: '',
    confirmPassword: '',
});

export type UniversityChoice = Pick<SignUpValues, 'universityOption' | 'customUniversity'>;

export function resolveUniversity(values: UniversityChoice): string {
    return values.universityOption === OTHER_UNIVERSITY
        ? values.customUniversity.trim().replace(/\s+/g, ' ')
        : values.universityOption;
}

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function isAcademicEmail(email: string): boolean {
    const normalized = normalizeEmail(email);
    if (!EMAIL_PATTERN.test(normalized)) return false;
    const domain = normalized.slice(normalized.lastIndexOf('@') + 1);
    return domain.endsWith(ACADEMIC_SUFFIX) && domain.length > ACADEMIC_SUFFIX.length;
}

export function validateName(value: string): string | undefined {
    const name = value.trim().replace(/\s+/g, ' ');
    if (!name) return 'Informe o nome completo.';
    if (name.length < 5) return 'O nome completo deve ter pelo menos 5 caracteres.';
    if (name.length > 120) return 'O nome completo deve ter no máximo 120 caracteres.';
    const words = name.split(' ');
    if (!words.every((word) => NAME_PATTERN.test(word))) {
        return 'O nome deve conter apenas letras, espaços, apóstrofos e hífens.';
    }
    if (words.length < 2 || words[0]!.length < 2 || words.at(-1)!.length < 2) {
        return 'Informe nome e sobrenome.';
    }
    return undefined;
}

export function validatePhone(value: string): string | undefined {
    const digits = phoneDigits(value);
    if (!digits) return 'Informe o telefone.';
    if (digits.length !== 11) return 'Informe um celular com DDD, como (31) 99999-9999.';
    if (!VALID_AREA_CODES.has(Number(digits.slice(0, 2)))) return 'DDD inválido.';
    if (digits[2] !== '9') return 'Informe um número de celular (começa com 9).';
    return undefined;
}

export function validateEmail(value: string): string | undefined {
    const email = normalizeEmail(value);
    if (!email) return 'Informe o e-mail acadêmico.';
    if (!EMAIL_PATTERN.test(email)) return 'Informe um e-mail válido.';
    if (!isAcademicEmail(email)) return 'E-mail institucional inválido.';
    return undefined;
}

export function validateCustomUniversity(values: UniversityChoice): string | undefined {
    if (values.universityOption !== OTHER_UNIVERSITY) return undefined;
    const university = resolveUniversity(values);
    if (!university) return 'Informe o nome da sua universidade.';
    if (university.length < 2) return 'A universidade deve ter pelo menos 2 caracteres.';
    if (university.length > 120) return 'A universidade deve ter no máximo 120 caracteres.';
    if (!/\p{L}/u.test(university)) return 'Informe o nome da universidade.';
    return undefined;
}

export function validatePassword(value: string): string | undefined {
    if (!value) return 'Informe a senha.';
    if (!passwordRules.length(value)) return 'A senha deve ter pelo menos 8 caracteres.';
    if (new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) {
        return 'A senha deve ter no máximo 72 caracteres.';
    }
    if (value.trim() !== value) return 'A senha não pode começar nem terminar com espaço.';
    if (!passwordRules.letter(value)) return 'A senha deve ter pelo menos uma letra.';
    if (!passwordRules.number(value)) return 'A senha deve ter pelo menos um número.';
    if (!evaluatePassword(value).meetsRules) {
        return 'A senha deve ter pelo menos um caractere especial, como ! @ # $ %.';
    }
    return undefined;
}

export function validateSignUp(values: SignUpValues): SignUpErrors {
    const errors: SignUpErrors = {
        name: validateName(values.name),
        phone: validatePhone(values.phone),
        cpf: validateCpf(values.cpf),
        universityOption: values.universityOption ? undefined : 'Selecione a universidade.',
        customUniversity: validateCustomUniversity(values),
        email: validateEmail(values.email),
        password: validatePassword(values.password),
        confirmPassword: !values.confirmPassword
            ? 'Repita a senha.'
            : values.confirmPassword !== values.password
              ? 'As senhas não conferem.'
              : undefined,
    };

    return Object.fromEntries(
        Object.entries(errors).filter(([, message]) => message !== undefined)
    ) as SignUpErrors;
}

export interface SignUpServerErrors {
    fields: SignUpErrors;
    avatar?: string;
    general?: string;
}

const API_FIELD_TO_FORM: Record<string, SignUpField> = {
    name: 'name',
    email: 'email',
    phone: 'phone',
    cpf: 'cpf',
    password: 'password',
};

export function toRegisterInput(values: SignUpValues) {
    return {
        name: values.name.trim().replace(/\s+/g, ' '),
        email: normalizeEmail(values.email),
        phone: values.phone,
        cpf: phoneDigits(values.cpf),
        university: resolveUniversity(values),
        password: values.password,
    };
}

export function mapSignUpApiError(
    error: ApiError,
    values: Pick<SignUpValues, 'universityOption'>
): SignUpServerErrors {
    if (error.kind !== 'http' || (error.status !== undefined && error.status >= 500)) {
        return { fields: {}, general: getErrorMessage(error) };
    }

    if (error.status === 409) {
        const message = error.serverMessage ?? getErrorMessage(error);
        return { fields: { [/CPF/.test(message) ? 'cpf' : 'email']: message } };
    }

    if (error.status === 413) {
        return { fields: {}, avatar: error.serverMessage ?? getErrorMessage(error) };
    }

    const result: SignUpServerErrors = { fields: {} };
    const universityField: SignUpField =
        values.universityOption === OTHER_UNIVERSITY ? 'customUniversity' : 'universityOption';

    for (const { field, message } of error.fieldErrors) {
        if (field === 'avatar') {
            result.avatar ??= message;
        } else if (field === 'university') {
            result.fields[universityField] ??= message;
        } else if (API_FIELD_TO_FORM[field]) {
            result.fields[API_FIELD_TO_FORM[field]] ??= message;
        }
    }

    const mapped = Object.keys(result.fields).length > 0 || result.avatar !== undefined;
    if (!mapped) {
        result.general = getErrorMessage(error);
    }

    return result;
}
