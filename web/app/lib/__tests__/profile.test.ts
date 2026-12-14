import { describe, expect, it } from 'vitest';

import { profileChanges, profileValuesFrom, validateProfile } from '../profile-form';
import { OTHER_UNIVERSITY } from '../universities';
import { firstName, formatPhone, userInitials } from '../user-display';

describe('userInitials', () => {
    it.each([
        ['Bruno Andrade', 'BA'],
        ['Bruno Andrade Silva', 'BA'],
        ['  camila   ribeiro ', 'CR'],
        ['Ícaro', 'Í'],
        ['', ''],
        [undefined, ''],
    ])('%j → %j', (name, expected) => {
        expect(userInitials(name)).toBe(expected);
    });
});

describe('user display helpers', () => {
    it('takes the first name', () => {
        expect(firstName(' Camila Ribeiro')).toBe('Camila');
    });

    it('formats the phone saved by the API', () => {
        expect(formatPhone('31999999999')).toBe('(31) 99999-9999');
        expect(formatPhone('+5531999999999')).toBe('(31) 99999-9999');
        expect(formatPhone('3133334444')).toBe('(31) 3333-4444');
        expect(formatPhone('123')).toBe('123');
    });
});

describe('profile form', () => {
    const user = {
        name: 'Bruno Andrade',
        email: 'bruno@pucminas.edu.br',
        phone: '31999999999',
        cpf: '52998224725' as string | null,
        university: 'UniBH',
    };

    it('starts from the user data', () => {
        expect(profileValuesFrom(user)).toEqual({
            name: 'Bruno Andrade',
            email: 'bruno@pucminas.edu.br',
            phone: '(31) 99999-9999',
            cpf: '529.982.247-25',
            universityOption: 'UniBH',
            customUniversity: '',
        });
    });

    it('uses "other" for a university that is not in the list', () => {
        expect(profileValuesFrom({ ...user, university: 'Faculdade Pitágoras' })).toMatchObject({
            universityOption: OTHER_UNIVERSITY,
            customUniversity: 'Faculdade Pitágoras',
        });
    });

    it('sends only what changed', () => {
        const values = profileValuesFrom(user);
        expect(profileChanges(user, values)).toEqual({});
        expect(profileChanges(user, { ...values, name: ' Bruno  Andrade Silva ' })).toEqual({
            name: 'Bruno Andrade Silva',
        });
        expect(
            profileChanges(user, {
                ...values,
                universityOption: OTHER_UNIVERSITY,
                customUniversity: 'Faculdade Pitágoras',
            })
        ).toEqual({ university: 'Faculdade Pitágoras' });
    });

    it('applies the sign-up rules', () => {
        expect(
            validateProfile({ ...profileValuesFrom(user), name: 'Bruno', phone: '(31) 3333-4444' })
        ).toEqual({
            name: 'Informe nome e sobrenome.',
            phone: 'Informe um celular com DDD, como (31) 99999-9999.',
        });
    });
});

describe('profile form e-mail', () => {
    const user = {
        name: 'Bruno Andrade',
        email: 'bruno@pucminas.edu.br',
        phone: '31999999999',
        cpf: '52998224725' as string | null,
        university: 'UniBH',
    };

    it('leaves the CPF empty for accounts that never filled it', () => {
        expect(profileValuesFrom({ ...user, cpf: null }).cpf).toBe('');
        expect(validateProfile(profileValuesFrom({ ...user, cpf: null })).cpf).toBe(
            'Informe o CPF.'
        );
    });

    it('sends the CPF as digits only when it changes', () => {
        const values = { ...profileValuesFrom(user), cpf: '390.533.447-05' };
        expect(profileChanges(user, values)).toEqual({ cpf: '39053344705' });
        expect(
            profileChanges({ ...user, cpf: null }, { ...values, cpf: '529.982.247-25' })
        ).toEqual({
            cpf: '52998224725',
        });
    });

    it('sends the normalized e-mail only when it changed', () => {
        const values = profileValuesFrom(user);
        expect(profileChanges(user, { ...values, email: ' BRUNO@pucminas.edu.br ' })).toEqual({});
        expect(profileChanges(user, { ...values, email: 'Bruno@UFMG.edu.br' })).toEqual({
            email: 'bruno@ufmg.edu.br',
        });
    });

    it('keeps the academic e-mail rule', () => {
        expect(validateProfile({ ...profileValuesFrom(user), email: 'bruno@gmail.com' })).toEqual({
            email: 'E-mail institucional inválido.',
        });
    });
});

describe('profile university', () => {
    it('asks to choose a university', () => {
        const values = profileValuesFrom({
            name: 'Bruno Andrade',
            email: 'bruno@pucminas.edu.br',
            phone: '31999999999',
            cpf: null,
            university: 'UFMG',
        });

        expect(validateProfile({ ...values, universityOption: '' }).universityOption).toBe(
            'Selecione a universidade.'
        );
        expect(values.cpf).toBe('');
    });

    it('gives no first name without a name', () => {
        expect(firstName(undefined)).toBe('');
    });
});
