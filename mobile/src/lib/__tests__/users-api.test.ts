import { ApiError, type ApiClient } from '../api-client';
import {
    changePassword,
    deleteAccount,
    registerUser,
    setOffersRides,
    updateProfile,
    type User,
} from '../users-api';

jest.mock('expo-file-system', () => ({
    File: jest.fn((uri: string) => new Blob([uri], { type: 'image/jpeg' })),
}));

const user: User = {
    id: 'u1',
    name: 'Bruno Andrade',
    email: 'bruno.andrade@pucminas.edu.br',
    phone: '31999999999',
    cpf: '52998224725',
    university: 'PUC Minas',
    avatarUrl: null,
    status: 'active',
    offersRides: false,
    createdAt: '2026-09-01T12:00:00.000Z',
};

const photo = {
    uri: 'file:///data/user/0/unicarona/cache/avatar.jpg',
    mimeType: 'image/jpeg',
    fileName: 'avatar.jpg',
};

function apiMock() {
    return {
        post: jest.fn().mockResolvedValue(user),
        patch: jest.fn().mockResolvedValue(user),
        delete: jest.fn().mockResolvedValue(undefined),
    };
}

const asClient = (api: ReturnType<typeof apiMock>) => api as unknown as ApiClient;

const sentForm = (mock: jest.Mock) => mock.mock.calls[0][1] as FormData;

const fileUri = async (form: FormData, field: string) => (form.get(field) as Blob).text();

describe('registerUser', () => {
    const input = {
        name: 'Bruno Andrade',
        email: 'bruno.andrade@pucminas.edu.br',
        phone: '31999999999',
        cpf: '52998224725',
        university: 'PUC Minas',
        password: 'Carona@2026',
    };

    it('sends the sign-up as multipart without a session, with the photo file', async () => {
        const api = apiMock();

        await expect(registerUser(asClient(api), { ...input, avatar: photo })).resolves.toBe(user);

        const [path, form, options] = api.post.mock.calls[0];
        expect(path).toBe('/users');
        expect(options).toEqual({ anonymous: true });
        expect(
            Object.fromEntries(
                [...(form as FormData).entries()].filter(([key]) => key !== 'avatar')
            )
        ).toEqual(input);
        await expect(fileUri(form as FormData, 'avatar')).resolves.toBe(photo.uri);
    });

    it('leaves the photo out when the person did not pick one', async () => {
        const api = apiMock();

        await registerUser(asClient(api), { ...input, avatar: null });

        expect(sentForm(api.post).has('avatar')).toBe(false);
    });

    it('passes the API refusal on to the form, such as a repeated e-mail', async () => {
        const api = apiMock();
        const conflict = new ApiError('http', 'Já existe uma conta com este e-mail.', {
            status: 409,
        });
        api.post.mockRejectedValue(conflict);

        await expect(registerUser(asClient(api), input)).rejects.toBe(conflict);
    });
});

describe('updateProfile', () => {
    it('sends only the changed fields as JSON when there is no new photo', async () => {
        const api = apiMock();

        await updateProfile(asClient(api), 'u1', { name: 'Bruno A.', phone: '31988887777' });

        expect(api.patch).toHaveBeenCalledWith('/users/u1', {
            name: 'Bruno A.',
            phone: '31988887777',
        });
    });

    it('asks to remove the photo as JSON', async () => {
        const api = apiMock();

        await updateProfile(asClient(api), 'u1', { removeAvatar: true, avatar: null });

        expect(api.patch).toHaveBeenCalledWith('/users/u1', { removeAvatar: true });
    });

    it('switches to multipart with a new photo and skips the fields that did not change', async () => {
        const api = apiMock();

        await updateProfile(asClient(api), 'u1', {
            name: 'Bruno A.',
            email: undefined,
            cpf: '39053344705',
            avatar: photo,
        });

        const [path, form] = api.patch.mock.calls[0];
        expect(path).toBe('/users/u1');
        const entries = [...(form as FormData).entries()];
        expect(entries.map(([key]) => key)).toEqual(['name', 'cpf', 'avatar']);
        expect((form as FormData).get('name')).toBe('Bruno A.');
        expect((form as FormData).get('cpf')).toBe('39053344705');
        await expect(fileUri(form as FormData, 'avatar')).resolves.toBe(photo.uri);
    });

    it('returns the updated user so the session can merge it', async () => {
        const api = apiMock();
        const updated = { ...user, name: 'Bruno A.' };
        api.patch.mockResolvedValue(updated);

        await expect(updateProfile(asClient(api), 'u1', { name: 'Bruno A.' })).resolves.toBe(
            updated
        );
    });
});

describe('changePassword', () => {
    it('sends the current and the new password to the account', async () => {
        const api = apiMock();

        await changePassword(asClient(api), 'u1', {
            currentPassword: 'Carona@2026',
            password: 'NovaSenha#2026',
        });

        expect(api.patch).toHaveBeenCalledWith('/users/u1', {
            currentPassword: 'Carona@2026',
            password: 'NovaSenha#2026',
        });
    });

    it('passes on the refusal of a wrong current password', async () => {
        const api = apiMock();
        const refusal = new ApiError('http', 'Senha atual incorreta.', { status: 401 });
        api.patch.mockRejectedValue(refusal);

        await expect(
            changePassword(asClient(api), 'u1', { currentPassword: 'x', password: 'y' })
        ).rejects.toBe(refusal);
    });
});

describe('setOffersRides', () => {
    it.each([true, false])('saves offersRides=%s in the account', async (offersRides) => {
        const api = apiMock();

        await setOffersRides(asClient(api), 'u1', offersRides);

        expect(api.patch).toHaveBeenCalledWith('/users/u1', { offersRides });
    });
});

describe('deleteAccount', () => {
    it('deletes the account and resolves without a body', async () => {
        const api = apiMock();

        await expect(deleteAccount(asClient(api), 'u1')).resolves.toBeUndefined();
        expect(api.delete).toHaveBeenCalledWith('/users/u1');
    });

    it('keeps failing without internet, so the account is not forgotten on the device', async () => {
        const api = apiMock();
        const offline = new ApiError('network', 'offline');
        api.delete.mockRejectedValue(offline);

        await expect(deleteAccount(asClient(api), 'u1')).rejects.toBe(offline);
    });
});
