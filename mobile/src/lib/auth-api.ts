import { ApiError, type ApiClient } from './api-client';
import type { User } from './users-api';

export interface LoginInput {
    email: string;
    password: string;
}

export interface MobileSession {
    user: User;
    tokenType: 'Bearer';
    accessToken: string;
    accessTokenExpiresAt: string;
    refreshToken: string;
    refreshTokenExpiresAt: string;
}

export function login(api: ApiClient, input: LoginInput): Promise<MobileSession> {
    return api.post<MobileSession>('/auth/login', input, { anonymous: true });
}

export async function refresh(api: ApiClient, refreshToken: string): Promise<MobileSession | null> {
    try {
        return await api.post<MobileSession>(
            '/auth/refresh',
            { refreshToken },
            { anonymous: true }
        );
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
    }
}

export async function logout(api: ApiClient, refreshToken: string | null): Promise<void> {
    await api.post('/auth/logout', refreshToken ? { refreshToken } : undefined, {
        skipSessionRefresh: true,
    });
}

export function getCurrentUser(api: ApiClient): Promise<User> {
    return api.get<User>('/users/me');
}
