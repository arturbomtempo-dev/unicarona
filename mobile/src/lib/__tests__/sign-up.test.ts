import { ApiError } from '../api-client';
import { toAvatarImage } from '../avatar-image';
import { evaluatePassword } from '../password-strength';
import { maskPhone, phoneDigits } from '../phone';
import {
    emptySignUpValues,
    isAcademicEmail,
    mapSignUpApiError,
    resolveUniversity,
    toRegisterInput,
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

describe('maskPhone', () => {
    it.each([
        ['', ''],
        ['3', '(3'],
        ['31', '(31'],
        ['319', '(31) 9'],
        ['3199999', '(31) 99999'],
        ['31999999999', '(31) 99999-9999'],
        ['(31) 99999-99999', '(31) 99999-9999'],
        ['+55 31 99999-9999', '(55) 31999-9999'],
    ])('%j → %j', (value, expected) => {
        expect(maskPhone(value)).toBe(expected);
    });

    it('lets the person erase a digit next to a separator', () => {
        expect(maskPhone('(31) 99999-')).toBe('(31) 99999');
    });

    it('keeps only the digits for the API', () => {
        expect(phoneDigits('(31) 99999-9999')).toBe('31999999999');
    });
});

describe('evaluatePassword', () => {
    it.each([
        ['', 0, ''],
        ['abc', 1, 'Fraca'],
        ['abcdefg1', 2, 'Média'],
        ['Carona@2026', 3, 'Forte'],
    ])('rates %j as level %i (%s)', (password, level, label) => {
        expect(evaluatePassword(password)).toMatchObject({ level, label });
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

    it('uses the same messages as the web and the API', () => {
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

    it('asks for the university name only when the option is "other"', () => {
        expect(validateSignUp({ ...valid, universityOption: OTHER_UNIVERSITY })).toEqual({
            customUniversity: 'Informe o nome da sua universidade.',
        });
        expect(
            resolveUniversity({
                universityOption: OTHER_UNIVERSITY,
                customUniversity: '  Faculdade   Pitágoras ',
            })
        ).toBe('Faculdade Pitágoras');
    });

    it('asks for the same password in the confirmation', () => {
        expect(validateSignUp({ ...valid, confirmPassword: 'Carona@2027' })).toEqual({
            confirmPassword: 'As senhas não conferem.',
        });
    });

    it('recognizes only academic e-mails', () => {
        expect(isAcademicEmail('bruno@pucminas.edu.br')).toBe(true);
        expect(isAcademicEmail('bruno@pucminas.br')).toBe(false);
    });

    it('normalizes the data sent to the API', () => {
        expect(toRegisterInput({ ...valid, email: ' Bruno@PUCMinas.edu.br ' })).toMatchObject({
            email: 'bruno@pucminas.edu.br',
            university: 'PUC Minas Coração Eucarístico',
        });
    });

    it.each([
        ['Ana', 'O nome completo deve ter pelo menos 5 caracteres.'],
        [`Bruno ${'A'.repeat(116)}`, 'O nome completo deve ter no máximo 120 caracteres.'],
        ['Bruno Andrade 2', 'O nome deve conter apenas letras, espaços, apóstrofos e hífens.'],
        ['Bruno @ndrade', 'O nome deve conter apenas letras, espaços, apóstrofos e hífens.'],
        ['B Andrade', 'Informe nome e sobrenome.'],
        ['Bruno A', 'Informe nome e sobrenome.'],
    ])('refuses the name %j', (name, message) => {
        expect(validateSignUp({ ...valid, name }).name).toBe(message);
    });

    it.each([
        "Ana D'Ávila",
        'Ana Clara Souza-Lima',
        'João   da   Silva',
        'Maria Júlia Ç. Araújo',
        `Bruno ${'A'.repeat(114)}`,
    ])('accepts the name %j', (name) => {
        expect(validateSignUp({ ...valid, name }).name).toBeUndefined();
    });

    it.each([
        ['(20) 99999-9999', 'DDD inválido.'],
        ['(31) 89999-9999', 'Informe um número de celular (começa com 9).'],
    ])('refuses the phone %s', (phone, message) => {
        expect(validateSignUp({ ...valid, phone }).phone).toBe(message);
    });

    it.each([['bruno.pucminas.edu.br'], ['bruno andrade@pucminas.edu.br'], ['bruno@pucminas']])(
        'refuses %j as an e-mail address',
        (email) => {
            expect(validateSignUp({ ...valid, email }).email).toBe('Informe um e-mail válido.');
        }
    );

    it.each([['aluno@.edu.br'], ['aluno@edu.br']])(
        'refuses %j, which has no institution before .edu.br',
        (email) => {
            expect(validateSignUp({ ...valid, email }).email).toBeDefined();
        }
    );

    it('accepts an institutional e-mail with a subdomain', () => {
        expect(isAcademicEmail(' Aluno@Aluno.IFMG.edu.br ')).toBe(true);
    });

    it.each([
        ['I', 'A universidade deve ter pelo menos 2 caracteres.'],
        ['U'.repeat(121), 'A universidade deve ter no máximo 120 caracteres.'],
        ['123', 'Informe o nome da universidade.'],
    ])('refuses the typed university %j', (customUniversity, message) => {
        expect(
            validateSignUp({ ...valid, universityOption: OTHER_UNIVERSITY, customUniversity })
                .customUniversity
        ).toBe(message);
    });

    it('ignores the typed university when a university of the list is chosen', () => {
        expect(validateSignUp({ ...valid, customUniversity: '1' })).toEqual({});
    });

    it.each([
        ['Caron@2', 'A senha deve ter pelo menos 8 caracteres.'],
        [`Carona@1${'a'.repeat(65)}`, 'A senha deve ter no máximo 72 caracteres.'],
        [`Carona@1${'ç'.repeat(33)}`, 'A senha deve ter no máximo 72 caracteres.'],
        [' Carona@2026', 'A senha não pode começar nem terminar com espaço.'],
        ['Carona@2026 ', 'A senha não pode começar nem terminar com espaço.'],
        ['12345678@!', 'A senha deve ter pelo menos uma letra.'],
        ['Carona@Uni', 'A senha deve ter pelo menos um número.'],
    ])('refuses the password %j', (password, message) => {
        expect(validateSignUp({ ...valid, password, confirmPassword: password }).password).toBe(
            message
        );
    });

    it('counts the 72 limit in bytes, as bcrypt does in the API', () => {
        const atLimit = `Carona@1${'a'.repeat(64)}`;

        expect(new TextEncoder().encode(atLimit)).toHaveLength(72);
        expect(
            validateSignUp({ ...valid, password: atLimit, confirmPassword: atLimit }).password
        ).toBeUndefined();
    });
});

describe('mapSignUpApiError', () => {
    it('shows a repeated e-mail on the e-mail field', () => {
        const error = new ApiError('http', 'x', {
            status: 409,
            serverMessage: 'Já existe uma conta com este e-mail.',
        });

        expect(mapSignUpApiError(error, valid)).toEqual({
            fields: { email: 'Já existe uma conta com este e-mail.' },
        });
    });

    it('shows a repeated CPF on the CPF field', () => {
        const error = new ApiError('http', 'x', {
            status: 409,
            serverMessage: 'Já existe uma conta com este CPF.',
        });

        expect(mapSignUpApiError(error, valid)).toEqual({
            fields: { cpf: 'Já existe uma conta com este CPF.' },
        });
    });

    it('sends the CPF as digits only', () => {
        expect(toRegisterInput(valid).cpf).toBe('52998224725');
    });

    it('shows a large photo on the photo', () => {
        const error = new ApiError('http', 'x', {
            status: 413,
            serverMessage: 'A foto de perfil deve ter no máximo 5 MB.',
        });

        expect(mapSignUpApiError(error, valid).avatar).toMatch(/5 MB/);
    });

    it('explains a network failure in general', () => {
        expect(mapSignUpApiError(new ApiError('network', 'x'), valid).general).toMatch(/conexão/);
    });

    it('explains a server failure in general, even when it lists fields', () => {
        const error = new ApiError('http', 'x', {
            status: 503,
            fieldErrors: [{ field: 'email', message: 'Indisponível.' }],
        });

        expect(mapSignUpApiError(error, valid)).toEqual({
            fields: {},
            general: 'O servidor está com problemas. Tente novamente em instantes.',
        });
    });

    it('still marks the e-mail when a conflict comes without the server message', () => {
        const error = new ApiError('http', 'x', { status: 409 });

        expect(mapSignUpApiError(error, valid)).toEqual({
            fields: { email: 'Não foi possível concluir a operação.' },
        });
    });

    it('still marks the photo when a large photo comes without the server message', () => {
        const error = new ApiError('http', 'x', { status: 413 });

        expect(mapSignUpApiError(error, valid)).toEqual({
            fields: {},
            avatar: 'Não foi possível concluir a operação.',
        });
    });

    it('puts each field error of the API on its field, keeping the first message of each', () => {
        const error = new ApiError('http', 'x', {
            status: 400,
            fieldErrors: [
                { field: 'name', message: 'Informe nome e sobrenome.' },
                { field: 'name', message: 'Nome curto.' },
                { field: 'phone', message: 'DDD inválido.' },
                { field: 'password', message: 'Senha fraca.' },
                { field: 'avatar', message: 'Envie JPG, PNG ou WebP.' },
                { field: 'avatar', message: 'Outra mensagem.' },
                { field: 'status', message: 'Campo desconhecido.' },
            ],
        });

        expect(mapSignUpApiError(error, valid)).toEqual({
            fields: {
                name: 'Informe nome e sobrenome.',
                phone: 'DDD inválido.',
                password: 'Senha fraca.',
            },
            avatar: 'Envie JPG, PNG ou WebP.',
        });
    });

    it.each([
        ['a university of the list', valid.universityOption, 'universityOption'],
        ['a typed university', OTHER_UNIVERSITY, 'customUniversity'],
    ])('puts the university error on the field of %s', (_, universityOption, field) => {
        const error = new ApiError('http', 'x', {
            status: 400,
            fieldErrors: [{ field: 'university', message: 'Universidade inválida.' }],
        });

        expect(mapSignUpApiError(error, { universityOption }).fields).toEqual({
            [field]: 'Universidade inválida.',
        });
    });

    it('explains in general a refusal that names no field of the form', () => {
        const error = new ApiError('http', 'x', {
            status: 400,
            serverMessage: 'Cadastro temporariamente bloqueado.',
            fieldErrors: [{ field: 'status', message: 'Campo desconhecido.' }],
        });

        expect(mapSignUpApiError(error, valid)).toEqual({
            fields: {},
            general: 'Cadastro temporariamente bloqueado.',
        });
    });
});

describe('toAvatarImage', () => {
    it('accepts a JPG from the gallery', () => {
        expect(
            toAvatarImage({ uri: 'file:///a.jpg', mimeType: 'image/jpeg', fileSize: 1000 })
        ).toEqual({
            ok: true,
            image: { uri: 'file:///a.jpg', mimeType: 'image/jpeg', fileName: 'avatar.jpg' },
        });
    });

    it('works out the type from the extension when the picker does not say it', () => {
        expect(toAvatarImage({ uri: 'file:///foto.PNG' })).toMatchObject({
            ok: true,
            image: { mimeType: 'image/png' },
        });
    });

    it('rejects other formats and photos above 5 MB', () => {
        expect(toAvatarImage({ uri: 'file:///a.gif', mimeType: 'image/gif' })).toEqual({
            ok: false,
            message: 'Envie uma imagem JPG, PNG ou WebP.',
        });
        expect(
            toAvatarImage({ uri: 'file:///a.jpg', mimeType: 'image/jpeg', fileSize: 6_000_000 })
        ).toEqual({ ok: false, message: 'A foto de perfil deve ter no máximo 5 MB.' });
    });
});
