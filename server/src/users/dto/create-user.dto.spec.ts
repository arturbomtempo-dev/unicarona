import { createUserSchema, isAcademicEmail } from './create-user.dto.js';

const valid = {
    name: 'Bruno Andrade',
    email: 'bruno.andrade@pucminas.edu.br',
    phone: '(31) 99999-9999',
    cpf: '529.982.247-25',
    university: 'PUC Minas Coração Eucarístico',
    password: 'Carona@2026',
};

function errorsFor(input: Record<string, unknown>): Record<string, string[]> {
    const result = createUserSchema.safeParse(input);
    if (result.success) return {};
    const errors: Record<string, string[]> = {};
    for (const issue of result.error.issues) {
        const field = issue.path.join('.');
        (errors[field] ??= []).push(issue.message);
    }
    return errors;
}

describe('createUserSchema', () => {
    it('accepts a valid payload and normalizes it', () => {
        const result = createUserSchema.parse({
            ...valid,
            name: '  Bruno   Andrade ',
            email: ' Bruno.Andrade@PUCMINAS.EDU.BR ',
            university: '  PUC Minas   Coração Eucarístico ',
        });

        expect(result).toEqual({
            name: 'Bruno Andrade',
            email: 'bruno.andrade@pucminas.edu.br',
            phone: '31999999999',
            cpf: '52998224725',
            university: 'PUC Minas Coração Eucarístico',
            password: 'Carona@2026',
        });
    });

    it('strips unknown fields such as status or passwordHash', () => {
        const result = createUserSchema.parse({ ...valid, status: 'deleted', passwordHash: 'x' });

        expect(result).not.toHaveProperty('status');
        expect(result).not.toHaveProperty('passwordHash');
    });

    it('requires every field', () => {
        expect(Object.keys(errorsFor({})).sort()).toEqual(
            ['cpf', 'email', 'name', 'password', 'phone', 'university'].sort()
        );
    });

    describe('name', () => {
        it.each([
            ['Ana Sá'],
            ['Maria da Conceição'],
            ["Joana D'Arc"],
            ['Jean-Pierre Silva'],
            ['Pedro Álvares Cabral Jr.'],
        ])('accepts %s', (name) => {
            expect(errorsFor({ ...valid, name })).toEqual({});
        });

        it.each([
            ['Bruno', 'Informe nome e sobrenome.'],
            ['B Andrade', 'Informe nome e sobrenome.'],
            ['Bruno A', 'Informe nome e sobrenome.'],
            ['Ana', 'O nome completo deve ter pelo menos 5 caracteres.'],
            ['Bruno Andrade 2', 'O nome deve conter apenas letras, espaços, apóstrofos e hífens.'],
            ['Bruno <script>', 'O nome deve conter apenas letras, espaços, apóstrofos e hífens.'],
            [
                'A'.repeat(60) + ' ' + 'B'.repeat(60),
                'O nome completo deve ter no máximo 120 caracteres.',
            ],
        ])('rejects %j', (name, message) => {
            expect(errorsFor({ ...valid, name }).name).toContain(message);
        });
    });

    describe('email', () => {
        it.each([['bruno'], ['bruno@'], ['@ufmg.edu.br'], ['bruno andrade@ufmg.edu.br']])(
            'rejects the malformed %j',
            (email) => {
                expect(errorsFor({ ...valid, email }).email).toEqual(['Informe um e-mail válido.']);
            }
        );

        it.each([['aluno@ufmg.edu.br'], ['aluno@aluno.ifmg.edu.br'], ['ALUNO@UNIFESP.EDU.BR']])(
            'accepts the academic %j',
            (email) => {
                expect(errorsFor({ ...valid, email })).toEqual({});
            }
        );

        it.each([
            ['aluno@gmail.com'],
            ['aluno@pucminas.br'],
            ['aluno@notedu.br'],
            ['aluno@edu.br'],
            ['aluno@ufmg.edu.br.evil.com'],
        ])('rejects %j, which does not end in .edu.br', (email) => {
            expect(errorsFor({ ...valid, email }).email).toEqual([
                'E-mail institucional inválido.',
            ]);
        });

        it('checks only the domain, not the local part', () => {
            expect(isAcademicEmail('nome.edu.br@gmail.com')).toBe(false);
        });
    });

    describe('cpf', () => {
        it.each([
            ['529.982.247-25', '52998224725'],
            ['52998224725', '52998224725'],
            [' 529 982 247 25 ', '52998224725'],
        ])('normalizes %j to %s', (cpf, expected) => {
            expect(createUserSchema.parse({ ...valid, cpf }).cpf).toBe(expected);
        });

        it.each(['111.111.111-11', '529.982.247-24', '5299822472', '529.982.247-250', 'abc', ''])(
            'rejects %j',
            (cpf) => {
                expect(errorsFor({ ...valid, cpf }).cpf).toContain('Informe um CPF válido.');
            }
        );
    });

    describe('phone', () => {
        it.each([
            ['31999999999', '31999999999'],
            ['(31) 9 9999-9999', '31999999999'],
            ['+55 31 99999-9999', '31999999999'],
            ['5531999999999', '31999999999'],
        ])('normalizes %j to %s', (phone, expected) => {
            expect(createUserSchema.parse({ ...valid, phone }).phone).toBe(expected);
        });

        it.each([
            ['3133334444', 'Informe um celular com DDD, como (31) 99999-9999.'],
            ['999999999', 'Informe um celular com DDD, como (31) 99999-9999.'],
            ['(20) 99999-9999', 'DDD inválido.'],
            ['(31) 89999-9999', 'Informe um número de celular (começa com 9).'],
        ])('rejects %j', (phone, message) => {
            expect(errorsFor({ ...valid, phone }).phone).toContain(message);
        });
    });

    describe('password', () => {
        it.each([['Carona@2026'], ['çãoSegura#1'], ['a1!bcdef'], ['frase com espaço 1!']])(
            'accepts %j',
            (password) => {
                expect(errorsFor({ ...valid, password })).toEqual({});
            }
        );

        it.each([
            ['Ab1!', 'A senha deve ter pelo menos 8 caracteres.'],
            ['12345678!', 'A senha deve ter pelo menos uma letra.'],
            ['Carona!!', 'A senha deve ter pelo menos um número.'],
            ['Carona2026', 'A senha deve ter pelo menos um caractere especial, como ! @ # $ %.'],
            [' Carona@2026', 'A senha não pode começar nem terminar com espaço.'],
            ['Aa1!' + 'x'.repeat(69), 'A senha deve ter no máximo 72 caracteres.'],
        ])('rejects %j', (password, message) => {
            expect(errorsFor({ ...valid, password }).password).toContain(message);
        });

        it('counts the 72 limit in bytes, as bcrypt does', () => {
            const password = 'Aa1!' + 'é'.repeat(35);
            expect(password.length).toBeLessThanOrEqual(72);
            expect(errorsFor({ ...valid, password }).password).toContain(
                'A senha deve ter no máximo 72 caracteres.'
            );
        });
    });

    describe('university', () => {
        it.each([
            ['', 'A universidade deve ter pelo menos 2 caracteres.'],
            ['   ', 'A universidade deve ter pelo menos 2 caracteres.'],
            ['12', 'Informe o nome da universidade.'],
            ['U'.repeat(121), 'A universidade deve ter no máximo 120 caracteres.'],
        ])('rejects %j', (university, message) => {
            expect(errorsFor({ ...valid, university }).university).toContain(message);
        });
    });
});
