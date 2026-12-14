import { TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { RideDialog } from '@/components/rides/ride-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import type { RideRequest } from '@/lib/ride-requests-api';

export interface CancelRideRequestDialogProps {
    request: Pick<RideRequest, 'status' | 'payment'> | null;
    onClose: () => void;
    onConfirm: () => Promise<void>;
}

export function CancelRideRequestDialog({
    request,
    onClose,
    onConfirm,
}: CancelRideRequestDialogProps) {
    const { colors } = useTheme();
    const [cancelling, setCancelling] = useState(false);
    const description =
        request?.status === 'approved'
            ? request.payment?.status === 'paid'
                ? 'O motorista será avisado e sua vaga será liberada. O valor pago será devolvido.'
                : 'O motorista será avisado e sua vaga será liberada. Se você já pagou, o valor será devolvido.'
            : 'O motorista será avisado e você perderá o lugar na fila dessa carona.';

    async function confirm() {
        setCancelling(true);
        try {
            await onConfirm();
        } finally {
            setCancelling(false);
        }
    }

    return (
        <RideDialog visible={request !== null} onClose={cancelling ? () => undefined : onClose}>
            <View className="size-12 items-center justify-center self-center rounded-full bg-destructive/10">
                <TriangleAlert size={24} color={colors.destructive} />
            </View>
            <Text variant="subtitle" accessibilityRole="header" className="text-center">
                Cancelar esta solicitação?
            </Text>
            <Text tone="muted" className="text-center">
                {description}
            </Text>
            <Button
                label="Cancelar solicitação"
                variant="destructive"
                loading={cancelling}
                onPress={confirm}
            />
            <Button label="Voltar" variant="outline" disabled={cancelling} onPress={onClose} />
        </RideDialog>
    );
}
