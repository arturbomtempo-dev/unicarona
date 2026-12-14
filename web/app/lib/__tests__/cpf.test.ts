import { describe, expect, it } from 'vitest';

import { formatCpf, isValidCpf, validateCpf } from '../cpf';
import { mapSignUpApiError } from '../sign-up-form';
import { ApiError } from '../api-client';

describe('cpf', () => {
    it.each(['529.982.247-25', '52998224725', '390.533.447-05'])('accepts %s', (cpf) => {
        expect(isValidCpf(cpf)).toBe(true);
        expect(validateCpf(cpf)).toBeUndefined();
    });

    it.each(['111.111.111-11', '529.982.247-24', '5299822472', '12345678900'])(
        'rejects %s',
        (cpf) => {
            expect(isValidCpf(cpf)).toBe(false);
            expect(validateCpf(cpf)).toBe('CPF inválido.');
        }
    );

    it('asks for the CPF when empty', () => {
        expect(validateCpf('')).toBe('Informe o CPF.');
    });

    it('formats a saved CPF and leaves partial values as digits', () => {
        expect(formatCpf('52998224725')).toBe('529.982.247-25');
        expect(formatCpf('5299')).toBe('5299');
    });

    it('shows a repeated CPF on the CPF field, not on the e-mail field', () => {
        const error = new ApiError('http', 'x', {
            status: 409,
            serverMessage: 'Já existe uma conta com este CPF.',
        });

        expect(mapSignUpApiError(error, { universityOption: 'UniBH' })).toEqual({
            fields: { cpf: 'Já existe uma conta com este CPF.' },
        });
    });
});
