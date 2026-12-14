import { ActivityIndicator, Pressable, View } from 'react-native';

import { RideHistoryCard } from '@/components/rides/ride-history-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import type { RideHistoryState } from '@/hooks/use-ride-history';
import { useTheme } from '@/hooks/use-theme';
import { recentRideHistory } from '@/lib/ride-history';
import type { RideHistoryEntry, RideHistoryRole } from '@/lib/rides-api';

export interface RecentRidesProps {
    state: RideHistoryState;
    role: RideHistoryRole;
    onOpen: (ride: RideHistoryEntry) => void;
    onViewMore: () => void;
    onRetry: () => void;
}

export function RecentRides({ state, role, onOpen, onViewMore, onRetry }: RecentRidesProps) {
    const { colors } = useTheme();
    const recent = state.phase === 'done' ? recentRideHistory(state.rides, role) : null;

    return (
        <View className="gap-4">
            <View className="flex-row items-center justify-between gap-3">
                <Text variant="subtitle" accessibilityRole="header" className="flex-1">
                    Viagens recentes
                </Text>
                {recent?.hasMore ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Ver mais viagens"
                        onPress={onViewMore}
                        className="h-control-md items-center justify-center rounded-full px-3 active:bg-primary/10"
                    >
                        <Text variant="label" tone="primary">
                            Ver mais
                        </Text>
                    </Pressable>
                ) : null}
            </View>
            {state.phase === 'loading' ? (
                <ActivityIndicator
                    accessibilityLabel="Carregando viagens recentes"
                    color={colors.primary}
                />
            ) : state.phase === 'error' ? (
                <Card className="gap-3 p-4">
                    <Text className="font-bold">
                        Não foi possível carregar suas viagens recentes
                    </Text>
                    <Text tone="muted">{state.message}</Text>
                    <Button
                        label="Tentar novamente"
                        accessibilityLabel="Tentar carregar viagens recentes"
                        variant="outline"
                        onPress={onRetry}
                    />
                </Card>
            ) : recent?.rides.length ? (
                <View className="gap-3">
                    {recent.rides.map((ride) => (
                        <RideHistoryCard key={ride.id} ride={ride} onPress={onOpen} />
                    ))}
                </View>
            ) : (
                <Text tone="muted">
                    {role === 'driver'
                        ? 'Suas caronas oferecidas aparecerão aqui depois de concluídas.'
                        : 'Suas viagens como passageiro aparecerão aqui depois de concluídas.'}
                </Text>
            )}
        </View>
    );
}
