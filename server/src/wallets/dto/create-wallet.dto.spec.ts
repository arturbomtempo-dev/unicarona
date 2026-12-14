import { createWalletSchema } from './create-wallet.dto.js';

const valid = {
    birthDate: '2000-05-10',
    postalCode: '30535-901',
    address: 'Avenida Dom José Gaspar',
    addressNumber: '500',
    complement: '',
    province: 'Coração Eucarístico',
};

function messagesFor(input: object): Record<string, string> {
    const result = createWalletSchema.safeParse(input);
    if (result.success) {
        return {};
    }
    return Object.fromEntries(
        result.error.issues.map((issue) => [issue.path.join('.'), issue.message])
    );
}

describe('createWalletSchema', () => {
    it('keeps only the digits of the postal code and drops an empty complement', () => {
        const result = createWalletSchema.parse(valid);

        expect(result.postalCode).toBe('30535901');
        expect(result.complement).toBeUndefined();
    });

    it('ignores a CPF sent in the body, since it comes from the profile', () => {
        expect(createWalletSchema.parse({ ...valid, cpf: '111' })).not.toHaveProperty('cpf');
    });

    it('rejects people under 18, impossible dates and other formats', () => {
        const nextYear = `${new Date().getUTCFullYear() + 1}-01-01`;
        const seventeen = new Date();
        seventeen.setUTCFullYear(seventeen.getUTCFullYear() - 17);

        expect(messagesFor({ ...valid, birthDate: nextYear }).birthDate).toBeDefined();
        expect(messagesFor({ ...valid, birthDate: '2000-02-31' }).birthDate).toBe(
            'Data de nascimento inválida.'
        );
        expect(messagesFor({ ...valid, birthDate: '10/05/2000' }).birthDate).toBe(
            'Data de nascimento inválida.'
        );
        expect(
            messagesFor({ ...valid, birthDate: seventeen.toISOString().slice(0, 10) }).birthDate
        ).toBe('Você precisa ter 18 anos ou mais.');
    });

    it('rejects a postal code without 8 digits', () => {
        expect(messagesFor({ ...valid, postalCode: '3053' }).postalCode).toBe('CEP inválido.');
    });

    it('requires every field except the complement', () => {
        expect(Object.keys(messagesFor({})).sort()).toEqual([
            'address',
            'addressNumber',
            'birthDate',
            'postalCode',
            'province',
        ]);
    });
});
