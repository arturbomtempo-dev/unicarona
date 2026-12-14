import { PlaceField } from '@/components/rides/place-field';
import { RequestRideDialog } from '@/components/rides/request-ride-dialog';
import { RideSearchCard } from '@/components/rides/ride-search-card';
import { RideSearchSummary } from '@/components/rides/ride-search-summary';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/form-field';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useRideRequestRefresh } from '@/hooks/use-ride-request-refresh';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError, getErrorMessage } from '@/lib/api';
import { formatLongDate } from '@/lib/calendar';
import { searchPlaceSuggestions, type PlaceSuggestion } from '@/lib/places-api';
import { driverProfileHref } from '@/lib/public-profile';
import { createRideRequest } from '@/lib/ride-requests-api';
import {
    emptyRideSearchValues,
    isPastSearchDay,
    mapRideSearchApiError,
    toSearchRidesInput,
    validateRideSearch,
    type RideSearchErrors,
    type RideSearchField,
    type RideSearchValues,
} from '@/lib/ride-search-form';
import { searchRides, type RideSearchResult, type SearchRidesInput } from '@/lib/rides-api';
import { TRIPS_ROUTE } from '@/lib/routes';
import { router } from 'expo-router';
import { MapPinned, Search, SearchX, X } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View } from 'react-native';
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    FadeOut,
    LayoutAnimationConfig,
} from 'react-native-reanimated';

interface SearchedRoute {
    origin: PlaceSuggestion;
    destination: PlaceSuggestion;
    date: Date;
}

type SearchState =
    | { phase: 'idle' }
    | { phase: 'loading' }
    | { phase: 'error'; message: string; input: SearchRidesInput; searched: SearchedRoute }
    | { phase: 'done'; rides: RideSearchResult[]; searched: SearchedRoute };

const SWAP_IN_MS = 260;
const SWAP_OUT_MS = 120;
const RESULTS_IN_MS = 220;

const searchRidePlaces = (term: string) => searchPlaceSuggestions(api, term);

function foundLabel(count: number): string {
    return count === 1 ? '1 carona encontrada' : `${count} caronas encontradas`;
}

export default function SearchScreen() {
    const { colors } = useTheme();
    const [values, setValues] = useState<RideSearchValues>(() => emptyRideSearchValues());
    const [serverErrors, setServerErrors] = useState<RideSearchErrors>({});
    const [touched, setTouched] = useState<Set<RideSearchField>>(new Set());
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [search, setSearch] = useState<SearchState>({ phase: 'idle' });
    const [selected, setSelected] = useState<RideSearchResult | null>(null);
    const [formOpen, setFormOpen] = useState(true);
    const latestSearch = useRef(0);
    const shownSearch = useRef<SearchRidesInput | null>(null);
    const refreshing = useRef(false);

    const errors = validateRideSearch(values);
    const searching = search.phase === 'loading';

    function change<K extends RideSearchField>(field: K, value: RideSearchValues[K]) {
        setValues((current) => ({ ...current, [field]: value }));
        setServerErrors((current) => ({ ...current, [field]: undefined }));
        setTouched((current) => new Set(current).add(field));
    }

    function clearPlace(field: 'origin' | 'destination') {
        setValues((current) => ({ ...current, [field]: null }));
        setServerErrors((current) => ({ ...current, [field]: undefined }));
    }

    function errorFor(field: RideSearchField): string | undefined {
        const shown = touched.has(field) || submitAttempted;
        return (shown ? errors[field] : undefined) ?? serverErrors[field];
    }

    async function run(input: SearchRidesInput, searched: SearchedRoute) {
        const searchId = ++latestSearch.current;
        shownSearch.current = null;
        setSearch({ phase: 'loading' });
        try {
            const rides = await searchRides(api, input);
            if (searchId !== latestSearch.current) return;
            shownSearch.current = input;
            setSearch({ phase: 'done', rides, searched });
            setFormOpen(false);
        } catch (cause) {
            if (searchId !== latestSearch.current) return;
            const mapped = mapRideSearchApiError(
                cause instanceof ApiError ? cause : new ApiError('network', 'Network error')
            );
            setServerErrors(mapped.fields);
            setSearch(
                mapped.general
                    ? { phase: 'error', message: mapped.general, input, searched }
                    : { phase: 'idle' }
            );
        }
    }

    const refreshResults = useCallback(() => {
        const input = shownSearch.current;
        if (!input || refreshing.current || isPastSearchDay(input)) return;
        const searchId = latestSearch.current;
        refreshing.current = true;
        searchRides(api, input)
            .then((rides) => {
                if (searchId !== latestSearch.current) return;
                setSearch((current) =>
                    current.phase === 'done' ? { ...current, rides } : current
                );
            })
            .catch(() => undefined)
            .finally(() => {
                refreshing.current = false;
            });
    }, []);

    useRideRequestRefresh(TRIPS_ROUTE, refreshResults);

    function submit() {
        setSubmitAttempted(true);
        const { origin, destination, date } = values;
        if (Object.keys(errors).length > 0 || searching || !origin || !destination || !date) {
            return;
        }
        Keyboard.dismiss();
        void run(toSearchRidesInput(values), { origin, destination, date });
    }

    function retry() {
        if (search.phase === 'error') void run(search.input, search.searched);
    }

    function closeForm() {
        if (search.phase !== 'done') return;
        setValues({ ...search.searched });
        setServerErrors({});
        setTouched(new Set());
        setSubmitAttempted(false);
        setFormOpen(false);
    }

    function openDriverProfile(ride: RideSearchResult) {
        setSelected(null);
        router.push(
            driverProfileHref({
                ...ride.driver,
                rating: null,
                ridesCount: 0,
            })
        );
    }

    function openRide(ride: RideSearchResult) {
        if (ride.myRequestStatus) {
            router.navigate(TRIPS_ROUTE);
            return;
        }
        setSelected(ride);
    }

    function markRequested(rideId: string) {
        latestSearch.current += 1;
        setSearch((current) =>
            current.phase === 'done'
                ? {
                      ...current,
                      rides: current.rides.map((ride) =>
                          ride.id === rideId ? { ...ride, myRequestStatus: 'pending' } : ride
                      ),
                  }
                : current
        );
    }

    async function confirmRequest(ride: RideSearchResult) {
        try {
            await createRideRequest(api, ride.id);
            markRequested(ride.id);
            setSelected(null);
            toast.success('Pedido enviado.', {
                description: 'Aguarde a resposta do motorista na aba Viagens.',
            });
        } catch (cause) {
            toast.error('Não foi possível enviar o pedido.', {
                description: getErrorMessage(cause),
            });
        }
    }

    return (
        <Screen title="Buscar carona" description="Encontre horários que combinam com sua rotina.">
            <LayoutAnimationConfig skipEntering>
                {search.phase === 'done' && !formOpen ? (
                    <Animated.View
                        key="summary"
                        entering={FadeInUp.duration(SWAP_IN_MS)}
                        exiting={FadeOut.duration(SWAP_OUT_MS)}
                    >
                        <RideSearchSummary
                            origin={search.searched.origin.label}
                            destination={search.searched.destination.label}
                            date={search.searched.date}
                            onPress={() => setFormOpen(true)}
                        />
                    </Animated.View>
                ) : (
                    <Animated.View
                        key="form"
                        entering={FadeInDown.duration(SWAP_IN_MS)}
                        exiting={FadeOut.duration(SWAP_OUT_MS)}
                    >
                        <Card>
                            {search.phase === 'done' ? (
                                <View className="flex-row items-center justify-between gap-3">
                                    <Text variant="subtitle">Editar busca</Text>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel="Fechar edição da busca"
                                        hitSlop={8}
                                        onPress={closeForm}
                                        className="size-10 items-center justify-center rounded-full active:bg-accent"
                                    >
                                        <X size={20} color={colors['muted-foreground']} />
                                    </Pressable>
                                </View>
                            ) : null}
                            <FormField label="De onde você sai?" error={errorFor('origin')}>
                                <PlaceField
                                    search={searchRidePlaces}
                                    placeholder="Digite o endereço de origem"
                                    initialPlace={values.origin}
                                    onChange={(place) => change('origin', place)}
                                    onClear={() => clearPlace('origin')}
                                />
                            </FormField>
                            <FormField label="Para onde você vai?" error={errorFor('destination')}>
                                <PlaceField
                                    search={searchRidePlaces}
                                    placeholder="Digite o endereço de destino"
                                    initialPlace={values.destination}
                                    onChange={(place) => change('destination', place)}
                                    onClear={() => clearPlace('destination')}
                                />
                            </FormField>
                            <FormField label="Quando?" error={errorFor('date')}>
                                <DatePicker
                                    label="Quando"
                                    value={values.date}
                                    onChange={(date) => change('date', date)}
                                    invalid={!!errorFor('date')}
                                />
                            </FormField>
                            <Button
                                label="Buscar caronas"
                                variant="gradient"
                                size="lg"
                                loading={searching}
                                icon={<Search size={20} color={colors['primary-foreground']} />}
                                onPress={submit}
                            />
                        </Card>
                    </Animated.View>
                )}

                <Animated.View key={search.phase} entering={FadeIn.duration(RESULTS_IN_MS)}>
                    <View className="gap-6">
                        {search.phase === 'idle' ? (
                            <Card className="flex-row items-start gap-3">
                                <MapPinned size={24} color={colors.primary} />
                                <View className="flex-1 gap-1">
                                    <Text className="font-bold">Para onde vamos?</Text>
                                    <Text tone="muted">
                                        Escolha a origem, o destino e o dia. Mostramos as caronas
                                        que saem a até 1 km da sua origem e chegam a até 1 km do seu
                                        destino.
                                    </Text>
                                </View>
                            </Card>
                        ) : search.phase === 'loading' ? (
                            <ActivityIndicator
                                accessibilityLabel="Buscando caronas"
                                color={colors.primary}
                            />
                        ) : search.phase === 'error' ? (
                            <Card>
                                <Text className="font-bold">
                                    Não foi possível buscar as caronas
                                </Text>
                                <Text tone="muted">{search.message}</Text>
                                <Button
                                    label="Tentar novamente"
                                    variant="outline"
                                    onPress={retry}
                                />
                            </Card>
                        ) : search.rides.length === 0 ? (
                            <Card className="flex-row items-start gap-3">
                                <SearchX size={24} color={colors['muted-foreground']} />
                                <View className="flex-1 gap-1">
                                    <Text className="font-bold">Nenhuma carona encontrada</Text>
                                    <Text tone="muted">
                                        Tente outro dia ou um endereço perto do seu. Caronas que
                                        saem em 30 minutos ou menos não aparecem, porque já não dá
                                        para pedir vaga.
                                    </Text>
                                </View>
                            </Card>
                        ) : (
                            <>
                                <View className="gap-1">
                                    <Text variant="subtitle" accessibilityRole="header">
                                        {foundLabel(search.rides.length)}
                                    </Text>
                                    <Text tone="muted">
                                        Para {formatLongDate(search.searched.date)}, do destino mais
                                        perto do seu para o mais distante.
                                    </Text>
                                </View>
                                {search.rides.map((ride) => (
                                    <RideSearchCard
                                        key={ride.id}
                                        ride={ride}
                                        onPress={openRide}
                                        onDriverPress={openDriverProfile}
                                    />
                                ))}
                            </>
                        )}
                    </View>
                </Animated.View>
            </LayoutAnimationConfig>

            <RequestRideDialog
                ride={selected}
                onClose={() => setSelected(null)}
                onConfirm={confirmRequest}
                onDriverPress={openDriverProfile}
            />
        </Screen>
    );
}
