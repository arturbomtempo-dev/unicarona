import type { ApiClientOptions, SessionHandlers } from '../api-client';

const mockCreateApiClient = jest.fn((options: ApiClientOptions) => ({ options }));
const mockRefresh = jest.fn();
const mockSaveTokens = jest.fn();
const mockClearTokens = jest.fn();
const mockNotifySessionExpired = jest.fn();
let mockRefreshToken: string | null = 'stored-refresh';

jest.mock('../api-client', () => ({
    ...jest.requireActual('../api-client'),
    createApiClient: (options: ApiClientOptions) => mockCreateApiClient(options),
}));

jest.mock('../auth-api', () => ({
    refresh: (...args: unknown[]) => mockRefresh(...args),
}));

jest.mock('../env', () => ({ env: { apiUrl: 'https://api.unicarona.test/api', useMock: false } }));

jest.mock('../session-tokens', () => ({
    getAccessToken: () => 'stored-access',
    getRefreshToken: () => mockRefreshToken,
    saveTokens: (...args: unknown[]) => mockSaveTokens(...args),
    clearTokens: (...args: unknown[]) => mockClearTokens(...args),
    notifySessionExpired: () => mockNotifySessionExpired(),
}));

function sessionHandlers(): SessionHandlers {
    let handlers: SessionHandlers | undefined;
    jest.isolateModules(() => {
        jest.requireActual('../api');
        handlers = mockCreateApiClient.mock.calls.at(-1)?.[0].session;
    });
    return handlers!;
}

describe('app API client', () => {
    beforeEach(() => {
        mockCreateApiClient.mockClear();
        mockRefresh.mockReset();
        mockSaveTokens.mockReset().mockResolvedValue(undefined);
        mockClearTokens.mockReset().mockResolvedValue(undefined);
        mockNotifySessionExpired.mockReset();
        mockRefreshToken = 'stored-refresh';
    });

    it('talks to the API of the environment with the stored access token', () => {
        const handlers = sessionHandlers();
        const options = mockCreateApiClient.mock.calls.at(-1)![0];

        expect(options.baseUrl).toBe('https://api.unicarona.test/api');
        expect(options.useMock).toBe(false);
        expect(handlers.getAccessToken()).toBe('stored-access');
    });

    it('renews the session with the stored refresh token and keeps the new tokens', async () => {
        mockRefresh.mockResolvedValue({ accessToken: 'new-access', refreshToken: 'new-refresh' });

        await expect(sessionHandlers().refresh()).resolves.toBe(true);

        expect(mockRefresh).toHaveBeenCalledWith(expect.anything(), 'stored-refresh');
        expect(mockSaveTokens).toHaveBeenCalledWith({
            accessToken: 'new-access',
            refreshToken: 'new-refresh',
        });
    });

    it('does not ask the API without a stored refresh token', async () => {
        mockRefreshToken = null;

        await expect(sessionHandlers().refresh()).resolves.toBe(false);
        expect(mockRefresh).not.toHaveBeenCalled();
    });

    it('reports the renewal as refused, saving nothing, when the API ends the session', async () => {
        mockRefresh.mockResolvedValue(null);

        await expect(sessionHandlers().refresh()).resolves.toBe(false);
        expect(mockSaveTokens).not.toHaveBeenCalled();
    });

    it('lets a network failure through, so the client keeps the person signed in', async () => {
        const offline = new Error('offline');
        mockRefresh.mockRejectedValue(offline);

        await expect(sessionHandlers().refresh()).rejects.toBe(offline);
        expect(mockClearTokens).not.toHaveBeenCalled();
    });

    it('clears the tokens and warns the session screen when the session expires', () => {
        sessionHandlers().onExpired();

        expect(mockClearTokens).toHaveBeenCalledTimes(1);
        expect(mockNotifySessionExpired).toHaveBeenCalledTimes(1);
    });
});
