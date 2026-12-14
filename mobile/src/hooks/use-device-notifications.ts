import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import { synchronizeDevice, watchTokenRotation } from '@/lib/device-notifications';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

export function useDeviceNotifications(ready: boolean): void {
    const { user } = useSession();
    const userId = user?.id;

    useEffect(() => {
        if (!ready || !userId || Platform.OS !== 'android') return;
        let warned = false;
        let active = true;
        const onError = () => {
            if (!active || warned) return;
            warned = true;
            toast.error('Notificações não sincronizadas.', {
                description: 'Confira sua conexão e tente novamente no Perfil.',
            });
        };
        const synchronize = () =>
            void synchronizeDevice(userId)
                .then(() => {
                    warned = false;
                })
                .catch(onError);
        synchronize();
        const removeTokenListener = watchTokenRotation(userId, onError);
        const appStateListener = AppState.addEventListener('change', (state) => {
            if (state === 'active') synchronize();
        });

        return () => {
            active = false;
            removeTokenListener();
            appStateListener.remove();
        };
    }, [ready, userId]);
}
