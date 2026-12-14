import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { RatingCard } from '@/components/rides/rating-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import {
    createRating,
    fetchRideRatings,
    pendingRatings,
    type RatingInput,
    type RideRatings,
} from '@/lib/ratings-api';

type LoadState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'done'; ratings: RideRatings };

export default function RateRideScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { colors } = useTheme();
    const [state, setState] = useState<LoadState>({ phase: 'loading' });

    const request = useCallback(
        () =>
            fetchRideRatings(api, id)
                .then((ratings): LoadState => ({ phase: 'done', ratings }))
                .catch((cause: unknown): LoadState => ({
                    phase: 'error',
                    message: getErrorMessage(cause),
                })),
        [id]
    );

    useEffect(() => {
        let active = true;
        request().then((next) => {
            if (active) setState(next);
        });
        return () => {
            active = false;
        };
    }, [request]);

    function load() {
        setState({ phase: 'loading' });
        request().then(setState);
    }

    async function submit(input: RatingInput) {
        try {
            const rating = await createRating(api, id, input);
            setState((current) =>
                current.phase === 'done'
                    ? {
                          phase: 'done',
                          ratings: {
                              ...current.ratings,
                              targets: current.ratings.targets.map((target) =>
                                  target.user.id === rating.rateeId ? { ...target, rating } : target
                              ),
                          },
                      }
                    : current
            );
            toast.success('Avaliação enviada. Obrigado!');
        } catch (cause) {
            toast.error('Não foi possível enviar a avaliação.', {
                description: getErrorMessage(cause),
            });
        }
    }

    const ratings = state.phase === 'done' ? state.ratings : null;
    const allDone = ratings !== null && ratings.canRate && pendingRatings(ratings).length === 0;

    return (
        <Screen
            title="Avaliar corrida"
            description="Sua avaliação ajuda outros estudantes a saber em quem confiar."
        >
            {state.phase === 'loading' ? (
                <ActivityIndicator accessibilityLabel="Carregando" color={colors.primary} />
            ) : state.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar a avaliação</Text>
                    <Text tone="muted">{state.message}</Text>
                    <Button label="Tentar novamente" variant="outline" onPress={load} />
                    <Button label="Voltar" variant="ghost" onPress={() => router.back()} />
                </Card>
            ) : !state.ratings.canRate ? (
                <Card>
                    <Text className="font-bold">A corrida ainda não terminou</Text>
                    <Text tone="muted">
                        Você poderá avaliar assim que o motorista concluir a corrida.
                    </Text>
                    <Button label="Voltar" variant="outline" onPress={() => router.back()} />
                </Card>
            ) : (
                <>
                    {state.ratings.targets.map((target) => (
                        <RatingCard key={target.user.id} target={target} onSubmit={submit} />
                    ))}
                    {allDone ? (
                        <Card className="flex-row items-center gap-3">
                            <CheckCircle2 size={24} color={colors.success} />
                            <View className="flex-1">
                                <Text className="font-bold">Tudo avaliado</Text>
                                <Text tone="muted">
                                    Você já avaliou todas as pessoas desta corrida.
                                </Text>
                            </View>
                        </Card>
                    ) : null}
                    <Button label="Voltar" variant="outline" onPress={() => router.back()} />
                </>
            )}
        </Screen>
    );
}
