import { router } from 'expo-router';
import { ChevronLeft, Hourglass, Wallet as WalletIcon } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Keyboard,
    KeyboardAvoidingView,
    Linking,
    Pressable,
    RefreshControl,
    ScrollView,
    View,
    type TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WalletDetails } from '@/components/wallet-details';
import { WalletProgress } from '@/components/wallet-progress';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError, getErrorMessage } from '@/lib/api';
import { EDIT_PROFILE_ROUTE } from '@/lib/routes';
import { lookupPostalCode } from '@/lib/postal-code-api';
import {
    createWallet,
    fetchWallet,
    fetchWalletDetails,
    type Wallet,
    type WalletDetails as WalletDetailsData,
} from '@/lib/wallet-api';
import {
    ASAAS_ACCOUNT_HELP_URL,
    BIRTH_DATE_PLACEHOLDER,
    emptyWalletValues,
    mapWalletApiError,
    maskBirthDate,
    maskPostalCode,
    POSTAL_CODE_PLACEHOLDER,
    toCreateWalletInput,
    validateWallet,
    type WalletErrors,
    type WalletField,
} from '@/lib/wallet-form';

const KEYBOARD_STYLE = { flex: 1 } as const;
const POLL_INTERVAL_MS = 3000;
const ICON_SIZE = 28;
const POSTAL_CODE_DIGITS = 8;

type PostalCodeLookupState = 'idle' | 'loading' | 'found' | 'not_found' | 'unavailable';

type DetailsState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'ready'; details: WalletDetailsData };

type LoadState =
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'ready'; wallet: Wallet | null };

export default function NewWalletScreen() {
    const { colors } = useTheme();
    const [state, setState] = useState<LoadState>({ phase: 'loading' });

    const fetchState = useCallback(async (): Promise<LoadState> => {
        try {
            return { phase: 'ready', wallet: await fetchWallet(api) };
        } catch (error) {
            return { phase: 'error', message: getErrorMessage(error) };
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        void fetchState().then((next) => {
            if (!cancelled) setState(next);
        });
        return () => {
            cancelled = true;
        };
    }, [fetchState]);

    const reload = useCallback(() => {
        setState({ phase: 'loading' });
        void fetchState().then(setState);
    }, [fetchState]);

    const wallet = state.phase === 'ready' ? state.wallet : null;
    const inProgress = wallet?.status === 'in_progress';

    useEffect(() => {
        if (!inProgress) return;
        const timer = setInterval(() => {
            fetchWallet(api)
                .then((latest) => {
                    if (!latest) return;
                    if (latest.status === 'active') toast.success('Sua carteira está ativa.');
                    setState({ phase: 'ready', wallet: latest });
                })
                .catch(() => undefined);
        }, POLL_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [inProgress]);

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            <View className="flex-row items-center gap-2 px-2 pt-2">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Voltar"
                    hitSlop={8}
                    onPress={() => router.back()}
                    className="size-11 items-center justify-center rounded-full active:bg-accent"
                >
                    <ChevronLeft size={24} color={colors.foreground} />
                </Pressable>
                <Text variant="subtitle">Carteira digital</Text>
            </View>

            {state.phase === 'loading' ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator
                        accessibilityLabel="Carregando a carteira"
                        color={colors.primary}
                    />
                </View>
            ) : null}

            {state.phase === 'error' ? (
                <View className="flex-1 items-center justify-center gap-4 px-8">
                    <Text className="text-center">{state.message}</Text>
                    <Button label="Tentar novamente" variant="outline" onPress={reload} />
                </View>
            ) : null}

            {state.phase === 'ready' && !wallet ? (
                <WalletForm
                    onCreated={(created) => setState({ phase: 'ready', wallet: created })}
                    onAlreadyCreated={reload}
                />
            ) : null}

            {wallet?.status === 'in_progress' ? <WalletInProgress wallet={wallet} /> : null}
            {wallet?.status === 'active' ? <WalletDetailsView /> : null}
        </SafeAreaView>
    );
}

function WalletInProgress({ wallet }: { wallet: Wallet }) {
    const { colors } = useTheme();

    return (
        <ScrollView contentContainerClassName="grow gap-5 px-6 pb-8 pt-4">
            <Card className="items-center">
                <View className="size-16 items-center justify-center rounded-full bg-accent">
                    <Hourglass size={ICON_SIZE} color={colors.primary} />
                </View>
                <Text variant="subtitle" className="text-center">
                    Cadastro em andamento
                </Text>
                <Text tone="muted" className="text-center">
                    O Asaas está preparando a sua carteira.
                </Text>
            </Card>

            <Card>
                <WalletProgress steps={wallet.steps} />
            </Card>
        </ScrollView>
    );
}

function WalletDetailsView() {
    const { colors } = useTheme();
    const [state, setState] = useState<DetailsState>({ phase: 'loading' });
    const [refreshing, setRefreshing] = useState(false);

    const loadDetails = useCallback(async (): Promise<DetailsState> => {
        try {
            return { phase: 'ready', details: await fetchWalletDetails(api) };
        } catch (error) {
            return { phase: 'error', message: getErrorMessage(error) };
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        void loadDetails().then((next) => {
            if (!cancelled) setState(next);
        });
        return () => {
            cancelled = true;
        };
    }, [loadDetails]);

    async function refresh() {
        setRefreshing(true);
        setState(await loadDetails());
        setRefreshing(false);
    }

    function retry() {
        setState({ phase: 'loading' });
        void loadDetails().then(setState);
    }

    if (state.phase === 'loading') {
        return (
            <View className="flex-1 items-center justify-center">
                <ActivityIndicator
                    accessibilityLabel="Carregando os detalhes da carteira"
                    color={colors.primary}
                />
            </View>
        );
    }

    if (state.phase === 'error') {
        return (
            <View className="flex-1 items-center justify-center gap-4 px-8">
                <Text className="text-center">{state.message}</Text>
                <Button label="Tentar novamente" variant="outline" onPress={retry} />
            </View>
        );
    }

    const { details } = state;
    return (
        <ScrollView
            contentContainerClassName="grow px-6 pb-8 pt-4"
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />
            }
            showsVerticalScrollIndicator={false}
        >
            <WalletDetails
                details={details}
                onOpenPanel={() => void Linking.openURL(details.panelUrl)}
            />
        </ScrollView>
    );
}

function postalCodeNotice(state: PostalCodeLookupState): string | undefined {
    if (state === 'not_found') return 'CEP não encontrado. Confira o número ou preencha à mão.';
    if (state === 'unavailable') return 'Não foi possível buscar o endereço. Preencha à mão.';
    return undefined;
}

interface WalletFormProps {
    onCreated: (wallet: Wallet) => void;
    onAlreadyCreated: () => void;
}

function WalletForm({ onCreated, onAlreadyCreated }: WalletFormProps) {
    const { colors } = useTheme();
    const { user } = useSession();

    const birthDateRef = useRef<TextInput>(null);
    const postalCodeRef = useRef<TextInput>(null);
    const addressRef = useRef<TextInput>(null);
    const addressNumberRef = useRef<TextInput>(null);
    const complementRef = useRef<TextInput>(null);
    const provinceRef = useRef<TextInput>(null);

    const [values, setValues] = useState(emptyWalletValues);
    const [touched, setTouched] = useState<ReadonlySet<WalletField>>(new Set());
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [serverErrors, setServerErrors] = useState<WalletErrors>({});
    const [saving, setSaving] = useState(false);
    const [cpfInUse, setCpfInUse] = useState(false);
    const [lookupState, setLookupState] = useState<PostalCodeLookupState>('idle');
    const [place, setPlace] = useState('');
    const latestLookup = useRef(0);

    const errors = validateWallet(values);
    const isValid = Object.keys(errors).length === 0;

    function change(field: WalletField, value: string) {
        setValues((current) => ({ ...current, [field]: value }));
        setServerErrors((current) => ({ ...current, [field]: undefined }));
    }

    function changePostalCode(raw: string) {
        const postalCode = maskPostalCode(raw);
        change('postalCode', postalCode);

        const digits = postalCode.replace(/\D/g, '');
        const lookupId = ++latestLookup.current;
        if (digits.length !== POSTAL_CODE_DIGITS) {
            setLookupState('idle');
            setPlace('');
            return;
        }

        setLookupState('loading');
        void lookupPostalCode(api, digits).then((result) => {
            if (lookupId !== latestLookup.current) return;
            if (result.status !== 'found') {
                setPlace('');
                setLookupState(result.status);
                return;
            }

            const { address, province, city, state } = result.address;
            setValues((current) => ({
                ...current,
                address: address || current.address,
                province: province || current.province,
            }));
            setServerErrors((current) => ({ ...current, address: undefined, province: undefined }));
            setPlace(`${city} - ${state}`);
            setLookupState('found');
            (address ? addressNumberRef : addressRef).current?.focus();
        });
    }

    function touch(field: WalletField) {
        setTouched((current) => new Set(current).add(field));
    }

    function errorFor(field: WalletField): string | undefined {
        const clientError = touched.has(field) || submitAttempted ? errors[field] : undefined;
        return clientError ?? serverErrors[field];
    }

    async function submit() {
        Keyboard.dismiss();
        setSubmitAttempted(true);
        if (!isValid || saving) return;

        setSaving(true);
        toast.dismiss();
        try {
            onCreated(await createWallet(api, toCreateWalletInput(values)));
        } catch (cause) {
            const apiError =
                cause instanceof ApiError ? cause : new ApiError('network', 'Unexpected error');
            const mapped = mapWalletApiError(apiError);
            setServerErrors(mapped.fields);
            setCpfInUse(mapped.cpfInUse === true);
            if (mapped.general) {
                toast.error('Não foi possível criar a carteira.', { description: mapped.general });
            }
            if (apiError.status === 409) onAlreadyCreated();
            setSaving(false);
        }
    }

    if (!user?.cpf) {
        return (
            <View className="gap-5 px-6 pt-4">
                <Card className="gap-3">
                    <Text className="font-bold">Informe seu CPF no perfil</Text>
                    <Text tone="muted">
                        O Asaas exige o CPF do titular para abrir a carteira. Preencha o CPF na
                        edição do perfil e volte aqui.
                    </Text>
                    <Button label="Editar perfil" onPress={() => router.push(EDIT_PROFILE_ROUTE)} />
                </Card>
            </View>
        );
    }

    return (
        <KeyboardAvoidingView behavior="padding" style={KEYBOARD_STYLE}>
            <ScrollView
                contentContainerClassName="grow gap-5 px-6 pb-8 pt-4"
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
            >
                <Text tone="muted">
                    Crie sua carteira Asaas para receber os pagamentos das suas caronas.
                </Text>

                <Card className="flex-row items-start gap-3 bg-accent">
                    <WalletIcon size={22} color={colors.primary} />
                    <View className="min-w-0 flex-1 gap-1">
                        <Text className="font-bold">Antes de tudo, crie sua carteira</Text>
                        <Text variant="caption" tone="muted">
                            Ela é obrigatória para publicar caronas. Depois de criada, você ativa o
                            acesso pelo e-mail do Asaas e envia seus documentos no site deles. Nome,
                            e-mail, celular e CPF vêm do seu perfil.
                        </Text>
                    </View>
                </Card>

                {cpfInUse && serverErrors.cpf ? (
                    <Text tone="danger">{serverErrors.cpf}</Text>
                ) : null}

                {cpfInUse && serverErrors.cpf ? (
                    <Pressable
                        accessibilityRole="link"
                        accessibilityLabel="Ver como excluir a conta no Asaas"
                        hitSlop={8}
                        onPress={() => void Linking.openURL(ASAAS_ACCOUNT_HELP_URL)}
                        className="self-start px-1"
                    >
                        <Text variant="label" tone="primary" className="underline">
                            Ver como excluir a conta no Asaas
                        </Text>
                    </Pressable>
                ) : null}

                <FormField label="Data de nascimento" error={errorFor('birthDate')}>
                    <Input
                        ref={birthDateRef}
                        value={values.birthDate}
                        onChangeText={(value) => change('birthDate', maskBirthDate(value))}
                        onBlur={() => touch('birthDate')}
                        placeholder={BIRTH_DATE_PLACEHOLDER}
                        accessibilityLabel="Data de nascimento"
                        keyboardType="number-pad"
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => postalCodeRef.current?.focus()}
                        editable={!saving}
                        invalid={!!errorFor('birthDate')}
                    />
                </FormField>

                <FormField
                    label="CEP"
                    error={errorFor('postalCode') ?? postalCodeNotice(lookupState)}
                    success={lookupState === 'found' ? place : undefined}
                >
                    <Input
                        ref={postalCodeRef}
                        value={values.postalCode}
                        onChangeText={changePostalCode}
                        onBlur={() => touch('postalCode')}
                        placeholder={POSTAL_CODE_PLACEHOLDER}
                        accessibilityLabel="CEP"
                        keyboardType="number-pad"
                        autoComplete="postal-code"
                        textContentType="postalCode"
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => addressRef.current?.focus()}
                        editable={!saving}
                        invalid={!!errorFor('postalCode')}
                    />
                </FormField>

                {lookupState === 'loading' ? (
                    <Text variant="caption" tone="muted" className="-mt-3 px-1">
                        Buscando o endereço...
                    </Text>
                ) : null}

                <FormField label="Endereço" error={errorFor('address')}>
                    <Input
                        ref={addressRef}
                        value={values.address}
                        onChangeText={(value) => change('address', value)}
                        onBlur={() => touch('address')}
                        placeholder="Rua, avenida..."
                        accessibilityLabel="Endereço"
                        autoCapitalize="words"
                        autoComplete="street-address"
                        textContentType="streetAddressLine1"
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => addressNumberRef.current?.focus()}
                        editable={!saving}
                        invalid={!!errorFor('address')}
                    />
                </FormField>

                <FormField label="Número" error={errorFor('addressNumber')}>
                    <Input
                        ref={addressNumberRef}
                        value={values.addressNumber}
                        onChangeText={(value) => change('addressNumber', value)}
                        onBlur={() => touch('addressNumber')}
                        accessibilityLabel="Número"
                        autoComplete="off"
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => complementRef.current?.focus()}
                        editable={!saving}
                        invalid={!!errorFor('addressNumber')}
                    />
                </FormField>

                <FormField label="Complemento (opcional)" error={errorFor('complement')}>
                    <Input
                        ref={complementRef}
                        value={values.complement}
                        onChangeText={(value) => change('complement', value)}
                        onBlur={() => touch('complement')}
                        accessibilityLabel="Complemento"
                        autoComplete="off"
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => provinceRef.current?.focus()}
                        editable={!saving}
                        invalid={!!errorFor('complement')}
                    />
                </FormField>

                <FormField label="Bairro" error={errorFor('province')}>
                    <Input
                        ref={provinceRef}
                        value={values.province}
                        onChangeText={(value) => change('province', value)}
                        onBlur={() => touch('province')}
                        accessibilityLabel="Bairro"
                        autoCapitalize="words"
                        autoComplete="off"
                        returnKeyType="done"
                        onSubmitEditing={() => void submit()}
                        editable={!saving}
                        invalid={!!errorFor('province')}
                    />
                </FormField>

                <Button
                    label={saving ? 'Criando...' : 'Criar carteira'}
                    variant="gradient"
                    size="lg"
                    loading={saving}
                    disabled={!isValid}
                    icon={<WalletIcon size={20} color={colors['primary-foreground']} />}
                    onPress={() => void submit()}
                />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
