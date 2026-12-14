const mockSet = jest.fn();

jest.mock('nativewind', () => ({ colorScheme: { set: mockSet } }));

function mockStorage(initial: Record<string, string> = {}) {
    const data = new Map(Object.entries(initial));
    jest.doMock('expo-sqlite/kv-store', () => ({
        __esModule: true,
        default: {
            getItemSync: (key: string) => data.get(key) ?? null,
            setItemSync: (key: string, value: string) => {
                data.set(key, value);
            },
        },
    }));
    return data;
}

const loadThemePreference = () =>
    jest.requireActual<typeof import('../theme-preference')>('../theme-preference');

describe('theme preference persistence', () => {
    beforeEach(() => {
        jest.resetModules();
        mockSet.mockClear();
    });

    it('starts on system when nothing was saved before', () => {
        mockStorage();
        loadThemePreference();
        expect(mockSet).toHaveBeenCalledWith('system');
    });

    it('reads back a preference saved in an earlier session', () => {
        mockStorage({ 'unicarona.theme-preference': 'dark' });
        loadThemePreference();
        expect(mockSet).toHaveBeenCalledWith('dark');
    });

    it('ignores a corrupted saved value and falls back to system', () => {
        mockStorage({ 'unicarona.theme-preference': 'purple' });
        loadThemePreference();
        expect(mockSet).toHaveBeenCalledWith('system');
    });

    it('persists a new choice so the next session reads it back', () => {
        const data = mockStorage();
        const { setPreference } = loadThemePreference();
        setPreference('light');
        expect(data.get('unicarona.theme-preference')).toBe('light');

        jest.resetModules();
        mockSet.mockClear();
        mockStorage({ 'unicarona.theme-preference': data.get('unicarona.theme-preference')! });
        loadThemePreference();
        expect(mockSet).toHaveBeenCalledWith('light');
    });
});
