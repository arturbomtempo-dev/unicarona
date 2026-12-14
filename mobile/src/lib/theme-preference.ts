import Storage from 'expo-sqlite/kv-store';
import { colorScheme } from 'nativewind';
import { useSyncExternalStore } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';

const ORDER: readonly ThemePreference[] = ['system', 'light', 'dark'];
const STORAGE_KEY = 'unicarona.theme-preference';

export const PREFERENCE_LABEL: Record<ThemePreference, string> = {
    system: 'Sistema',
    light: 'Claro',
    dark: 'Escuro',
};

export function nextPreference(current: ThemePreference): ThemePreference {
    return ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]!;
}

function isThemePreference(value: string | null): value is ThemePreference {
    return value === 'system' || value === 'light' || value === 'dark';
}

function readStoredPreference(): ThemePreference {
    try {
        const stored = Storage.getItemSync(STORAGE_KEY);
        return isThemePreference(stored) ? stored : 'system';
    } catch {
        return 'system';
    }
}

let current: ThemePreference = readStoredPreference();
const listeners = new Set<() => void>();

function savePreference(preference: ThemePreference): boolean {
    try {
        Storage.setItemSync(STORAGE_KEY, preference);
        return true;
    } catch {
        return false;
    }
}

export function setPreference(next: ThemePreference) {
    current = next;
    colorScheme.set(next);
    savePreference(next);
    listeners.forEach((listener) => listener());
}

export function togglePreference() {
    setPreference(nextPreference(current));
}

colorScheme.set(current);

export function useThemePreference(): ThemePreference {
    return useSyncExternalStore(
        (notify) => {
            listeners.add(notify);
            return () => listeners.delete(notify);
        },
        () => current
    );
}
