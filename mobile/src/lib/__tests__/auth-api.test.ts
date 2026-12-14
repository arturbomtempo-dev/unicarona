import { ApiError, type ApiClient } from '../api-client';
import { getCurrentUser, login, logout, refresh, type MobileSession } from '../auth-api';

const session: MobileSession = {
    user: {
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
    },
    tokenType: 'Bearer',
    accessToken: 'access-token',
    accessTokenExpiresAt: '2026-11-20T13:00:00.000Z',
    refreshToken: 'refresh-token',
    refreshTokenExpiresAt: '2026-12-20T12:00:00.000Z',
};

function apiMock() {
    return { get: jest.fn(), post: jest.fn() };
}

const asClient = (api: ReturnType<typeof apiMock>) => api as unknown as ApiClient;

describe('login', () => {
    it('sends the e-mail and the password without a session and returns the tokens', async () => {
        const api = apiMock();
        api.post.mockResolvedValue(session);
        const credentials = { email: 'bruno.andrade@pucminas.edu.br', password: 'Carona@2026' };

        await expect(login(asClient(api), credentials)).resolves.toBe(session);
        expect(api.post).toHaveBeenCalledWith('/auth/login', credentials, { anonymous: true });
    });

    it('passes on wrong credentials and too many attempts to the login screen', async () => {
        const api = apiMock();
        const tooMany = new ApiError('http', 'Muitas tentativas.', { status: 429 });
        api.post.mockRejectedValue(tooMany);

        await expect(login(asClient(api), { email: 'x', password: 'y' })).rejects.toBe(tooMany);
    });
});

describe('refresh', () => {
    it('trades the refresh token for a new session without the expired access token', async () => {
        const api = apiMock();
        api.post.mockResolvedValue(session);

        await expect(refresh(asClient(api), 'old-refresh')).resolves.toBe(session);
        expect(api.post).toHaveBeenCalledWith(
            '/auth/refresh',
            { refreshToken: 'old-refresh' },
            { anonymous: true }
        );
    });

    it('reports that the session is over when the API refuses the refresh token', async () => {
        const api = apiMock();
        api.post.mockRejectedValue(new ApiError('http', 'Unauthorized', { status: 401 }));

        await expect(refresh(asClient(api), 'revoked')).resolves.toBeNull();
    });

    it.each([
        ['without internet', new ApiError('network', 'offline')],
        ['when the server fails', new ApiError('http', 'Bad gateway', { status: 502 })],
    ])('keeps failing %s, so the session is not ended by mistake', async (_, error) => {
        const api = apiMock();
        api.post.mockRejectedValue(error);

        await expect(refresh(asClient(api), 'refresh-token')).rejects.toBe(error);
    });
});

describe('logout', () => {
    it('ends this session in the API without trying to renew it first', async () => {
        const api = apiMock();
        api.post.mockResolvedValue(undefined);

        await expect(logout(asClient(api), 'refresh-token')).resolves.toBeUndefined();
        expect(api.post).toHaveBeenCalledWith(
            '/auth/logout',
            { refreshToken: 'refresh-token' },
            { skipSessionRefresh: true }
        );
    });

    it('signs out with the access token alone when there is no refresh token', async () => {
        const api = apiMock();
        api.post.mockResolvedValue(undefined);

        await logout(asClient(api), null);

        expect(api.post).toHaveBeenCalledWith('/auth/logout', undefined, {
            skipSessionRefresh: true,
        });
    });
});

describe('getCurrentUser', () => {
    it('reads the signed-in user', async () => {
        const api = apiMock();
        api.get.mockResolvedValue(session.user);

        await expect(getCurrentUser(asClient(api))).resolves.toBe(session.user);
        expect(api.get).toHaveBeenCalledWith('/users/me');
    });
});
