<script setup lang="ts">
import { toApiError } from '@/lib/api-client';
import { CPF_MASK, CPF_PLACEHOLDER } from '@/lib/cpf';
import { PHONE_MASK } from '@/lib/phone';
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
import { registerUser } from '@/lib/users-api';
import { CircleAlert, LoaderCircle } from '@lucide/vue';
import { vMaska } from 'maska/vue';
import { toast } from 'vue-sonner';

definePageMeta({ layout: 'auth', auth: 'guest' });
useHead({ title: 'Criar conta | UniCarona' });

const values = reactive(emptySignUpValues());
const avatar = ref<File | null>(null);
const avatarError = ref('');
const touched = reactive(new Set<SignUpField>());
const submitAttempted = ref(false);
const submitting = ref(false);
const serverErrors = reactive<SignUpErrors>({});
const generalError = ref('');

const api = useApi();

const errors = computed(() => validateSignUp(values));
const isValid = computed(() => Object.keys(errors.value).length === 0);

const isOtherUniversity = computed(() => values.universityOption === OTHER_UNIVERSITY);

async function focusCustomUniversity(event: Event) {
    if (!isOtherUniversity.value) return;
    event.preventDefault();
    await nextTick();
    document.getElementById('customUniversity')?.focus();
}

function touch(field: SignUpField) {
    touched.add(field);
}

for (const field of Object.keys(values) as SignUpField[]) {
    watch(
        () => values[field],
        () => {
            serverErrors[field] = undefined;
        }
    );
}

function errorFor(field: SignUpField): string | undefined {
    const clientError =
        touched.has(field) || submitAttempted.value ? errors.value[field] : undefined;
    return clientError ?? serverErrors[field];
}

function describedBy(field: SignUpField): string | undefined {
    return errorFor(field) ? `${field}-error` : undefined;
}

function chooseAvatar(file: File | null) {
    avatarError.value = '';
    avatar.value = file;
}

async function onSubmit() {
    submitAttempted.value = true;
    if (!isValid.value || submitting.value) return;

    submitting.value = true;
    generalError.value = '';

    try {
        await registerUser(api, { ...toRegisterInput(values), avatar: avatar.value });
        toast.success('Conta criada com sucesso!', {
            description: 'Agora é só entrar com seu e-mail acadêmico e sua senha.',
        });
        await navigateTo('/login');
    } catch (error) {
        const mapped = mapSignUpApiError(toApiError(error), values);
        Object.assign(serverErrors, mapped.fields);
        avatarError.value = mapped.avatar ?? avatarError.value;
        generalError.value = mapped.general ?? '';
    } finally {
        submitting.value = false;
    }
}
</script>

<template>
    <div class="flex flex-col gap-8">
        <AuthHeading
            eyebrow="Sua jornada começa aqui"
            title="Crie sua conta"
            description="Faça parte do UniCarona para encontrar e compartilhar caronas com estudantes em Belo Horizonte."
        />

        <form class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
            <AvatarPicker
                id="avatar"
                :model-value="avatar"
                :error="avatarError"
                class="pb-2"
                @update:model-value="chooseAvatar"
                @invalid="avatarError = $event"
            />

            <FormField id="name" label="Nome completo" :error="errorFor('name')">
                <Input
                    id="name"
                    v-model="values.name"
                    placeholder="Seu nome completo"
                    autocomplete="name"
                    :aria-invalid="!!errorFor('name')"
                    :aria-describedby="describedBy('name')"
                    @blur="touch('name')"
                />
            </FormField>

            <FormField id="phone" label="Telefone" :error="errorFor('phone')">
                <Input
                    id="phone"
                    v-model="values.phone"
                    v-maska="PHONE_MASK"
                    type="tel"
                    inputmode="tel"
                    placeholder="(31) 99999-9999"
                    autocomplete="tel-national"
                    :aria-invalid="!!errorFor('phone')"
                    :aria-describedby="describedBy('phone')"
                    @blur="touch('phone')"
                />
            </FormField>

            <FormField id="cpf" label="CPF" :error="errorFor('cpf')">
                <Input
                    id="cpf"
                    v-model="values.cpf"
                    v-maska="CPF_MASK"
                    inputmode="numeric"
                    :placeholder="CPF_PLACEHOLDER"
                    autocomplete="off"
                    :aria-invalid="!!errorFor('cpf')"
                    :aria-describedby="describedBy('cpf')"
                    @blur="touch('cpf')"
                />
            </FormField>

            <div class="flex flex-col gap-3">
                <FormField
                    id="universityOption"
                    label="Universidade"
                    :error="errorFor('universityOption')"
                >
                    <Select
                        v-model="values.universityOption"
                        @update:open="(open: boolean) => !open && touch('universityOption')"
                    >
                        <SelectTrigger
                            id="universityOption"
                            class="w-full"
                            :aria-invalid="!!errorFor('universityOption')"
                            :aria-describedby="describedBy('universityOption')"
                        >
                            <SelectValue placeholder="Selecione sua universidade" />
                        </SelectTrigger>
                        <SelectContent @close-auto-focus="focusCustomUniversity">
                            <SelectItem
                                v-for="university in UNIVERSITIES"
                                :key="university"
                                :value="university"
                            >
                                {{ university }}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </FormField>

                <Transition
                    enter-active-class="animate-in fade-in-0 slide-in-from-top-2"
                    leave-active-class="animate-out fade-out-0 slide-out-to-top-2"
                >
                    <div v-if="isOtherUniversity">
                        <Input
                            id="customUniversity"
                            v-model="values.customUniversity"
                            placeholder="Digite o nome da sua universidade"
                            aria-label="Nome da sua universidade"
                            autocomplete="organization"
                            :aria-invalid="!!errorFor('customUniversity')"
                            :aria-describedby="describedBy('customUniversity')"
                            @blur="touch('customUniversity')"
                        />
                        <p
                            v-if="errorFor('customUniversity')"
                            id="customUniversity-error"
                            class="mt-2 px-1 text-xs font-medium text-destructive"
                            role="alert"
                        >
                            {{ errorFor('customUniversity') }}
                        </p>
                    </div>
                </Transition>
            </div>

            <FormField
                id="email"
                label="E-mail acadêmico"
                :error="errorFor('email')"
                :success="isAcademicEmail(values.email) ? 'E-mail verificado' : undefined"
            >
                <Input
                    id="email"
                    v-model="values.email"
                    type="email"
                    inputmode="email"
                    placeholder="seu.nome@universidade.edu.br"
                    autocomplete="email"
                    :aria-invalid="!!errorFor('email')"
                    :aria-describedby="describedBy('email')"
                    @blur="touch('email')"
                />
            </FormField>

            <FormField id="password" label="Senha" :error="errorFor('password')">
                <PasswordInput
                    id="password"
                    v-model="values.password"
                    placeholder="Crie uma senha"
                    autocomplete="new-password"
                    :aria-invalid="!!errorFor('password')"
                    :aria-describedby="describedBy('password')"
                    @blur="touch('password')"
                />
                <PasswordStrength :password="values.password" />
            </FormField>

            <FormField
                id="confirmPassword"
                label="Confirmar senha"
                :error="errorFor('confirmPassword')"
            >
                <PasswordInput
                    id="confirmPassword"
                    v-model="values.confirmPassword"
                    placeholder="Repita a senha"
                    autocomplete="new-password"
                    :aria-invalid="!!errorFor('confirmPassword')"
                    :aria-describedby="describedBy('confirmPassword')"
                    @blur="touch('confirmPassword')"
                />
            </FormField>

            <p
                v-if="generalError"
                class="flex items-start gap-2 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
            >
                <CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {{ generalError }}
            </p>

            <Button
                type="submit"
                variant="gradient"
                size="lg"
                class="mt-2 w-full"
                :disabled="!isValid || submitting"
                :aria-busy="submitting"
            >
                <LoaderCircle v-if="submitting" class="size-5 animate-spin" aria-hidden="true" />
                {{ submitting ? 'Criando sua conta...' : 'Criar minha conta' }}
            </Button>

            <NuxtLink
                to="/login"
                class="mx-auto rounded-full px-3 py-1 text-sm font-medium text-primary hover:underline"
            >
                Já tenho uma conta
            </NuxtLink>
        </form>
    </div>
</template>
