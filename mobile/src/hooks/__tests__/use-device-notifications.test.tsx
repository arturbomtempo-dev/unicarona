import { act, renderHook } from '@testing-library/react-native';
import { AppState, Platform } from 'react-native';

import { useDeviceNotifications } from '../use-device-notifications';

const mockSynchronize = jest.fn();
const mockWatchRotation = jest.fn();
const mockToastError = jest.fn();

jest.mock('@/hooks/use-session', () => ({ useSession: () => ({ user: { id: 'user-a' } }) }));
jest.mock('@/lib/device-notifications', () => ({
    synchronizeDevice: (...args: unknown[]) => mockSynchronize(...args),
    watchTokenRotation: (...args: unknown[]) => mockWatchRotation(...args),
}));
jest.mock('@/components/ui/toaster', () => ({
    toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

describe('device notification synchronization', () => {
    beforeEach(() => {
        jest.replaceProperty(Platform, 'OS', 'android');
        mockSynchronize.mockReset().mockResolvedValue(true);
        mockWatchRotation.mockReset().mockReturnValue(jest.fn());
        mockToastError.mockReset();
    });

    afterEach(() => jest.restoreAllMocks());

    it('waits until the interface can display synchronization errors', async () => {
        mockSynchronize.mockRejectedValue(new Error('Firebase unavailable'));
        const { rerender } = await renderHook(
            ({ ready }: { ready: boolean }) => useDeviceNotifications(ready),
            {
                initialProps: { ready: false },
            }
        );
        expect(mockSynchronize).not.toHaveBeenCalled();
        await rerender({ ready: true });
        expect(mockToastError).toHaveBeenCalledWith('Notificações não sincronizadas.', {
            description: 'Confira sua conexão e tente novamente no Perfil.',
        });
    });

    it('does not warn about a request that fails after cleanup', async () => {
        let reject!: (error: Error) => void;
        mockSynchronize.mockReturnValue(
            new Promise((_, fail) => {
                reject = fail;
            })
        );
        const { unmount } = await renderHook(() => useDeviceNotifications(true));
        await unmount();
        await act(async () => reject(new Error('late error')));
        expect(mockToastError).not.toHaveBeenCalled();
    });

    it('retries on foreground and reports a new failure after recovery', async () => {
        const listener = jest.spyOn(AppState, 'addEventListener').mockClear();
        mockSynchronize
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce(true)
            .mockRejectedValueOnce(new Error('offline again'));
        await renderHook(() => useDeviceNotifications(true));
        expect(mockToastError).toHaveBeenCalledTimes(1);
        const onChange = listener.mock.calls[0][1];
        await act(async () => onChange('active'));
        await act(async () => onChange('active'));
        expect(mockToastError).toHaveBeenCalledTimes(2);
    });
});
