import { router, useFocusEffect } from 'expo-router';
import {
    ArrowDown,
    CarFront,
    CircleDollarSign,
    Plus,
    Wallet as WalletIcon,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { CancelRideDialog } from '@/components/rides/cancel-ride-dialog';
import { EditRideDialog } from '@/components/rides/edit-ride-dialog';
import { PlaceField } from '@/components/rides/place-field';
import { PublishedRideCard } from '@/components/rides/published-ride-card';
import {
    RideExecutionDialog,
    type RideExecutionStep,
} from '@/components/rides/ride-execution-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useDriverTracking } from '@/hooks/use-driver-tracking';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError, getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatCents } from '@/lib/money';
import { searchPlaceSuggestions } from '@/lib/places-api';
import {
    emptyRideValues,
    mapRideApiError,
    maskTime,
    PLATE_PLACEHOLDER,
    SEAT_OPTIONS,
    TIME_PLACEHOLDER,
    toPublishRideInput,
    validateRide,
    type RideErrors,
    type RideField,
    type RideValues,
} from '@/lib/ride-form';
import {
    cancelRide,
    completeRide,
    fetchMyRides,
    fetchRidePricing,
    publishRide,
    startRide,
    updateRide,
    type Ride,
    type RidePrice,
    type UpdateRideInput,
} from '@/lib/rides-api';
import { HOME_ROUTE, WALLET_ROUTE } from '@/lib/routes';
import { trackingHref } from '@/lib/tracking-api';
import { fetchWallet, type Wallet } from '@/lib/wallet-api';

type WalletCheck = { phase: 'loading' } | { phase: 'done'; wallet: Wallet | null };
type RidesState =
    { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'done'; rides: Ride[] };

const searchRidePlaces = (term: string) => searchPlaceSuggestions(api, term);

const byDeparture = (rides: Ride[]) =>
    [...rides].sort((a, b) => a.departureAt.localeCompare(b.departureAt));

const CLOCK_TICK_MS = 30_000;

export default function OfferRideScreen() {
    const { colors } = useTheme();
    const { user } = useSession();
    const [check, setCheck] = useState<WalletCheck>({ phase: 'loading' });
    const isDriver = user?.offersRides ?? false;

    useFocusEffect(
        useCallback(() => {
            if (!isDriver) return;
            fetchWallet(api)
                .then((wallet) => setCheck({ phase: 'done', wallet }))
                .catch(() => setCheck({ phase: 'done', wallet: null }));
        }, [isDriver])
    );

    if (!isDriver) {
        return (
            <Screen title="Oferecer carona" description="Publique, edite ou cancele suas caronas.">
                <Card>
                    <Text className="font-bold">Ative o modo motorista para oferecer caronas</Text>
                    <Text tone="muted">
                        No perfil, escolha a perspectiva Motorista. Depois crie sua carteira para
                        receber o valor de cada carona.
                    </Text>
                    <Button
                        label="Ir para o perfil"
                        variant="gradient"
                        icon={<CarFront size={20} color={colors['primary-foreground']} />}
                        onPress={() => router.navigate(HOME_ROUTE)}
                    />
                </Card>
            </Screen>
        );
    }

    if (check.phase === 'loading' || check.wallet?.status !== 'active') {
        return (
            <Screen title="Oferecer carona" description="Publique, edite ou cancele suas caronas.">
                <Card>
                    {check.phase === 'loading' ? (
                        <ActivityIndicator
                            accessibilityLabel="Verificando a carteira"
                            color={colors.primary}
                        />
                    ) : (
                        <>
                            <Text className="font-bold">
                                Crie a sua carteira para oferecer caronas
                            </Text>
                            <Text tone="muted">
                                {check.wallet
                                    ? 'O cadastro da sua carteira ainda está em andamento. Acompanhe até ele terminar.'
                                    : 'Você precisa de uma carteira para receber o valor de cada carona.'}
                            </Text>
                            <Button
                                label={check.wallet ? 'Acompanhar cadastro' : 'Criar carteira'}
                                variant="gradient"
                                icon={<WalletIcon size={20} color={colors['primary-foreground']} />}
                                onPress={() => router.push(WALLET_ROUTE)}
                            />
                        </>
                    )}
                </Card>
            </Screen>
        );
    }

    return <OfferRideContent />;
}

function OfferRideContent() {
    const { colors } = useTheme();
    const [values, setValues] = useState<RideValues>(emptyRideValues);
    const [serverErrors, setServerErrors] = useState<RideErrors>({});
    const [touched, setTouched] = useState<Set<RideField>>(new Set());
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [price, setPrice] = useState<RidePrice | null>(null);
    const [priceFailed, setPriceFailed] = useState(false);
    const [rides, setRides] = useState<RidesState>({ phase: 'loading' });
    const [editing, setEditing] = useState<Ride | null>(null);
    const [cancelling, setCancelling] = useState<Ride | null>(null);
    const { refresh: refreshDriverTracking } = useDriverTracking();
    const [executing, setExecuting] = useState<{ ride: Ride; step: RideExecutionStep } | null>(
        null
    );
    const [now, setNow] = useState(() => Date.now());
    const scrollRef = useRef<ScrollView>(null);
    const publishedRidesY = useRef(0);

    const errors = validateRide(values);
    const publishedCount = rides.phase === 'done' ? rides.rides.length : null;

    const loadPrice = useCallback(() => {
        setPriceFailed(false);
        fetchRidePricing(api)
            .then(setPrice)
            .catch(() => setPriceFailed(true));
    }, []);

    const loadRides = useCallback(() => {
        setRides({ phase: 'loading' });
        fetchMyRides(api)
            .then((list) => setRides({ phase: 'done', rides: list }))
            .catch((cause: unknown) =>
                setRides({ phase: 'error', message: getErrorMessage(cause) })
            );
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadPrice();
            loadRides();
            setNow(Date.now());
            const clock = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
            return () => clearInterval(clock);
        }, [loadPrice, loadRides])
    );

    function change<K extends RideField>(field: K, value: RideValues[K]) {
        setValues((current) => ({ ...current, [field]: value }));
        setServerErrors((current) => ({
            ...current,
            [field]: undefined,
        }));
    }

    function touch(field: RideField) {
        setTouched((current) => new Set(current).add(field));
    }

    function errorFor(field: RideField): string | undefined {
        const shown = touched.has(field) || submitAttempted;
        return (shown ? errors[field] : undefined) ?? serverErrors[field];
    }

    function updateList(update: (list: Ride[]) => Ride[]) {
        setRides((current) =>
            current.phase === 'done'
                ? { phase: 'done', rides: byDeparture(update(current.rides)) }
                : current
        );
    }

    async function submit() {
        setSubmitAttempted(true);
        if (Object.keys(errors).length > 0 || saving) return;

        setSaving(true);
        try {
            const ride = await publishRide(api, toPublishRideInput(values));
            toast.success('Carona publicada.', {
                description: 'Ela já aparece para os passageiros na busca.',
            });
            setValues(emptyRideValues());
            setTouched(new Set());
            setSubmitAttempted(false);
            setFormKey((key) => key + 1);
            if (rides.phase === 'done') updateList((list) => [...list, ride]);
            else loadRides();
        } catch (cause) {
            const mapped = mapRideApiError(
                cause instanceof ApiError ? cause : new ApiError('network', 'Network error')
            );
            setServerErrors(mapped.fields);
            if (mapped.general) {
                toast.error('Não foi possível publicar a carona.', { description: mapped.general });
            }
        } finally {
            setSaving(false);
        }
    }

    async function saveEdit(ride: Ride, update: UpdateRideInput) {
        try {
            const updated = await updateRide(api, ride.id, update);
            updateList((list) => list.map((item) => (item.id === updated.id ? updated : item)));
            toast.success('Carona atualizada.');
            setEditing(null);
            return undefined;
        } catch (cause) {
            const mapped = mapRideApiError(
                cause instanceof ApiError ? cause : new ApiError('network', 'Network error')
            );
            return mapped.fields.time ?? mapped.fields.seats ?? mapped.general;
        }
    }

    async function confirmCancel() {
        if (!cancelling) return;
        try {
            const cancelled = await cancelRide(api, cancelling.id);
            updateList((list) => list.filter((item) => item.id !== cancelled.id));
            refreshDriverTracking();
            toast.success('Carona cancelada.');
            setCancelling(null);
        } catch (cause) {
            toast.error('Não foi possível cancelar a carona.', {
                description: getErrorMessage(cause),
            });
        }
    }

    async function confirmExecution() {
        if (!executing) return;
        const { ride, step } = executing;
        try {
            if (step === 'start') {
                const started = await startRide(api, ride.id);
                updateList((list) => list.map((item) => (item.id === started.id ? started : item)));
                toast.success('Corrida iniciada.', {
                    description: 'Os passageiros foram avisados de que você está a caminho.',
                });
                setExecuting(null);
                refreshDriverTracking();
                router.push(trackingHref(started.id));
                return;
            } else {
                const completed = await completeRide(api, ride.id);
                updateList((list) => list.filter((item) => item.id !== completed.id));
                refreshDriverTracking();
                toast.success('Corrida concluída.');
            }
            setExecuting(null);
        } catch (cause) {
            toast.error(
                step === 'start'
                    ? 'Não foi possível iniciar a corrida.'
                    : 'Não foi possível concluir a corrida.',
                { description: getErrorMessage(cause) }
            );
        }
    }

    return (
        <Screen
            title="Oferecer carona"
            description="Compartilhe seu trajeto com estudantes verificados."
            scrollRef={scrollRef}
        >
            <Button
                label={
                    publishedCount
                        ? `Ver caronas publicadas (${publishedCount})`
                        : 'Ver caronas publicadas'
                }
                variant="secondary"
                icon={<ArrowDown size={20} color={colors['secondary-foreground']} />}
                onPress={() =>
                    scrollRef.current?.scrollTo({ y: publishedRidesY.current, animated: true })
                }
            />

            <Card key={formKey}>
                <FormField label="Origem" error={errorFor('origin')}>
                    <PlaceField
                        search={searchRidePlaces}
                        placeholder="De onde você sai?"
                        onChange={(place) => {
                            change('origin', place);
                            touch('origin');
                        }}
                        onClear={() => change('origin', null)}
                    />
                </FormField>
                <FormField label="Destino" error={errorFor('destination')}>
                    <PlaceField
                        search={searchRidePlaces}
                        placeholder="Para onde você vai?"
                        onChange={(place) => {
                            change('destination', place);
                            touch('destination');
                        }}
                        onClear={() => change('destination', null)}
                    />
                </FormField>
                <View className="flex-row gap-3">
                    <View className="flex-1">
                        <FormField label="Data" error={errorFor('date')}>
                            <DatePicker
                                value={values.date}
                                onChange={(date) => {
                                    change('date', date);
                                    touch('date');
                                }}
                                invalid={!!errorFor('date')}
                            />
                        </FormField>
                    </View>
                    <View className="flex-1">
                        <FormField label="Horário" error={errorFor('time')}>
                            <Input
                                value={values.time}
                                onChangeText={(value) => change('time', maskTime(value))}
                                onBlur={() => touch('time')}
                                keyboardType="number-pad"
                                placeholder={TIME_PLACEHOLDER}
                                accessibilityLabel="Horário"
                                invalid={!!errorFor('time')}
                                editable={!saving}
                            />
                        </FormField>
                    </View>
                </View>
                <FormField label="Vagas">
                    <View className="flex-row gap-2" accessibilityRole="radiogroup">
                        {SEAT_OPTIONS.map((option) => {
                            const selected = values.seats === Number(option);
                            return (
                                <Pressable
                                    key={option}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: selected }}
                                    accessibilityLabel={`${option} vagas`}
                                    onPress={() => change('seats', Number(option))}
                                    className={cn(
                                        'h-control-md flex-1 items-center justify-center rounded-full border',
                                        selected
                                            ? 'border-primary bg-primary'
                                            : 'border-input bg-card active:bg-accent'
                                    )}
                                >
                                    <Text
                                        className={cn(
                                            'font-bold',
                                            selected && 'text-primary-foreground'
                                        )}
                                    >
                                        {option}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </FormField>
                <FormField label="Modelo do carro" error={errorFor('vehicleModel')}>
                    <Input
                        value={values.vehicleModel}
                        onChangeText={(value) => change('vehicleModel', value)}
                        onBlur={() => touch('vehicleModel')}
                        placeholder="Ex.: Chevrolet Onix 2022"
                        accessibilityLabel="Modelo do carro"
                        invalid={!!errorFor('vehicleModel')}
                        editable={!saving}
                    />
                </FormField>
                <FormField label="Placa" error={errorFor('vehiclePlate')}>
                    <Input
                        value={values.vehiclePlate}
                        onChangeText={(value) => change('vehiclePlate', value.toUpperCase())}
                        onBlur={() => touch('vehiclePlate')}
                        placeholder={PLATE_PLACEHOLDER}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        maxLength={8}
                        accessibilityLabel="Placa"
                        invalid={!!errorFor('vehiclePlate')}
                        editable={!saving}
                    />
                </FormField>

                <View className="gap-2 rounded-2xl bg-accent p-4">
                    {price ? (
                        <>
                            <View className="flex-row justify-between">
                                <Text>Tarifa fixa</Text>
                                <Text className="font-bold">{formatCents(price.fareCents)}</Text>
                            </View>
                            <View className="flex-row justify-between">
                                <Text>Taxa de serviço</Text>
                                <Text className="font-bold">{formatCents(price.feeCents)}</Text>
                            </View>
                            <View className="flex-row items-center justify-between gap-3 border-t border-border pt-3">
                                <Text className="flex-1 font-bold">Total do passageiro</Text>
                                <View className="flex-row items-center gap-2">
                                    <Text tone="primary" className="text-xl font-extrabold">
                                        {formatCents(price.totalCents)}
                                    </Text>
                                    <CircleDollarSign size={20} color={colors.foreground} />
                                </View>
                            </View>
                        </>
                    ) : priceFailed ? (
                        <View className="flex-row items-center justify-between gap-3">
                            <Text tone="muted" className="flex-1">
                                Não foi possível carregar o preço.
                            </Text>
                            <Button
                                label="Tentar de novo"
                                variant="ghost"
                                size="sm"
                                onPress={loadPrice}
                            />
                        </View>
                    ) : (
                        <ActivityIndicator
                            accessibilityLabel="Carregando o preço"
                            color={colors.primary}
                        />
                    )}
                </View>

                <Button
                    label="Publicar carona"
                    variant="gradient"
                    size="lg"
                    loading={saving}
                    icon={<Plus size={20} color={colors['primary-foreground']} />}
                    onPress={submit}
                />
            </Card>

            <View
                className="gap-1"
                onLayout={(event) => {
                    publishedRidesY.current = event.nativeEvent.layout.y;
                }}
            >
                <Text variant="subtitle" accessibilityRole="header">
                    Caronas publicadas
                </Text>
                <Text tone="muted">
                    Suas caronas que ainda vão acontecer, da mais próxima para a mais distante.
                </Text>
            </View>

            {rides.phase === 'loading' ? (
                <ActivityIndicator
                    accessibilityLabel="Carregando suas caronas"
                    color={colors.primary}
                />
            ) : rides.phase === 'error' ? (
                <Card>
                    <Text>{rides.message}</Text>
                    <Button label="Tentar de novo" variant="outline" onPress={loadRides} />
                </Card>
            ) : rides.rides.length === 0 ? (
                <Card>
                    <Text className="font-bold">Nenhuma carona publicada</Text>
                    <Text tone="muted">
                        Preencha o formulário para oferecer sua primeira carona.
                    </Text>
                </Card>
            ) : (
                rides.rides.map((ride) => (
                    <PublishedRideCard
                        key={ride.id}
                        ride={ride}
                        now={now}
                        onEdit={setEditing}
                        onCancel={setCancelling}
                        onStart={(item) => setExecuting({ ride: item, step: 'start' })}
                        onComplete={(item) => setExecuting({ ride: item, step: 'complete' })}
                        onOpenTracking={(item) => router.push(trackingHref(item.id))}
                    />
                ))
            )}

            <EditRideDialog ride={editing} onClose={() => setEditing(null)} onSave={saveEdit} />
            <CancelRideDialog
                visible={cancelling !== null}
                onClose={() => setCancelling(null)}
                onConfirm={confirmCancel}
            />
            <RideExecutionDialog
                step={executing?.step ?? null}
                onClose={() => setExecuting(null)}
                onConfirm={confirmExecution}
            />
        </Screen>
    );
}
