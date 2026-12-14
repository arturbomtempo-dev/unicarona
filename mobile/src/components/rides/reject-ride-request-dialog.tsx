import { TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { RideDialog } from '@/components/rides/ride-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export interface RejectRideRequestDialogProps {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
}

export function RejectRideRequestDialog({
    visible,
    onClose,
    onConfirm,
}: RejectRideRequestDialogProps) {
    const { colors } = useTheme();
    const [rejecting, setRejecting] = useState(false);

    async function confirm() {
        setRejecting(true);
        try {
            await onConfirm();
        } finally {
            setRejecting(false);
        }
    }

    return (
        <RideDialog visible={visible} onClose={rejecting ? () => undefined : onClose}>
            <View className="size-12 items-center justify-center self-center rounded-full bg-destructive/10">
                <TriangleAlert size={24} color={colors.destructive} />
            </View>
            <Text variant="subtitle" accessibilityRole="header" className="text-center">
                Recusar esta solicitação?
            </Text>
            <Text tone="muted" className="text-center">
                Quem pediu a vaga será avisado e poderá procurar outra opção de trajeto.
            </Text>
            <Button
                label="Recusar solicitação"
                variant="destructive"
                loading={rejecting}
                onPress={confirm}
            />
            <Button label="Voltar" variant="outline" disabled={rejecting} onPress={onClose} />
        </RideDialog>
    );
}
