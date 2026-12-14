import { getErrorMessage, type ApiError } from './api-client';
import { phoneDigits as onlyDigits } from './phone';
import type { CreateWalletInput } from './wallet-api';

export interface WalletValues {
    birthDate: string;
    postalCode: string;
    address: string;
    addressNumber: string;
    complement: string;
    province: string;
}

export type WalletField = keyof WalletValues;
export type WalletErrors = Partial<Record<WalletField | 'cpf', string>>;

export interface WalletServerErrors {
    fields: WalletErrors;
    general?: string;
    cpfInUse?: boolean;
}

const MINIMUM_AGE_YEARS = 18;
const MAXIMUM_AGE_YEARS = 120;
const POSTAL_CODE_DIGITS = 8;
const BIRTH_DATE_DIGITS = 8;

export const ASAAS_ACCOUNT_HELP_URL =
    'https://central.ajuda.asaas.com/hc/pt-br/articles/33956112527899-Como-excluir-a-minha-conta-no-Asaas';
export const BIRTH_DATE_PLACEHOLDER = 'dd/mm/aaaa';
export const POSTAL_CODE_PLACEHOLDER = '00000-000';

export const emptyWalletValues = (): WalletValues => ({
    birthDate: '',
    postalCode: '',
    address: '',
    addressNumber: '',
    complement: '',
    province: '',
});

export function maskBirthDate(value: string): string {
    const digits = onlyDigits(value).slice(0, BIRTH_DATE_DIGITS);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function maskPostalCode(value: string): string {
    const digits = onlyDigits(value).slice(0, POSTAL_CODE_DIGITS);
    return digits.length <= 5 ? digits : `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function birthDateToIso(masked: string): string | null {
    const digits = onlyDigits(masked);
    if (digits.length !== BIRTH_DATE_DIGITS) return null;

    const day = Number(digits.slice(0, 2));
    const month = Number(digits.slice(2, 4));
    const year = Number(digits.slice(4));
    const date = new Date(Date.UTC(year, month - 1, day));
    const exists =
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day;

    return exists ? `${digits.slice(4)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}` : null;
}

function ageInYears(iso: string, today: Date): number {
    const [year, month, day] = iso.split('-').map(Number);
    const hadBirthday =
        today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
    return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

export function validateBirthDate(value: string, today = new Date()): string | undefined {
    if (!onlyDigits(value)) return 'Informe a data de nascimento.';
    const iso = birthDateToIso(value);
    if (!iso) return 'Data de nascimento inválida.';

    const age = ageInYears(iso, today);
    if (age < 0 || age > MAXIMUM_AGE_YEARS) return 'Data de nascimento inválida.';
    if (age < MINIMUM_AGE_YEARS) return 'Você precisa ter 18 anos ou mais.';
    return undefined;
}

export function validatePostalCode(value: string): string | undefined {
    if (!onlyDigits(value)) return 'Informe o CEP.';
    return onlyDigits(value).length === POSTAL_CODE_DIGITS ? undefined : 'CEP inválido.';
}

function validateText(
    value: string,
    options: { empty: string; min: number; max: number; tooLong: string }
): string | undefined {
    const text = value.trim();
    if (!text) return options.empty;
    if (text.length < options.min) return options.empty;
    if (text.length > options.max) return options.tooLong;
    return undefined;
}

export function validateWallet(values: WalletValues, today = new Date()): WalletErrors {
    const errors: WalletErrors = {
        birthDate: validateBirthDate(values.birthDate, today),
        postalCode: validatePostalCode(values.postalCode),
        address: validateText(values.address, {
            empty: 'Informe o endereço.',
            min: 3,
            max: 120,
            tooLong: 'O endereço deve ter no máximo 120 caracteres.',
        }),
        addressNumber: validateText(values.addressNumber, {
            empty: 'Informe o número.',
            min: 1,
            max: 20,
            tooLong: 'O número deve ter no máximo 20 caracteres.',
        }),
        complement:
            values.complement.trim().length > 80
                ? 'O complemento deve ter no máximo 80 caracteres.'
                : undefined,
        province: validateText(values.province, {
            empty: 'Informe o bairro.',
            min: 2,
            max: 80,
            tooLong: 'O bairro deve ter no máximo 80 caracteres.',
        }),
    };

    return Object.fromEntries(
        Object.entries(errors).filter(([, message]) => message !== undefined)
    ) as WalletErrors;
}

export function toCreateWalletInput(values: WalletValues): CreateWalletInput {
    const complement = values.complement.trim();
    return {
        birthDate: birthDateToIso(values.birthDate) ?? '',
        postalCode: onlyDigits(values.postalCode),
        address: values.address.trim(),
        addressNumber: values.addressNumber.trim(),
        ...(complement ? { complement } : {}),
        province: values.province.trim(),
    };
}

const FORM_FIELDS: readonly string[] = [
    'birthDate',
    'postalCode',
    'address',
    'addressNumber',
    'complement',
    'province',
];

export function mapWalletApiError(error: ApiError): WalletServerErrors {
    if (error.status === 422 && error.serverMessage) {
        return { fields: { cpf: error.serverMessage }, cpfInUse: true };
    }

    const fields: WalletErrors = {};
    for (const { field, message } of error.fieldErrors) {
        if (FORM_FIELDS.includes(field)) fields[field as WalletField] ??= message;
    }
    if (Object.keys(fields).length > 0) return { fields };

    const showServerMessage = error.status === 502 || error.status === 503;
    return {
        fields,
        general:
            showServerMessage && error.serverMessage ? error.serverMessage : getErrorMessage(error),
    };
}
