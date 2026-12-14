<script setup lang="ts">
import { toApiError } from '@/lib/api-client';
import { CPF_MASK, CPF_PLACEHOLDER } from '@/lib/cpf';
import { PHONE_MASK } from '@/lib/phone';
import {
    profileChanges,
    profileValuesFrom,
    validateProfile,
    type ProfileErrors,
    type ProfileField,
    type ProfileValues,
} from '@/lib/profile-form';
import { mapSignUpApiError } from '@/lib/sign-up-form';
import { OTHER_UNIVERSITY, UNIVERSITIES } from '@/lib/universities';
import { updateProfile, type User } from '@/lib/users-api';
import { LoaderCircle } from '@lucide/vue';
import { vMaska } from 'maska/vue';
import { toast } from 'vue-sonner';

const props = defineProps<{ user: User }>();
const emit = defineEmits<{ saved: [user: User] }>();
const open = defineModel<boolean>('open', { default: false });

const api = useApi();
const values = reactive<ProfileValues>(profileValuesFrom(props.user));
const avatar = ref<File | null>(null);
const removeAvatar = ref(false);
const avatarError = ref('');
const serverErrors = reactive<ProfileErrors>({});
const touched = reactive(new Set<ProfileField>());
const submitAttempted = ref(false);
const saving = ref(false);

const currentAvatarUrl = computed(() => (removeAvatar.value ? null : props.user.avatarUrl));
const isOtherUniversity = computed(() => values.universityOption === OTHER_UNIVERSITY);
const errors = computed(() => validateProfile(values));
const emailChanged = computed(
    () => values.email.trim().toLowerCase() !== props.user.email.toLowerCase()
);

watch(open, (isOpen) => {
    if (!isOpen) return;
    Object.assign(values, profileValuesFrom(props.user));
    avatar.value = null;
    removeAvatar.value = false;
    avatarError.value = '';
    touched.clear();
    submitAttempted.value = false;
    for (const field of Object.keys(serverErrors) as ProfileField[])
        serverErrors[field] = undefined;
});

for (const field of Object.keys(values) as ProfileField[]) {
    watch(
        () => values[field],
        () => {
            serverErrors[field] = undefined;
        }
    );
}

function errorFor(field: ProfileField): string | undefined {
    const clientError =
        touched.has(field) || submitAttempted.value ? errors.value[field] : undefined;
    return clientError ?? serverErrors[field];
}

const FIELD_INPUT_ID: Record<ProfileField, string> = {
    name: 'editName',
    email: 'editEmail',
    phone: 'editPhone',
    cpf: 'editCpf',
    universityOption: 'editUniversity',
    customUniversity: 'customUniversity',
};

function describedBy(field: ProfileField): string | undefined {
    return errorFor(field) ? `${FIELD_INPUT_ID[field]}-error` : undefined;
}

function chooseAvatar(file: File | null) {
    avatarError.value = '';
    avatar.value = file;
    if (file) removeAvatar.value = false;
}

async function onSubmit() {
    submitAttempted.value = true;
    if (Object.keys(errors.value).length > 0 || saving.value) return;

    const changes = profileChanges(props.user, values);
    const hasChanges =
        Object.keys(changes).length > 0 || avatar.value !== null || removeAvatar.value;
    if (!hasChanges) {
        open.value = false;
        return;
    }

    saving.value = true;
    try {
        const updated = await updateProfile(api, props.user.id, {
            ...changes,
            ...(avatar.value ? { avatar: avatar.value } : {}),
            ...(removeAvatar.value ? { removeAvatar: true } : {}),
        });
        emit('saved', updated);
        toast.success('Perfil atualizado.');
        open.value = false;
    } catch (cause) {
        const mapped = mapSignUpApiError(toApiError(cause), values);
        Object.assign(serverErrors, mapped.fields);
        avatarError.value = mapped.avatar ?? '';
        if (mapped.general)
            toast.error('Não foi possível salvar.', { description: mapped.general });
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Dialog v-model:open="open">
        <DialogScrollContent>
            <DialogHeader>
                <DialogTitle>Editar perfil</DialogTitle>
                <DialogDescription>
                    Atualize sua foto e seus dados. Para trocar a senha, use "Alterar senha".
                </DialogDescription>
            </DialogHeader>

            <form class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
                <AvatarPicker
                    id="editAvatar"
                    :model-value="avatar"
                    :current-url="currentAvatarUrl"
                    :error="avatarError"
                    @update:model-value="chooseAvatar"
                    @remove-current="removeAvatar = true"
                    @invalid="avatarError = $event"
                />

                <FormField id="editName" label="Nome completo" :error="errorFor('name')">
                    <Input
                        id="editName"
                        v-model="values.name"
                        autocomplete="name"
                        :aria-invalid="!!errorFor('name')"
                        :aria-describedby="describedBy('name')"
                        @blur="touched.add('name')"
                    />
                </FormField>

                <FormField id="editEmail" label="E-mail acadêmico" :error="errorFor('email')">
                    <Input
                        id="editEmail"
                        v-model="values.email"
                        type="email"
                        inputmode="email"
                        autocomplete="email"
                        :aria-invalid="!!errorFor('email')"
                        :aria-describedby="
                            describedBy('email') ?? (emailChanged ? 'editEmail-hint' : undefined)
                        "
                        @blur="touched.add('email')"
                    />
                    <p
                        v-if="!errorFor('email') && emailChanged"
                        id="editEmail-hint"
                        class="px-1 text-xs text-muted-foreground"
                    >
                        Depois de salvar, você passa a entrar com este e-mail.
                    </p>
                </FormField>

                <FormField id="editPhone" label="Telefone" :error="errorFor('phone')">
                    <Input
                        id="editPhone"
                        v-model="values.phone"
                        v-maska="PHONE_MASK"
                        type="tel"
                        inputmode="tel"
                        autocomplete="tel-national"
                        :aria-invalid="!!errorFor('phone')"
                        :aria-describedby="describedBy('phone')"
                        @blur="touched.add('phone')"
                    />
                </FormField>

                <FormField id="editCpf" label="CPF" :error="errorFor('cpf')">
                    <Input
                        id="editCpf"
                        v-model="values.cpf"
                        v-maska="CPF_MASK"
                        inputmode="numeric"
                        :placeholder="CPF_PLACEHOLDER"
                        autocomplete="off"
                        :aria-invalid="!!errorFor('cpf')"
                        :aria-describedby="describedBy('cpf')"
                        @blur="touched.add('cpf')"
                    />
                </FormField>

                <div class="flex flex-col gap-3">
                    <FormField
                        id="editUniversity"
                        label="Universidade"
                        :error="errorFor('universityOption')"
                    >
                        <Select v-model="values.universityOption">
                            <SelectTrigger
                                id="editUniversity"
                                class="w-full"
                                :aria-invalid="!!errorFor('universityOption')"
                                :aria-describedby="describedBy('universityOption')"
                            >
                                <SelectValue placeholder="Selecione sua universidade" />
                            </SelectTrigger>
                            <SelectContent>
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
                    <div v-if="isOtherUniversity">
                        <Input
                            id="editCustomUniversity"
                            v-model="values.customUniversity"
                            placeholder="Digite o nome da sua universidade"
                            aria-label="Nome da sua universidade"
                            autocomplete="organization"
                            :aria-invalid="!!errorFor('customUniversity')"
                            :aria-describedby="describedBy('customUniversity')"
                            @blur="touched.add('customUniversity')"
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
                </div>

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
                        {{ saving ? 'Salvando...' : 'Salvar alterações' }}
                    </Button>
                </DialogFooter>
            </form>
        </DialogScrollContent>
    </Dialog>
</template>
