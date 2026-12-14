import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { api } from '../api';
import {
    notificationPermission,
    removeRegisteredDevice,
    requestNotificationPermission,
    synchronizeDevice,
} from '../device-notifications';

jest.mock('expo-notifications', () => ({
    AndroidImportance: { DEFAULT: 3 },
    PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
    getPermissionsAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    setNotificationChannelAsync: jest.fn(),
    getDevicePushTokenAsync: jest.fn(),
    addPushTokenListener: jest.fn(),
}));
jest.mock('expo-secure-store', () => ({
    getItemAsync: jest.fn(),
    setItemAsync: jest.fn(),
    deleteItemAsync: jest.fn(),
}));
jest.mock('../api', () => ({ api: { put: jest.fn(), delete: jest.fn() } }));

const permissions = jest.mocked(Notifications.getPermissionsAsync);
const request = jest.mocked(Notifications.requestPermissionsAsync);
const getStored = jest.mocked(SecureStore.getItemAsync);

describe('device notifications', () => {
    afterEach(() => jest.useRealTimers());

    beforeEach(() => {
        Platform.OS = 'android';
        jest.clearAllMocks();
        getStored.mockResolvedValue(null);
        permissions.mockResolvedValue({
            granted: true,
            canAskAgain: true,
            status: Notifications.PermissionStatus.GRANTED,
            expires: 'never',
        });
        request.mockResolvedValue({
            granted: true,
            canAskAgain: true,
            status: Notifications.PermissionStatus.GRANTED,
            expires: 'never',
        });
        jest.mocked(Notifications.getDevicePushTokenAsync).mockResolvedValue({
            type: 'fcm',
            data: 'fcm_token_a_0123456789abcdef',
        });
    });

    it('does not register a token after refusal and can try again on user action', async () => {
        permissions.mockResolvedValue({
            granted: false,
            canAskAgain: true,
            status: Notifications.PermissionStatus.DENIED,
            expires: 'never',
        });
        request.mockResolvedValueOnce({
            granted: false,
            canAskAgain: true,
            status: Notifications.PermissionStatus.DENIED,
            expires: 'never',
        });
        expect(await requestNotificationPermission()).toBe('denied');
        expect(api.put).not.toHaveBeenCalled();
        expect(await requestNotificationPermission()).toBe('granted');
        expect(request).toHaveBeenCalledTimes(2);
    });

    it('recognizes blocked permission without reopening the native prompt', async () => {
        permissions.mockResolvedValue({
            granted: false,
            canAskAgain: false,
            status: Notifications.PermissionStatus.DENIED,
            expires: 'never',
        });
        expect(await notificationPermission()).toBe('blocked');
        expect(await requestNotificationPermission()).toBe('blocked');
        expect(request).not.toHaveBeenCalled();
    });

    it('registers a native token and removes the old one on rotation', async () => {
        await synchronizeDevice('user-a');
        expect(api.put).toHaveBeenCalledWith('/users/me/devices', {
            fcmToken: 'fcm_token_a_0123456789abcdef',
            platform: 'android',
        });
        getStored.mockResolvedValue(
            JSON.stringify({ userId: 'user-a', token: 'fcm_token_a_0123456789abcdef' })
        );
        await synchronizeDevice('user-a', 'fcm_token_b_0123456789abcdef');
        expect(api.delete).toHaveBeenCalledWith('/users/me/devices', {
            fcmToken: 'fcm_token_a_0123456789abcdef',
        });
        expect(api.put).toHaveBeenLastCalledWith('/users/me/devices', {
            fcmToken: 'fcm_token_b_0123456789abcdef',
            platform: 'android',
        });
    });

    it('does not remove another account token', async () => {
        getStored.mockResolvedValue(
            JSON.stringify({ userId: 'user-b', token: 'fcm_token_a_0123456789abcdef' })
        );
        await removeRegisteredDevice('user-a');
        expect(api.delete).not.toHaveBeenCalled();
    });

    it('registers the token for the new account on the same phone', async () => {
        getStored.mockResolvedValue(
            JSON.stringify({ userId: 'user-b', token: 'fcm_token_a_0123456789abcdef' })
        );
        await synchronizeDevice('user-a');
        expect(api.delete).not.toHaveBeenCalled();
        expect(api.put).toHaveBeenCalledWith('/users/me/devices', {
            fcmToken: 'fcm_token_a_0123456789abcdef',
            platform: 'android',
        });
        expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
            'unicarona.registered-device',
            JSON.stringify({ userId: 'user-a', token: 'fcm_token_a_0123456789abcdef' })
        );
    });

    it('keeps local registration when API removal fails so it can be retried', async () => {
        getStored.mockResolvedValue(
            JSON.stringify({ userId: 'user-a', token: 'fcm_token_a_0123456789abcdef' })
        );
        jest.mocked(api.delete).mockRejectedValueOnce(new Error('offline'));
        await expect(removeRegisteredDevice('user-a')).rejects.toThrow('offline');
        expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    });

    it('reports a stalled FCM request without registering a late token', async () => {
        jest.useFakeTimers();
        let resolveToken!: (token: Notifications.DevicePushToken) => void;
        jest.mocked(Notifications.getDevicePushTokenAsync).mockReturnValueOnce(
            new Promise((resolve) => {
                resolveToken = resolve;
            })
        );
        const result = synchronizeDevice('user-a');
        const failure = expect(result).rejects.toThrow('Push token request timed out');
        await jest.advanceTimersByTimeAsync(20_000);
        await failure;
        resolveToken({ type: 'android', data: 'late-fcm-token' });
        await jest.advanceTimersByTimeAsync(0);
        expect(api.put).not.toHaveBeenCalled();
        expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    });

    it('does not save the token when backend registration fails', async () => {
        jest.mocked(api.put).mockRejectedValueOnce(new Error('offline'));
        await expect(synchronizeDevice('user-a')).rejects.toThrow('offline');
        expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    });
});
