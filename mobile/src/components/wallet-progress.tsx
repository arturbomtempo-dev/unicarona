import { Check } from 'lucide-react-native';
import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import type { WalletStep, WalletStepKey, WalletStepState } from '@/lib/wallet-api';

const STEP_COPY: Record<WalletStepKey, { title: string; description: string }> = {
    data_sent: {
        title: 'Dados enviados',
        description: 'Seus dados foram enviados ao Asaas.',
    },
    activation_email: {
        title: 'E-mail de ativação',
        description: 'O Asaas envia um e-mail para você ativar o seu acesso.',
    },
    asaas_access: {
        title: 'Acesso ao Asaas',
        description: 'Você cria a sua senha no site do Asaas.',
    },
    documents: {
        title: 'Documentos',
        description: 'Você envia os documentos de identidade no site do Asaas.',
    },
    release: {
        title: 'Carteira liberada',
        description: 'O Asaas conclui a análise e libera os recebimentos.',
    },
};

const STATE_LABEL: Record<WalletStepState, string> = {
    done: 'Concluída',
    in_progress: 'Em andamento',
    pending: 'Aguardando',
};

const INDICATOR_SIZE = 18;

export interface WalletProgressProps {
    steps: readonly WalletStep[];
}

export function WalletProgress({ steps }: WalletProgressProps) {
    const { colors } = useTheme();

    return (
        <View className="gap-4">
            {steps.map(({ key, state }) => {
                const { title, description } = STEP_COPY[key];
                return (
                    <View
                        key={key}
                        accessible
                        accessibilityLabel={`${title}: ${STATE_LABEL[state].toLowerCase()}`}
                        className="flex-row items-start gap-3"
                    >
                        <View
                            className={cn(
                                'size-9 items-center justify-center rounded-full',
                                state === 'done' && 'bg-success-soft',
                                state === 'in_progress' && 'bg-accent',
                                state === 'pending' && 'bg-muted'
                            )}
                        >
                            {state === 'done' ? (
                                <Check size={INDICATOR_SIZE} color={colors.success} />
                            ) : null}
                            {state === 'in_progress' ? (
                                <ActivityIndicator size="small" color={colors.primary} />
                            ) : null}
                        </View>
                        <View className="min-w-0 flex-1 gap-0.5">
                            <Text className={cn('font-bold', state === 'pending' && 'opacity-60')}>
                                {title}
                            </Text>
                            <Text variant="caption" tone="muted">
                                {description}
                            </Text>
                        </View>
                    </View>
                );
            })}
        </View>
    );
}
