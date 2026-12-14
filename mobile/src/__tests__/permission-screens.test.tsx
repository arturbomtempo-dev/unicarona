import LocationPermissionScreen from '@/app/localizacao';
import NotificationPermissionScreen from '@/app/notificacoes';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCompleteOnboarding = jest.fn();
const mockRequestLocationPermission = jest.fn();
const mockNotificationPermission = jest.fn();
const mockRequestNotificationPermission = jest.fn();
const mockSynchronizeDevice = jest.fn();
const mockRemoveRegisteredDevice = jest.fn();
const mockToastSuccess = jest.fn();
let mockOnboarding = true;

jest.mock('expo-router', () => ({
    router: {
        replace: (...args: unknown[]) => mockReplace(...args),
        back: (...args: unknown[]) => mockBack(...args),
    },
}));

jest.mock('@/hooks/use-session', () => ({
    useSession: () => ({
        user: { id: 'user-a' },
        onboarding: mockOnboarding,
        completeOnboarding: mockCompleteOnboarding,
    }),
}));

jest.mock('@/lib/device-location', () => ({
    requestLocationPermission: (...args: unknown[]) => mockRequestLocationPermission(...args),
}));

jest.mock('@/lib/device-notifications', () => ({
    notificationPermission: (...args: unknown[]) => mockNotificationPermission(...args),
    requestNotificationPermission: (...args: unknown[]) =>
        mockRequestNotificationPermission(...args),
    synchronizeDevice: (...args: unknown[]) => mockSynchronizeDevice(...args),
    removeRegisteredDevice: (...args: unknown[]) => mockRemoveRegisteredDevice(...args),
}));

jest.mock('sonner-native', () => ({
    toast: {
        success: (...args: unknown[]) => mockToastSuccess(...args),
        error: jest.fn(),
        dismiss: jest.fn(),
    },
    Toaster: () => null,
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

describe('permission screens', () => {
    beforeEach(() => {
        Platform.OS = 'android';
        mockOnboarding = true;
        mockReplace.mockReset();
        mockBack.mockReset();
        mockCompleteOnboarding.mockReset();
        mockRequestLocationPermission.mockReset();
        mockNotificationPermission.mockReset().mockResolvedValue('denied');
        mockRequestNotificationPermission.mockReset();
        mockSynchronizeDevice.mockReset();
        mockRemoveRegisteredDevice.mockReset().mockResolvedValue(undefined);
        mockToastSuccess.mockReset();
    });

    describe('location', () => {
        it('advances to notifications as soon as location is granted', async () => {
            mockRequestLocationPermission.mockResolvedValue('granted');
            await render(<LocationPermissionScreen />);

            expect(screen.getByText('Passo 1 de 2')).toBeTruthy();
            await fireEvent.press(screen.getByRole('button', { name: 'Permitir localização' }));

            await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/notificacoes'));
            expect(mockCompleteOnboarding).not.toHaveBeenCalled();
        });

        it('keeps the skip action available after location is refused', async () => {
            mockRequestLocationPermission.mockResolvedValue('denied');
            await render(<LocationPermissionScreen />);

            await fireEvent.press(screen.getByRole('button', { name: 'Permitir localização' }));

            await waitFor(() =>
                expect(
                    screen.getByText('Você recusou o acesso. Pode tentar novamente.')
                ).toBeTruthy()
            );
            expect(mockReplace).not.toHaveBeenCalled();
            await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }));
            expect(mockReplace).toHaveBeenCalledWith('/notificacoes');
        });

        it('offers the device settings when the permission is blocked', async () => {
            mockRequestLocationPermission.mockResolvedValue('blocked');
            await render(<LocationPermissionScreen />);

            await fireEvent.press(screen.getByRole('button', { name: 'Permitir localização' }));

            expect(await screen.findByRole('button', { name: 'Abrir configurações' })).toBeTruthy();
        });

        it('finishes onboarding on iOS, where there is no notifications step', async () => {
            Platform.OS = 'ios';
            mockRequestLocationPermission.mockResolvedValue('granted');
            await render(<LocationPermissionScreen />);

            expect(screen.getByText('Antes de começar')).toBeTruthy();
            await fireEvent.press(screen.getByRole('button', { name: 'Permitir localização' }));

            await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/inicio'));
            expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1);
        });
    });

    describe('notifications during onboarding', () => {
        it('enters the app after permission and device registration succeed', async () => {
            mockRequestNotificationPermission.mockResolvedValue('granted');
            mockSynchronizeDevice.mockResolvedValue(true);
            await render(<NotificationPermissionScreen />);

            expect(screen.getByText('Passo 2 de 2')).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
            await fireEvent.press(screen.getByRole('button', { name: 'Permitir notificações' }));

            await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/inicio'));
            expect(mockSynchronizeDevice).toHaveBeenCalledWith('user-a');
            expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1);
        });

        it('stays on notifications when token registration fails so the user can retry', async () => {
            mockRequestNotificationPermission.mockResolvedValue('granted');
            mockSynchronizeDevice
                .mockRejectedValueOnce(new Error('offline'))
                .mockResolvedValueOnce(true);
            await render(<NotificationPermissionScreen />);

            await fireEvent.press(screen.getByRole('button', { name: 'Permitir notificações' }));

            await waitFor(() =>
                expect(screen.getByText(/Confira sua conexão e tente/)).toBeTruthy()
            );
            expect(mockReplace).not.toHaveBeenCalled();
            await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
            await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/inicio'));
        });

        it('lets the person skip and decide later', async () => {
            await render(<NotificationPermissionScreen />);

            await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }));

            expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1);
            expect(mockReplace).toHaveBeenCalledWith('/inicio');
        });
    });

    describe('notifications opened from the profile', () => {
        beforeEach(() => {
            mockOnboarding = false;
        });

        it('shows that notifications are already active on this device', async () => {
            mockNotificationPermission.mockResolvedValue('granted');
            mockSynchronizeDevice.mockResolvedValue(true);
            await render(<NotificationPermissionScreen />);

            expect(await screen.findByText(/Notificações ativadas neste aparelho/)).toBeTruthy();
            expect(screen.queryByRole('button', { name: 'Agora não' })).toBeNull();
            await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao perfil' }));

            expect(mockBack).toHaveBeenCalledTimes(1);
            expect(mockRequestNotificationPermission).not.toHaveBeenCalled();
            expect(mockSynchronizeDevice).toHaveBeenCalledWith('user-a');
        });

        it('offers registration retry when permission is granted but FCM fails', async () => {
            mockNotificationPermission.mockResolvedValue('granted');
            mockSynchronizeDevice
                .mockRejectedValueOnce(new Error('FCM unavailable'))
                .mockResolvedValueOnce(true);
            mockRequestNotificationPermission.mockResolvedValue('granted');
            await render(<NotificationPermissionScreen />);

            expect(await screen.findByText(/Confira sua conexão e tente/)).toBeTruthy();
            expect(screen.queryByText(/Notificações ativadas neste aparelho/)).toBeNull();
            await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
            await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
            expect(mockSynchronizeDevice).toHaveBeenCalledTimes(2);
        });

        it('goes back to the profile without touching the onboarding', async () => {
            mockRequestNotificationPermission.mockResolvedValue('granted');
            mockSynchronizeDevice.mockResolvedValue(true);
            await render(<NotificationPermissionScreen />);

            await fireEvent.press(screen.getByRole('button', { name: 'Permitir notificações' }));

            await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
            expect(mockToastSuccess).toHaveBeenCalledWith('Notificações ativadas.');
            expect(mockCompleteOnboarding).not.toHaveBeenCalled();
            expect(mockReplace).not.toHaveBeenCalled();
        });

        it('offers the device settings when notifications are blocked', async () => {
            mockNotificationPermission.mockResolvedValue('blocked');
            await render(<NotificationPermissionScreen />);

            expect(await screen.findByText(/As notificações estão bloqueadas/)).toBeTruthy();
            expect(screen.getByRole('button', { name: 'Abrir configurações' })).toBeTruthy();
            await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
            expect(mockBack).toHaveBeenCalledTimes(1);
        });
    });
});
