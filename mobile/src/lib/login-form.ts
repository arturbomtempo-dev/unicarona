import { getErrorMessage, type ApiError } from './api-client';
import type { LoginInput } from './auth-api';

export interface LoginValues {
    email: string;
    password: string;
}

export type LoginField = keyof LoginValues;
export type LoginErrors = Partial<Record<LoginField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const emptyLoginValues = (): LoginValues => ({ email: '', password: '' });

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function validateLogin(values: LoginValues): LoginErrors {
    const errors: LoginErrors = {};
    const email = normalizeEmail(values.email);

    if (!email) errors.email = 'Informe o e-mail acadêmico.';
    else if (!EMAIL_PATTERN.test(email)) errors.email = 'Informe um e-mail válido.';

    if (!values.password) errors.password = 'Informe a senha.';

    return errors;
}

export function isLoginFilled(values: LoginValues): boolean {
    return values.email.trim() !== '' && values.password !== '';
}

export function toLoginInput(values: LoginValues): LoginInput {
    return { email: normalizeEmail(values.email), password: values.password };
}

export interface LoginErrorNotice {
    title: string;
    description: string;
}

export interface LoginServerErrors {
    fields: LoginErrors;
    notice?: LoginErrorNotice;
}

export function mapLoginApiError(error: ApiError): LoginServerErrors {
    if (error.status === 400 && error.fieldErrors.length > 0) {
        const fields: LoginErrors = {};
        for (const { field, message } of error.fieldErrors) {
            if (field === 'email' || field === 'password') fields[field] ??= message;
        }
        if (Object.keys(fields).length > 0) return { fields };
    }

    if (error.status === 401) {
        return {
            fields: {},
            notice: {
                title: 'E-mail ou senha incorretos.',
                description: 'Confira os dados e tente novamente.',
            },
        };
    }

    return {
        fields: {},
        notice: { title: 'Não foi possível entrar.', description: getErrorMessage(error) },
    };
}
