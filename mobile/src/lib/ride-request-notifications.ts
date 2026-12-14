import * as Notifications from 'expo-notifications';

export type RideRequestNotificationType =
    | 'requested'
    | 'request_cancelled'
    | 'approved'
    | 'rejected'
    | 'seat_released'
    | 'payment_confirmed'
    | 'ride_started'
    | 'ride_completed'
    | 'ride_cancelled_no_show'
    | 'ride_reminder';

export function notificationRoute(
    data: Record<string, unknown> | undefined,
    user: { id: string }
): '/solicitacoes' | '/corrida' | null {
    if (!data || data.recipientId !== user.id || typeof data.requestId !== 'string') return null;
    if (
        data.type === 'requested' ||
        data.type === 'request_cancelled' ||
        data.type === 'seat_released'
    ) {
        return '/solicitacoes';
    }
    if (data.type === 'payment_confirmed') return '/solicitacoes';
    if (
        data.type === 'approved' ||
        data.type === 'rejected' ||
        data.type === 'ride_started' ||
        data.type === 'ride_completed' ||
        data.type === 'ride_reminder' ||
        data.type === 'ride_cancelled_no_show'
    ) {
        return '/corrida';
    }
    return null;
}

export function showRideRequestNotifications(): void {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: false,
            shouldSetBadge: false,
        }),
    });
}
