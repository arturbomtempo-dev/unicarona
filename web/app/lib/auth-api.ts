import type { ApiClient } from './api-client';
import type { User } from './users-api';

export interface LoginInput {
    email: string;
    password: string;
}

export interface SessionResponse {
    user: User;
    accessTokenExpiresAt: string;
}

export function login(api: ApiClient, input: LoginInput): Promise<SessionResponse> {
    return api.post<SessionResponse>('/auth/login', input, { skipSessionRefresh: true });
}

export async function logout(api: ApiClient): Promise<void> {
    await api.post('/auth/logout', undefined, { skipSessionRefresh: true });
}

export function getCurrentUser(api: ApiClient): Promise<User> {
    return api.get<User>('/users/me');
}
