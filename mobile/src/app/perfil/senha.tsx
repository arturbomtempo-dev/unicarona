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

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { PasswordInput } from '@/components/ui/password-input';
import { PasswordStrength } from '@/components/ui/password-strength';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { useSession } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError } from '@/lib/api';
import {
    emptyPasswordValues,
    mapPasswordApiError,
    toChangePasswordInput,
    validatePasswordChange,
    type PasswordErrors,
    type PasswordField,
} from '@/lib/password-form';
import { changePassword } from '@/lib/users-api';

const KEYBOARD_STYLE = { flex: 1 } as const;

export default function ChangePasswordScreen() {
    const { colors } = useTheme();
    const { user } = useSession();

    const newPasswordRef = useRef<TextInput>(null);
    const confirmPasswordRef = useRef<TextInput>(null);

    const [values, setValues] = useState(emptyPasswordValues);
    const [touched, setTouched] = useState<ReadonlySet<PasswordField>>(new Set());
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [serverErrors, setServerErrors] = useState<PasswordErrors>({});
    const [saving, setSaving] = useState(false);

    if (!user) return null;

    const errors = validatePasswordChange(values);
    const isValid = Object.keys(errors).length === 0;

    function change(field: PasswordField, value: string) {
        setValues((current) => ({ ...current, [field]: value }));
        setServerErrors((current) => ({ ...current, [field]: undefined }));
    }

    function touch(field: PasswordField) {
        setTouched((current) => new Set(current).add(field));
    }

    function errorFor(field: PasswordField): string | undefined {
        const clientError = touched.has(field) || submitAttempted ? errors[field] : undefined;
        return clientError ?? serverErrors[field];
    }

    async function submit() {
        Keyboard.dismiss();
        setSubmitAttempted(true);
        if (!isValid || saving || !user) return;

        setSaving(true);
        toast.dismiss();
        try {
            await changePassword(api, user.id, toChangePasswordInput(values));
            toast.success('Senha alterada.', {
                description: 'Por segurança, saímos da sua conta nos outros aparelhos.',
            });
            router.back();
        } catch (cause) {
            const apiError =
                cause instanceof ApiError ? cause : new ApiError('network', 'Unexpected error');
            const mapped = mapPasswordApiError(apiError);
            setServerErrors(mapped.fields);
            if (mapped.general) {
                toast.error('Não foi possível alterar a senha.', { description: mapped.general });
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
                <Text variant="subtitle">Alterar senha</Text>
            </View>

            <KeyboardAvoidingView behavior="padding" style={KEYBOARD_STYLE}>
                <ScrollView
                    contentContainerClassName="grow gap-5 px-6 pb-8 pt-4"
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                >
                    <Text tone="muted">
                        Confirme a senha atual e escolha uma nova. Você continua conectado neste
                        aparelho e sai dos outros.
                    </Text>

                    <FormField label="Senha atual" error={errorFor('currentPassword')}>
                        <PasswordInput
                            value={values.currentPassword}
                            onChangeText={(value) => change('currentPassword', value)}
                            onBlur={() => touch('currentPassword')}
                            placeholder="Sua senha atual"
                            accessibilityLabel="Senha atual"
                            autoComplete="current-password"
                            textContentType="password"
                            returnKeyType="next"
                            submitBehavior="submit"
                            onSubmitEditing={() => newPasswordRef.current?.focus()}
                            editable={!saving}
                            invalid={!!errorFor('currentPassword')}
                        />
                    </FormField>

                    <FormField label="Nova senha" error={errorFor('password')}>
                        <PasswordInput
                            ref={newPasswordRef}
                            value={values.password}
                            onChangeText={(value) => change('password', value)}
                            onBlur={() => touch('password')}
                            placeholder="Crie uma nova senha"
                            accessibilityLabel="Nova senha"
                            autoComplete="new-password"
                            textContentType="newPassword"
                            returnKeyType="next"
                            submitBehavior="submit"
                            onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                            editable={!saving}
                            invalid={!!errorFor('password')}
                        />
                        <PasswordStrength password={values.password} />
                    </FormField>

                    <FormField label="Confirmar nova senha" error={errorFor('confirmPassword')}>
                        <PasswordInput
                            ref={confirmPasswordRef}
                            value={values.confirmPassword}
                            onChangeText={(value) => change('confirmPassword', value)}
                            onBlur={() => touch('confirmPassword')}
                            placeholder="Repita a nova senha"
                            accessibilityLabel="Confirmar nova senha"
                            autoComplete="new-password"
                            textContentType="newPassword"
                            returnKeyType="done"
                            onSubmitEditing={() => void submit()}
                            editable={!saving}
                            invalid={!!errorFor('confirmPassword')}
                        />
                    </FormField>

                    <Button
                        label={saving ? 'Salvando...' : 'Salvar nova senha'}
                        variant="gradient"
                        size="lg"
                        className="mt-2"
                        loading={saving}
                        disabled={!isValid}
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
