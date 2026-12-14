import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../api-client';
import { getCurrentUser, login, logout } from '../auth-api';
import { mapLoginApiError, toLoginInput, validateLogin } from '../login-form';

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

describe('login', () => {
    it('posts the credentials without trying to renew a session', async () => {
        const post = vi.fn().mockResolvedValue({ user: {}, accessTokenExpiresAt: '' });
        const api = { post } as unknown as Parameters<typeof login>[0];

        await login(api, { email: 'a@b.edu.br', password: 'x' });

        expect(post).toHaveBeenCalledWith(
            '/auth/login',
            { email: 'a@b.edu.br', password: 'x' },
            { skipSessionRefresh: true }
        );
    });

    it('ends the session in the API without trying to renew it first', async () => {
        const post = vi.fn().mockResolvedValue(undefined);
        const api = { post } as unknown as Parameters<typeof logout>[0];

        await expect(logout(api)).resolves.toBeUndefined();

        expect(post).toHaveBeenCalledWith('/auth/logout', undefined, {
            skipSessionRefresh: true,
        });
    });

    it('reads the signed-in user', async () => {
        const user = { id: 'u1', name: 'Bruno Andrade' };
        const get = vi.fn().mockResolvedValue(user);
        const api = { get } as unknown as Parameters<typeof getCurrentUser>[0];

        await expect(getCurrentUser(api)).resolves.toBe(user);
        expect(get).toHaveBeenCalledWith('/users/me');
    });
});
