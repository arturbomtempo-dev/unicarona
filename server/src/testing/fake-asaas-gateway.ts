import {
    AsaasGateway,
    type AsaasAccountInput,
    type AsaasCustomerInput,
    type AsaasPaymentStatus,
    type AsaasPixPaymentInput,
    type AsaasPixQrCode,
} from '../wallets/asaas/asaas-gateway.js';

export class FakeAsaasGateway extends AsaasGateway {
    readonly calls: AsaasAccountInput[] = [];
    failWith: Error | null = null;
    detailsFailWith: Error | null = null;
    accountNumber: { agency: string; account: string; digit: string } | null = {
        agency: '0001',
        account: '359249',
        digit: '3',
    };
    splits: { status: string; totalValue: number }[] = [];
    readonly splitLookups: string[] = [];

    readonly customers: AsaasCustomerInput[] = [];
    readonly payments: AsaasPixPaymentInput[] = [];
    readonly cancelledPayments: string[] = [];
    readonly refundedPayments: string[] = [];
    readonly refundStatuses: string[] = [];
    refundOutcome = 'DONE';
    chargeFailures = 0;
    chargeAttempts = 0;
    refundFailures = 0;
    paymentStatus: AsaasPaymentStatus = 'PENDING';

    async createAccount(input: AsaasAccountInput) {
        this.calls.push(input);
        if (this.failWith) {
            throw this.failWith;
        }
        return { id: `acc_${this.calls.length}`, walletId: `wallet_${this.calls.length}` };
    }

    async getAccountNumber() {
        if (this.detailsFailWith) {
            throw this.detailsFailWith;
        }
        return this.accountNumber;
    }

    async listSplitsPaidTo(walletId: string) {
        this.splitLookups.push(walletId);
        return this.splits;
    }

    async createCustomer(input: AsaasCustomerInput) {
        this.chargeAttempts += 1;
        if (this.chargeFailures > 0) {
            this.chargeFailures -= 1;
            throw new Error('gateway timeout');
        }
        this.customers.push(input);
        return `cus_${this.customers.length}`;
    }

    async createPixPayment(input: AsaasPixPaymentInput) {
        this.payments.push(input);
        return `pay_${this.payments.length}`;
    }

    async getPixQrCode(): Promise<AsaasPixQrCode> {
        return { payload: '00020126pix-copy-paste', encodedImage: 'aW1hZ2U=' };
    }

    async getPaymentStatus() {
        return this.paymentStatus;
    }

    async cancelPayment(paymentId: string) {
        this.cancelledPayments.push(paymentId);
    }

    async listRefundStatuses() {
        return [...this.refundStatuses];
    }

    async refundPayment(paymentId: string) {
        if (this.refundFailures > 0) {
            this.refundFailures -= 1;
            throw new Error('refund unavailable');
        }
        this.refundedPayments.push(paymentId);
        this.refundStatuses.push(this.refundOutcome);
    }
}
