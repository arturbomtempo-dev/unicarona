import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';

import { ApiError } from '@/lib/api-client';
import { requestLocationPermission } from '@/lib/device-location';
import { sendLocation } from '@/lib/tracking-api';

import { useLocationSharing } from '../use-location-sharing';

jest.mock('expo-location', () => ({
    Accuracy: { High: 4 },
    watchPositionAsync: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api-client'), api: {} }));
jest.mock('@/lib/device-location', () => ({ requestLocationPermission: jest.fn() }));
const mockBackgroundListeners = new Set<(result: unknown) => void>();
const mockStartBackground = jest.fn();
const mockRequestBackground = jest.fn();
const mockStopBackground = jest.fn();
let mockBackgroundPermission = 'denied';
jest.mock('@/lib/background-location', () => ({
    askBackgroundLocationOnce: async () => {
        mockRequestBackground();
        return mockBackgroundPermission;
    },
    startBackgroundLocation: (...args: unknown[]) => mockStartBackground(...args),
    stopBackgroundLocation: (...args: unknown[]) => mockStopBackground(...args),
    onBackgroundSend: (listener: (result: unknown) => void) => {
        mockBackgroundListeners.add(listener);
        return () => mockBackgroundListeners.delete(listener);
    },
}));
jest.mock('@/lib/tracking-api', () => ({
    ...jest.requireActual('@/lib/tracking-api'),
    sendLocation: jest.fn(),
}));

const permission = jest.mocked(requestLocationPermission);
const watch = jest.mocked(Location.watchPositionAsync);
const send = jest.mocked(sendLocation);
const remove = jest.fn();

let emit: (position: Location.LocationObject) => void;

const position = (latitude: number) =>
    ({
        coords: { latitude, longitude: -43.99, accuracy: 7 },
        timestamp: 0,
    }) as Location.LocationObject;

describe('useLocationSharing', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockBackgroundPermission = 'denied';
        mockBackgroundListeners.clear();
        permission.mockResolvedValue('granted');
        send.mockResolvedValue({
            latitude: 0,
            longitude: 0,
            accuracyMeters: null,
            recordedAt: '',
        });
        watch.mockImplementation(async (_options, callback) => {
            emit = callback as typeof emit;
            return { remove };
        });
    });

    it('stays off while sharing is not allowed', async () => {
        const { result } = await renderHook(() => useLocationSharing('ride-1', false));

        expect(result.current.state).toEqual({ phase: 'off' });
        expect(permission).not.toHaveBeenCalled();
    });

    it('sends the GPS position and throttles to one every 5 seconds', async () => {
        const { result } = await renderHook(() => useLocationSharing('ride-1', true));
        await waitFor(() => expect(watch).toHaveBeenCalled());

        await act(async () => emit(position(-19.93)));
        await act(async () => emit(position(-19.94)));

        expect(send).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledWith({}, 'ride-1', {
            latitude: -19.93,
            longitude: -43.99,
            accuracyMeters: 7,
        });
        await waitFor(() =>
            expect(result.current.state).toMatchObject({ phase: 'sharing', failing: false })
        );
    });

    it('reports a blocked permission without watching the GPS', async () => {
        permission.mockResolvedValue('blocked');
        const { result } = await renderHook(() => useLocationSharing('ride-1', true));

        await waitFor(() => expect(result.current.state).toEqual({ phase: 'blocked' }));
        expect(watch).not.toHaveBeenCalled();
    });

    it('asks for the background permission by itself when sharing starts', async () => {
        await renderHook(() => useLocationSharing('ride-1', true));

        await waitFor(() => expect(watch).toHaveBeenCalled());
        expect(mockRequestBackground).toHaveBeenCalledTimes(1);
    });

    it('stays off without a ride to follow', async () => {
        const { result } = await renderHook(() => useLocationSharing(null, true));

        expect(result.current.state).toEqual({ phase: 'off' });
        expect(permission).not.toHaveBeenCalled();
    });

    it('stops when the API closes the sharing', async () => {
        send.mockRejectedValue(
            new ApiError('http', 'Conflict', { status: 409, serverMessage: 'Encerrado.' })
        );
        const { result } = await renderHook(() => useLocationSharing('ride-1', true));
        await waitFor(() => expect(watch).toHaveBeenCalled());

        await act(async () => emit(position(-19.93)));

        await waitFor(() =>
            expect(result.current.state).toEqual({ phase: 'closed', message: 'Encerrado.' })
        );
        expect(remove).toHaveBeenCalled();
    });

    it('keeps sharing and flags the failure when the network drops', async () => {
        send.mockRejectedValue(new ApiError('network', 'offline'));
        const { result } = await renderHook(() => useLocationSharing('ride-1', true));
        await waitFor(() => expect(watch).toHaveBeenCalled());

        await act(async () => emit(position(-19.93)));

        await waitFor(() =>
            expect(result.current.state).toMatchObject({ phase: 'sharing', failing: true })
        );
    });

    it('stops watching the GPS when unmounted', async () => {
        const { unmount } = await renderHook(() => useLocationSharing('ride-1', true));
        await waitFor(() => expect(watch).toHaveBeenCalled());

        await unmount();

        expect(remove).toHaveBeenCalled();
    });

    it('sends through the background service when the person allowed it', async () => {
        mockBackgroundPermission = 'granted';
        const { result, unmount } = await renderHook(() => useLocationSharing('ride-1', true));

        await waitFor(() => expect(mockStartBackground).toHaveBeenCalledWith('ride-1'));
        expect(watch).not.toHaveBeenCalled();

        await act(async () =>
            mockBackgroundListeners.forEach((listener) => listener({ sentAt: 42 }))
        );
        expect(result.current.state).toEqual({
            phase: 'sharing',
            lastSentAt: 42,
            failing: false,
            background: true,
        });

        await unmount();
        expect(mockStopBackground).toHaveBeenCalled();
    });
});
