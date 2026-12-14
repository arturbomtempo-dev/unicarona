import { Flag, Play } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { RideDialog } from '@/components/rides/ride-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type RideExecutionStep = 'start' | 'complete';

const CONTENT: Record<
    RideExecutionStep,
    { title: string; description: string; confirmLabel: string }
> = {
    start: {
        title: 'Iniciar a corrida?',
        description:
            'Os passageiros aprovados serão avisados de que você está a caminho. Depois de iniciar, a carona não pode mais ser editada nem cancelada, e os pedidos ainda pendentes são recusados.',
        confirmLabel: 'Iniciar corrida',
    },
    complete: {
        title: 'Concluir a corrida?',
        description:
            'Confirme que todos chegaram ao destino. A carona sai da sua lista e os passageiros são avisados de que a viagem terminou. Não é possível desfazer.',
        confirmLabel: 'Concluir corrida',
    },
};

export interface RideExecutionDialogProps {
    step: RideExecutionStep | null;
    onClose: () => void;
    onConfirm: () => Promise<void>;
}

export function RideExecutionDialog({ step, onClose, onConfirm }: RideExecutionDialogProps) {
    const { colors } = useTheme();
    const [confirming, setConfirming] = useState(false);
    const content = step ? CONTENT[step] : null;
    const Icon = step === 'complete' ? Flag : Play;

    async function confirm() {
        setConfirming(true);
        try {
            await onConfirm();
        } finally {
            setConfirming(false);
        }
    }

    return (
        <RideDialog visible={content !== null} onClose={confirming ? () => undefined : onClose}>
            {content ? (
                <>
                    <View className="size-12 items-center justify-center self-center rounded-full bg-primary/10">
                        <Icon size={24} color={colors.primary} />
                    </View>
                    <Text variant="subtitle" accessibilityRole="header" className="text-center">
                        {content.title}
                    </Text>
                    <Text tone="muted" className="text-center">
                        {content.description}
                    </Text>
                    <Button label={content.confirmLabel} loading={confirming} onPress={confirm} />
                    <Button
                        label="Voltar"
                        variant="outline"
                        disabled={confirming}
                        onPress={onClose}
                    />
                </>
            ) : null}
        </RideDialog>
    );
}
