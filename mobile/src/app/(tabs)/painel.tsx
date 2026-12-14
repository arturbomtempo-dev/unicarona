import { router, useFocusEffect } from 'expo-router';
import { Car, User } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { MetricsSummary } from '@/components/metrics/metrics-summary';
import { RecentRides } from '@/components/metrics/recent-rides';
import { RideHistoryReceiptDialog } from '@/components/rides/ride-history-receipt-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { useMetrics } from '@/hooks/use-metrics';
import { useMode } from '@/hooks/use-mode';
import { useRideHistory } from '@/hooks/use-ride-history';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import type { MetricsRole } from '@/lib/metrics-api';
import { ratingHref } from '@/lib/ratings-api';
import { rideHistoryHref } from '@/lib/ride-history';

const ROLE_OPTIONS: readonly SegmentedControlOption<MetricsRole>[] = [
    { value: 'passenger', label: 'Passageiro', icon: User },
    { value: 'driver', label: 'Motorista', icon: Car },
];

export default function MetricsScreen() {
    const { mode } = useMode();
    const { colors } = useTheme();
    const { user } = useSession();
    const { state, refresh } = useMetrics();
    const { state: history, refresh: refreshHistory } = useRideHistory();
    const [role, setRole] = useState<MetricsRole>(mode);
    const [selected, setSelected] = useState<{ rideId: string; userId: string } | null>(null);
    const selectedRide =
        selected && history.phase === 'done' && selected.userId === user?.id
            ? (history.rides.find((ride) => ride.id === selected.rideId && ride.role === role) ??
              null)
            : null;

    useFocusEffect(useCallback(() => setRole(mode), [mode]));

    return (
        <Screen title="Meu resumo" description="Acompanhe suas caronas e suas avaliações.">
            <SegmentedControl
                value={role}
                options={ROLE_OPTIONS}
                onChange={(next) => {
                    setSelected(null);
                    setRole(next);
                }}
                accessibilityLabel="Ver o resumo como"
                labeled
            />
            {state.phase === 'loading' ? (
                <ActivityIndicator
                    accessibilityLabel="Carregando métricas"
                    color={colors.primary}
                />
            ) : state.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar seu resumo</Text>
                    <Text tone="muted">{state.message}</Text>
                    <Button label="Tentar novamente" onPress={() => void refresh()} />
                </Card>
            ) : (
                <MetricsSummary data={state.data} role={role} />
            )}
            <RecentRides
                state={history}
                role={role}
                onOpen={(ride) => setSelected({ rideId: ride.id, userId: user?.id ?? '' })}
                onViewMore={() => router.push(rideHistoryHref(role))}
                onRetry={() => void refreshHistory()}
            />
            <Button
                label="Ver histórico de caronas"
                variant="outline"
                onPress={() => router.push(rideHistoryHref(role))}
            />
            <RideHistoryReceiptDialog
                ride={selectedRide}
                viewerName={user?.name ?? ''}
                onClose={() => setSelected(null)}
                onRate={(ride) => {
                    setSelected(null);
                    router.push(ratingHref(ride.id));
                }}
            />
        </Screen>
    );
}
