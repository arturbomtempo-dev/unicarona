import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, asc, eq, gte, inArray, isNull, lt, lte, or } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { notificationOutbox } from '../notifications/notification-outbox.table.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { rides } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';
import { payments, type NewPayment, type Payment } from './payments.table.js';

const EXPIRY_BATCH_SIZE = 20;
const MAX_REFUND_ATTEMPTS = 10;
const REFUND_RETRY_BASE_MS = 30_000;
const REFUND_RETRY_MAX_MS = 15 * 60_000;

export interface MarkPaidResult {
    outcome: 'paid' | 'refund_scheduled' | 'ignored';
    paymentId?: string;
}

export type RefundOutcome = 'refund_scheduled' | 'charge_cancelled' | 'nothing_to_do';

export interface ChargeContext {
    requestId: string;
    requestStatus: string;
    passengerId: string;
    passengerName: string;
    passengerEmail: string;
    passengerCpf: string | null;
    driverId: string;
    fareCents: number;
    feeCents: number;
}

@Injectable()
export class PaymentsRepository {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async findByRequestId(requestId: string): Promise<Payment | undefined> {
        const [payment] = await this.db
            .select()
            .from(payments)
            .where(eq(payments.requestId, requestId))
            .limit(1);
        return payment;
    }

    async findChargeContext(requestId: string): Promise<ChargeContext | undefined> {
        const [row] = await this.db
            .select({
                requestId: rideRequests.id,
                requestStatus: rideRequests.status,
                passengerId: users.id,
                passengerName: users.name,
                passengerEmail: users.email,
                passengerCpf: users.cpf,
                driverId: rides.driverId,
                fareCents: rides.fareCents,
                feeCents: rides.feeCents,
            })
            .from(rideRequests)
            .innerJoin(rides, eq(rides.id, rideRequests.rideId))
            .innerJoin(users, eq(users.id, rideRequests.passengerId))
            .where(eq(rideRequests.id, requestId))
            .limit(1);
        return row;
    }

    async listRequestIdsByRide(rideId: string): Promise<string[]> {
        const rows = await this.db
            .select({ requestId: payments.requestId })
            .from(payments)
            .innerJoin(rideRequests, eq(rideRequests.id, payments.requestId))
            .where(eq(rideRequests.rideId, rideId));
        return rows.map((row) => row.requestId);
    }

    async create(payment: NewPayment): Promise<Payment> {
        const [created] = await this.db.insert(payments).values(payment).returning();
        return created;
    }

    async markPaid(asaasPaymentId: string): Promise<MarkPaidResult> {
        return this.db.transaction(async (tx) => {
            const [payment] = await tx
                .select()
                .from(payments)
                .where(eq(payments.asaasPaymentId, asaasPaymentId))
                .for('update')
                .limit(1);
            if (!payment) return { outcome: 'ignored' };
            const [request] = await tx
                .select({ rideId: rideRequests.rideId, status: rideRequests.status })
                .from(rideRequests)
                .where(eq(rideRequests.id, payment.requestId))
                .limit(1);
            const requestStillHoldsSeat = request?.status === 'approved';
            if (payment.status === 'pending' && requestStillHoldsSeat) {
                await tx
                    .update(payments)
                    .set({ status: 'paid', paidAt: new Date() })
                    .where(eq(payments.id, payment.id));
                await tx.insert(notificationOutbox).values({
                    id: randomUUID(),
                    requestId: payment.requestId,
                    rideId: request.rideId,
                    recipientId: payment.driverId,
                    type: 'payment_confirmed',
                });
                return { outcome: 'paid', paymentId: payment.id };
            }
            if (
                payment.status === 'pending' ||
                payment.status === 'expired' ||
                payment.status === 'cancelled'
            ) {
                const now = new Date();
                await tx
                    .update(payments)
                    .set({
                        status: 'refund_pending',
                        paidAt: now,
                        refundRequestedAt: now,
                        refundNextAttemptAt: now,
                    })
                    .where(eq(payments.id, payment.id));
                return { outcome: 'refund_scheduled', paymentId: payment.id };
            }
            return { outcome: 'ignored' };
        });
    }

    async markRefunded(asaasPaymentId: string): Promise<void> {
        await this.db
            .update(payments)
            .set({ status: 'refunded', refundedAt: new Date(), refundNextAttemptAt: null })
            .where(eq(payments.asaasPaymentId, asaasPaymentId));
    }

    async requestRefund(requestId: string): Promise<{ outcome: RefundOutcome; payment?: Payment }> {
        return this.db.transaction(async (tx) => {
            const [payment] = await tx
                .select()
                .from(payments)
                .where(eq(payments.requestId, requestId))
                .for('update')
                .limit(1);
            if (!payment) return { outcome: 'nothing_to_do' };
            if (payment.status === 'paid') {
                const now = new Date();
                const [updated] = await tx
                    .update(payments)
                    .set({
                        status: 'refund_pending',
                        refundRequestedAt: now,
                        refundNextAttemptAt: now,
                    })
                    .where(eq(payments.id, payment.id))
                    .returning();
                return { outcome: 'refund_scheduled', payment: updated };
            }
            if (payment.status === 'pending') {
                const [updated] = await tx
                    .update(payments)
                    .set({ status: 'cancelled' })
                    .where(eq(payments.id, payment.id))
                    .returning();
                return { outcome: 'charge_cancelled', payment: updated };
            }
            return { outcome: 'nothing_to_do' };
        });
    }

    listExpired(now: Date): Promise<Payment[]> {
        return this.db
            .select()
            .from(payments)
            .where(and(eq(payments.status, 'pending'), lte(payments.expiresAt, now)))
            .orderBy(asc(payments.expiresAt))
            .limit(EXPIRY_BATCH_SIZE);
    }

    async expire(paymentId: string): Promise<Payment | undefined> {
        return this.db.transaction(async (tx) => {
            const [payment] = await tx
                .select()
                .from(payments)
                .where(eq(payments.id, paymentId))
                .for('update', { skipLocked: true })
                .limit(1);
            if (!payment || payment.status !== 'pending') return undefined;
            await tx.update(payments).set({ status: 'expired' }).where(eq(payments.id, payment.id));
            const [request] = await tx
                .update(rideRequests)
                .set({ status: 'expired' })
                .where(
                    and(eq(rideRequests.id, payment.requestId), eq(rideRequests.status, 'approved'))
                )
                .returning();
            if (request) {
                await tx.insert(notificationOutbox).values({
                    id: randomUUID(),
                    requestId: request.id,
                    rideId: request.rideId,
                    recipientId: payment.driverId,
                    type: 'seat_released',
                });
            }
            return payment;
        });
    }

    listRefundDue(now: Date): Promise<Payment[]> {
        return this.db
            .select()
            .from(payments)
            .where(
                and(
                    eq(payments.status, 'refund_pending'),
                    lt(payments.refundAttempts, MAX_REFUND_ATTEMPTS),
                    or(isNull(payments.refundNextAttemptAt), lte(payments.refundNextAttemptAt, now))
                )
            )
            .orderBy(asc(payments.refundRequestedAt))
            .limit(EXPIRY_BATCH_SIZE);
    }

    async claimRefundById(paymentId: string, now: Date): Promise<Payment | undefined> {
        return this.db.transaction(async (tx) => {
            const [payment] = await tx
                .select()
                .from(payments)
                .where(
                    and(
                        eq(payments.id, paymentId),
                        eq(payments.status, 'refund_pending'),
                        lt(payments.refundAttempts, MAX_REFUND_ATTEMPTS),
                        or(
                            isNull(payments.refundNextAttemptAt),
                            lte(payments.refundNextAttemptAt, now)
                        )
                    )
                )
                .for('update', { skipLocked: true })
                .limit(1);
            if (!payment) return undefined;
            const [claimed] = await tx
                .update(payments)
                .set({
                    refundAttempts: payment.refundAttempts + 1,
                    refundNextAttemptAt: new Date(now.getTime() + REFUND_RETRY_BASE_MS),
                })
                .where(eq(payments.id, payment.id))
                .returning();
            return claimed;
        });
    }

    async hasRecentRefund(amountCents: number, since: Date): Promise<boolean> {
        const [row] = await this.db
            .select({ id: payments.id })
            .from(payments)
            .where(
                and(
                    eq(payments.amountCents, amountCents),
                    inArray(payments.status, ['refund_pending', 'refunded']),
                    gte(payments.refundRequestedAt, since)
                )
            )
            .limit(1);
        return row !== undefined;
    }

    async findById(paymentId: string): Promise<Payment | undefined> {
        const [payment] = await this.db
            .select()
            .from(payments)
            .where(eq(payments.id, paymentId))
            .limit(1);
        return payment;
    }

    async scheduleRefundRetry(payment: Payment): Promise<boolean> {
        const exhausted = payment.refundAttempts >= MAX_REFUND_ATTEMPTS;
        const delay = Math.min(
            REFUND_RETRY_BASE_MS * 2 ** (payment.refundAttempts - 1),
            REFUND_RETRY_MAX_MS
        );
        await this.db
            .update(payments)
            .set({ refundNextAttemptAt: exhausted ? null : new Date(Date.now() + delay) })
            .where(eq(payments.id, payment.id));
        return exhausted;
    }
}
