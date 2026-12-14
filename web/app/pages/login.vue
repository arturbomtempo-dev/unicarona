<script setup lang="ts">
import { toApiError } from '@/lib/api-client';
import { safeRedirect } from '@/lib/auth-redirect';
import {
    emptyLoginValues,
    mapLoginApiError,
    toLoginInput,
    validateLogin,
    type LoginErrors,
    type LoginField,
} from '@/lib/login-form';
import { LoaderCircle } from '@lucide/vue';
import { toast } from 'vue-sonner';

definePageMeta({ layout: 'auth', auth: 'guest' });
useHead({ title: 'Entrar | UniCarona' });

const route = useRoute();
const { signIn } = useAuth();

const values = reactive(emptyLoginValues());
const touched = reactive(new Set<LoginField>());
const submitAttempted = ref(false);
const submitting = ref(false);
const serverErrors = reactive<LoginErrors>({});

const errors = computed(() => validateLogin(values));
const isValid = computed(() => Object.keys(errors.value).length === 0);

for (const field of Object.keys(values) as LoginField[]) {
    watch(
        () => values[field],
        () => {
            serverErrors[field] = undefined;
        }
    );
}

function touch(field: LoginField) {
    touched.add(field);
}

function errorFor(field: LoginField): string | undefined {
    const clientError =
        touched.has(field) || submitAttempted.value ? errors.value[field] : undefined;
    return clientError ?? serverErrors[field];
}

function describedBy(field: LoginField): string | undefined {
    return errorFor(field) ? `${field}-error` : undefined;
}

async function onSubmit() {
    submitAttempted.value = true;
    if (!isValid.value || submitting.value) return;

    submitting.value = true;
    toast.dismiss();

    try {
        await signIn(toLoginInput(values));
        await navigateTo(safeRedirect(route.query.redirect), { replace: true });
    } catch (error) {
        const mapped = mapLoginApiError(toApiError(error));
        Object.assign(serverErrors, mapped.fields);
        if (mapped.notice) {
            toast.error(mapped.notice.title, { description: mapped.notice.description });
        }
    } finally {
        submitting.value = false;
    }
}
</script>

<template>
    <div class="flex h-full flex-col justify-center gap-8">
        <AuthHeading
            eyebrow="Que bom ter você de volta"
            title="Entre na UniCarona"
            description="Faça parte do UniCarona para encontrar e compartilhar caronas com estudantes em Belo Horizonte."
        />

        <form class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
            <FormField id="email" label="E-mail acadêmico" :error="errorFor('email')">
                <Input
                    id="email"
                    v-model="values.email"
                    type="email"
                    inputmode="email"
                    placeholder="seu.nome@universidade.edu.br"
                    autocomplete="username"
                    autofocus
                    :aria-invalid="!!errorFor('email')"
                    :aria-describedby="describedBy('email')"
                    @blur="touch('email')"
                />
            </FormField>

            <FormField id="password" label="Senha" :error="errorFor('password')">
                <PasswordInput
                    id="password"
                    v-model="values.password"
                    placeholder="Sua senha"
                    autocomplete="current-password"
                    :aria-invalid="!!errorFor('password')"
                    :aria-describedby="describedBy('password')"
                    @blur="touch('password')"
                />
            </FormField>

            <Button
                type="submit"
                variant="gradient"
                size="lg"
                class="mt-2 w-full"
                :disabled="submitting"
                :aria-busy="submitting"
            >
                <LoaderCircle v-if="submitting" class="size-5 animate-spin" aria-hidden="true" />
                {{ submitting ? 'Entrando...' : 'Entrar' }}
            </Button>

            <NuxtLink
                to="/cadastro"
                class="mx-auto rounded-full px-3 py-1 text-sm font-medium text-primary hover:underline"
            >
                Criar uma conta
            </NuxtLink>
        </form>
    </div>
</template>
