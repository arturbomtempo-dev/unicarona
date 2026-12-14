import { router } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';

import {
    PermissionSkip,
    PermissionStep,
    type PermissionStepMessage,
} from '@/components/permission-step';
import { Button } from '@/components/ui/button';
import { useSession } from '@/hooks/use-session';
import { requestLocationPermission } from '@/lib/device-location';
import { HOME_ROUTE, NOTIFICATIONS_ROUTE } from '@/lib/routes';

type PermissionState = 'idle' | 'denied' | 'blocked' | 'error';

const MESSAGES: Record<PermissionState, PermissionStepMessage | null> = {
    idle: null,
    denied: { text: 'Você recusou o acesso. Pode tentar novamente.', tone: 'danger' },
    blocked: {
        text: 'O acesso está bloqueado. Ative a localização nas configurações do celular.',
        tone: 'danger',
    },
    error: { text: 'Não foi possível verificar a permissão.', tone: 'danger' },
};

export default function LocationPermissionScreen() {
    const { completeOnboarding } = useSession();
    const [state, setState] = useState<PermissionState>('idle');
    const [loading, setLoading] = useState(false);
    const asksNotifications = Platform.OS === 'android';

    function advance() {
        if (asksNotifications) {
            router.replace(NOTIFICATIONS_ROUTE);
            return;
        }
        completeOnboarding();
        router.replace(HOME_ROUTE);
    }

    async function request() {
        setLoading(true);
        try {
            const permission = await requestLocationPermission();
            if (permission === 'granted') {
                advance();
                return;
            }
            setState(permission);
        } catch {
            setState('error');
        } finally {
            setLoading(false);
        }
    }

    return (
        <PermissionStep
            icon={MapPin}
            eyebrow={asksNotifications ? 'Passo 1 de 2' : 'Antes de começar'}
            title="Sua localização"
            description="A localização ajuda a encontrar pontos de partida e acompanhar caronas. Pedimos acesso somente enquanto você usa o aplicativo."
            message={MESSAGES[state]}
        >
            <Button
                variant="gradient"
                size="lg"
                label={state === 'idle' ? 'Permitir localização' : 'Tentar novamente'}
                loading={loading}
                onPress={() => void request()}
            />
            {state === 'blocked' ? (
                <Button
                    variant="outline"
                    size="lg"
                    label="Abrir configurações"
                    disabled={loading}
                    onPress={() => void Linking.openSettings()}
                />
            ) : null}
            <PermissionSkip label="Agora não" disabled={loading} onPress={advance} />
        </PermissionStep>
    );
}
