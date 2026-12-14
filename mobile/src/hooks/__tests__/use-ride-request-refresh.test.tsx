import { act, renderHook } from '@testing-library/react-native';
import type { Notification } from 'expo-notifications';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { useRideRequestRefresh } from '../use-ride-request-refresh';

const mockReceivedListeners = new Set<(notification: Notification) => void>();
const mockStateListeners = new Set<(state: AppStateStatus) => void>();

jest.mock('expo-router', () => ({
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({ user: { id: 'pass-1' } }),
}));

jest.mock('expo-notifications', () => ({
    addNotificationReceivedListener: (listener: (notification: Notification) => void) => {
        mockReceivedListeners.add(listener);
        return { remove: () => mockReceivedListeners.delete(listener) };
    },
    addNotificationResponseReceivedListener: () => ({ remove: jest.fn() }),
}));

const notification = (type: string, recipientId = 'pass-1') =>
    ({
        request: {
            identifier: `event-${type}`,
            content: { data: { type, recipientId, requestId: 'request-1' } },
        },
    }) as unknown as Notification;

const receive = (item: Notification) =>
    act(() => {
        mockReceivedListeners.forEach((listener) => listener(item));
    });

const changeAppState = (state: AppStateStatus) =>
    act(() => {
        mockStateListeners.forEach((listener) => listener(state));
    });

describe('useRideRequestRefresh', () => {
    beforeEach(() => {
        jest.replaceProperty(Platform, 'OS', 'android');
        mockReceivedListeners.clear();
        mockStateListeners.clear();
        jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
            if (event === 'change') mockStateListeners.add(listener);
            return { remove: () => mockStateListeners.delete(listener) };
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('refreshes when the screen gains focus', async () => {
        const refresh = jest.fn();

        await renderHook(() => useRideRequestRefresh('/corrida', refresh));

        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('refreshes when the app comes back from the background', async () => {
        const refresh = jest.fn();
        await renderHook(() => useRideRequestRefresh('/corrida', refresh));

        await changeAppState('background');
        await changeAppState('active');

        expect(refresh).toHaveBeenCalledTimes(2);
    });

    it('does not refresh again when the app was already active', async () => {
        const refresh = jest.fn();
        await renderHook(() => useRideRequestRefresh('/corrida', refresh));

        await changeAppState('background');
        await changeAppState('active');
        await changeAppState('active');

        expect(refresh).toHaveBeenCalledTimes(2);
    });

    it('refreshes on a notification for the same screen and ignores the others', async () => {
        const refresh = jest.fn();
        await renderHook(() => useRideRequestRefresh('/corrida', refresh));

        await receive(notification('requested'));
        await receive(notification('approved', 'someone-else'));
        expect(refresh).toHaveBeenCalledTimes(1);

        await receive(notification('rejected'));
        expect(refresh).toHaveBeenCalledTimes(2);
    });

    it('refreshes the home for any ride notification of the account', async () => {
        const refresh = jest.fn();
        await renderHook(() => useRideRequestRefresh('/inicio', refresh));

        await receive(notification('requested'));
        await receive(notification('approved'));

        expect(refresh).toHaveBeenCalledTimes(3);
    });

    it('stops listening when the screen loses focus', async () => {
        const refresh = jest.fn();
        const { unmount } = await renderHook(() => useRideRequestRefresh('/corrida', refresh));

        await act(async () => unmount());
        await changeAppState('background');
        await changeAppState('active');
        await receive(notification('rejected'));

        expect(refresh).toHaveBeenCalledTimes(1);
        expect(mockStateListeners.size).toBe(0);
        expect(mockReceivedListeners.size).toBe(0);
    });
});
