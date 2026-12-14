import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useSession } from '@/hooks/use-session';
import { notificationRoute, showRideRequestNotifications } from '@/lib/ride-request-notifications';

export function useRideRequestNotifications(navigationReady: boolean): void {
    const { user } = useSession();
    const handled = useRef<string | null>(null);

    useEffect(() => {
        if (Platform.OS !== 'android') return;
        showRideRequestNotifications();
    }, []);

    useEffect(() => {
        if (!navigationReady || !user || Platform.OS !== 'android') return;
        let mounted = true;
        const open = (response: Notifications.NotificationResponse) => {
            const notification = response.notification;
            if (handled.current === notification.request.identifier) return;
            const destination = notificationRoute(notification.request.content.data, user);
            if (!destination) return;
            router.push(destination);
            handled.current = notification.request.identifier;
            Notifications.clearLastNotificationResponse();
        };
        const listener = Notifications.addNotificationResponseReceivedListener(open);
        void Notifications.getLastNotificationResponseAsync()
            .then((response) => {
                if (mounted && response) open(response);
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
            listener.remove();
        };
    }, [navigationReady, user]);
}
