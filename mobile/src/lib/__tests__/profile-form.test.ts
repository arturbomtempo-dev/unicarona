import {
    profileChanges,
    profileValuesFrom,
    validateProfile,
    validateProfileEdit,
} from '../profile-form';
import { OTHER_UNIVERSITY } from '../universities';

const user = {
    id: '1',
    name: 'Bruno Andrade',
    email: 'bruno.andrade@pucminas.edu.br',
    phone: '31999999999',
    cpf: '52998224725' as string | null,
    university: 'PUC Minas Coração Eucarístico',
    avatarUrl: null,
    status: 'active' as const,
    offersRides: false,
    createdAt: '2026-01-01T00:00:00.000Z',
};

describe('profileValuesFrom', () => {
    it('formats the phone and keeps a known university selected', () => {
        expect(profileValuesFrom(user)).toEqual({
            name: 'Bruno Andrade',
            email: 'bruno.andrade@pucminas.edu.br',
            phone: '(31) 99999-9999',
            cpf: '529.982.247-25',
            universityOption: 'PUC Minas Coração Eucarístico',
            customUniversity: '',
        });
    });

    it('moves an unknown university into the custom field', () => {
        const values = profileValuesFrom({ ...user, university: 'Universidade de Marte' });
        expect(values.universityOption).toBe(OTHER_UNIVERSITY);
        expect(values.customUniversity).toBe('Universidade de Marte');
    });
});

describe('validateProfile', () => {
    it('accepts values built from the current user', () => {
        expect(validateProfile(profileValuesFrom(user))).toEqual({});
    });

    it('reports an incomplete name', () => {
        expect(validateProfile({ ...profileValuesFrom(user), name: 'Bruno' }).name).toBeDefined();
    });
});

describe('CPF in the profile', () => {
    it('leaves the CPF empty for accounts created before the CPF was collected', () => {
        expect(profileValuesFrom({ ...user, cpf: null }).cpf).toBe('');
    });

    it('requires a valid CPF', () => {
        const values = profileValuesFrom({ ...user, cpf: null });
        expect(validateProfile(values).cpf).toBe('Informe o CPF.');
        expect(validateProfile({ ...values, cpf: '111.111.111-11' }).cpf).toBe('CPF inválido.');
    });

    it('sends the CPF as digits only when it changes', () => {
        const values = { ...profileValuesFrom(user), cpf: '390.533.447-05' };
        expect(profileChanges(user, values)).toEqual({ cpf: '39053344705' });
        expect(
            profileChanges({ ...user, cpf: null }, { ...values, cpf: '529.982.247-25' })
        ).toEqual({ cpf: '52998224725' });
    });
});

describe('profileChanges', () => {
    it('is empty when nothing changed', () => {
        expect(profileChanges(user, profileValuesFrom(user))).toEqual({});
    });

    it('only includes the phone when just the phone changed', () => {
        const values = { ...profileValuesFrom(user), phone: '(31) 98888-7777' };
        expect(profileChanges(user, values)).toEqual({ phone: '(31) 98888-7777' });
    });

    it('includes the name and the normalized email when they change', () => {
        const values = {
            ...profileValuesFrom(user),
            name: 'Bruno Andrade Silva',
            email: 'Bruno.Novo@PUCMINAS.EDU.BR',
        };
        expect(profileChanges(user, values)).toEqual({
            name: 'Bruno Andrade Silva',
            email: 'bruno.novo@pucminas.edu.br',
        });
    });

    it('resolves a custom university back to its typed name', () => {
        const values = {
            ...profileValuesFrom(user),
            universityOption: OTHER_UNIVERSITY,
            customUniversity: 'Universidade de Marte',
        };
        expect(profileChanges(user, values)).toEqual({ university: 'Universidade de Marte' });
    });
});

describe('validateProfileEdit', () => {
    const legacy = { ...user, cpf: null, email: 'bruno.teste@email.com', name: 'Bruno' };

    it('ignores old values that the person did not change', () => {
        const values = { ...profileValuesFrom(legacy), cpf: '390.533.447-05' };

        expect(validateProfileEdit(legacy, values)).toEqual({});
    });

    it('always requires a valid CPF', () => {
        expect(validateProfileEdit(legacy, profileValuesFrom(legacy))).toEqual({
            cpf: 'Informe o CPF.',
        });
    });

    it('validates a field once it is changed', () => {
        const values = {
            ...profileValuesFrom(legacy),
            cpf: '390.533.447-05',
            email: 'bruno@gmail.com',
        };

        expect(validateProfileEdit(legacy, values)).toEqual({
            email: 'E-mail institucional inválido.',
        });
    });

    it('validates the university fields when the university changes', () => {
        const values = {
            ...profileValuesFrom(user),
            universityOption: OTHER_UNIVERSITY,
            customUniversity: '',
        };

        expect(validateProfileEdit(user, values)).toEqual({
            customUniversity: 'Informe o nome da sua universidade.',
        });
    });
});
