import { TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { RideDialog } from '@/components/rides/ride-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export interface CancelRideDialogProps {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
}

export function CancelRideDialog({ visible, onClose, onConfirm }: CancelRideDialogProps) {
    const { colors } = useTheme();
    const [cancelling, setCancelling] = useState(false);

    async function confirm() {
        setCancelling(true);
        try {
            await onConfirm();
        } finally {
            setCancelling(false);
        }
    }

    return (
        <RideDialog visible={visible} onClose={cancelling ? () => undefined : onClose}>
            <View className="size-12 items-center justify-center self-center rounded-full bg-destructive/10">
                <TriangleAlert size={24} color={colors.destructive} />
            </View>
            <Text variant="subtitle" accessibilityRole="header" className="text-center">
                Cancelar esta carona?
            </Text>
            <Text tone="muted" className="text-center">
                Ela deixa de aparecer na busca e não pode mais ser solicitada nem editada. Não é
                possível desfazer.
            </Text>
            <Button
                label="Cancelar carona"
                variant="destructive"
                loading={cancelling}
                onPress={confirm}
            />
            <Button label="Voltar" variant="outline" disabled={cancelling} onPress={onClose} />
        </RideDialog>
    );
}
