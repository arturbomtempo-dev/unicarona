import { useColorScheme } from 'nativewind';

import {
    PREFERENCE_LABEL,
    setPreference,
    togglePreference,
    useThemePreference,
} from '@/lib/theme-preference';
import { color, type Theme } from '@/theme/tokens';

export function useTheme() {
    const { colorScheme } = useColorScheme();
    const preference = useThemePreference();
    const theme: Theme = colorScheme === 'dark' ? 'dark' : 'light';

    return {
        theme,
        colors: color[theme],
        preference,
        preferenceLabel: PREFERENCE_LABEL[preference],
        toggle: togglePreference,
        setPreference,
    };
}
