const mockExists = jest.fn();
const mockReadFile = jest.fn();

jest.mock('node:fs', () => ({
    existsSync: (...args: unknown[]) => mockExists(...args),
    readFileSync: (...args: unknown[]) => mockReadFile(...args),
}));

function loadConfig() {
    return jest.requireActual<typeof import('./app.config')>('./app.config').default;
}

describe('Firebase build configuration', () => {
    beforeEach(() => {
        jest.resetModules();
        jest.replaceProperty(process, 'env', {
            ...process.env,
            APP_VARIANT: 'release',
            EAS_BUILD: 'true',
            GOOGLE_SERVICES_JSON: '/secrets/firebase.json',
        });
        mockExists.mockReset().mockReturnValue(true);
        mockReadFile.mockReset().mockReturnValue(
            JSON.stringify({
                client: [
                    {
                        client_info: {
                            android_client_info: { package_name: 'br.com.unicarona.app' },
                        },
                    },
                ],
            })
        );
    });

    afterEach(() => jest.restoreAllMocks());

    it('includes valid JSON regardless of whitespace', () => {
        expect(loadConfig().android?.googleServicesFile).toBe('/secrets/firebase.json');
    });

    it('rejects a cloud build without the Firebase file', () => {
        delete process.env.GOOGLE_SERVICES_JSON;
        mockExists.mockReturnValue(false);
        expect(loadConfig).toThrow('GOOGLE_SERVICES_JSON');
    });

    it('rejects a Firebase file belonging to another package', () => {
        mockReadFile.mockReturnValue(
            JSON.stringify({
                client: [
                    {
                        client_info: {
                            android_client_info: { package_name: 'br.com.unicarona.app.dev' },
                        },
                    },
                ],
            })
        );
        expect(loadConfig).toThrow('br.com.unicarona.app');
    });

    it('rejects malformed JSON without exposing the file contents', () => {
        mockReadFile.mockReturnValue('invalid-private-configuration');
        expect(loadConfig).toThrow('Invalid Firebase configuration');
        expect(loadConfig).not.toThrow('invalid-private-configuration');
    });

    it('allows EAS CLI to resolve config before secret files are available', () => {
        delete process.env.EAS_BUILD;
        delete process.env.GOOGLE_SERVICES_JSON;
        mockExists.mockReturnValue(false);
        expect(loadConfig().android?.googleServicesFile).toBeUndefined();
    });
});
