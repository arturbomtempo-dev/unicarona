export type WalletStatus = 'in_progress' | 'active';
export type StepState = 'pending' | 'in_progress' | 'done';
export type StepKey = 'data_sent' | 'activation_email' | 'asaas_access' | 'documents' | 'release';

export interface OnboardingStep {
    key: StepKey;
    state: StepState;
}

export interface WalletOnboarding {
    status: WalletStatus;
    steps: OnboardingStep[];
    secondsRemaining: number | null;
}

const STEP_WINDOWS: { key: StepKey; startsAt: number; endsAt: number }[] = [
    { key: 'data_sent', startsAt: 0, endsAt: 0 },
    { key: 'activation_email', startsAt: 0, endsAt: 0.15 },
    { key: 'asaas_access', startsAt: 0.15, endsAt: 0.4 },
    { key: 'documents', startsAt: 0.4, endsAt: 0.85 },
    { key: 'release', startsAt: 0.85, endsAt: 1 },
];

function stateAt(progress: number, startsAt: number, endsAt: number): StepState {
    if (progress >= endsAt) {
        return 'done';
    }
    return progress >= startsAt ? 'in_progress' : 'pending';
}

export function describeOnboarding(
    createdAt: Date,
    now: Date,
    durationSeconds: number
): WalletOnboarding {
    const elapsedSeconds = Math.max(0, (now.getTime() - createdAt.getTime()) / 1000);
    const progress = Math.min(1, elapsedSeconds / durationSeconds);
    const active = progress >= 1;

    return {
        status: active ? 'active' : 'in_progress',
        steps: STEP_WINDOWS.map(({ key, startsAt, endsAt }) => ({
            key,
            state: stateAt(progress, startsAt, endsAt),
        })),
        secondsRemaining: active ? null : Math.ceil(durationSeconds - elapsedSeconds),
    };
}
