import { describe, expect, it } from 'vitest';

import { ApiError } from '../api-client';
import {
    birthDateToIso,
    emptyWalletValues,
    mapWalletApiError,
    toCreateWalletInput,
    validateBirthDate,
    validateWallet,
    type WalletValues,
} from '../wallet-form';

const today = new Date(2026, 9, 4);

const valid: WalletValues = {
    birthDate: '10/05/2000',
    postalCode: '30535-901',
    address: 'Avenida Dom José Gaspar',
    addressNumber: '500',
    complement: '',
    province: 'Coração Eucarístico',
};

describe('birthDateToIso', () => {
    it('converts a real date and rejects an impossible one', () => {
        expect(birthDateToIso('10/05/2000')).toBe('2000-05-10');
        expect(birthDateToIso('31/02/2000')).toBeNull();
        expect(birthDateToIso('10/05')).toBeNull();
    });
});

describe('validateBirthDate', () => {
    it('requires an adult and a real date', () => {
        expect(validateBirthDate('', today)).toBe('Informe a data de nascimento.');
        expect(validateBirthDate('31/02/2000', today)).toBe('Data de nascimento inválida.');
        expect(validateBirthDate('05/10/2008', today)).toBe('Você precisa ter 18 anos ou mais.');
        expect(validateBirthDate('04/10/2008', today)).toBeUndefined();
        expect(validateBirthDate('01/01/2030', today)).toBe('Data de nascimento inválida.');
        expect(validateBirthDate('01/01/1800', today)).toBe('Data de nascimento inválida.');
    });
});

describe('validateWallet', () => {
    it('accepts valid data', () => {
        expect(validateWallet(valid, today)).toEqual({});
    });

    it('reports every empty required field and accepts an empty complement', () => {
        expect(Object.keys(validateWallet(emptyWalletValues(), today)).sort()).toEqual([
            'address',
            'addressNumber',
            'birthDate',
            'postalCode',
            'province',
        ]);
    });

    it('rejects an incomplete postal code', () => {
        const errors = validateWallet({ ...valid, postalCode: '3053' }, today);

        expect(errors.postalCode).toBe('CEP inválido.');
    });

    it('limits the size of the free text fields', () => {
        const errors = validateWallet(
            { ...valid, address: 'a'.repeat(121), complement: 'b'.repeat(81) },
            today
        );

        expect(errors.address).toBe('O endereço deve ter no máximo 120 caracteres.');
        expect(errors.complement).toBe('O complemento deve ter no máximo 80 caracteres.');
    });
});

describe('toCreateWalletInput', () => {
    it('sends digits only, an ISO date and omits an empty complement', () => {
        expect(toCreateWalletInput(valid)).toEqual({
            birthDate: '2000-05-10',
            postalCode: '30535901',
            address: 'Avenida Dom José Gaspar',
            addressNumber: '500',
            province: 'Coração Eucarístico',
        });
        expect(toCreateWalletInput({ ...valid, complement: ' Bloco A ' }).complement).toBe(
            'Bloco A'
        );
    });
});

describe('mapWalletApiError', () => {
    it('puts field errors next to their fields', () => {
        const error = new ApiError('http', 'Bad request', {
            status: 400,
            fieldErrors: [
                { field: 'postalCode', message: 'CEP inválido.' },
                { field: 'unknown', message: 'ignored' },
            ],
        });

        expect(mapWalletApiError(error)).toEqual({ fields: { postalCode: 'CEP inválido.' } });
    });

    it('puts the Asaas support guidance on the CPF when it already has a wallet', () => {
        const error = new ApiError('http', 'Unprocessable', {
            status: 422,
            serverMessage: 'Já existe uma carteira no Asaas com este CPF.',
        });

        expect(mapWalletApiError(error)).toEqual({
            fields: { cpf: 'Já existe uma carteira no Asaas com este CPF.' },
            cpfInUse: true,
        });
    });

    it('shows the server message for a rejected signup or an Asaas outage', () => {
        const rejected = new ApiError('http', 'Bad request', {
            status: 400,
            serverMessage: 'O CEP informado é inválido.',
        });
        const unavailable = new ApiError('http', 'Unavailable', {
            status: 503,
            serverMessage: 'O serviço de carteira está indisponível no momento.',
        });

        expect(mapWalletApiError(rejected).general).toBe('O CEP informado é inválido.');
        expect(mapWalletApiError(unavailable).general).toBe(
            'O serviço de carteira está indisponível no momento.'
        );
    });

    it('explains a network failure', () => {
        expect(mapWalletApiError(new ApiError('network', 'offline')).general).toBe(
            'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'
        );
    });
});

describe('wallet text fields', () => {
    it('treats an address that is too short as missing', () => {
        expect(validateWallet({ ...valid, address: 'Av' }).address).toBe('Informe o endereço.');
    });

    it('sends an empty birth date when it cannot be read', () => {
        expect(toCreateWalletInput({ ...valid, birthDate: '31/02/2000' }).birthDate).toBe('');
    });
});
