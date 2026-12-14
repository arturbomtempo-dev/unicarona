import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useRef, useState } from 'react';
import {
    Keyboard,
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    View,
    type TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AvatarPicker } from '@/components/ui/avatar-picker';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError } from '@/lib/api';
import { CPF_PLACEHOLDER, maskCpf } from '@/lib/cpf';
import { maskPhone, PHONE_PLACEHOLDER, phoneDigits } from '@/lib/phone';
import {
    profileChanges,
    profileValuesFrom,
    validateProfileEdit,
    type ProfileErrors,
    type ProfileField,
} from '@/lib/profile-form';
import { mapSignUpApiError } from '@/lib/sign-up-form';
import { OTHER_UNIVERSITY, UNIVERSITIES } from '@/lib/universities';
import type { PickedImage } from '@/lib/users-api';
import { updateProfile } from '@/lib/users-api';

const KEYBOARD_STYLE = { flex: 1 } as const;
const CPF_LENGTH = 11;

export default function EditProfileScreen() {
    const { colors } = useTheme();
    const { user, mergeUser } = useSession();

    const phoneRef = useRef<TextInput>(null);
    const customUniversityRef = useRef<TextInput>(null);
    const cpfRef = useRef<TextInput>(null);
    const emailRef = useRef<TextInput>(null);

    const [values, setValues] = useState(() => profileValuesFrom(user!));
    const [avatar, setAvatar] = useState<PickedImage | null>(null);
    const [removeAvatar, setRemoveAvatar] = useState(false);
    const [avatarError, setAvatarError] = useState('');
    const [touched, setTouched] = useState<ReadonlySet<ProfileField>>(new Set());
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [serverErrors, setServerErrors] = useState<ProfileErrors>({});
    const [saving, setSaving] = useState(false);

    if (!user) return null;

    const errors = validateProfileEdit(user, values);
    const isValid = Object.keys(errors).length === 0;
    const isOtherUniversity = values.universityOption === OTHER_UNIVERSITY;
    const emailChanged = values.email.trim().toLowerCase() !== user.email.toLowerCase();

    function change(field: ProfileField, value: string) {
        setValues((current) => ({ ...current, [field]: value }));
        setServerErrors((current) => ({ ...current, [field]: undefined }));
    }

    function touch(field: ProfileField) {
        setTouched((current) => new Set(current).add(field));
    }

    function errorFor(field: ProfileField): string | undefined {
        const cpfComplete = field === 'cpf' && phoneDigits(values.cpf).length === CPF_LENGTH;
        const showClientError = touched.has(field) || submitAttempted || cpfComplete;
        const clientError = showClientError ? errors[field] : undefined;
        return clientError ?? serverErrors[field];
    }

    function chooseAvatar(image: PickedImage | null) {
        setAvatarError('');
        setAvatar(image);
        if (image) setRemoveAvatar(false);
    }

    async function submit() {
        Keyboard.dismiss();
        setSubmitAttempted(true);
        if (!isValid || saving || !user) return;

        const changes = profileChanges(user, values);
        const hasChanges = Object.keys(changes).length > 0 || avatar !== null || removeAvatar;
        if (!hasChanges) {
            router.back();
            return;
        }

        setSaving(true);
        toast.dismiss();
        try {
            const updated = await updateProfile(api, user.id, {
                ...changes,
                ...(avatar ? { avatar } : {}),
                ...(removeAvatar ? { removeAvatar: true } : {}),
            });
            mergeUser(updated);
            toast.success('Perfil atualizado.');
            router.back();
        } catch (cause) {
            const apiError =
                cause instanceof ApiError ? cause : new ApiError('network', 'Unexpected error');
            const mapped = mapSignUpApiError(apiError, values);
            setServerErrors(mapped.fields);
            if (mapped.avatar) setAvatarError(mapped.avatar);
            if (mapped.general) {
                toast.error('Não foi possível salvar.', { description: mapped.general });
            }
            setSaving(false);
        }
    }

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            <View className="flex-row items-center gap-2 px-2 pt-2">
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Voltar"
                    hitSlop={8}
                    disabled={saving}
                    onPress={() => router.back()}
                    className="size-11 items-center justify-center rounded-full active:bg-accent"
                >
                    <ChevronLeft size={24} color={colors.foreground} />
                </Pressable>
                <Text variant="subtitle">Editar perfil</Text>
            </View>

            <KeyboardAvoidingView behavior="padding" style={KEYBOARD_STYLE}>
                <ScrollView
                    contentContainerClassName="grow gap-5 px-6 pb-8 pt-4"
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                >
                    <Text tone="muted">
                        Atualize sua foto e seus dados. Para trocar a senha, use “Alterar senha”.
                    </Text>

                    <AvatarPicker
                        value={avatar}
                        currentUrl={removeAvatar ? null : user.avatarUrl}
                        onChange={chooseAvatar}
                        onRemoveCurrent={() => setRemoveAvatar(true)}
                        onInvalid={setAvatarError}
                        error={avatarError}
                        disabled={saving}
                    />

                    <FormField label="Nome completo" error={errorFor('name')}>
                        <Input
                            value={values.name}
                            onChangeText={(value) => change('name', value)}
                            onBlur={() => touch('name')}
                            accessibilityLabel="Nome completo"
                            autoCapitalize="words"
                            autoComplete="name"
                            textContentType="name"
                            returnKeyType="next"
                            submitBehavior="submit"
                            onSubmitEditing={() => phoneRef.current?.focus()}
                            editable={!saving}
                            invalid={!!errorFor('name')}
                        />
                    </FormField>

                    <FormField label="Telefone" error={errorFor('phone')}>
                        <Input
                            ref={phoneRef}
                            value={values.phone}
                            onChangeText={(value) => change('phone', maskPhone(value))}
                            onBlur={() => touch('phone')}
                            placeholder={PHONE_PLACEHOLDER}
                            accessibilityLabel="Telefone"
                            keyboardType="phone-pad"
                            inputMode="tel"
                            autoComplete="tel"
                            textContentType="telephoneNumber"
                            returnKeyType="next"
                            submitBehavior="submit"
                            onSubmitEditing={() => cpfRef.current?.focus()}
                            editable={!saving}
                            invalid={!!errorFor('phone')}
                        />
                    </FormField>

                    <FormField label="CPF" error={errorFor('cpf')}>
                        <Input
                            ref={cpfRef}
                            value={values.cpf}
                            onChangeText={(value) => change('cpf', maskCpf(value))}
                            onBlur={() => touch('cpf')}
                            placeholder={CPF_PLACEHOLDER}
                            accessibilityLabel="CPF"
                            keyboardType="number-pad"
                            inputMode="numeric"
                            returnKeyType="next"
                            submitBehavior="submit"
                            onSubmitEditing={() =>
                                (isOtherUniversity
                                    ? customUniversityRef
                                    : emailRef
                                ).current?.focus()
                            }
                            editable={!saving}
                            invalid={!!errorFor('cpf')}
                        />
                    </FormField>
                    {!user.cpf && !errorFor('cpf') ? (
                        <Text variant="caption" tone="muted" className="px-1">
                            Informe seu CPF para criar a carteira de recebimento.
                        </Text>
                    ) : null}

                    <View className="gap-3">
                        <FormField label="Universidade" error={errorFor('universityOption')}>
                            <Select
                                value={values.universityOption}
                                options={UNIVERSITIES}
                                onChange={(value) => change('universityOption', value)}
                                onClose={() => touch('universityOption')}
                                placeholder="Selecione sua universidade"
                                title="Sua universidade"
                                accessibilityLabel="Universidade"
                                disabled={saving}
                                invalid={!!errorFor('universityOption')}
                            />
                        </FormField>

                        {isOtherUniversity ? (
                            <FormField
                                label="Nome da universidade"
                                error={errorFor('customUniversity')}
                            >
                                <Input
                                    ref={customUniversityRef}
                                    value={values.customUniversity}
                                    onChangeText={(value) => change('customUniversity', value)}
                                    onBlur={() => touch('customUniversity')}
                                    placeholder="Digite o nome da sua universidade"
                                    accessibilityLabel="Nome da universidade"
                                    autoCapitalize="words"
                                    autoComplete="off"
                                    returnKeyType="next"
                                    submitBehavior="submit"
                                    onSubmitEditing={() => emailRef.current?.focus()}
                                    editable={!saving}
                                    invalid={!!errorFor('customUniversity')}
                                />
                            </FormField>
                        ) : null}
                    </View>

                    <FormField label="E-mail acadêmico" error={errorFor('email')}>
                        <Input
                            ref={emailRef}
                            value={values.email}
                            onChangeText={(value) => change('email', value)}
                            onBlur={() => touch('email')}
                            accessibilityLabel="E-mail acadêmico"
                            keyboardType="email-address"
                            inputMode="email"
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="email"
                            textContentType="username"
                            returnKeyType="done"
                            onSubmitEditing={() => void submit()}
                            editable={!saving}
                            invalid={!!errorFor('email')}
                        />
                    </FormField>
                    {!errorFor('email') && emailChanged ? (
                        <Text variant="caption" tone="muted" className="px-1">
                            Depois de salvar, você passa a entrar com este e-mail.
                        </Text>
                    ) : null}

                    <Button
                        label={saving ? 'Salvando...' : 'Salvar alterações'}
                        variant="gradient"
                        size="lg"
                        className="mt-2"
                        loading={saving}
                        onPress={() => void submit()}
                    />

                    <Pressable
                        accessibilityRole="button"
                        hitSlop={8}
                        disabled={saving}
                        onPress={() => router.back()}
                        className="self-center rounded-full px-3 py-2 active:bg-accent"
                    >
                        <Text variant="label" tone="primary" className="font-medium">
                            Cancelar
                        </Text>
                    </Pressable>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
