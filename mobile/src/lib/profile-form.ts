import { maskCpf, validateCpf } from './cpf';
import { phoneDigits } from './phone';
import {
    normalizeEmail,
    resolveUniversity,
    validateCustomUniversity,
    validateEmail,
    validateName,
    validatePhone,
    type SignUpErrors,
} from './sign-up-form';
import { OTHER_UNIVERSITY, UNIVERSITIES } from './universities';
import { formatPhone } from './user-display';
import type { UpdateProfileInput, User } from './users-api';

export interface ProfileValues {
    name: string;
    email: string;
    phone: string;
    cpf: string;
    universityOption: string;
    customUniversity: string;
}

export type ProfileField = keyof ProfileValues;
export type ProfileErrors = Pick<SignUpErrors, ProfileField>;

type EditableUser = Pick<User, 'name' | 'email' | 'phone' | 'cpf' | 'university'>;

const KNOWN_UNIVERSITIES: readonly string[] = UNIVERSITIES;

export function profileValuesFrom(user: EditableUser): ProfileValues {
    const known =
        KNOWN_UNIVERSITIES.includes(user.university) && user.university !== OTHER_UNIVERSITY;
    return {
        name: user.name,
        email: user.email,
        phone: formatPhone(user.phone),
        cpf: maskCpf(user.cpf ?? ''),
        universityOption: known ? user.university : OTHER_UNIVERSITY,
        customUniversity: known ? '' : user.university,
    };
}

export function validateProfile(values: ProfileValues): ProfileErrors {
    const errors: ProfileErrors = {
        name: validateName(values.name),
        email: validateEmail(values.email),
        phone: validatePhone(values.phone),
        cpf: validateCpf(values.cpf),
        universityOption: values.universityOption ? undefined : 'Selecione a universidade.',
        customUniversity: validateCustomUniversity(values),
    };

    return Object.fromEntries(
        Object.entries(errors).filter(([, message]) => message !== undefined)
    ) as ProfileErrors;
}

const UNIVERSITY_FIELDS: readonly ProfileField[] = ['universityOption', 'customUniversity'];

export function validateProfileEdit(user: EditableUser, values: ProfileValues): ProfileErrors {
    const errors = validateProfile(values);
    const changes = profileChanges(user, values);

    return Object.fromEntries(
        Object.entries(errors).filter(([field]) => {
            if (field === 'cpf') return true;
            if (UNIVERSITY_FIELDS.includes(field as ProfileField)) return 'university' in changes;
            return field in changes;
        })
    ) as ProfileErrors;
}

export function profileChanges(
    user: EditableUser,
    values: ProfileValues
): Pick<UpdateProfileInput, 'name' | 'email' | 'phone' | 'cpf' | 'university'> {
    const name = values.name.trim().replace(/\s+/g, ' ');
    const email = normalizeEmail(values.email);
    const university = resolveUniversity(values);
    const cpf = phoneDigits(values.cpf);
    const phoneChanged = phoneDigits(values.phone) !== phoneDigits(user.phone);

    return {
        ...(name !== user.name ? { name } : {}),
        ...(email !== user.email ? { email } : {}),
        ...(phoneChanged ? { phone: values.phone } : {}),
        ...(cpf !== (user.cpf ?? '') ? { cpf } : {}),
        ...(university !== user.university ? { university } : {}),
    };
}
