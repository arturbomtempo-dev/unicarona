import { describe, expect, it } from 'vitest';

import { ApiError } from '../api-client';
import {
    emptyPasswordValues,
    mapPasswordApiError,
    toChangePasswordInput,
    validatePasswordChange,
} from '../password-form';

const valid = {
    currentPassword: 'Carona@2026',
    password: 'NovaSenha#2026',
    confirmPassword: 'NovaSenha#2026',
};

describe('validatePasswordChange', () => {
    it('accepts a valid change', () => {
        expect(validatePasswordChange(valid)).toEqual({});
    });

    it('asks for the three fields', () => {
        expect(validatePasswordChange(emptyPasswordValues())).toEqual({
            currentPassword: 'Informe a senha atual.',
            password: 'Informe a nova senha.',
            confirmPassword: 'Repita a nova senha.',
        });
    });

    it('applies the sign-up rules to the new password', () => {
        expect(
            validatePasswordChange({ ...valid, password: 'curta', confirmPassword: 'curta' })
        ).toEqual({ password: 'A senha deve ter pelo menos 8 caracteres.' });
    });

    it('requires a new password different from the current one', () => {
        expect(
            validatePasswordChange({
                ...valid,
                password: valid.currentPassword,
                confirmPassword: valid.currentPassword,
            })
        ).toEqual({ password: 'A nova senha deve ser diferente da atual.' });
    });

    it('requires the confirmation to match', () => {
        expect(validatePasswordChange({ ...valid, confirmPassword: 'NovaSenha#2027' })).toEqual({
            confirmPassword: 'As senhas não conferem.',
        });
    });

    it('sends only the current and the new password', () => {
        expect(toChangePasswordInput(valid)).toEqual({
            currentPassword: 'Carona@2026',
            password: 'NovaSenha#2026',
        });
    });
});

describe('mapPasswordApiError', () => {
    it('shows a wrong current password on its field', () => {
        const error = new ApiError('http', 'x', {
            status: 400,
            fieldErrors: [{ field: 'currentPassword', message: 'Senha atual incorreta.' }],
        });

        expect(mapPasswordApiError(error)).toEqual({
            fields: { currentPassword: 'Senha atual incorreta.' },
        });
    });

    it('explains other failures in general', () => {
        expect(mapPasswordApiError(new ApiError('network', 'x')).general).toMatch(/conexão/);
    });
});

describe('mapPasswordApiError field order', () => {
    it('keeps the first message of each field and ignores the others', () => {
        const error = new ApiError('http', 'invalid', {
            status: 400,
            fieldErrors: [
                { field: 'password', message: 'Senha fraca.' },
                { field: 'password', message: 'Ignorada.' },
                { field: 'confirmPassword', message: 'Ignorada.' },
            ],
        });

        expect(mapPasswordApiError(error).fields).toEqual({ password: 'Senha fraca.' });
    });
});
