import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema.js';
import {
    AsaasGateway,
    AsaasNotConfiguredError,
    AsaasRequestError,
    type AsaasAccount,
    type AsaasAccountInput,
    type AsaasAccountNumber,
    type AsaasCustomerInput,
    type AsaasPaymentStatus,
    type AsaasPixPaymentInput,
    type AsaasPixQrCode,
    type AsaasSplit,
} from './asaas-gateway.js';

const REQUEST_TIMEOUT_MS = 20_000;
export const CHARGE_REQUEST_TIMEOUT_MS = 3_000;
const USER_AGENT = 'UniCarona/1.0.0';
const SPLITS_PAGE_SIZE = 100;
const SPLITS_MAX_PAGES = 20;

interface AsaasErrorBody {
    errors?: { description?: string }[];
}

interface AsaasSplitPage {
    hasMore: boolean;
    data: { walletId: string; status: string; totalValue: number }[];
}

@Injectable()
export class HttpAsaasGateway extends AsaasGateway {
    constructor(private readonly config: ConfigService<Env, true>) {
        super();
    }

    async createAccount(input: AsaasAccountInput): Promise<AsaasAccount> {
        const account = await this.request<{ id: string; walletId: string }>('POST', '/accounts', {
            body: input,
        });
        return { id: account.id, walletId: account.walletId };
    }

    async getAccountNumber(accountId: string): Promise<AsaasAccountNumber | null> {
        const account = await this.request<{
            accountNumber?: { agency?: string; account?: string; accountDigit?: string } | null;
        }>('GET', `/accounts/${encodeURIComponent(accountId)}`);
        const number = account.accountNumber;
        if (!number?.account) {
            return null;
        }
        return {
            agency: number.agency ?? '',
            account: number.account,
            digit: number.accountDigit ?? '',
        };
    }

    async listSplitsPaidTo(walletId: string): Promise<AsaasSplit[]> {
        const splits: AsaasSplit[] = [];
        for (let page = 0; page < SPLITS_MAX_PAGES; page++) {
            const result = await this.request<AsaasSplitPage>(
                'GET',
                `/payments/splits/paid?limit=${SPLITS_PAGE_SIZE}&offset=${page * SPLITS_PAGE_SIZE}`
            );
            for (const split of result.data) {
                if (split.walletId === walletId) {
                    splits.push({ status: split.status, totalValue: split.totalValue });
                }
            }
            if (!result.hasMore) {
                break;
            }
        }
        return splits;
    }

    async createCustomer(input: AsaasCustomerInput): Promise<string> {
        const customer = await this.request<{ id: string }>('POST', '/customers', {
            body: input,
            timeoutMs: CHARGE_REQUEST_TIMEOUT_MS,
        });
        return customer.id;
    }

    async createPixPayment(input: AsaasPixPaymentInput): Promise<string> {
        const payment = await this.request<{ id: string }>('POST', '/payments', {
            body: {
                customer: input.customerId,
                billingType: 'PIX',
                value: input.valueCents / 100,
                dueDate: input.dueDate,
                description: input.description,
                externalReference: input.externalReference,
                split: [
                    {
                        walletId: input.split.walletId,
                        fixedValue: input.split.fixedValueCents / 100,
                    },
                ],
            },
            timeoutMs: CHARGE_REQUEST_TIMEOUT_MS,
        });
        return payment.id;
    }

    async getPixQrCode(paymentId: string): Promise<AsaasPixQrCode> {
        const qrCode = await this.request<{ payload: string; encodedImage: string }>(
            'GET',
            `/payments/${encodeURIComponent(paymentId)}/pixQrCode`,
            { timeoutMs: CHARGE_REQUEST_TIMEOUT_MS }
        );
        return { payload: qrCode.payload, encodedImage: qrCode.encodedImage };
    }

    async getPaymentStatus(paymentId: string): Promise<AsaasPaymentStatus> {
        const payment = await this.request<{ status: string }>(
            'GET',
            `/payments/${encodeURIComponent(paymentId)}`
        );
        return payment.status;
    }

    async cancelPayment(paymentId: string): Promise<void> {
        await this.request('DELETE', `/payments/${encodeURIComponent(paymentId)}`);
    }

    async listRefundStatuses(paymentId: string): Promise<string[]> {
        const refunds = await this.request<{ data: { status: string }[] | null }>(
            'GET',
            `/payments/${encodeURIComponent(paymentId)}/refunds`
        );
        return (refunds.data ?? []).map((refund) => refund.status);
    }

    async refundPayment(paymentId: string): Promise<void> {
        await this.request('POST', `/payments/${encodeURIComponent(paymentId)}/refund`, {
            body: {},
        });
    }

    private async request<T>(
        method: 'GET' | 'POST' | 'DELETE',
        path: string,
        { body, timeoutMs = REQUEST_TIMEOUT_MS }: { body?: object; timeoutMs?: number } = {}
    ): Promise<T> {
        const apiKey = this.config.get('ASAAS_API_KEY', { infer: true });
        if (!apiKey) {
            throw new AsaasNotConfiguredError();
        }

        const headers: Record<string, string> = {
            access_token: apiKey,
            'User-Agent': USER_AGENT,
        };
        const options: RequestInit = {
            method,
            headers,
            signal: AbortSignal.timeout(timeoutMs),
        };
        if (body) {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        const response = await fetch(
            `${this.config.get('ASAAS_API_URL', { infer: true })}${path}`,
            options
        );

        if (!response.ok) {
            const errorBody = (await response.json().catch(() => ({}))) as AsaasErrorBody;
            throw new AsaasRequestError(
                response.status,
                (errorBody.errors ?? []).flatMap((error) =>
                    error.description ? [error.description] : []
                )
            );
        }

        return (await response.json()) as T;
    }
}
