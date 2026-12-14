import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { Flag, Play, UserRound, WifiOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';

import {
    RideExecutionDialog,
    type RideExecutionStep,
} from '@/components/rides/ride-execution-dialog';
import { RideMap } from '@/components/rides/ride-map';
import { headingAlong } from '@/lib/map-style';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useDriverTracking, type DriverTracking } from '@/hooks/use-driver-tracking';
import { useLiveTracking } from '@/hooks/use-live-tracking';
import type { LocationSharingState } from '@/hooks/use-location-sharing';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import { ratingHref } from '@/lib/ratings-api';
import { completeRide, startRide, type Ride } from '@/lib/rides-api';
import {
    describeRoute,
    isSharingWindowOpen,
    trackingHeadline,
    tripProgress,
    type RideTracking,
} from '@/lib/tracking-api';

const CLOCK_TICK_MS = 30_000;
const KEEP_AWAKE_TAG = 'unicarona-ride-tracking';
const MAP_BOTTOM_INSET = 200;

function KeepScreenAwake() {
    useEffect(() => {
        activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
        return () => {
            deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
        };
    }, []);
    return null;
}

export default function TrackingScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { colors } = useTheme();
    const { state, reload, update } = useLiveTracking(id);
    const [now, setNow] = useState(() => Date.now());
    const [executing, setExecuting] = useState<RideExecutionStep | null>(null);

    useEffect(() => {
        const clock = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
        return () => clearInterval(clock);
    }, []);

    const tracking = state.phase === 'done' ? state.tracking : null;
    const isDriver = tracking?.viewerRole === 'driver';
    const inWindow = !!tracking && isDriver && isSharingWindowOpen(tracking, now);
    const driverTracking = useDriverTracking();
    const followingThisRide = driverTracking.rideId === id;
    const { refresh: refreshDriverTracking } = driverTracking;
    const sharing: LocationSharingState = !inWindow
        ? { phase: 'off' }
        : followingThisRide
          ? driverTracking.state
          : { phase: 'starting' };

    useEffect(() => {
        if (inWindow && !followingThisRide) refreshDriverTracking();
    }, [inWindow, followingThisRide, refreshDriverTracking]);

    function applyRide(ride: Ride) {
        update((current) => ({
            ...current,
            status: ride.status,
            startedAt: ride.startedAt,
            completedAt: ride.completedAt,
        }));
    }

    async function confirmExecution() {
        if (!executing) return;
        try {
            if (executing === 'start') {
                applyRide(await startRide(api, id));
                toast.success('Corrida iniciada.', {
                    description: 'Os passageiros foram avisados de que você está a caminho.',
                });
            } else {
                applyRide(await completeRide(api, id));
                toast.success('Corrida concluída.');
            }
            refreshDriverTracking();
            setExecuting(null);
        } catch (cause) {
            toast.error(
                executing === 'start'
                    ? 'Não foi possível iniciar a corrida.'
                    : 'Não foi possível concluir a corrida.',
                { description: getErrorMessage(cause) }
            );
        }
    }

    const headline = tracking ? trackingHeadline(tracking) : null;

    return (
        <Screen
            title="Acompanhamento ao vivo"
            header={<TrackingHeader tracking={tracking} />}
            fixed
            className="flex-1 gap-3 py-4"
        >
            {sharing.phase === 'sharing' ? <KeepScreenAwake /> : null}
            {state.phase === 'loading' ? (
                <ActivityIndicator
                    accessibilityLabel="Carregando o trajeto"
                    color={colors.primary}
                />
            ) : state.phase === 'error' ? (
                <Card>
                    <Text className="font-bold">Não foi possível carregar o trajeto</Text>
                    <Text tone="muted">{state.message}</Text>
                    <Button label="Tentar novamente" variant="outline" onPress={reload} />
                    <Button label="Voltar" variant="ghost" onPress={() => router.back()} />
                </Card>
            ) : (
                <>
                    <View className="flex-1">
                        <RideMap
                            className="flex-1"
                            origin={state.tracking.origin}
                            destination={state.tracking.destination}
                            plannedRoute={state.tracking.plannedRoute?.path}
                            onwardRoute={state.tracking.rideRoute?.path}
                            driver={state.tracking.lastLocation}
                            heading={headingAlong(state.tracking.path)}
                            bottomInset={isDriver ? 0 : MAP_BOTTOM_INSET}
                        />

                        {headline ? (
                            <View className="absolute left-3 right-16 top-3 items-start">
                                <View className="flex-row items-center gap-1.5 rounded-full bg-live px-3 py-1.5">
                                    <View className="size-1.5 rounded-full bg-live-foreground" />
                                    <Text
                                        variant="caption"
                                        className="text-live-foreground font-bold"
                                        numberOfLines={1}
                                    >
                                        {headline}
                                    </Text>
                                </View>
                            </View>
                        ) : null}

                        {isDriver ? null : (
                            <View className="absolute bottom-3 left-3 right-3">
                                <PassengerPanel tracking={state.tracking} />
                            </View>
                        )}
                    </View>
                    {isDriver ? (
                        <DriverPanel
                            tracking={state.tracking}
                            sharing={sharing}
                            driverTracking={driverTracking}
                            onStart={() => setExecuting('start')}
                            onComplete={() => setExecuting('complete')}
                        />
                    ) : null}
                </>
            )}

            <RideExecutionDialog
                step={executing}
                onClose={() => setExecuting(null)}
                onConfirm={confirmExecution}
            />
        </Screen>
    );
}

function TrackingHeader({ tracking }: { tracking: RideTracking | null }) {
    const { colors } = useTheme();
    return (
        <View className="gap-2">
            <Text variant="subtitle" accessibilityRole="header">
                Acompanhamento ao vivo
            </Text>
            {tracking ? (
                <View className="gap-1">
                    <View className="flex-row items-center gap-2">
                        <UserRound size={16} color={colors['muted-foreground']} />
                        <Text tone="muted" className="flex-1" numberOfLines={1}>
                            {tracking.origin.label}
                        </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                        <Flag size={16} color={colors.success} />
                        <Text tone="muted" className="flex-1" numberOfLines={1}>
                            {tracking.destination.label}
                        </Text>
                    </View>
                </View>
            ) : null}
        </View>
    );
}

function ProgressBar({ progress }: { progress: number }) {
    const percent = Math.round(progress * 100);
    return (
        <View className="gap-2">
            <View className="flex-row justify-between">
                <Text variant="caption" tone="muted">
                    Progresso do trajeto
                </Text>
                <Text variant="caption" className="font-bold">
                    {percent}%
                </Text>
            </View>
            <View
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: percent }}
                className="h-2 overflow-hidden rounded-full bg-muted"
            >
                <View className="h-2 rounded-full bg-primary" style={{ width: `${percent}%` }} />
            </View>
        </View>
    );
}

function PassengerPanel({ tracking }: { tracking: RideTracking }) {
    const progress = tripProgress(tracking);
    const driver = tracking.driver;

    return (
        <Card className="gap-4">
            <View className="flex-row items-center gap-3">
                <Avatar
                    name={driver?.name ?? 'Motorista'}
                    avatarUrl={driver?.avatarUrl ?? null}
                    size={48}
                />
                <View className="flex-1 gap-0.5">
                    <Text className="font-bold" numberOfLines={1}>
                        {driver?.name ?? 'Motorista'}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                        {tracking.vehicle.model} · {tracking.vehicle.plate}
                    </Text>
                </View>
            </View>
            {progress !== null ? <ProgressBar progress={progress} /> : null}
        </Card>
    );
}

function DriverPanel({
    tracking,
    sharing,
    driverTracking,
    onStart,
    onComplete,
}: {
    tracking: RideTracking;
    sharing: LocationSharingState;
    driverTracking: DriverTracking;
    onStart: () => void;
    onComplete: () => void;
}) {
    const { colors } = useTheme();
    const progress = tripProgress(tracking);

    return (
        <Card className="gap-3 p-4">
            <View className="flex-row items-center gap-3">
                <Text variant="caption" tone="muted" className="flex-1">
                    {tracking.status === 'completed'
                        ? 'Corrida concluída. Obrigado por dirigir!'
                        : tracking.plannedRoute
                          ? describeRoute(tracking.plannedRoute)
                          : ''}
                </Text>
                {tracking.status === 'published' ? (
                    <Button
                        label="Iniciar corrida"
                        size="sm"
                        icon={<Play size={16} color={colors['primary-foreground']} />}
                        onPress={onStart}
                    />
                ) : null}
                {tracking.status === 'completed' ? (
                    <Button
                        label="Avaliar passageiros"
                        size="sm"
                        onPress={() => router.push(ratingHref(tracking.rideId))}
                    />
                ) : null}
                {tracking.status === 'in_progress' ? (
                    <Button
                        label="Concluir corrida"
                        size="sm"
                        icon={<Flag size={16} color={colors['primary-foreground']} />}
                        onPress={onComplete}
                    />
                ) : null}
            </View>
            {progress !== null && tracking.status === 'in_progress' ? (
                <ProgressBar progress={progress} />
            ) : null}
            <SharingProblem sharing={sharing} driverTracking={driverTracking} />
        </Card>
    );
}

function SharingProblem({
    sharing,
    driverTracking,
}: {
    sharing: LocationSharingState;
    driverTracking: DriverTracking;
}) {
    const { colors } = useTheme();

    if (sharing.phase === 'denied') {
        return (
            <View className="gap-2">
                <Text tone="danger">Permita a localização para os passageiros verem você.</Text>
                <Button
                    label="Permitir localização"
                    variant="outline"
                    onPress={driverTracking.retry}
                />
            </View>
        );
    }
    if (sharing.phase === 'blocked') {
        return (
            <View className="gap-2">
                <Text tone="danger">
                    A localização está bloqueada nas configurações do celular.
                </Text>
                <Button
                    label="Abrir configurações"
                    variant="outline"
                    onPress={() => void Linking.openSettings()}
                />
            </View>
        );
    }
    if (sharing.phase === 'closed') {
        return <Text tone="muted">{sharing.message}</Text>;
    }
    if (sharing.phase === 'sharing' && sharing.failing) {
        return (
            <View className="flex-row items-center gap-2">
                <WifiOff size={18} color={colors.destructive} />
                <Text tone="danger" className="flex-1">
                    Sem conexão. Tentando enviar sua posição de novo.
                </Text>
            </View>
        );
    }
    if (sharing.phase === 'sharing' && !sharing.background) {
        return (
            <Text variant="caption" tone="muted">
                Minimizado, o app para de enviar. Para continuar, escolha &quot;Permitir o tempo
                todo&quot; na localização do UniCarona, nas configurações.
            </Text>
        );
    }
    return null;
}
