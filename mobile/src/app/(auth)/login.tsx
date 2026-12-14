import { Link } from 'expo-router';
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
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import { ApiError } from '@/lib/api';
import {
    emptyLoginValues,
    isLoginFilled,
    mapLoginApiError,
    toLoginInput,
    validateLogin,
    type LoginErrors,
    type LoginField,
} from '@/lib/login-form';
import { SIGN_UP_ROUTE } from '@/lib/routes';

const KEYBOARD_STYLE = { flex: 1 } as const;

export default function LoginScreen() {
    const { signIn } = useSession();
    const passwordRef = useRef<TextInput>(null);

    const [values, setValues] = useState(emptyLoginValues);
    const [touched, setTouched] = useState<ReadonlySet<LoginField>>(new Set());
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [serverErrors, setServerErrors] = useState<LoginErrors>({});
    const [submitting, setSubmitting] = useState(false);

    const errors = validateLogin(values);

    function change(field: LoginField, value: string) {
        setValues((current) => ({ ...current, [field]: value }));
        setServerErrors((current) => ({ ...current, [field]: undefined }));
    }

    function touch(field: LoginField) {
        setTouched((current) => new Set(current).add(field));
    }

    function errorFor(field: LoginField): string | undefined {
        const clientError = touched.has(field) || submitAttempted ? errors[field] : undefined;
        return clientError ?? serverErrors[field];
    }

    async function submit() {
        Keyboard.dismiss();
        setSubmitAttempted(true);
        if (Object.keys(errors).length > 0 || submitting) return;

        setSubmitting(true);
        toast.dismiss();
        try {
            await signIn(toLoginInput(values));
        } catch (error) {
            const apiError =
                error instanceof ApiError ? error : new ApiError('network', 'Unexpected error');
            const mapped = mapLoginApiError(apiError);
            setServerErrors(mapped.fields);
            if (mapped.notice) {
                toast.error(mapped.notice.title, { description: mapped.notice.description });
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
                            eyebrow="Que bom ter você de volta"
                            title="Entre na UniCarona"
                            description="Faça parte do UniCarona para encontrar e compartilhar caronas com estudantes em Belo Horizonte."
                        />

                        <View className="gap-5">
                            <FormField label="E-mail acadêmico" error={errorFor('email')}>
                                <Input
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
                                    editable={!submitting}
                                    invalid={!!errorFor('email')}
                                />
                            </FormField>

                            <FormField label="Senha" error={errorFor('password')}>
                                <PasswordInput
                                    ref={passwordRef}
                                    value={values.password}
                                    onChangeText={(value) => change('password', value)}
                                    onBlur={() => touch('password')}
                                    placeholder="Sua senha"
                                    accessibilityLabel="Senha"
                                    autoComplete="current-password"
                                    textContentType="password"
                                    returnKeyType="go"
                                    onSubmitEditing={() => void submit()}
                                    editable={!submitting}
                                    invalid={!!errorFor('password')}
                                />
                            </FormField>

                            <Button
                                label={submitting ? 'Entrando...' : 'Entrar'}
                                variant="gradient"
                                size="lg"
                                className="mt-2"
                                loading={submitting}
                                disabled={!isLoginFilled(values)}
                                onPress={() => void submit()}
                            />

                            <Link href={SIGN_UP_ROUTE} asChild>
                                <Pressable
                                    accessibilityRole="link"
                                    hitSlop={8}
                                    disabled={submitting}
                                    className="self-center rounded-full px-3 py-2 active:bg-accent"
                                >
                                    <Text variant="label" tone="primary" className="font-medium">
                                        Criar uma conta
                                    </Text>
                                </Pressable>
                            </Link>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
