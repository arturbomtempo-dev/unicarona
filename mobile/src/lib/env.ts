import { Platform } from 'react-native';

const ANDROID_EMULATOR_HOST = '10.0.2.2';
const DEFAULT_API_URL = `http://${ANDROID_EMULATOR_HOST}:8000/api`;

export function resolveApiUrl(url: string, platform: typeof Platform.OS): string {
    return platform === 'ios' ? url.replace(ANDROID_EMULATOR_HOST, 'localhost') : url;
}

export const env = {
    apiUrl: resolveApiUrl(process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL, Platform.OS),
    useMock: process.env.EXPO_PUBLIC_USE_MOCK === 'true',
    devTools: __DEV__ || process.env.EXPO_PUBLIC_DEV_TOOLS === 'true',
};
