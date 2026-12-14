import {
    BadGatewayException,
    Injectable,
    Logger,
    NotFoundException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { Env } from '../config/env.schema.js';
import { MessageBroker } from '../messaging/message-broker.js';
import { PushNotificationsService } from '../notifications/push-notifications.service.js';
import {
    AsaasGateway,
    AsaasNotConfiguredError,
    AsaasRequestError,
} from '../wallets/asaas/asaas-gateway.js';
import { WalletsRepository } from '../wallets/wallets.repository.js';
import type { AsaasAuthorizationResponse } from './dto/payment.dto.js';
import { toPaymentResponse, type PaymentResponse } from './dto/payment-response.dto.js';
import {
    PAYMENT_EXPIRE_EVENT,
    PAYMENT_REFUND_EVENT,
    type PaymentEventPayload,
} from './payments.events.js';
import { PaymentsRepository, type RefundOutcome } from './payments.repository.js';
import type { Payment } from './payments.table.js';

export const PAYMENT_EXPIRATION_MINUTES = 15;
export const CHARGE_MAX_ATTEMPTS = 3;

export const PAYMENT_NOT_FOUND_MESSAGE = 'Pagamento não encontrado.';
export const PAYMENT_UNAVAILABLE_MESSAGE =
    'O serviço de pagamento está indisponível no momento. Tente novamente mais tarde.';
export const PAYMENT_GATEWAY_FAILURE_MESSAGE =
    'Não foi possível gerar o QR code PIX agora. Tente aprovar novamente em instantes.';

const REFUND_DONE = 'DONE';
const REFUND_FINISHED = ['DONE', 'CANCELLED', 'FAILED', 'REFUSED', 'DENIED'];
const REFUND_AUTHORIZATION_WINDOW_MS = 60 * 60_000;
const REPUBLISH_AFTER_MS = 30_000;
const PAID_STATUSES = ['RECEIVED', 'CONFIRMED'];

export class PaymentChargeFailedError extends Error {}

function toReais(value: unknown): number | undefined {
    const parsed =
        typeof value === 'number'
            ? value
            : typeof value === 'string'
              ? Number(value.replace(',', '.'))
              : Number.NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

async function withRetries<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= CHARGE_MAX_ATTEMPTS; attempt++) {
        try {
            return await operation();
        } catch (error) {
            lastError = error;
            if (error instanceof AsaasNotConfiguredError) throw error;
        }
    }
    throw lastError;
}

@Injectable()
export class PaymentsService {
    private readonly logger = new Logger(PaymentsService.name);
    private readonly recentlyPublished = new Map<string, number>();

    constructor(
        private readonly payments: PaymentsRepository,
        private readonly wallets: WalletsRepository,
        private readonly asaas: AsaasGateway,
        private readonly notifications: PushNotificationsService,
        private readonly broker: MessageBroker,
        private readonly config: ConfigService<Env, true>
    ) {}

    async chargeApprovedRequest(requestId: string): Promise<Payment> {
        const existing = await this.payments.findByRequestId(requestId);
        if (existing) return existing;

        const context = await this.payments.findChargeContext(requestId);
        if (!context) throw new NotFoundException(PAYMENT_NOT_FOUND_MESSAGE);
        const wallet = await this.wallets.findByUserId(context.driverId);
        if (!wallet) throw new PaymentChargeFailedError('driver has no wallet');
        if (!context.passengerCpf) throw new PaymentChargeFailedError('passenger has no CPF');

        const amountCents = context.fareCents + context.feeCents;
        const pixFeeCents = this.config.get('ASAAS_PIX_FEE_CENTS', { infer: true }) ?? 99;
        const driverShareCents = Math.min(context.fareCents, amountCents - pixFeeCents);
        const dueDate = new Date(Date.now() + 24 * 3_600_000).toISOString().slice(0, 10);

        try {
            const customerId = await withRetries(() =>
                this.asaas.createCustomer({
                    name: context.passengerName,
                    email: context.passengerEmail,
                    cpfCnpj: context.passengerCpf!,
                })
            );
            const asaasPaymentId = await withRetries(() =>
                this.asaas.createPixPayment({
                    customerId,
                    valueCents: amountCents,
                    dueDate,
                    description: 'Carona UniCarona',
                    externalReference: requestId,
                    split: { walletId: wallet.asaasWalletId, fixedValueCents: driverShareCents },
                })
            );
            const qrCode = await withRetries(() => this.asaas.getPixQrCode(asaasPaymentId));
            return await this.payments.create({
                id: randomUUID(),
                requestId,
                passengerId: context.passengerId,
                driverId: context.driverId,
                asaasCustomerId: customerId,
                asaasPaymentId,
                amountCents,
                driverShareCents,
                pixCopyPaste: qrCode.payload,
                pixQrCodeImage: qrCode.encodedImage,
                expiresAt: new Date(Date.now() + PAYMENT_EXPIRATION_MINUTES * 60_000),
            });
        } catch (error) {
            if (error instanceof AsaasNotConfiguredError) {
                throw new ServiceUnavailableException(PAYMENT_UNAVAILABLE_MESSAGE);
            }
            this.logger.warn(`PIX charge failed for request ${requestId}: ${this.describe(error)}`);
            throw new PaymentChargeFailedError('gateway failure');
        }
    }

    toBadGateway(): BadGatewayException {
        return new BadGatewayException(PAYMENT_GATEWAY_FAILURE_MESSAGE);
    }

    async getForPassenger(requestId: string, passengerId: string): Promise<PaymentResponse> {
        let payment = await this.payments.findByRequestId(requestId);
        if (!payment || payment.passengerId !== passengerId) {
            throw new NotFoundException(PAYMENT_NOT_FOUND_MESSAGE);
        }
        if (payment.status === 'pending') {
            await this.reconcile(payment);
            payment = (await this.payments.findByRequestId(requestId)) ?? payment;
        }
        return toPaymentResponse(payment);
    }

    async handleWebhookEvent(event: string, asaasPaymentId: string): Promise<void> {
        this.logger.log(`Asaas event ${event} for payment ${asaasPaymentId}`);
        if (event === 'PAYMENT_RECEIVED' || event === 'PAYMENT_CONFIRMED') {
            await this.applyPaid(asaasPaymentId);
        } else if (event === 'PAYMENT_REFUNDED') {
            await this.payments.markRefunded(asaasPaymentId);
        }
    }

    async refundForRequest(requestId: string): Promise<RefundOutcome> {
        const open = await this.payments.findByRequestId(requestId);
        if (open?.status === 'pending') await this.reconcile(open);
        const { outcome, payment } = await this.payments.requestRefund(requestId);
        if (outcome === 'charge_cancelled' && payment) {
            await this.asaas.cancelPayment(payment.asaasPaymentId).catch(() => undefined);
        }
        if (outcome === 'refund_scheduled' && payment) {
            await this.publishPaymentEvent(PAYMENT_REFUND_EVENT, payment.id);
        }
        return outcome;
    }

    async authorizeCriticalAction(
        type: string,
        rawRefundValue: unknown,
        now = new Date()
    ): Promise<AsaasAuthorizationResponse> {
        const refundValueReais = toReais(rawRefundValue);
        const decision = await this.decideAuthorization(type, refundValueReais, now);
        this.logger.log(
            `Critical action ${type} value=${refundValueReais ?? 'none'}: ${decision.status}${decision.refuseReason ? ` (${decision.refuseReason})` : ''}`
        );
        return decision;
    }

    private async decideAuthorization(
        type: string,
        refundValueReais: number | undefined,
        now: Date
    ): Promise<AsaasAuthorizationResponse> {
        if (type !== 'PIX_REFUND' || refundValueReais === undefined) {
            return { status: 'REFUSED', refuseReason: 'Operação não prevista.' };
        }
        const since = new Date(now.getTime() - REFUND_AUTHORIZATION_WINDOW_MS);
        const requested = await this.payments.hasRecentRefund(
            Math.round(refundValueReais * 100),
            since
        );
        return requested
            ? { status: 'APPROVED' }
            : { status: 'REFUSED', refuseReason: 'Estorno não solicitado pela plataforma.' };
    }

    async refundForRide(rideId: string): Promise<void> {
        const requestIds = await this.payments.listRequestIdsByRide(rideId);
        for (const requestId of requestIds) {
            await this.refundForRequest(requestId);
        }
    }

    async publishDueEvents(now = new Date()): Promise<number> {
        const [expired, refunds] = await Promise.all([
            this.payments.listExpired(now),
            this.payments.listRefundDue(now),
        ]);
        let published = 0;
        for (const payment of expired) {
            if (await this.publishPaymentEvent(PAYMENT_EXPIRE_EVENT, payment.id)) published += 1;
        }
        for (const payment of refunds) {
            if (await this.publishPaymentEvent(PAYMENT_REFUND_EVENT, payment.id)) published += 1;
        }
        return published;
    }

    async expirePayment(paymentId: string, now = new Date()): Promise<boolean> {
        const candidate = await this.payments.findById(paymentId);
        if (!candidate || candidate.status !== 'pending' || candidate.expiresAt > now) {
            return false;
        }
        if (await this.reconcile(candidate)) return false;
        const payment = await this.payments.expire(candidate.id);
        if (!payment) return false;
        await this.asaas.cancelPayment(payment.asaasPaymentId).catch(() => undefined);
        this.notifications.kick();
        return true;
    }

    async refundPayment(paymentId: string, now = new Date()): Promise<boolean> {
        const payment = await this.payments.claimRefundById(paymentId, now);
        if (!payment) return false;
        try {
            const statuses = await this.asaas.listRefundStatuses(payment.asaasPaymentId);
            if (statuses.includes(REFUND_DONE)) return await this.settleRefund(payment);
            if (!statuses.some((status) => !REFUND_FINISHED.includes(status))) {
                await this.asaas.refundPayment(payment.asaasPaymentId);
                const after = await this.asaas.listRefundStatuses(payment.asaasPaymentId);
                if (after.includes(REFUND_DONE)) return await this.settleRefund(payment);
            }
            await this.payments.scheduleRefundRetry(payment);
            return false;
        } catch (error) {
            if (await this.alreadyRefunded(payment)) return await this.settleRefund(payment);
            const exhausted = await this.payments.scheduleRefundRetry(payment);
            this.logger.warn(
                `Refund ${exhausted ? 'exhausted' : 'will retry'} for payment ${payment.id}: ${this.describe(error)}`
            );
            return false;
        }
    }

    private async settleRefund(payment: Payment): Promise<boolean> {
        await this.payments.markRefunded(payment.asaasPaymentId);
        return true;
    }

    private async alreadyRefunded(payment: Payment): Promise<boolean> {
        const status = await this.asaas.getPaymentStatus(payment.asaasPaymentId).catch(() => null);
        return status === 'REFUNDED';
    }

    private describe(error: unknown): string {
        if (error instanceof AsaasRequestError) {
            return `Asaas ${error.status}: ${error.descriptions.join('; ') || 'no details'}`;
        }
        return error instanceof Error ? error.message : 'unknown error';
    }

    private async publishPaymentEvent(type: string, paymentId: string): Promise<boolean> {
        const key = `${type}:${paymentId}`;
        const lastPublishedAt = this.recentlyPublished.get(key);
        if (lastPublishedAt !== undefined && Date.now() - lastPublishedAt < REPUBLISH_AFTER_MS) {
            return false;
        }
        try {
            await this.broker.publish<PaymentEventPayload>('payments', type, { paymentId });
        } catch {
            this.logger.warn(`Payment event ${type} for ${paymentId} was not published`);
            return false;
        }
        this.recentlyPublished.set(key, Date.now());
        return true;
    }

    private async reconcile(payment: Payment): Promise<boolean> {
        try {
            const status = await this.asaas.getPaymentStatus(payment.asaasPaymentId);
            if (PAID_STATUSES.includes(status)) {
                await this.applyPaid(payment.asaasPaymentId);
                return true;
            }
        } catch {
            return false;
        }
        return false;
    }

    private async applyPaid(asaasPaymentId: string): Promise<void> {
        const { outcome, paymentId } = await this.payments.markPaid(asaasPaymentId);
        if (outcome === 'refund_scheduled' && paymentId) {
            await this.publishPaymentEvent(PAYMENT_REFUND_EVENT, paymentId);
        }
        if (outcome !== 'ignored') this.notifications.kick();
    }
}
