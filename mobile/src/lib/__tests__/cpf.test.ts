import { isValidCpf, maskCpf, validateCpf } from '../cpf';

describe('cpf', () => {
    it.each([
        ['', ''],
        ['529', '529'],
        ['5299', '529.9'],
        ['529982', '529.982'],
        ['5299822', '529.982.2'],
        ['529982247', '529.982.247'],
        ['5299822472', '529.982.247-2'],
        ['52998224725', '529.982.247-25'],
        ['529.982.247-25999', '529.982.247-25'],
    ])('masks %j as %j', (input, expected) => {
        expect(maskCpf(input)).toBe(expected);
    });

    it.each(['529.982.247-25', '52998224725', '390.533.447-05'])('accepts %s', (cpf) => {
        expect(isValidCpf(cpf)).toBe(true);
        expect(validateCpf(cpf)).toBeUndefined();
    });

    it.each(['111.111.111-11', '529.982.247-24', '5299822472', '12345678900'])(
        'rejects %s',
        (cpf) => {
            expect(isValidCpf(cpf)).toBe(false);
            expect(validateCpf(cpf)).toBe('CPF inválido.');
        }
    );

    it('asks for the CPF when empty', () => {
        expect(validateCpf('')).toBe('Informe o CPF.');
    });
});
