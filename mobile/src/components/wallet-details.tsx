import { ExternalLink, ShieldCheck } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InfoTip } from '@/components/ui/info-tip';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatCents } from '@/lib/money';
import type { WalletDetails as WalletDetailsData } from '@/lib/wallet-api';

const ICON_SIZE = 24;
const TO_RELEASE_HELP =
    'Pagamentos de passageiros que já foram confirmados e que o Asaas ainda vai creditar na sua conta. Quando o crédito acontece, o valor passa para "Recebido pelas caronas".';

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <View className="flex-row items-start justify-between gap-4">
            <Text tone="muted" className="shrink-0">
                {label}
            </Text>
            <Text className="min-w-0 flex-1 text-right font-bold" selectable>
                {value}
            </Text>
        </View>
    );
}

export interface WalletDetailsProps {
    details: WalletDetailsData;
    onOpenPanel: () => void;
}

export function WalletDetails({ details, onOpenPanel }: WalletDetailsProps) {
    const { colors } = useTheme();
    const { holder, account, earnings } = details;

    return (
        <View className="gap-5">
            <Card className="flex-row items-center gap-4">
                <View className="size-14 items-center justify-center rounded-full bg-success-soft">
                    <ShieldCheck size={ICON_SIZE} color={colors.success} />
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                    <Text variant="subtitle">Carteira ativa</Text>
                    <Text tone="muted" numberOfLines={1}>
                        {holder.name}
                    </Text>
                </View>
            </Card>

            <Card>
                <Text variant="label" tone="muted">
                    Recebido pelas caronas
                </Text>
                <Text variant="title" accessibilityLabel={formatCents(earnings.receivedCents)}>
                    {formatCents(earnings.receivedCents)}
                </Text>
                <View className="h-px bg-border" />
                <View className="flex-row items-center justify-between gap-4">
                    <View className="flex-row items-center gap-1">
                        <Text tone="muted">A liberar</Text>
                        <InfoTip label="O que é o valor a liberar" text={TO_RELEASE_HELP} />
                    </View>
                    <Text className="font-bold">{formatCents(earnings.toReleaseCents)}</Text>
                </View>
            </Card>

            <Card>
                <Text variant="label" tone="muted">
                    Conta no Asaas
                </Text>
                <DetailRow label="Titular" value={holder.name} />
                <DetailRow label="CPF" value={holder.cpf} />
                <DetailRow label="E-mail" value={holder.email} />
                <DetailRow label="Agência" value={account?.agency ?? 'Em geração'} />
                <DetailRow
                    label="Conta"
                    value={account ? `${account.number}-${account.digit}` : 'Em geração'}
                />
                <DetailRow label="ID da carteira" value={details.asaasWalletId} />
            </Card>

            <Button
                label="Ver saldo e sacar no Asaas"
                variant="outline"
                size="lg"
                icon={<ExternalLink size={20} color={colors.foreground} />}
                onPress={onOpenPanel}
            />
        </View>
    );
}
