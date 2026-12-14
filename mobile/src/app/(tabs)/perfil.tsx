import { router, useFocusEffect } from 'expo-router';
import {
    ChartNoAxesColumn,
    Car,
    ChevronRight,
    CircleHelp,
    History,
    KeyRound,
    LoaderCircle,
    LogOut,
    Mail,
    Moon,
    Pencil,
    ShieldCheck,
    Smartphone,
    Star,
    Sun,
    Trash2,
    User as UserIcon,
    Wallet,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ListTile } from '@/components/ui/list-tile';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import { useMetrics } from '@/hooks/use-metrics';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import { clearRegisteredDevice, removeRegisteredDevice } from '@/lib/device-notifications';
import { formatAverageRating } from '@/lib/metrics-api';
import {
    CHANGE_PASSWORD_ROUTE,
    EDIT_PROFILE_ROUTE,
    HELP_CENTER_ROUTE,
    METRICS_ROUTE,
    NOTIFICATIONS_ROUTE,
    RIDE_HISTORY_ROUTE,
    WALLET_ROUTE,
} from '@/lib/routes';
import type { ThemePreference } from '@/lib/theme-preference';
import { formatPhone } from '@/lib/user-display';
import { deleteAccount, setOffersRides } from '@/lib/users-api';
import { fetchWallet, type Wallet as DriverWallet } from '@/lib/wallet-api';

const THEME_OPTIONS: readonly SegmentedControlOption<ThemePreference>[] = [
    { value: 'system', label: 'Sistema', icon: Smartphone },
    { value: 'light', label: 'Claro', icon: Sun },
    { value: 'dark', label: 'Escuro', icon: Moon },
];

const WALLET_BADGE = {
    none: { label: 'Não criada', variant: 'muted' },
    in_progress: { label: 'Em andamento', variant: 'warning' },
    active: { label: 'Ativa', variant: 'success' },
} as const;

const PERSPECTIVE_OPTIONS = [
    { value: true, label: 'Motorista', icon: Car },
    { value: false, label: 'Passageiro', icon: UserIcon },
] as const;

export default function ProfileScreen() {
    const { user, reload, mergeUser, signOut, forgetSession } = useSession();
    const { theme, preference, setPreference, colors } = useTheme();
    const { state: metricsState, refresh: refreshMetrics } = useMetrics();

    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [switchingMode, setSwitchingMode] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [wallet, setWallet] = useState<DriverWallet | null>(null);

    useFocusEffect(
        useCallback(() => {
            reload()
                .then(() => setLoadError(false))
                .catch(() => setLoadError(true));
        }, [reload])
    );

    const offersRides = user?.offersRides ?? false;

    useFocusEffect(
        useCallback(() => {
            if (!offersRides) return;
            fetchWallet(api)
                .then(setWallet)
                .catch(() => undefined);
        }, [offersRides])
    );

    async function onRefresh() {
        setRefreshing(true);
        try {
            await Promise.all([reload(), refreshMetrics()]);
            setLoadError(false);
        } catch (error) {
            toast.error('Não foi possível atualizar seus dados.', {
                description: getErrorMessage(error),
            });
        } finally {
            setRefreshing(false);
        }
    }

    async function changePerspective(offersRides: boolean) {
        if (!user || switchingMode || offersRides === user.offersRides) return;
        setSwitchingMode(true);
        try {
            mergeUser(await setOffersRides(api, user.id, offersRides));
            toast.success(
                offersRides ? 'Você está no modo motorista.' : 'Você está no modo passageiro.'
            );
        } catch (error) {
            toast.error('Não foi possível trocar a perspectiva.', {
                description: getErrorMessage(error),
            });
        } finally {
            setSwitchingMode(false);
        }
    }

    async function onSignOut() {
        if (signingOut) return;
        setSigningOut(true);
        try {
            if (user) await removeRegisteredDevice(user.id).catch(() => undefined);
            await signOut();
            toast.success('Você saiu da sua conta.');
        } catch (error) {
            toast.error('Não foi possível sair.', {
                description: getErrorMessage(error),
            });
            setSigningOut(false);
        }
    }

    async function onDelete() {
        if (!user || deleting) return;
        setDeleting(true);
        try {
            await deleteAccount(api, user.id);
            await clearRegisteredDevice().catch(() => undefined);
            forgetSession();
            toast.success('Sua conta foi excluída.', {
                description: 'Seus dados e sua foto foram apagados.',
            });
        } catch (error) {
            toast.error('Não foi possível excluir a conta.', {
                description: getErrorMessage(error),
            });
            setDeleting(false);
        }
    }

    function confirmDelete() {
        Alert.alert(
            'Excluir sua conta?',
            'Seus dados e sua foto são apagados para sempre e você sai de todos os aparelhos. Não é possível desfazer.',
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Excluir conta', style: 'destructive', onPress: () => void onDelete() },
            ]
        );
    }

    if (!user) {
        return (
            <SafeAreaView
                edges={['top', 'bottom']}
                className="flex-1 items-center justify-center gap-4 bg-background px-6"
            >
                <Text variant="subtitle" className="text-center">
                    Não foi possível carregar seu perfil.
                </Text>
                <Text tone="muted" className="text-center">
                    Confira sua conexão e tente novamente.
                </Text>
                <Button
                    label={loadError ? 'Tentar novamente' : 'Carregando...'}
                    loading={!loadError}
                    onPress={() => void onRefresh()}
                />
            </SafeAreaView>
        );
    }

    const walletBadge = WALLET_BADGE[wallet?.status ?? 'none'];
    const metrics =
        metricsState.phase === 'done'
            ? metricsState.data[user.offersRides ? 'driver' : 'passenger']
            : null;

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            <ScrollView
                contentContainerClassName="gap-6 px-4 pb-8"
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => void onRefresh()}
                        tintColor={colors.primary}
                    />
                }
            >
                <View className="gap-1 pt-2">
                    <Text variant="title">Meu perfil</Text>
                    <Text tone="muted">Sua identidade na comunidade UniCarona.</Text>
                </View>

                <View className="items-center gap-5 rounded-3xl border border-border bg-card p-6">
                    <Avatar
                        name={user.name}
                        avatarUrl={user.avatarUrl}
                        size={112}
                        fallbackClassName="text-3xl"
                    />
                    <View className="items-center gap-1">
                        <Text variant="subtitle" className="text-center">
                            {user.name}
                        </Text>
                        <Text tone="muted" className="text-center">
                            {user.university}
                        </Text>
                        <Text tone="muted" className="text-center">
                            {formatPhone(user.phone)}
                        </Text>
                    </View>
                    <Badge
                        variant="success"
                        size="lg"
                        className="self-center"
                        label="Estudante verificado"
                        icon={<ShieldCheck size={18} color={colors.success} />}
                    />
                    <View className="w-full flex-row gap-3">
                        <Stat
                            label="Avaliação"
                            value={
                                metrics
                                    ? formatAverageRating(metrics.averageRating)
                                    : 'Indisponível'
                            }
                            showStar={metrics?.averageRating != null}
                        />
                        <Stat
                            label="Caronas concluídas"
                            value={metrics ? String(metrics.completedRides) : 'Indisponível'}
                        />
                    </View>
                    {metricsState.phase === 'loading' ? (
                        <Text tone="muted">Carregando métricas...</Text>
                    ) : null}
                    {metricsState.phase === 'error' ? (
                        <View className="gap-2">
                            <Text tone="muted">Não foi possível carregar suas métricas.</Text>
                            <Button
                                label="Tentar carregar métricas"
                                variant="outline"
                                onPress={() => void refreshMetrics()}
                            />
                        </View>
                    ) : null}
                    <View className="w-full gap-3">
                        <Button
                            label="Editar perfil"
                            variant="outline"
                            size="lg"
                            className="w-full"
                            icon={<Pencil size={18} color={colors.foreground} />}
                            onPress={() => router.push(EDIT_PROFILE_ROUTE)}
                        />
                        <Button
                            label="Alterar senha"
                            variant="outline"
                            size="lg"
                            className="w-full"
                            icon={<KeyRound size={18} color={colors.foreground} />}
                            onPress={() => router.push(CHANGE_PASSWORD_ROUTE)}
                        />
                    </View>
                </View>

                <ListTile
                    title="E-mail acadêmico"
                    subtitle={user.email}
                    icon={<Mail size={20} color={colors.primary} />}
                />

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Meu resumo. Ver métricas de caronas e avaliações"
                    onPress={() => router.navigate(METRICS_ROUTE)}
                    className="active:opacity-80"
                >
                    <ListTile
                        title="Meu resumo"
                        subtitle="Métricas de caronas e avaliações"
                        icon={<ChartNoAxesColumn size={20} color={colors.primary} />}
                        trailing={<ChevronRight size={20} color={colors['muted-foreground']} />}
                    />
                </Pressable>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Histórico de caronas. Ver caronas concluídas e comprovantes"
                    onPress={() => router.push(RIDE_HISTORY_ROUTE)}
                    className="active:opacity-80"
                >
                    <ListTile
                        title="Histórico de caronas"
                        subtitle="Caronas concluídas e comprovantes"
                        icon={<History size={20} color={colors.success} />}
                        iconClassName="bg-success-soft"
                        trailing={<ChevronRight size={20} color={colors['muted-foreground']} />}
                    />
                </Pressable>

                {user.offersRides ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                            wallet
                                ? `Carteira digital, ${walletBadge.label.toLowerCase()}. Ver carteira`
                                : 'Carteira digital, não criada. Criar carteira no Asaas'
                        }
                        onPress={() => router.push(WALLET_ROUTE)}
                        className="active:opacity-80"
                    >
                        <ListTile
                            title="Carteira digital"
                            subtitle="Recebimentos via Asaas"
                            icon={<Wallet size={20} color={colors.sky} />}
                            iconClassName="bg-sky-soft"
                            trailing={
                                <View className="flex-row items-center gap-2">
                                    <Badge
                                        variant={walletBadge.variant}
                                        label={walletBadge.label}
                                    />
                                    <ChevronRight size={20} color={colors['muted-foreground']} />
                                </View>
                            }
                        />
                    </Pressable>
                ) : null}

                <ListTile
                    title="Aparência"
                    subtitle={
                        preference === 'system'
                            ? 'Segue o sistema'
                            : theme === 'dark'
                              ? 'Tema escuro'
                              : 'Tema claro'
                    }
                    icon={
                        theme === 'dark' ? (
                            <Moon size={20} color={colors.primary} />
                        ) : (
                            <Sun size={20} color={colors.primary} />
                        )
                    }
                    trailing={
                        <SegmentedControl
                            value={preference}
                            options={THEME_OPTIONS}
                            onChange={setPreference}
                            accessibilityLabel="Aparência"
                        />
                    }
                />

                <View className="gap-4 rounded-3xl border border-border bg-card p-5">
                    <View className="gap-1">
                        <Text
                            variant="caption"
                            tone="primary"
                            className="uppercase tracking-wide font-bold"
                        >
                            Visualização
                        </Text>
                        <Text variant="subtitle">Escolha uma perspectiva</Text>
                        <Text tone="muted">
                            Alterne sua visão entre motorista e passageiro quando quiser.
                        </Text>
                    </View>
                    <View
                        accessibilityRole="radiogroup"
                        accessibilityLabel="Perspectiva"
                        className="flex-row gap-1 rounded-full bg-muted p-1.5"
                    >
                        {PERSPECTIVE_OPTIONS.map((option) => {
                            const selected = user.offersRides === option.value;
                            const Icon = option.icon;
                            return (
                                <Pressable
                                    key={option.label}
                                    accessibilityRole="radio"
                                    accessibilityLabel={option.label}
                                    accessibilityState={{ selected, disabled: switchingMode }}
                                    disabled={switchingMode}
                                    onPress={() => void changePerspective(option.value)}
                                    className={
                                        selected
                                            ? 'h-control-lg flex-1 flex-row items-center justify-center gap-2 rounded-full bg-background'
                                            : 'h-control-lg flex-1 flex-row items-center justify-center gap-2 rounded-full active:bg-accent'
                                    }
                                >
                                    {switchingMode && !selected ? (
                                        <LoaderCircle
                                            size={16}
                                            color={colors['muted-foreground']}
                                        />
                                    ) : (
                                        <Icon
                                            size={16}
                                            color={
                                                selected
                                                    ? colors.primary
                                                    : colors['muted-foreground']
                                            }
                                        />
                                    )}
                                    <Text
                                        className={
                                            selected
                                                ? 'text-primary font-medium'
                                                : 'text-muted-foreground font-medium'
                                        }
                                    >
                                        {option.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <View className="gap-1 rounded-3xl border border-border bg-card p-3">
                    {Platform.OS === 'android' ? (
                        <ActionRow
                            icon={<Smartphone size={20} color={colors.foreground} />}
                            label="Notificações"
                            onPress={() => router.push(NOTIFICATIONS_ROUTE)}
                        />
                    ) : null}
                    <ActionRow
                        icon={<CircleHelp size={20} color={colors.foreground} />}
                        label="Central de ajuda"
                        onPress={() => router.push(HELP_CENTER_ROUTE)}
                    />
                    <ActionRow
                        icon={
                            signingOut ? (
                                <LoaderCircle size={20} color={colors.foreground} />
                            ) : (
                                <LogOut size={20} color={colors.foreground} />
                            )
                        }
                        label={signingOut ? 'Saindo...' : 'Sair da conta'}
                        disabled={signingOut}
                        onPress={() => void onSignOut()}
                    />
                    <ActionRow
                        icon={<Trash2 size={20} color={colors.destructive} />}
                        label="Excluir conta"
                        labelClassName="text-destructive"
                        disabled={deleting}
                        onPress={confirmDelete}
                    />
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

function Stat({ label, value, showStar }: { label: string; value: string; showStar?: boolean }) {
    const { colors } = useTheme();
    return (
        <View className="flex-1 items-center gap-1 rounded-2xl bg-muted px-2 py-4">
            <View className="min-h-7 flex-row flex-wrap items-center justify-center gap-1">
                <Text variant="subtitle" className="text-center text-base">
                    {value}
                </Text>
                {showStar ? (
                    <Star size={16} color={colors.foreground} fill={colors.foreground} />
                ) : null}
            </View>
            <Text variant="caption" tone="muted" className="text-center">
                {label}
            </Text>
        </View>
    );
}

function ActionRow({
    icon,
    label,
    labelClassName,
    disabled,
    onPress,
}: {
    icon: ReactNode;
    label: string;
    labelClassName?: string;
    disabled?: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={disabled}
            onPress={onPress}
            className="h-control-lg flex-row items-center gap-3 rounded-full px-4 active:bg-accent disabled:opacity-50"
        >
            {icon}
            <Text className={labelClassName ?? 'font-medium'}>{label}</Text>
        </Pressable>
    );
}
