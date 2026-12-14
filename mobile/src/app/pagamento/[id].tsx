import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, CircleX, Clock } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import { formatCents } from '@/lib/money';
import {
    fetchPayment,
    formatCountdown,
    PAYMENT_STATE_MESSAGE,
    secondsUntil,
    type Payment,
} from '@/lib/payments-api';
import { TRIPS_ROUTE } from '@/lib/routes';

const POLL_INTERVAL_MS = 5_000;

const PAYMENT_DESCRIPTION: Record<Payment['status'], string | undefined> = {
    pending: 'Pague em até 15 minutos para garantir a sua vaga.',
    paid: undefined,
    expired: 'O prazo para pagamento acabou.',
    cancelled: 'Esta cobrança foi cancelada.',
    refund_pending: 'A devolução do seu pagamento está em andamento.',
    refunded: 'Seu pagamento foi devolvido.',
};

type PaymentState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; payment: Payment };

export default function PaymentScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { colors } = useTheme();
    const [state, setState] = useState<PaymentState>({ phase: 'loading' });
    const [now, setNow] = useState(() => Date.now());
    const latestLoad = useRef(0);

    const load = useCallback(
        (silent: boolean) => {
            const loadId = ++latestLoad.current;
            fetchPayment(api, id)
                .then((payment) => {
                    if (loadId === latestLoad.current) setState({ phase: 'done', payment });
                })
                .catch((cause: unknown) => {
                    if (loadId !== latestLoad.current || silent) return;
                    setState({ phase: 'error', message: getErrorMessage(cause) });
                });
        },
        [id]
    );

    function retry() {
        setState({ phase: 'loading' });
        load(false);
    }

    useEffect(() => {
        load(false);
    }, [load]);

    const pending = state.phase === 'done' && state.payment.status === 'pending';

    useEffect(() => {
        if (!pending) return;
        const timer = setInterval(() => load(true), POLL_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [pending, load]);

    useEffect(() => {
        if (!pending) return;
        const timer = setInterval(() => setNow(Date.now()), 1_000);
        return () => clearInterval(timer);
    }, [pending]);

    const remaining = state.phase === 'done' ? secondsUntil(state.payment.expiresAt, now) : 0;

    async function copyCode(code: string) {
        try {
            await Clipboard.setStringAsync(code);
            toast.success('Código PIX copiado.');
        } catch {
            toast.error('Não foi possível copiar o código.');
        }
    }

    return (
        <Screen
            title="Pagamento via PIX"
            description={
                state.phase === 'done'
                    ? PAYMENT_DESCRIPTION[state.payment.status]
                    : 'Consulte o pagamento da sua solicitação.'
            }
        >
            {state.phase === 'loading' ? (
                <ActivityIndicator
                    accessibilityLabel="Carregando pagamento"
                    color={colors.primary}
                />
            ) : state.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar o pagamento</Text>
                    <Text tone="muted">{state.message}</Text>
                    <Button label="Tentar novamente" variant="outline" onPress={retry} />
                    <Button label="Voltar" variant="ghost" onPress={() => router.back()} />
                </Card>
            ) : state.payment.status === 'pending' ? (
                <Card className="items-center gap-4">
                    <Text variant="title">{formatCents(state.payment.amountCents)}</Text>
                    {state.payment.pixQrCodeImage ? (
                        <Image
                            accessibilityLabel="QR code PIX"
                            source={{
                                uri: `data:image/png;base64,${state.payment.pixQrCodeImage}`,
                            }}
                            className="size-64 rounded-xl"
                        />
                    ) : null}
                    <View className="flex-row items-center gap-2">
                        <Clock size={18} color={colors['muted-foreground']} />
                        <Text tone="muted">Expira em {formatCountdown(remaining)}</Text>
                    </View>
                    <Text tone="muted" className="text-center">
                        Abra o app do seu banco, escolha pagar com PIX e leia o QR code ou use o
                        código copia e cola. A confirmação aparece aqui sozinha.
                    </Text>
                    {state.payment.pixCopyPaste ? (
                        <Button
                            label="Copiar código PIX"
                            variant="outline"
                            onPress={() => copyCode(state.payment.pixCopyPaste ?? '')}
                        />
                    ) : null}
                    <Button label="Voltar para viagens" variant="ghost" onPress={goToTrips} />
                </Card>
            ) : (
                <Card className="items-center gap-4">
                    {state.payment.status === 'paid' ? (
                        <CheckCircle2 size={40} color={colors.success} />
                    ) : (
                        <CircleX size={40} color={colors['muted-foreground']} />
                    )}
                    <Text className="text-center font-bold">
                        {PAYMENT_STATE_MESSAGE[state.payment.status]}
                    </Text>
                    <Button label="Ver minhas viagens" onPress={goToTrips} />
                </Card>
            )}
        </Screen>
    );
}

function goToTrips() {
    router.replace(TRIPS_ROUTE);
}
