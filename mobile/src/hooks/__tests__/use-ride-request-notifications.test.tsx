import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { NotificationResponse } from 'expo-notifications';
import { Platform } from 'react-native';

import { useRideRequestNotifications } from '../use-ride-request-notifications';

const mockPush = jest.fn();
const mockGetLastResponse = jest.fn();
const mockClearLastResponse = jest.fn();
const mockResponseListeners = new Set<(response: NotificationResponse) => void>();
const mockUser = { id: 'pass-1' };

jest.mock('expo-router', () => ({
    router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: mockUser }),
}));

jest.mock('expo-notifications', () => ({
    setNotificationHandler: jest.fn(),
    getLastNotificationResponseAsync: () => mockGetLastResponse(),
    clearLastNotificationResponse: () => mockClearLastResponse(),
    addNotificationResponseReceivedListener: (
        listener: (response: NotificationResponse) => void
    ) => {
        mockResponseListeners.add(listener);
        return { remove: () => mockResponseListeners.delete(listener) };
    },
}));

function notificationResponse(type: string): NotificationResponse {
    return {
        notification: {
            request: {
                identifier: 'event-1',
                content: {
                    data: { type, recipientId: 'pass-1', requestId: 'request-1' },
                },
            },
        },
    } as unknown as NotificationResponse;
}

describe('ride request notification navigation', () => {
    beforeEach(() => {
        jest.replaceProperty(Platform, 'OS', 'android');
        mockPush.mockReset();
        mockGetLastResponse.mockReset();
        mockClearLastResponse.mockReset();
        mockResponseListeners.clear();
    });

    afterEach(() => jest.restoreAllMocks());

    it.each([
        ['approved', '/corrida'],
        ['request_cancelled', '/solicitacoes'],
    ])(
        'keeps a cold-start %s response until the root navigator is mounted',
        async (type, destination) => {
            mockGetLastResponse.mockResolvedValue(notificationResponse(type));
            const { rerender } = await renderHook(
                ({ ready }: { ready: boolean }) => useRideRequestNotifications(ready),
                { initialProps: { ready: false } }
            );

            expect(mockGetLastResponse).not.toHaveBeenCalled();
            expect(mockClearLastResponse).not.toHaveBeenCalled();
            expect(mockPush).not.toHaveBeenCalled();

            await rerender({ ready: true });

            await waitFor(() => expect(mockPush).toHaveBeenCalledWith(destination));
            expect(mockClearLastResponse).toHaveBeenCalledTimes(1);
        }
    );

    it.each([
        ['approved', '/corrida'],
        ['request_cancelled', '/solicitacoes'],
    ])('opens a live %s response once after the navigator is ready', async (type, destination) => {
        const response = notificationResponse(type);
        mockGetLastResponse.mockResolvedValue(null);
        await renderHook(() => useRideRequestNotifications(true));

        await act(async () => {
            mockResponseListeners.forEach((listener) => listener(response));
            mockResponseListeners.forEach((listener) => listener(response));
        });

        expect(mockPush).toHaveBeenCalledTimes(1);
        expect(mockPush).toHaveBeenCalledWith(destination);
    });
});
