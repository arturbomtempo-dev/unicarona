import { CircleDollarSign, Users, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { formatCents } from '@/lib/money';

export interface HomeDriverMetricsProps {
    monthlyEarningsCents: number;
    passengersTransported: number;
}

function MetricCard({
    icon: Icon,
    iconClassName,
    iconColor,
    value,
    label,
}: {
    icon: LucideIcon;
    iconClassName: string;
    iconColor: string;
    value: string;
    label: string;
}) {
    return (
        <Card className="flex-1 gap-3">
            <View className={cn('size-11 items-center justify-center rounded-full', iconClassName)}>
                <Icon size={20} color={iconColor} />
            </View>
            <View className="gap-0.5">
                <Text variant="subtitle">{value}</Text>
                <Text variant="caption" tone="muted">
                    {label}
                </Text>
            </View>
        </Card>
    );
}

export function HomeDriverMetrics({
    monthlyEarningsCents,
    passengersTransported,
}: HomeDriverMetricsProps) {
    const { colors } = useTheme();

    return (
        <View className="flex-row gap-3">
            <MetricCard
                icon={CircleDollarSign}
                iconClassName="bg-live"
                iconColor={colors['live-foreground']}
                value={formatCents(monthlyEarningsCents)}
                label="Arrecadado neste mês"
            />
            <MetricCard
                icon={Users}
                iconClassName="bg-sky-soft"
                iconColor={colors.sky}
                value={String(passengersTransported)}
                label="Passageiros transportados"
            />
        </View>
    );
}
