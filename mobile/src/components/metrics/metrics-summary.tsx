import { Car, CircleDollarSign, Star, Users, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { formatAverageRating, type MetricsRole, type UserMetrics } from '@/lib/metrics-api';
import { formatCents } from '@/lib/money';
import { size } from '@/theme/tokens';

export function MetricsSummary({ data, role }: { data: UserMetrics; role: MetricsRole }) {
    const { colors } = useTheme();
    const { fontScale } = useWindowDimensions();
    const [cardsWidth, setCardsWidth] = useState(0);
    const preferredCardWidth = size['control-xl'] * 2 * fontScale;
    const minimumCardWidth = Math.min(cardsWidth || preferredCardWidth, preferredCardWidth);
    const metrics = data[role];
    const isDriver = role === 'driver';
    const totalCents = isDriver ? data.driver.totalEarnedCents : data.passenger.totalSpentCents;
    const cards: {
        label: string;
        value: string;
        icon: LucideIcon;
        detail: string;
        iconClassName: string;
        iconColor: string;
        valueClassName?: string;
    }[] = [
        {
            label: isDriver ? 'Caronas oferecidas' : 'Caronas realizadas',
            value: String(metrics.completedRides),
            icon: Car,
            detail: 'Trajetos concluídos',
            iconClassName: 'bg-primary/10',
            iconColor: colors.primary,
        },
        ...(isDriver
            ? [
                  {
                      label: 'Passageiros transportados',
                      value: String(data.driver.passengersTransported),
                      icon: Users,
                      detail: 'Nas caronas concluídas',
                      iconClassName: 'bg-sky-soft',
                      iconColor: colors.sky,
                  },
              ]
            : []),
        {
            label: 'Nota média recebida',
            value: formatAverageRating(metrics.averageRating),
            icon: Star,
            detail: `${metrics.ratingCount} ${metrics.ratingCount === 1 ? 'avaliação recebida' : 'avaliações recebidas'}`,
            iconClassName: 'bg-live',
            iconColor: colors['live-foreground'],
            valueClassName: metrics.averageRating === null ? 'text-sm' : undefined,
        },
    ];

    return (
        <View className="gap-4">
            <Card className="gap-3 border-primary/20 bg-primary/10 p-6">
                <CircleDollarSign size={28} color={colors.primary} />
                <Text variant="label" tone="primary">
                    {isDriver ? 'Total arrecadado' : 'Total gasto em caronas'}
                </Text>
                <Text className="text-3xl font-extrabold">{formatCents(totalCents)}</Text>
                <Text tone="muted">Em todo o seu histórico de caronas concluídas.</Text>
            </Card>
            <View
                className="flex-row flex-wrap gap-2"
                onLayout={({ nativeEvent }) => setCardsWidth(nativeEvent.layout.width)}
            >
                {cards.map(
                    ({
                        label,
                        value,
                        icon: Icon,
                        detail,
                        iconClassName,
                        iconColor,
                        valueClassName,
                    }) => (
                        <Card
                            key={label}
                            className={cn('flex-1 gap-4', isDriver ? 'px-3.5 py-5' : 'p-5')}
                            style={{ minWidth: minimumCardWidth }}
                        >
                            <View
                                className={cn(
                                    'size-10 items-center justify-center rounded-full',
                                    iconClassName
                                )}
                            >
                                <Icon size={22} color={iconColor} />
                            </View>
                            <View className="gap-1">
                                <Text variant="subtitle" className={valueClassName}>
                                    {value}
                                </Text>
                                <Text variant="caption" tone="muted">
                                    {label}
                                </Text>
                                <Text variant="caption" tone="muted">
                                    {detail}
                                </Text>
                            </View>
                        </Card>
                    )
                )}
            </View>
            {metrics.completedRides === 0 ? (
                <Card className="gap-1">
                    <Text className="font-bold">Seu histórico começa na primeira carona</Text>
                    <Text tone="muted">
                        {isDriver
                            ? 'Conclua uma carona como motorista para acompanhar seus resultados aqui.'
                            : 'Pegue uma carona e, quando a corrida for concluída, seus resultados aparecem aqui.'}
                    </Text>
                </Card>
            ) : null}
        </View>
    );
}
