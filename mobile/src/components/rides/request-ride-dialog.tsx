import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { RideDialog } from '@/components/rides/ride-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatCents } from '@/lib/money';
import { formatBoardingAt } from '@/lib/ride-form';
import type { RideSearchResult } from '@/lib/rides-api';

export interface RequestRideDialogProps {
    ride: RideSearchResult | null;
    onClose: () => void;
    onConfirm: (ride: RideSearchResult) => Promise<void>;
    onDriverPress: (ride: RideSearchResult) => void;
}

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <View className="gap-0.5">
            <Text variant="caption" tone="muted">
                {label}
            </Text>
            <Text className="font-bold">{value}</Text>
        </View>
    );
}

export function RequestRideDialog({
    ride,
    onClose,
    onConfirm,
    onDriverPress,
}: RequestRideDialogProps) {
    const { colors } = useTheme();
    const [sending, setSending] = useState(false);

    async function confirm() {
        if (!ride || sending) return;
        setSending(true);
        try {
            await onConfirm(ride);
        } finally {
            setSending(false);
        }
    }

    return (
        <RideDialog visible={ride !== null} onClose={sending ? () => undefined : onClose}>
            {ride ? (
                <>
                    <View className="relative gap-1 pr-8">
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Fechar confirmação"
                            disabled={sending}
                            onPress={onClose}
                            className="absolute right-0 top-0 size-11 items-center justify-center"
                        >
                            <X size={22} color={colors['muted-foreground']} />
                        </Pressable>
                        <Text variant="subtitle" accessibilityRole="header" className="text-center">
                            Solicitar esta vaga?
                        </Text>
                        <Text tone="muted" className="text-center">
                            Confira os detalhes antes de enviar seu pedido.
                        </Text>
                    </View>
                    <View className="gap-3 rounded-2xl bg-muted px-4 py-4">
                        <View className="flex-row items-end justify-between gap-3">
                            <View className="flex-1">
                                <DetailRow label="Motorista" value={ride.driver.name} />
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Ver perfil de ${ride.driver.name}`}
                                disabled={sending}
                                onPress={() => onDriverPress(ride)}
                                className="min-h-11 justify-center"
                            >
                                <Text variant="caption" className="text-primary font-bold">
                                    Ver perfil
                                </Text>
                            </Pressable>
                        </View>
                        <DetailRow label="Saída" value={ride.origin.label} />
                        <DetailRow label="Destino" value={ride.destination.label} />
                        <DetailRow label="Embarque" value={formatBoardingAt(ride.departureAt)} />
                        <View className="flex-row items-center justify-between gap-3 border-t border-border pt-3">
                            <Text>Total</Text>
                            <Text tone="primary" className="text-lg font-extrabold">
                                {formatCents(ride.price.totalCents)}
                            </Text>
                        </View>
                    </View>
                    <Button
                        label="Solicitar carona"
                        variant="gradient"
                        loading={sending}
                        onPress={confirm}
                    />
                    <Button
                        label="Agora não"
                        variant="outline"
                        disabled={sending}
                        onPress={onClose}
                    />
                </>
            ) : null}
        </RideDialog>
    );
}
