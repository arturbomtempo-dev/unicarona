import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Car, ChevronLeft, History, User } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { RideHistoryCard } from '@/components/rides/ride-history-card';
import { RideHistoryReceiptDialog } from '@/components/rides/ride-history-receipt-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { useMode } from '@/hooks/use-mode';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import { ratingHref } from '@/lib/ratings-api';
import { filterRideHistory, groupRideHistoryByMonth } from '@/lib/ride-history';
import { fetchRideHistory, type RideHistoryEntry, type RideHistoryRole } from '@/lib/rides-api';

const BACK_ICON_SIZE = 24;
const EMPTY_ICON_SIZE = 24;

type HistoryState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; rides: RideHistoryEntry[] };

const ROLE_OPTIONS: readonly SegmentedControlOption<RideHistoryRole>[] = [
    { value: 'passenger', label: 'Passageiro', icon: User },
    { value: 'driver', label: 'Motorista', icon: Car },
];

const EMPTY_MESSAGE: Record<RideHistoryRole, { title: string; description: string }> = {
    passenger: {
        title: 'Nenhuma viagem como passageiro',
        description:
            'As caronas que você pegar aparecem aqui depois que o motorista concluir a corrida.',
    },
    driver: {
        title: 'Nenhuma carona oferecida concluída',
        description:
            'As caronas que você oferecer aparecem aqui assim que você concluir a corrida.',
    },
};

function HistoryHeader() {
    const { colors } = useTheme();
    return (
        <View className="gap-3">
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Voltar"
                hitSlop={8}
                onPress={() => router.back()}
                className="-ml-2 size-11 items-center justify-center rounded-full active:bg-accent"
            >
                <ChevronLeft size={BACK_ICON_SIZE} color={colors.foreground} />
            </Pressable>
            <View className="gap-1">
                <Text variant="title">Histórico de caronas</Text>
                <Text tone="muted">
                    Suas caronas concluídas como passageiro e como motorista, agrupadas por mês.
                </Text>
            </View>
        </View>
    );
}

export default function RideHistoryScreen() {
    const { colors } = useTheme();
    const { mode } = useMode();
    const { user } = useSession();
    const { role: requestedRole } = useLocalSearchParams<{ role?: string | string[] }>();
    const initialRole =
        requestedRole === 'driver' || requestedRole === 'passenger' ? requestedRole : mode;
    const [selection, setSelection] = useState({ initialRole, role: initialRole });
    if (selection.initialRole !== initialRole) {
        setSelection({ initialRole, role: initialRole });
    }
    const role = selection.role;
    const [state, setState] = useState<HistoryState>({ phase: 'loading' });
    const [selected, setSelected] = useState<RideHistoryEntry | null>(null);

    const request = useCallback(
        () =>
            fetchRideHistory(api)
                .then((rides): HistoryState => ({ phase: 'done', rides }))
                .catch((cause: unknown): HistoryState => ({
                    phase: 'error',
                    message: getErrorMessage(cause),
                })),
        []
    );

    useFocusEffect(
        useCallback(() => {
            let active = true;
            request().then((next) => {
                if (active) setState(next);
            });
            return () => {
                active = false;
            };
        }, [request])
    );

    function retry() {
        setState({ phase: 'loading' });
        request().then(setState);
    }

    const months =
        state.phase === 'done' ? groupRideHistoryByMonth(filterRideHistory(state.rides, role)) : [];
    const empty = EMPTY_MESSAGE[role];

    return (
        <Screen title="Histórico de caronas" header={<HistoryHeader />}>
            <SegmentedControl
                value={role}
                options={ROLE_OPTIONS}
                onChange={(role) => setSelection({ initialRole, role })}
                accessibilityLabel="Ver o histórico como"
                labeled
            />

            {state.phase === 'loading' ? (
                <ActivityIndicator
                    accessibilityLabel="Carregando histórico"
                    color={colors.primary}
                />
            ) : state.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar seu histórico</Text>
                    <Text tone="muted">{state.message}</Text>
                    <Button label="Tentar novamente" variant="outline" onPress={retry} />
                </Card>
            ) : months.length === 0 ? (
                <Card className="flex-row items-start gap-3">
                    <History size={EMPTY_ICON_SIZE} color={colors['muted-foreground']} />
                    <View className="flex-1 gap-1">
                        <Text className="font-bold">{empty.title}</Text>
                        <Text tone="muted">{empty.description}</Text>
                    </View>
                </Card>
            ) : (
                months.map((month) => (
                    <View key={month.key} className="gap-3">
                        <Text
                            variant="label"
                            tone="primary"
                            accessibilityRole="header"
                            className="uppercase"
                        >
                            {month.title}
                        </Text>
                        {month.rides.map((ride) => (
                            <RideHistoryCard key={ride.id} ride={ride} onPress={setSelected} />
                        ))}
                    </View>
                ))
            )}

            <RideHistoryReceiptDialog
                ride={selected}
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
