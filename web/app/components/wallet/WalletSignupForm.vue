<script setup lang="ts">
import { toApiError } from '@/lib/api-client';
import { lookupPostalCode } from '@/lib/postal-code-api';
import { createWallet, type Wallet } from '@/lib/wallet-api';
import {
    ASAAS_ACCOUNT_HELP_URL,
    BIRTH_DATE_MASK,
    BIRTH_DATE_PLACEHOLDER,
    emptyWalletValues,
    mapWalletApiError,
    POSTAL_CODE_MASK,
    POSTAL_CODE_PLACEHOLDER,
    toCreateWalletInput,
    validateWallet,
    type WalletErrors,
    type WalletField,
} from '@/lib/wallet-form';
import { LoaderCircle, Wallet as WalletIcon } from '@lucide/vue';
import { vMaska } from 'maska/vue';
import { toast } from 'vue-sonner';

type PostalCodeLookupState = 'idle' | 'loading' | 'found' | 'not_found' | 'unavailable';

const POSTAL_CODE_DIGITS = 8;

const emit = defineEmits<{ created: [wallet: Wallet]; alreadyCreated: [] }>();

const api = useApi();
const values = reactive(emptyWalletValues());
const serverErrors = reactive<WalletErrors>({});
const touched = reactive(new Set<WalletField>());
const submitAttempted = ref(false);
const saving = ref(false);
const cpfInUse = ref(false);
const { user } = useAuth();
const lookupState = ref<PostalCodeLookupState>('idle');
const place = ref('');
let latestLookup = 0;

const errors = computed(() => validateWallet(values));
const isValid = computed(() => Object.keys(errors.value).length === 0);

for (const field of Object.keys(values) as WalletField[]) {
    watch(
        () => values[field],
        () => {
            serverErrors[field] = undefined;
        }
    );
}

watch(
    () => values.postalCode,
    async (postalCode) => {
        const digits = postalCode.replace(/\D/g, '');
        const lookupId = ++latestLookup;
        if (digits.length !== POSTAL_CODE_DIGITS) {
            lookupState.value = 'idle';
            place.value = '';
            return;
        }

        lookupState.value = 'loading';
        const result = await lookupPostalCode(api, digits);
        if (lookupId !== latestLookup) return;
        if (result.status !== 'found') {
            place.value = '';
            lookupState.value = result.status;
            return;
        }

        const { address, province, city, state } = result.address;
        if (address) values.address = address;
        if (province) values.province = province;
        place.value = `${city} - ${state}`;
        lookupState.value = 'found';
        await nextTick();
        document.getElementById(address ? 'wallet-addressNumber' : 'wallet-address')?.focus();
    }
);

const postalCodeNotice = computed(() => {
    if (lookupState.value === 'not_found') {
        return 'CEP não encontrado. Confira o número ou preencha à mão.';
    }
    if (lookupState.value === 'unavailable') {
        return 'Não foi possível buscar o endereço. Preencha à mão.';
    }
    return undefined;
});

function errorFor(field: WalletField): string | undefined {
    const clientError =
        touched.has(field) || submitAttempted.value ? errors.value[field] : undefined;
    return clientError ?? serverErrors[field];
}

function describedBy(field: WalletField): string | undefined {
    return errorFor(field) ? `wallet-${field}-error` : undefined;
}

async function onSubmit() {
    submitAttempted.value = true;
    if (!isValid.value || saving.value) return;

    saving.value = true;
    try {
        emit('created', await createWallet(api, toCreateWalletInput(values)));
    } catch (cause) {
        const apiError = toApiError(cause);
        const mapped = mapWalletApiError(apiError);
        Object.assign(serverErrors, mapped.fields);
        cpfInUse.value = mapped.cpfInUse === true;
        if (mapped.general) {
            toast.error('Não foi possível criar a carteira.', { description: mapped.general });
        }
        if (apiError.status === 409) emit('alreadyCreated');
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <div v-if="!user?.cpf" class="flex flex-col gap-3 rounded-2xl bg-accent p-4">
        <p class="text-base font-bold text-foreground">Informe seu CPF no perfil</p>
        <p class="text-sm text-muted-foreground">
            O Asaas exige o CPF do titular para abrir a carteira. Preencha o CPF na edição do perfil
            e volte aqui.
        </p>
        <Button as-child class="w-fit">
            <NuxtLink to="/perfil">Ir para o perfil</NuxtLink>
        </Button>
    </div>
    <form v-else class="flex flex-col gap-5" novalidate @submit.prevent="onSubmit">
        <div class="flex items-start gap-3 rounded-2xl bg-accent p-4">
            <WalletIcon class="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div class="flex flex-col gap-1">
                <p class="text-base font-bold text-foreground">Antes de tudo, crie sua carteira</p>
                <p class="text-sm text-muted-foreground">
                    Ela é obrigatória para publicar caronas. Depois de criada, você ativa o acesso
                    pelo e-mail do Asaas e envia seus documentos no site deles. Nome, e-mail e
                    celular e CPF vêm do seu perfil.
                </p>
            </div>
        </div>

        <div v-if="cpfInUse && serverErrors.cpf" class="flex flex-col gap-2">
            <p class="text-sm text-destructive" role="alert">{{ serverErrors.cpf }}</p>
            <a
                :href="ASAAS_ACCOUNT_HELP_URL"
                target="_blank"
                rel="noopener noreferrer"
                class="w-fit px-1 text-sm font-bold text-primary underline underline-offset-4"
            >
                Ver como excluir a conta no Asaas
            </a>
        </div>

        <div class="grid gap-5 sm:grid-cols-2">
            <FormField
                id="wallet-birthDate"
                label="Data de nascimento"
                :error="errorFor('birthDate')"
            >
                <Input
                    id="wallet-birthDate"
                    v-model="values.birthDate"
                    v-maska="BIRTH_DATE_MASK"
                    inputmode="numeric"
                    autocomplete="bday"
                    :placeholder="BIRTH_DATE_PLACEHOLDER"
                    :aria-invalid="!!errorFor('birthDate')"
                    :aria-describedby="describedBy('birthDate')"
                    @blur="touched.add('birthDate')"
                />
            </FormField>

            <FormField
                id="wallet-postalCode"
                label="CEP"
                :error="errorFor('postalCode') ?? postalCodeNotice"
                :success="lookupState === 'found' ? place : undefined"
            >
                <Input
                    id="wallet-postalCode"
                    v-model="values.postalCode"
                    v-maska="POSTAL_CODE_MASK"
                    inputmode="numeric"
                    autocomplete="postal-code"
                    :placeholder="POSTAL_CODE_PLACEHOLDER"
                    :aria-invalid="!!errorFor('postalCode')"
                    :aria-describedby="describedBy('postalCode')"
                    @blur="touched.add('postalCode')"
                />
            </FormField>

            <p
                v-if="lookupState === 'loading'"
                class="px-1 text-xs text-muted-foreground sm:col-span-2"
                role="status"
            >
                Buscando o endereço...
            </p>

            <FormField id="wallet-province" label="Bairro" :error="errorFor('province')">
                <Input
                    id="wallet-province"
                    v-model="values.province"
                    autocomplete="address-level3"
                    :aria-invalid="!!errorFor('province')"
                    :aria-describedby="describedBy('province')"
                    @blur="touched.add('province')"
                />
            </FormField>

            <FormField
                id="wallet-address"
                label="Endereço"
                :error="errorFor('address')"
                class="sm:col-span-2"
            >
                <Input
                    id="wallet-address"
                    v-model="values.address"
                    placeholder="Rua, avenida..."
                    autocomplete="address-line1"
                    :aria-invalid="!!errorFor('address')"
                    :aria-describedby="describedBy('address')"
                    @blur="touched.add('address')"
                />
            </FormField>

            <FormField id="wallet-addressNumber" label="Número" :error="errorFor('addressNumber')">
                <Input
                    id="wallet-addressNumber"
                    v-model="values.addressNumber"
                    autocomplete="off"
                    :aria-invalid="!!errorFor('addressNumber')"
                    :aria-describedby="describedBy('addressNumber')"
                    @blur="touched.add('addressNumber')"
                />
            </FormField>

            <FormField
                id="wallet-complement"
                label="Complemento (opcional)"
                :error="errorFor('complement')"
            >
                <Input
                    id="wallet-complement"
                    v-model="values.complement"
                    autocomplete="address-line2"
                    :aria-invalid="!!errorFor('complement')"
                    :aria-describedby="describedBy('complement')"
                    @blur="touched.add('complement')"
                />
            </FormField>
        </div>

        <Button
            type="submit"
            variant="gradient"
            size="lg"
            class="lg:self-end"
            :disabled="saving"
            :aria-busy="saving"
        >
            <LoaderCircle v-if="saving" class="animate-spin" aria-hidden="true" />
            <WalletIcon v-else aria-hidden="true" />
            {{ saving ? 'Criando...' : 'Criar carteira' }}
        </Button>
    </form>
</template>
