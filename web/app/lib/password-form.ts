import { getErrorMessage, type ApiError } from './api-client';
import { validatePassword } from './sign-up-form';
import type { ChangePasswordInput } from './users-api';

export interface PasswordValues {
    currentPassword: string;
    password: string;
    confirmPassword: string;
}

export type PasswordField = keyof PasswordValues;
export type PasswordErrors = Partial<Record<PasswordField, string>>;

export const emptyPasswordValues = (): PasswordValues => ({
    currentPassword: '',
    password: '',
    confirmPassword: '',
});

export function validatePasswordChange(values: PasswordValues): PasswordErrors {
    const errors: PasswordErrors = {
        currentPassword: values.currentPassword ? undefined : 'Informe a senha atual.',
        password: !values.password
            ? 'Informe a nova senha.'
            : (validatePassword(values.password) ??
              (values.currentPassword && values.password === values.currentPassword
                  ? 'A nova senha deve ser diferente da atual.'
                  : undefined)),
        confirmPassword: !values.confirmPassword
            ? 'Repita a nova senha.'
            : values.confirmPassword !== values.password
              ? 'As senhas não conferem.'
              : undefined,
    };

    return Object.fromEntries(
        Object.entries(errors).filter(([, message]) => message !== undefined)
    ) as PasswordErrors;
}

export function toChangePasswordInput(values: PasswordValues): ChangePasswordInput {
    return { currentPassword: values.currentPassword, password: values.password };
}

export interface PasswordServerErrors {
    fields: PasswordErrors;
    general?: string;
}

export function mapPasswordApiError(error: ApiError): PasswordServerErrors {
    const fields: PasswordErrors = {};
    for (const { field, message } of error.fieldErrors) {
        if (field === 'currentPassword' || field === 'password') fields[field] ??= message;
    }

    return Object.keys(fields).length > 0
        ? { fields }
        : { fields, general: getErrorMessage(error) };
}
