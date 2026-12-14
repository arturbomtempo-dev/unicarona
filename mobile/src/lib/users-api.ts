import { File } from 'expo-file-system';
import type { ApiClient } from './api-client';

export interface User {
    id: string;
    name: string;
    email: string;
    phone: string;
    cpf: string | null;
    university: string;
    avatarUrl: string | null;
    status: 'active' | 'inactive' | 'deleted';
    offersRides: boolean;
    createdAt: string;
}

export interface PickedImage {
    uri: string;
    mimeType: string;
    fileName: string;
}

export interface RegisterUserInput {
    name: string;
    email: string;
    phone: string;
    cpf: string;
    university: string;
    password: string;
    avatar?: PickedImage | null;
}

export function registerUser(api: ApiClient, input: RegisterUserInput): Promise<User> {
    const form = new FormData();
    form.append('name', input.name);
    form.append('email', input.email);
    form.append('phone', input.phone);
    form.append('cpf', input.cpf);
    form.append('university', input.university);
    form.append('password', input.password);

    if (input.avatar) {
        form.append('avatar', new File(input.avatar.uri) as unknown as Blob);
    }

    return api.post<User>('/users', form, { anonymous: true });
}

export interface UpdateProfileInput {
    name?: string;
    email?: string;
    phone?: string;
    cpf?: string;
    university?: string;
    avatar?: PickedImage | null;
    removeAvatar?: boolean;
}

export function updateProfile(
    api: ApiClient,
    id: string,
    input: UpdateProfileInput
): Promise<User> {
    const { avatar, ...fields } = input;
    if (!avatar) return api.patch<User>(`/users/${id}`, fields);

    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined) form.append(key, String(value));
    }
    form.append('avatar', new File(avatar.uri) as unknown as Blob);
    return api.patch<User>(`/users/${id}`, form);
}

export interface ChangePasswordInput {
    currentPassword: string;
    password: string;
}

export function changePassword(
    api: ApiClient,
    id: string,
    input: ChangePasswordInput
): Promise<User> {
    return api.patch<User>(`/users/${id}`, input);
}

export function setOffersRides(api: ApiClient, id: string, offersRides: boolean): Promise<User> {
    return api.patch<User>(`/users/${id}`, { offersRides });
}

export async function deleteAccount(api: ApiClient, id: string): Promise<void> {
    await api.delete(`/users/${id}`);
}
