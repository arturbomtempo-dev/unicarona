import { act, renderHook } from '@testing-library/react-native';
import { colorScheme } from 'nativewind';

import {
    togglePreference,
    setPreference,
    nextPreference,
    useThemePreference,
} from '../theme-preference';

jest.mock('nativewind', () => ({ colorScheme: { set: jest.fn() } }));

const set = colorScheme.set as jest.Mock;

describe('theme preference', () => {
    it('on start, the app follows the system (and undoes any previous lock)', () => {
        expect(set).toHaveBeenCalledWith('system');
    });

    it('nextPreference cycles system, light, dark and back to system', () => {
        expect(nextPreference('system')).toBe('light');
        expect(nextPreference('light')).toBe('dark');
        expect(nextPreference('dark')).toBe('system');
    });

    it("each preference maps to the right NativeWind value, and 'system' follows the phone again", () => {
        set.mockClear();

        setPreference('light');
        setPreference('dark');
        setPreference('system');

        expect(set.mock.calls.map(([value]) => value)).toEqual(['light', 'dark', 'system']);
    });

    it('notifies hook consumers when the preference changes', async () => {
        setPreference('system');
        const { result } = await renderHook(() => useThemePreference());
        expect(result.current).toBe('system');

        await act(async () => togglePreference());
        expect(result.current).toBe('light');

        await act(async () => togglePreference());
        expect(result.current).toBe('dark');

        await act(async () => togglePreference());
        expect(result.current).toBe('system');
    });
});
