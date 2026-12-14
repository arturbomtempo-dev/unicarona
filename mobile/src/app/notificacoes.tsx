import { router } from 'expo-router';
import { Smartphone } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';

import {
    PermissionSkip,
    PermissionStep,
    type PermissionStepMessage,
} from '@/components/permission-step';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import {
    notificationPermission,
    removeRegisteredDevice,
    requestNotificationPermission,
    synchronizeDevice,
} from '@/lib/device-notifications';
import { HOME_ROUTE } from '@/lib/routes';

type PermissionState = 'idle' | 'active' | 'denied' | 'blocked' | 'error';

const MESSAGES: Record<PermissionState, PermissionStepMessage | null> = {
    idle: null,
    active: {
        text: 'Notificações ativadas neste aparelho. Para desativar, use as configurações do celular.',
        tone: 'success',
    },
    denied: { text: 'Você recusou as notificações. Pode tentar novamente.', tone: 'danger' },
    blocked: {
        text: 'As notificações estão bloqueadas. Ative nas configurações do celular.',
        tone: 'danger',
    },
    error: {
        text: 'Não foi possível ativar as notificações. Confira sua conexão e tente novamente.',
        tone: 'danger',
    },
};

export default function NotificationPermissionScreen() {
    const { user, onboarding, completeOnboarding } = useSession();
    const [state, setState] = useState<PermissionState>('idle');
    const [loading, setLoading] = useState(true);
    const userId = user?.id;

    useEffect(() => {
        let mounted = true;
        void notificationPermission()
            .then(async (permission) => {
                if (!mounted) return;
                if (permission !== 'granted') {
                    setState(permission === 'denied' ? 'idle' : 'blocked');
                    return;
                }
                if (!userId) throw new Error('User unavailable');
                const registered = await synchronizeDevice(userId);
                if (!mounted) return;
                setState(registered ? 'active' : 'denied');
            })
            .catch(() => {
                if (mounted) setState('error');
            })
            .finally(() => {
                if (mounted) setLoading(false);
            });
        return () => {
            mounted = false;
        };
    }, [userId]);

    function leave() {
        if (onboarding) {
            completeOnboarding();
            router.replace(HOME_ROUTE);
            return;
        }
        router.back();
    }

    async function request() {
        setLoading(true);
        try {
            const permission = await requestNotificationPermission();
            if (!user) throw new Error('User unavailable');
            if (permission !== 'granted') {
                await removeRegisteredDevice(user.id);
                setState(permission);
                return;
            }
            if (!(await synchronizeDevice(user.id))) {
                setState('denied');
                return;
            }
            setState('active');
            if (!onboarding) toast.success('Notificações ativadas.');
            leave();
        } catch {
            setState('error');
        } finally {
            setLoading(false);
        }
    }

    function primaryLabel() {
        if (state === 'active') return onboarding ? 'Ir para o aplicativo' : 'Voltar ao perfil';
        if (state === 'idle') return 'Permitir notificações';
        return 'Tentar novamente';
    }

    return (
        <PermissionStep
            icon={Smartphone}
            eyebrow={onboarding ? 'Passo 2 de 2' : 'Avisos das caronas'}
            title="Notificações"
            description={
                onboarding
                    ? 'As notificações avisam sobre solicitações, respostas e mudanças nas caronas. Você pode decidir agora ou ativá-las depois no Perfil.'
                    : 'As notificações avisam sobre solicitações, respostas e mudanças nas caronas neste aparelho.'
            }
            message={MESSAGES[state]}
            onBack={onboarding ? undefined : () => router.back()}
        >
            <Button
                variant="gradient"
                size="lg"
                label={primaryLabel()}
                loading={loading}
                onPress={state === 'active' ? leave : () => void request()}
            />
            {state === 'blocked' || state === 'active' ? (
                <Button
                    variant="outline"
                    size="lg"
                    label="Abrir configurações"
                    disabled={loading}
                    onPress={() => void Linking.openSettings()}
                />
            ) : null}
            {onboarding && state !== 'active' ? (
                <PermissionSkip label="Agora não" disabled={loading} onPress={leave} />
            ) : null}
        </PermissionStep>
    );
}
