import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState, Platform } from 'react-native';

import { useSession } from '@/hooks/use-session';
import { notificationRoute } from '@/lib/ride-request-notifications';

export type RideRequestRefreshDestination =
    NonNullable<ReturnType<typeof notificationRoute>> | '/inicio';

export function useRideRequestRefresh(
    destination: RideRequestRefreshDestination,
    refresh: () => void
): void {
    const { user } = useSession();
    const userId = user?.id;

    useFocusEffect(
        useCallback(() => {
            refresh();
            if (!userId || Platform.OS !== 'android') return;

            const receive = (notification: Notifications.Notification) => {
                const route = notificationRoute(notification.request.content.data, {
                    id: userId,
                });
                if (!route) return;
                if (destination === '/inicio' || route === destination) refresh();
            };
            let appState = AppState.currentState;
            const stateListener = AppState.addEventListener('change', (nextState) => {
                const resumed = nextState === 'active' && appState !== 'active';
                appState = nextState;
                if (resumed) refresh();
            });
            const receivedListener = Notifications.addNotificationReceivedListener(receive);
            const responseListener = Notifications.addNotificationResponseReceivedListener(
                (response) => receive(response.notification)
            );

            return () => {
                stateListener.remove();
                receivedListener.remove();
                responseListener.remove();
            };
        }, [destination, refresh, userId])
    );
}
