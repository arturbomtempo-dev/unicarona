import type { OnboardingStep, WalletStatus } from '../wallet-onboarding.js';

export interface WalletDetailsResponse {
    holder: { name: string; email: string; cpf: string };
    account: { agency: string; number: string; digit: string } | null;
    asaasWalletId: string;
    earnings: { receivedCents: number; toReleaseCents: number };
    panelUrl: string;
    createdAt: string;
}

export interface WalletResponse {
    id: string;
    status: WalletStatus;
    asaasWalletId: string;
    steps: OnboardingStep[];
    secondsRemaining: number | null;
    createdAt: string;
}
