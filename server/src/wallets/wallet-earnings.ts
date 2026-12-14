import type { AsaasSplit } from './asaas/asaas-gateway.js';

export interface WalletEarnings {
    receivedCents: number;
    toReleaseCents: number;
}

const RECEIVED_STATUSES = new Set(['DONE']);
const TO_RELEASE_STATUSES = new Set(['AWAITING_CREDIT']);

function toCents(value: number): number {
    return Math.round(value * 100);
}

export function summarizeSplits(splits: readonly AsaasSplit[]): WalletEarnings {
    let receivedCents = 0;
    let toReleaseCents = 0;

    for (const { status, totalValue } of splits) {
        if (RECEIVED_STATUSES.has(status)) {
            receivedCents += toCents(totalValue);
        } else if (TO_RELEASE_STATUSES.has(status)) {
            toReleaseCents += toCents(totalValue);
        }
    }

    return { receivedCents, toReleaseCents };
}
