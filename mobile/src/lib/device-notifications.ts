import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { api } from './api';

const CHANNEL_ID = 'unicarona';
const DEVICE_KEY = 'unicarona.registered-device';
const TOKEN_TIMEOUT_MS = 20_000;

interface RegisteredDevice {
    userId: string;
    token: string;
}

export async function prepareNotificationChannel(): Promise<void> {
    if (Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Avisos de caronas',
        importance: Notifications.AndroidImportance.DEFAULT,
    });
}

export async function notificationPermission(): Promise<'granted' | 'denied' | 'blocked'> {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.granted) return 'granted';
    return permission.canAskAgain ? 'denied' : 'blocked';
}

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'blocked'> {
    await prepareNotificationChannel();
    const current = await notificationPermission();
    if (current !== 'denied') return current;
    const permission = await Notifications.requestPermissionsAsync();
    if (permission.granted) return 'granted';
    return permission.canAskAgain ? 'denied' : 'blocked';
}

async function registeredDevice(): Promise<RegisteredDevice | null> {
    const saved = await SecureStore.getItemAsync(DEVICE_KEY);
    if (!saved) return null;
    try {
        return JSON.parse(saved) as RegisteredDevice;
    } catch {
        await SecureStore.deleteItemAsync(DEVICE_KEY);
        return null;
    }
}

export async function removeRegisteredDevice(userId: string): Promise<void> {
    const previous = await registeredDevice();
    if (!previous || previous.userId !== userId) return;
    await api.delete('/users/me/devices', { fcmToken: previous.token });
    await SecureStore.deleteItemAsync(DEVICE_KEY);
}

export async function clearRegisteredDevice(): Promise<void> {
    await SecureStore.deleteItemAsync(DEVICE_KEY);
}

async function devicePushToken(): Promise<string> {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        const token = await Promise.race([
            Notifications.getDevicePushTokenAsync(),
            new Promise<never>((_, reject) => {
                timeout = setTimeout(
                    () => reject(new Error('Push token request timed out')),
                    TOKEN_TIMEOUT_MS
                );
            }),
        ]);
        return token.data;
    } finally {
        clearTimeout(timeout);
    }
}

export async function synchronizeDevice(userId: string, token?: string): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    await prepareNotificationChannel();
    if ((await notificationPermission()) !== 'granted') {
        await removeRegisteredDevice(userId);
        return false;
    }
    const current = token ?? (await devicePushToken());
    const previous = await registeredDevice();
    if (previous?.userId === userId && previous.token !== current) {
        await removeRegisteredDevice(userId);
    }
    await api.put('/users/me/devices', { fcmToken: current, platform: 'android' });
    await SecureStore.setItemAsync(DEVICE_KEY, JSON.stringify({ userId, token: current }));
    return true;
}

export function watchTokenRotation(userId: string, onError: () => void): () => void {
    const listener = Notifications.addPushTokenListener((token) => {
        void synchronizeDevice(userId, token.data).catch(onError);
    });
    return () => listener.remove();
}
