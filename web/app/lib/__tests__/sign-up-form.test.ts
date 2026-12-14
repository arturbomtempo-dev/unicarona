import { describe, expect, it } from 'vitest';

import { ApiError } from '../api-client';
import { evaluatePassword } from '../password-strength';
import { phoneDigits } from '../phone';
import {
    emptySignUpValues,
    isAcademicEmail,
    mapSignUpApiError,
    resolveUniversity,
    toRegisterInput,
    validateCustomUniversity,
    validateEmail,
    validateName,
    validatePassword,
    validatePhone,
    validateSignUp,
    type SignUpValues,
} from '../sign-up-form';
import { OTHER_UNIVERSITY } from '../universities';

const valid: SignUpValues = {
    name: 'Bruno Andrade',
    phone: '(31) 99999-9999',
    cpf: '529.982.247-25',
    universityOption: 'PUC Minas Coração Eucarístico',
    customUniversity: '',
    email: 'bruno.andrade@pucminas.edu.br',
    password: 'Carona@2026',
    confirmPassword: 'Carona@2026',
};

describe('phoneDigits', () => {
    it('keeps only the digits of the masked phone', () => {
        expect(phoneDigits('(31) 99999-9999')).toBe('31999999999');
    });
});

describe('evaluatePassword', () => {
    it.each([
        ['', 0, ''],
        ['abc', 1, 'Fraca'],
        ['abcdefgh', 1, 'Fraca'],
        ['abcdefg1', 2, 'Média'],
        ['Carona2026', 2, 'Média'],
        ['Carona@2026', 3, 'Forte'],
    ])('rates %j as level %i (%s)', (password, level, label) => {
        expect(evaluatePassword(password)).toMatchObject({ level, label });
    });

    it('only calls a password strong when it meets every sign-up rule', () => {
        expect(evaluatePassword('Ab1!').meetsRules).toBe(false);
        expect(evaluatePassword('Carona@2026').meetsRules).toBe(true);
    });
});

describe('isAcademicEmail', () => {
    it.each([
        ['bruno@pucminas.edu.br', true],
        ['  Bruno@UFMG.EDU.BR ', true],
        ['bruno@pucminas.br', false],
        ['bruno@edu.br', false],
        ['bruno@ufmg.edu.br.evil.com', false],
        ['bruno', false],
    ])('%j → %s', (email, expected) => {
        expect(isAcademicEmail(email)).toBe(expected);
    });
});

describe('resolveUniversity', () => {
    it('uses the option from the list', () => {
        expect(resolveUniversity({ ...valid, customUniversity: 'Ignorada' })).toBe(
            'PUC Minas Coração Eucarístico'
        );
    });

    it('uses the typed name when the option is "other"', () => {
        expect(
            resolveUniversity({
                ...valid,
                universityOption: OTHER_UNIVERSITY,
                customUniversity: '  Faculdade   Pitágoras ',
            })
        ).toBe('Faculdade Pitágoras');
    });
});

describe('validateSignUp', () => {
    it('accepts a valid form', () => {
        expect(validateSignUp(valid)).toEqual({});
    });

    it('reports every empty field', () => {
        expect(Object.keys(validateSignUp(emptySignUpValues())).sort()).toEqual([
            'confirmPassword',
            'cpf',
            'email',
            'name',
            'password',
            'phone',
            'universityOption',
        ]);
    });

    it('uses the same messages as the API', () => {
        expect(
            validateSignUp({
                ...valid,
                name: 'Bruno',
                phone: '(31) 3333-4444',
                cpf: '111.111.111-11',
                email: 'bruno@pucminas.br',
                password: 'Carona2026',
                confirmPassword: 'Carona2026',
            })
        ).toEqual({
            name: 'Informe nome e sobrenome.',
            phone: 'Informe um celular com DDD, como (31) 99999-9999.',
            cpf: 'CPF inválido.',
            email: 'E-mail institucional inválido.',
            password: 'A senha deve ter pelo menos um caractere especial, como ! @ # $ %.',
        });
    });

    it('asks for the same password in the confirmation', () => {
        expect(validateSignUp({ ...valid, confirmPassword: 'Carona@2027' })).toEqual({
            confirmPassword: 'As senhas não conferem.',
        });
    });

    it('asks for the university name only when the option is "other"', () => {
        expect(validateSignUp({ ...valid, universityOption: OTHER_UNIVERSITY })).toEqual({
            customUniversity: 'Informe o nome da sua universidade.',
        });
        expect(
            validateSignUp({
                ...valid,
                universityOption: OTHER_UNIVERSITY,
                customUniversity: 'Faculdade Pitágoras',
            })
        ).toEqual({});
    });
});

describe('validateName', () => {
    it.each([
        ['', 'Informe o nome completo.'],
        ['Ana', 'O nome completo deve ter pelo menos 5 caracteres.'],
        [`Ana ${'a'.repeat(120)}`, 'O nome completo deve ter no máximo 120 caracteres.'],
        ['Bruno Andrade 2', 'O nome deve conter apenas letras, espaços, apóstrofos e hífens.'],
        ['Brunoandrade', 'Informe nome e sobrenome.'],
        ['B Andrade', 'Informe nome e sobrenome.'],
        ['Bruno A', 'Informe nome e sobrenome.'],
    ])('%j → %s', (name, message) => {
        expect(validateName(name)).toBe(message);
    });

    it('accepts apostrophes, hyphens and repeated spaces', () => {
        expect(validateName("  Joana   D'Arc-Silva ")).toBeUndefined();
    });
});

describe('validatePhone', () => {
    it.each([
        ['', 'Informe o telefone.'],
        ['(31) 9999-999', 'Informe um celular com DDD, como (31) 99999-9999.'],
        ['(20) 99999-9999', 'DDD inválido.'],
        ['(31) 89999-9999', 'Informe um número de celular (começa com 9).'],
    ])('%j → %s', (phone, message) => {
        expect(validatePhone(phone)).toBe(message);
    });

    it('accepts a mobile number with a valid area code', () => {
        expect(validatePhone('(31) 99999-9999')).toBeUndefined();
    });
});

describe('validateEmail', () => {
    it.each([
        ['  ', 'Informe o e-mail acadêmico.'],
        ['bruno@', 'Informe um e-mail válido.'],
        ['bruno@gmail.com', 'E-mail institucional inválido.'],
    ])('%j → %s', (email, message) => {
        expect(validateEmail(email)).toBe(message);
    });
});

describe('validateCustomUniversity', () => {
    const other = (customUniversity: string) => ({
        universityOption: OTHER_UNIVERSITY,
        customUniversity,
    });

    it.each([
        ['', 'Informe o nome da sua universidade.'],
        ['A', 'A universidade deve ter pelo menos 2 caracteres.'],
        ['A'.repeat(121), 'A universidade deve ter no máximo 120 caracteres.'],
        ['123', 'Informe o nome da universidade.'],
    ])('%j → %s', (name, message) => {
        expect(validateCustomUniversity(other(name))).toBe(message);
    });

    it('ignores the typed name when a university of the list is chosen', () => {
        expect(
            validateCustomUniversity({ universityOption: 'UFMG', customUniversity: '' })
        ).toBeUndefined();
    });
});

describe('validatePassword', () => {
    it.each([
        ['', 'Informe a senha.'],
        ['Ab1!', 'A senha deve ter pelo menos 8 caracteres.'],
        [`Ab1!${'é'.repeat(35)}`, 'A senha deve ter no máximo 72 caracteres.'],
        [' Carona@2026', 'A senha não pode começar nem terminar com espaço.'],
        ['12345678!', 'A senha deve ter pelo menos uma letra.'],
        ['Carona@abc', 'A senha deve ter pelo menos um número.'],
    ])('%j → %s', (password, message) => {
        expect(validatePassword(password)).toBe(message);
    });
});

describe('toRegisterInput', () => {
    it('sends the cleaned name, the e-mail in lower case, the CPF digits and the university', () => {
        expect(
            toRegisterInput({
                ...valid,
                name: '  Bruno   Andrade ',
                email: ' Bruno.Andrade@PUCMinas.edu.br ',
                universityOption: OTHER_UNIVERSITY,
                customUniversity: ' Faculdade Pitágoras ',
            })
        ).toEqual({
            name: 'Bruno Andrade',
            email: 'bruno.andrade@pucminas.edu.br',
            phone: '(31) 99999-9999',
            cpf: '52998224725',
            university: 'Faculdade Pitágoras',
            password: 'Carona@2026',
        });
    });
});

describe('mapSignUpApiError', () => {
    const offline = new ApiError('network', 'offline');
    const fromList = { universityOption: 'UFMG' };

    it('shows a network failure or a server error as a general message', () => {
        expect(mapSignUpApiError(offline, fromList)).toEqual({
            fields: {},
            general:
                'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.',
        });
        expect(
            mapSignUpApiError(new ApiError('http', 'boom', { status: 500 }), fromList).general
        ).toBeDefined();
    });

    it('puts a duplicated CPF or e-mail on its field', () => {
        expect(
            mapSignUpApiError(
                new ApiError('http', 'conflict', {
                    status: 409,
                    serverMessage: 'Este CPF já está cadastrado.',
                }),
                fromList
            )
        ).toEqual({ fields: { cpf: 'Este CPF já está cadastrado.' } });
        expect(
            mapSignUpApiError(
                new ApiError('http', 'conflict', {
                    status: 409,
                    serverMessage: 'Este e-mail já está cadastrado.',
                }),
                fromList
            )
        ).toEqual({ fields: { email: 'Este e-mail já está cadastrado.' } });
    });

    it('puts a conflict without a message on the e-mail', () => {
        expect(
            mapSignUpApiError(new ApiError('http', 'conflict', { status: 409 }), fromList).fields
                .email
        ).toBeDefined();
    });

    it('puts a photo that is too large on the photo', () => {
        expect(
            mapSignUpApiError(
                new ApiError('http', 'too large', {
                    status: 413,
                    serverMessage: 'A foto deve ter no máximo 5 MB.',
                }),
                fromList
            )
        ).toEqual({ fields: {}, avatar: 'A foto deve ter no máximo 5 MB.' });
        expect(
            mapSignUpApiError(new ApiError('http', 'too large', { status: 413 }), fromList).avatar
        ).toBeDefined();
    });

    it('takes the first message of each field and maps the university to the visible field', () => {
        const error = new ApiError('http', 'invalid', {
            status: 400,
            fieldErrors: [
                { field: 'name', message: 'Nome inválido.' },
                { field: 'name', message: 'Ignorada.' },
                { field: 'avatar', message: 'Foto inválida.' },
                { field: 'avatar', message: 'Ignorada.' },
                { field: 'university', message: 'Universidade inválida.' },
                { field: 'unknown', message: 'Ignorada.' },
            ],
        });

        expect(mapSignUpApiError(error, fromList)).toEqual({
            fields: { name: 'Nome inválido.', universityOption: 'Universidade inválida.' },
            avatar: 'Foto inválida.',
        });
        expect(
            mapSignUpApiError(error, { universityOption: OTHER_UNIVERSITY }).fields.customUniversity
        ).toBe('Universidade inválida.');
    });

    it('falls back to a general message when no field could be matched', () => {
        const result = mapSignUpApiError(
            new ApiError('http', 'invalid', {
                status: 400,
                serverMessage: 'Dados inválidos.',
                fieldErrors: [{ field: 'unknown', message: 'Ignorada.' }],
            }),
            fromList
        );

        expect(result.fields).toEqual({});
        expect(result.general).toBe('Dados inválidos.');
    });
});
