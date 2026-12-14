import { ApiError } from '../api-client';
import { isLoginFilled, mapLoginApiError, toLoginInput, validateLogin } from '../login-form';

describe('validateLogin', () => {
    it('accepts a filled form', () => {
        expect(validateLogin({ email: 'bruno@pucminas.edu.br', password: 'x' })).toEqual({});
    });

    it('asks for both fields', () => {
        expect(validateLogin({ email: ' ', password: '' })).toEqual({
            email: 'Informe o e-mail acadêmico.',
            password: 'Informe a senha.',
        });
    });

    it('does not reveal the academic domain rule on login', () => {
        expect(validateLogin({ email: 'bruno@gmail.com', password: 'x' })).toEqual({});
        expect(validateLogin({ email: 'bruno', password: 'x' })).toEqual({
            email: 'Informe um e-mail válido.',
        });
    });
});

describe('isLoginFilled', () => {
    it('is true only when both fields have something typed', () => {
        expect(isLoginFilled({ email: 'a', password: 'b' })).toBe(true);
        expect(isLoginFilled({ email: '  ', password: 'b' })).toBe(false);
        expect(isLoginFilled({ email: 'a', password: '' })).toBe(false);
    });
});

describe('toLoginInput', () => {
    it('normalizes the e-mail and keeps the password untouched', () => {
        expect(toLoginInput({ email: '  Bruno@PUCMinas.edu.br ', password: ' a b ' })).toEqual({
            email: 'bruno@pucminas.edu.br',
            password: ' a b ',
        });
    });
});

describe('mapLoginApiError', () => {
    it('warns about wrong credentials without pointing to a field', () => {
        const error = new ApiError('http', 'x', {
            status: 401,
            serverMessage: 'E-mail ou senha incorretos.',
        });

        expect(mapLoginApiError(error)).toEqual({
            fields: {},
            notice: {
                title: 'E-mail ou senha incorretos.',
                description: 'Confira os dados e tente novamente.',
            },
        });
    });

    it('shows the rate limit message from the API', () => {
        const error = new ApiError('http', 'x', {
            status: 429,
            serverMessage: 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.',
        });

        expect(mapLoginApiError(error).notice?.description).toMatch(/Muitas tentativas/);
    });

    it('takes field errors to the fields', () => {
        const error = new ApiError('http', 'x', {
            status: 400,
            fieldErrors: [{ field: 'password', message: 'Informe a senha.' }],
        });

        expect(mapLoginApiError(error)).toEqual({ fields: { password: 'Informe a senha.' } });
    });

    it('explains a network failure', () => {
        expect(mapLoginApiError(new ApiError('network', 'x')).notice).toMatchObject({
            title: 'Não foi possível entrar.',
            description: expect.stringMatching(/conexão/),
        });
    });
});
