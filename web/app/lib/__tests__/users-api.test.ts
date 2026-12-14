import { describe, expect, it, vi } from 'vitest';

import { ApiError, type ApiClient } from '../api-client';
import { mapSignUpApiError, toRegisterInput, type SignUpValues } from '../sign-up-form';
import { OTHER_UNIVERSITY } from '../universities';
import {
    changePassword,
    deleteAccount,
    registerUser,
    setOffersRides,
    updateProfile,
} from '../users-api';

const values: SignUpValues = {
    name: '  Bruno   Andrade ',
    phone: '(31) 99999-9999',
    cpf: '529.982.247-25',
    universityOption: 'UniBH',
    customUniversity: '',
    email: ' Bruno.Andrade@PUCMINAS.edu.br ',
    password: 'Carona@2026',
    confirmPassword: 'Carona@2026',
};

describe('registerUser', () => {
    it('sends the form and the photo as multipart to POST /users', async () => {
        const post = vi.fn().mockResolvedValue({ id: '1' });
        const api = { post } as unknown as ApiClient;
        const avatar = new File(['x'], 'eu.png', { type: 'image/png' });

        await registerUser(api, { ...toRegisterInput(values), avatar });

        const [path, form] = post.mock.calls[0]!;
        expect(path).toBe('/users');
        expect(Object.fromEntries((form as FormData).entries())).toEqual({
            name: 'Bruno Andrade',
            email: 'bruno.andrade@pucminas.edu.br',
            phone: '(31) 99999-9999',
            cpf: '52998224725',
            university: 'UniBH',
            password: 'Carona@2026',
            avatar: expect.any(File),
        });
    });

    it('leaves the photo out when there is none', async () => {
        const post = vi.fn().mockResolvedValue({ id: '1' });

        await registerUser({ post } as unknown as ApiClient, toRegisterInput(values));

        expect((post.mock.calls[0]![1] as FormData).has('avatar')).toBe(false);
    });
});

describe('toRegisterInput', () => {
    it('sends the typed university when the option is "other"', () => {
        expect(
            toRegisterInput({
                ...values,
                universityOption: OTHER_UNIVERSITY,
                customUniversity: ' Faculdade Pitágoras ',
            }).university
        ).toBe('Faculdade Pitágoras');
    });
});

describe('mapSignUpApiError', () => {
    it('puts each API field error on its form field', () => {
        const error = new ApiError('http', 'x', {
            status: 400,
            fieldErrors: [
                { field: 'email', message: 'E-mail institucional inválido.' },
                { field: 'university', message: 'Informe a universidade.' },
                { field: 'avatar', message: 'Envie uma imagem JPG, PNG ou WebP válida.' },
            ],
        });

        expect(mapSignUpApiError(error, values)).toEqual({
            fields: {
                email: 'E-mail institucional inválido.',
                universityOption: 'Informe a universidade.',
            },
            avatar: 'Envie uma imagem JPG, PNG ou WebP válida.',
        });
    });

    it('sends the university error to the typed field when the option is "other"', () => {
        const error = new ApiError('http', 'x', {
            status: 400,
            fieldErrors: [{ field: 'university', message: 'Informe a universidade.' }],
        });

        expect(
            mapSignUpApiError(error, { ...values, universityOption: OTHER_UNIVERSITY }).fields
        ).toEqual({ customUniversity: 'Informe a universidade.' });
    });

    it('shows the e-mail conflict (409) on the e-mail field', () => {
        const error = new ApiError('http', 'x', {
            status: 409,
            serverMessage: 'Já existe uma conta com este e-mail.',
        });

        expect(mapSignUpApiError(error, values)).toEqual({
            fields: { email: 'Já existe uma conta com este e-mail.' },
        });
    });

    it('shows a photo that is too large (413) on the photo', () => {
        const error = new ApiError('http', 'x', {
            status: 413,
            serverMessage: 'A foto de perfil deve ter no máximo 5 MB.',
        });

        expect(mapSignUpApiError(error, values).avatar).toBe(
            'A foto de perfil deve ter no máximo 5 MB.'
        );
    });

    it('falls back to a general message for network and server errors', () => {
        expect(mapSignUpApiError(new ApiError('network', 'x'), values).general).toMatch(/conexão/);
        expect(
            mapSignUpApiError(new ApiError('http', 'x', { status: 500 }), values).general
        ).toMatch(/problemas/);
    });
});

describe('account requests', () => {
    function apiMock() {
        return {
            patch: vi.fn().mockResolvedValue({ id: 'u1' }),
            delete: vi.fn().mockResolvedValue(undefined),
        };
    }

    const asClient = (api: ReturnType<typeof apiMock>) => api as unknown as ApiClient;

    it('sends only the changed fields as JSON when there is no new photo', async () => {
        const api = apiMock();

        await updateProfile(asClient(api), 'u1', { name: 'Bruno A.', removeAvatar: true });

        expect(api.patch).toHaveBeenCalledWith('/users/u1', {
            name: 'Bruno A.',
            removeAvatar: true,
        });
    });

    it('switches to multipart with a new photo and leaves out the unchanged fields', async () => {
        const api = apiMock();
        const photo = new File(['photo'], 'eu.jpg', { type: 'image/jpeg' });

        await updateProfile(asClient(api), 'u1', {
            name: 'Bruno A.',
            email: undefined,
            avatar: photo,
        });

        const [path, form] = api.patch.mock.calls[0]!;
        expect(path).toBe('/users/u1');
        expect([...(form as FormData).keys()]).toEqual(['name', 'avatar']);
        expect((form as FormData).get('avatar')).toBeInstanceOf(File);
    });

    it('sends the current and the new password to the account', async () => {
        const api = apiMock();

        await changePassword(asClient(api), 'u1', {
            currentPassword: 'Carona@2026',
            password: 'NovaSenha#2027',
        });

        expect(api.patch).toHaveBeenCalledWith('/users/u1', {
            currentPassword: 'Carona@2026',
            password: 'NovaSenha#2027',
        });
    });

    it.each([true, false])('saves offersRides=%s in the account', async (offersRides) => {
        const api = apiMock();

        await setOffersRides(asClient(api), 'u1', offersRides);

        expect(api.patch).toHaveBeenCalledWith('/users/u1', { offersRides });
    });

    it('deletes the account and passes on a failure', async () => {
        const api = apiMock();
        await expect(deleteAccount(asClient(api), 'u1')).resolves.toBeUndefined();
        expect(api.delete).toHaveBeenCalledWith('/users/u1');

        const offline = new ApiError('network', 'offline');
        api.delete.mockRejectedValue(offline);
        await expect(deleteAccount(asClient(api), 'u1')).rejects.toBe(offline);
    });
});
