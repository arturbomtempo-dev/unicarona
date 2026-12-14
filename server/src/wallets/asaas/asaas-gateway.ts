export interface AsaasAccountInput {
    name: string;
    email: string;
    cpfCnpj: string;
    birthDate: string;
    mobilePhone: string;
    incomeValue: number;
    postalCode: string;
    address: string;
    addressNumber: string;
    complement?: string;
    province: string;
}

export interface AsaasAccount {
    id: string;
    walletId: string;
}

export interface AsaasAccountNumber {
    agency: string;
    account: string;
    digit: string;
}

export interface AsaasSplit {
    status: string;
    totalValue: number;
}

export interface AsaasCustomerInput {
    name: string;
    email: string;
    cpfCnpj: string;
}

export interface AsaasPixPaymentInput {
    customerId: string;
    valueCents: number;
    dueDate: string;
    description: string;
    externalReference: string;
    split: { walletId: string; fixedValueCents: number };
}

export interface AsaasPixQrCode {
    payload: string;
    encodedImage: string;
}

export type AsaasPaymentStatus =
    | 'PENDING'
    | 'RECEIVED'
    | 'CONFIRMED'
    | 'OVERDUE'
    | 'REFUNDED'
    | 'REFUND_REQUESTED'
    | 'REFUND_IN_PROGRESS'
    | (string & {});

export class AsaasNotConfiguredError extends Error {
    constructor() {
        super('ASAAS_API_KEY is not set');
    }
}

export class AsaasRequestError extends Error {
    constructor(
        readonly status: number,
        readonly descriptions: string[]
    ) {
        super(`Asaas responded ${status}: ${descriptions.join('; ') || 'no details'}`);
    }
}

export abstract class AsaasGateway {
    abstract createAccount(input: AsaasAccountInput): Promise<AsaasAccount>;
    abstract getAccountNumber(accountId: string): Promise<AsaasAccountNumber | null>;
    abstract listSplitsPaidTo(walletId: string): Promise<AsaasSplit[]>;
    abstract createCustomer(input: AsaasCustomerInput): Promise<string>;
    abstract createPixPayment(input: AsaasPixPaymentInput): Promise<string>;
    abstract getPixQrCode(paymentId: string): Promise<AsaasPixQrCode>;
    abstract getPaymentStatus(paymentId: string): Promise<AsaasPaymentStatus>;
    abstract cancelPayment(paymentId: string): Promise<void>;
    abstract refundPayment(paymentId: string): Promise<void>;
    abstract listRefundStatuses(paymentId: string): Promise<string[]>;
}
