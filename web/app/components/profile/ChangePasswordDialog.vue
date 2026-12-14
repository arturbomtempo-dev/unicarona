<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';
import { toast } from 'vue-sonner';
import { toApiError } from '@/lib/api-client';
import {
    emptyPasswordValues,
    mapPasswordApiError,
    toChangePasswordInput,
    validatePasswordChange,
    type PasswordErrors,
    type PasswordField,
} from '@/lib/password-form';
import { changePassword } from '@/lib/users-api';

const props = defineProps<{ userId: string }>();
const open = defineModel<boolean>('open', { default: false });

const api = useApi();
const values = reactive(emptyPasswordValues());
const touched = reactive(new Set<PasswordField>());
const submitAttempted = ref(false);
const serverErrors = reactive<PasswordErrors>({});
const saving = ref(false);

const errors = computed(() => validatePasswordChange(values));

const FIELD_INPUT_ID: Record<PasswordField, string> = {
    currentPassword: 'currentPassword',
    password: 'newPassword',
    confirmPassword: 'confirmNewPassword',
};

watch(open, (isOpen) => {
    if (!isOpen) return;
    Object.assign(values, emptyPasswordValues());
    touched.clear();
    submitAttempted.value = false;
    for (const field of Object.keys(FIELD_INPUT_ID) as PasswordField[]) {
        serverErrors[field] = undefined;
    }
});

for (const field of Object.keys(FIELD_INPUT_ID) as PasswordField[]) {
    watch(
        () => values[field],
        () => {
            serverErrors[field] = undefined;
        }
    );
}

function errorFor(field: PasswordField): string | undefined {
    const clientError =
        touched.has(field) || submitAttempted.value ? errors.value[field] : undefined;
    return clientError ?? serverErrors[field];
}

function describedBy(field: PasswordField): string | undefined {
    return errorFor(field) ? `${FIELD_INPUT_ID[field]}-error` : undefined;
}

async function onSubmit() {
    submitAttempted.value = true;
    if (Object.keys(errors.value).length > 0 || saving.value) return;

    saving.value = true;
    try {
        await changePassword(api, props.userId, toChangePasswordInput(values));
        open.value = false;
        toast.success('Senha alterada.', {
            description: 'Por segurança, saímos da sua conta nos outros aparelhos.',
        });
    } catch (cause) {
        const mapped = mapPasswordApiError(toApiError(cause));
        Object.assign(serverErrors, mapped.fields);
        if (mapped.general) {
            toast.error('Não foi possível alterar a senha.', { description: mapped.general });
        }
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Dialog v-model:open="open">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Alterar senha</DialogTitle>
                <DialogDescription>
                    Confirme a senha atual e escolha uma nova. Você continua conectado neste
                    aparelho e sai dos outros.
                </DialogDescription>
            </DialogHeader>

            <form class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
                <FormField
                    :id="FIELD_INPUT_ID.currentPassword"
                    label="Senha atual"
                    :error="errorFor('currentPassword')"
                >
                    <PasswordInput
                        :id="FIELD_INPUT_ID.currentPassword"
                        v-model="values.currentPassword"
                        placeholder="Sua senha atual"
                        autocomplete="current-password"
                        :aria-invalid="!!errorFor('currentPassword')"
                        :aria-describedby="describedBy('currentPassword')"
                        @blur="touched.add('currentPassword')"
                    />
                </FormField>

                <FormField
                    :id="FIELD_INPUT_ID.password"
                    label="Nova senha"
                    :error="errorFor('password')"
                >
                    <PasswordInput
                        :id="FIELD_INPUT_ID.password"
                        v-model="values.password"
                        placeholder="Crie uma nova senha"
                        autocomplete="new-password"
                        :aria-invalid="!!errorFor('password')"
                        :aria-describedby="describedBy('password')"
                        @blur="touched.add('password')"
                    />
                    <PasswordStrength :password="values.password" />
                </FormField>

                <FormField
                    :id="FIELD_INPUT_ID.confirmPassword"
                    label="Confirmar nova senha"
                    :error="errorFor('confirmPassword')"
                >
                    <PasswordInput
                        :id="FIELD_INPUT_ID.confirmPassword"
                        v-model="values.confirmPassword"
                        placeholder="Repita a nova senha"
                        autocomplete="new-password"
                        :aria-invalid="!!errorFor('confirmPassword')"
                        :aria-describedby="describedBy('confirmPassword')"
                        @blur="touched.add('confirmPassword')"
                    />
                </FormField>

                <DialogFooter class="gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        :disabled="saving"
                        @click="open = false"
                    >
                        Cancelar
                    </Button>
                    <Button type="submit" variant="gradient" :disabled="saving" :aria-busy="saving">
                        <LoaderCircle v-if="saving" class="animate-spin" aria-hidden="true" />
                        {{ saving ? 'Salvando...' : 'Salvar nova senha' }}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>
</template>
