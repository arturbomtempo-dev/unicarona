import { ApiError, type ApiClient } from './api-client';

export type WalletStatus = 'in_progress' | 'active';
export type WalletStepKey =
    'data_sent' | 'activation_email' | 'asaas_access' | 'documents' | 'release';
export type WalletStepState = 'pending' | 'in_progress' | 'done';

export interface WalletStep {
    key: WalletStepKey;
    state: WalletStepState;
}

export interface Wallet {
    id: string;
    status: WalletStatus;
    asaasWalletId: string;
    steps: WalletStep[];
    secondsRemaining: number | null;
    createdAt: string;
}

export interface WalletDetails {
    holder: { name: string; email: string; cpf: string };
    account: { agency: string; number: string; digit: string } | null;
    asaasWalletId: string;
    earnings: { receivedCents: number; toReleaseCents: number };
    panelUrl: string;
    createdAt: string;
}

export interface CreateWalletInput {
    birthDate: string;
    postalCode: string;
    address: string;
    addressNumber: string;
    complement?: string;
    province: string;
}

export async function fetchWallet(api: ApiClient): Promise<Wallet | null> {
    try {
        return await api.get<Wallet>('/wallets/me');
    } catch (error) {
        if (error instanceof ApiError && error.kind === 'http' && error.status === 404) {
            return null;
        }
        throw error;
    }
}

export function createWallet(api: ApiClient, input: CreateWalletInput): Promise<Wallet> {
    return api.post<Wallet>('/wallets/me', input);
}

export function fetchWalletDetails(api: ApiClient): Promise<WalletDetails> {
    return api.get<WalletDetails>('/wallets/me/details');
}
