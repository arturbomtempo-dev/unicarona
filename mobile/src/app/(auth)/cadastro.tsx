import { router } from 'expo-router';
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

import { AuthHeading } from '@/components/auth-heading';
import { BrandMark } from '@/components/brand-mark';
import { AvatarPicker } from '@/components/ui/avatar-picker';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { PasswordStrength } from '@/components/ui/password-strength';
import { Select } from '@/components/ui/select';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import { api, ApiError } from '@/lib/api';
import { CPF_PLACEHOLDER, maskCpf } from '@/lib/cpf';
import { maskPhone, PHONE_PLACEHOLDER } from '@/lib/phone';
import { LOGIN_ROUTE } from '@/lib/routes';
import {
    emptySignUpValues,
    isAcademicEmail,
    mapSignUpApiError,
    toRegisterInput,
    validateSignUp,
    type SignUpErrors,
    type SignUpField,
} from '@/lib/sign-up-form';
import { OTHER_UNIVERSITY, UNIVERSITIES } from '@/lib/universities';
import { registerUser, type PickedImage } from '@/lib/users-api';

const KEYBOARD_STYLE = { flex: 1 } as const;

function backToLogin() {
    router.dismissTo(LOGIN_ROUTE);
}

export default function SignUpScreen() {
    const { signIn } = useSession();
    const phoneRef = useRef<TextInput>(null);
    const customUniversityRef = useRef<TextInput>(null);
    const cpfRef = useRef<TextInput>(null);
    const emailRef = useRef<TextInput>(null);
    const passwordRef = useRef<TextInput>(null);
    const confirmPasswordRef = useRef<TextInput>(null);

    const [values, setValues] = useState(emptySignUpValues);
    const [avatar, setAvatar] = useState<PickedImage | null>(null);
    const [avatarError, setAvatarError] = useState('');
    const [touched, setTouched] = useState<ReadonlySet<SignUpField>>(new Set());
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [serverErrors, setServerErrors] = useState<SignUpErrors>({});
    const [submitting, setSubmitting] = useState(false);
    const [created, setCreated] = useState(false);

    const errors = validateSignUp(values);
    const isValid = Object.keys(errors).length === 0;
    const isOtherUniversity = values.universityOption === OTHER_UNIVERSITY;

    function change(field: SignUpField, value: string) {
        setValues((current) => ({ ...current, [field]: value }));
        setServerErrors((current) => ({ ...current, [field]: undefined }));
    }

    function touch(field: SignUpField) {
        setTouched((current) => new Set(current).add(field));
    }

    function errorFor(field: SignUpField): string | undefined {
        const clientError = touched.has(field) || submitAttempted ? errors[field] : undefined;
        return clientError ?? serverErrors[field];
    }

    function chooseAvatar(image: PickedImage | null) {
        setAvatarError('');
        setAvatar(image);
    }

    async function submit() {
        Keyboard.dismiss();
        setSubmitAttempted(true);
        if ((!isValid && !created) || submitting) return;

        setSubmitting(true);
        toast.dismiss();
        let accountCreated = created;
        try {
            const credentials = toRegisterInput(values);
            if (!created) {
                await registerUser(api, { ...credentials, avatar });
                accountCreated = true;
                setCreated(true);
            }
            await signIn(
                { email: credentials.email, password: credentials.password },
                { afterSignUp: true }
            );
            toast.success('Conta criada com sucesso!', {
                description: 'Agora configure as permissões do aplicativo.',
            });
        } catch (error) {
            if (accountCreated) {
                toast.error('Conta criada, mas não foi possível entrar.', {
                    description: 'Tente novamente ou entre pela tela de login.',
                });
                setSubmitting(false);
                return;
            }
            const apiError =
                error instanceof ApiError ? error : new ApiError('network', 'Unexpected error');
            const mapped = mapSignUpApiError(apiError, values);
            setServerErrors(mapped.fields);
            if (mapped.avatar) setAvatarError(mapped.avatar);
            if (mapped.general) {
                toast.error('Não foi possível criar sua conta.', { description: mapped.general });
            }
            setSubmitting(false);
        }
    }

    return (
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
            <KeyboardAvoidingView behavior="padding" style={KEYBOARD_STYLE}>
                <ScrollView
                    contentContainerClassName="grow px-6 pb-8 pt-6"
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                >
                    <BrandMark />

                    <View className="mt-12 gap-8">
                        <AuthHeading
                            eyebrow="Sua jornada começa aqui"
                            title="Crie sua conta"
                            description="Faça parte do UniCarona para encontrar e compartilhar caronas com estudantes em Belo Horizonte."
                        />

                        <AvatarPicker
                            value={avatar}
                            onChange={chooseAvatar}
                            onInvalid={setAvatarError}
                            error={avatarError}
                            disabled={submitting || created}
                        />

                        <View className="gap-5">
                            <FormField label="Nome completo" error={errorFor('name')}>
                                <Input
                                    value={values.name}
                                    onChangeText={(value) => change('name', value)}
                                    onBlur={() => touch('name')}
                                    placeholder="Seu nome completo"
                                    accessibilityLabel="Nome completo"
                                    autoCapitalize="words"
                                    autoComplete="name"
                                    textContentType="name"
                                    returnKeyType="next"
                                    submitBehavior="submit"
                                    onSubmitEditing={() => phoneRef.current?.focus()}
                                    editable={!submitting && !created}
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
                                    editable={!submitting && !created}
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
                                    editable={!submitting && !created}
                                    invalid={!!errorFor('cpf')}
                                />
                            </FormField>

                            <View className="gap-3">
                                <FormField
                                    label="Universidade"
                                    error={errorFor('universityOption')}
                                >
                                    <Select
                                        value={values.universityOption}
                                        options={UNIVERSITIES}
                                        onChange={(value) => change('universityOption', value)}
                                        onClose={() => touch('universityOption')}
                                        placeholder="Selecione sua universidade"
                                        title="Sua universidade"
                                        accessibilityLabel="Universidade"
                                        disabled={submitting || created}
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
                                            onChangeText={(value) =>
                                                change('customUniversity', value)
                                            }
                                            onBlur={() => touch('customUniversity')}
                                            placeholder="Digite o nome da sua universidade"
                                            accessibilityLabel="Nome da universidade"
                                            autoCapitalize="words"
                                            autoComplete="off"
                                            returnKeyType="next"
                                            submitBehavior="submit"
                                            onSubmitEditing={() => emailRef.current?.focus()}
                                            editable={!submitting && !created}
                                            invalid={!!errorFor('customUniversity')}
                                        />
                                    </FormField>
                                ) : null}
                            </View>

                            <FormField
                                label="E-mail acadêmico"
                                error={errorFor('email')}
                                success={
                                    isAcademicEmail(values.email) ? 'E-mail verificado' : undefined
                                }
                            >
                                <Input
                                    ref={emailRef}
                                    value={values.email}
                                    onChangeText={(value) => change('email', value)}
                                    onBlur={() => touch('email')}
                                    placeholder="seu.nome@universidade.edu.br"
                                    accessibilityLabel="E-mail acadêmico"
                                    keyboardType="email-address"
                                    inputMode="email"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    autoComplete="email"
                                    textContentType="username"
                                    returnKeyType="next"
                                    submitBehavior="submit"
                                    onSubmitEditing={() => passwordRef.current?.focus()}
                                    editable={!submitting && !created}
                                    invalid={!!errorFor('email')}
                                />
                            </FormField>

                            <FormField label="Senha" error={errorFor('password')}>
                                <PasswordInput
                                    ref={passwordRef}
                                    value={values.password}
                                    onChangeText={(value) => change('password', value)}
                                    onBlur={() => touch('password')}
                                    placeholder="Crie uma senha"
                                    accessibilityLabel="Senha"
                                    autoComplete="new-password"
                                    textContentType="newPassword"
                                    returnKeyType="next"
                                    submitBehavior="submit"
                                    onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                                    editable={!submitting && !created}
                                    invalid={!!errorFor('password')}
                                />
                                <PasswordStrength password={values.password} />
                            </FormField>

                            <FormField label="Confirmar senha" error={errorFor('confirmPassword')}>
                                <PasswordInput
                                    ref={confirmPasswordRef}
                                    value={values.confirmPassword}
                                    onChangeText={(value) => change('confirmPassword', value)}
                                    onBlur={() => touch('confirmPassword')}
                                    placeholder="Repita sua senha"
                                    accessibilityLabel="Confirmar senha"
                                    autoComplete="new-password"
                                    textContentType="newPassword"
                                    returnKeyType="done"
                                    onSubmitEditing={() => void submit()}
                                    editable={!submitting && !created}
                                    invalid={!!errorFor('confirmPassword')}
                                />
                            </FormField>

                            <Button
                                label={
                                    submitting
                                        ? created
                                            ? 'Entrando...'
                                            : 'Criando sua conta...'
                                        : created
                                          ? 'Tentar entrar novamente'
                                          : 'Criar minha conta'
                                }
                                variant="gradient"
                                size="lg"
                                className="mt-2"
                                loading={submitting}
                                disabled={!isValid && !created}
                                onPress={() => void submit()}
                            />

                            <Pressable
                                accessibilityRole="link"
                                hitSlop={8}
                                disabled={submitting}
                                onPress={backToLogin}
                                className="self-center rounded-full px-3 py-2 active:bg-accent"
                            >
                                <Text variant="label" tone="primary" className="font-medium">
                                    Já tenho uma conta
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
