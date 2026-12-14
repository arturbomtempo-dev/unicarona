import {
    Inject,
    Injectable,
    Logger,
    type OnModuleDestroy,
    type OnModuleInit,
} from '@nestjs/common';
import { and, eq, isNull, lt, lte, ne, or } from 'drizzle-orm';
import type { Messaging } from 'firebase-admin/messaging';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { FIREBASE_MESSAGING } from '../firebase/firebase.module.js';
import { UserDevicesRepository } from '../users/user-devices.repository.js';
import { notificationOutbox, type NotificationOutboxEvent } from './notification-outbox.table.js';

const CHANNEL_ID = 'unicarona';
const BATCH_SIZE = 500;
const MAX_ATTEMPTS = 8;
const LEASE_MS = 60_000;
const RETRY_BASE_MS = 30_000;
const POLL_MS = 5_000;

const MESSAGE: Record<NotificationOutboxEvent['type'], { title: string; body: string }> = {
    requested: {
        title: 'Nova solicitação de carona',
        body: 'Um estudante pediu uma vaga na sua carona.',
    },
    approved: {
        title: 'Sua vaga foi aprovada',
        body: 'Pague o PIX em até 15 minutos para garantir a vaga.',
    },
    rejected: {
        title: 'Sua solicitação foi recusada',
        body: 'O motorista recusou sua solicitação de carona.',
    },
    seat_released: {
        title: 'Vaga liberada',
        body: 'O passageiro não confirmou o pagamento a tempo e a vaga voltou para a busca.',
    },
    payment_confirmed: {
        title: 'Pagamento confirmado',
        body: 'O passageiro pagou a carona e a vaga está garantida.',
    },
    ride_started: {
        title: 'Sua carona começou',
        body: 'O motorista iniciou a corrida e está a caminho.',
    },
    ride_completed: {
        title: 'Corrida concluída',
        body: 'Você chegou ao destino. Obrigado por usar o UniCarona.',
    },
    ride_cancelled_no_show: {
        title: 'Carona cancelada: o motorista não apareceu',
        body: 'A corrida não começou em até 15 minutos. Se você pagou, o valor será devolvido. Busque outra carona.',
    },
    ride_reminder: {
        title: 'Sua carona está chegando',
        body: 'Prepare-se para o embarque.',
    },
    request_cancelled: {
        title: 'Solicitação de carona cancelada',
        body: 'Um passageiro cancelou a solicitação de vaga na sua carona.',
    },
};

@Injectable()
export class PushNotificationsService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PushNotificationsService.name);
    private timer: ReturnType<typeof setInterval> | undefined;
    private running = false;

    constructor(
        @Inject(DRIZZLE) private readonly db: Database,
        @Inject(FIREBASE_MESSAGING) private readonly messaging: Messaging,
        private readonly devices: UserDevicesRepository
    ) {}

    onModuleInit(): void {
        if (process.env.NODE_ENV === 'test') return;
        this.timer = setInterval(() => this.kick(), POLL_MS);
        this.timer.unref();
        this.kick();
    }

    onModuleDestroy(): void {
        if (this.timer) clearInterval(this.timer);
    }

    kick(): void {
        if (process.env.NODE_ENV === 'test') return;
        void this.processPending().catch((error: unknown) => {
            this.logger.error(`Notification dispatch stopped: ${this.errorCode(error)}`);
        });
    }

    async processPending(): Promise<void> {
        if (this.running) return;
        this.running = true;
        try {
            let event = await this.claimNext();
            while (event) {
                try {
                    await this.send(event);
                    await this.markProcessed(event);
                } catch (error) {
                    await this.scheduleRetry(event, error);
                }
                event = await this.claimNext();
            }
        } finally {
            this.running = false;
        }
    }

    private async claimNext(): Promise<NotificationOutboxEvent | undefined> {
        return this.db.transaction(async (tx) => {
            const now = new Date();
            const [pending] = await tx
                .select()
                .from(notificationOutbox)
                .where(
                    and(
                        isNull(notificationOutbox.processedAt),
                        ne(notificationOutbox.type, 'ride_reminder'),
                        lte(notificationOutbox.nextAttemptAt, now),
                        or(
                            isNull(notificationOutbox.processingAt),
                            lt(notificationOutbox.processingAt, new Date(now.getTime() - LEASE_MS))
                        )
                    )
                )
                .orderBy(notificationOutbox.createdAt)
                .for('update', { skipLocked: true })
                .limit(1);
            if (!pending) return undefined;
            const [claimed] = await tx
                .update(notificationOutbox)
                .set({ processingAt: now, attempts: pending.attempts + 1 })
                .where(eq(notificationOutbox.id, pending.id))
                .returning();
            return claimed;
        });
    }

    private async send(event: NotificationOutboxEvent): Promise<void> {
        const tokens = await this.devices.listTokens(event.recipientId);
        const result = await this.sendToDevices(
            event,
            tokens.map((fcmToken) => ({ id: fcmToken, fcmToken }))
        );
        if (result.retry) throw new Error('Transient notification delivery failure');
    }

    async sendToDevices(
        event: NotificationOutboxEvent,
        devices: ReadonlyArray<{ id: string; fcmToken: string }>,
        departureAt?: Date,
        removeInvalid: (fcmToken: string) => Promise<void> = (fcmToken) =>
            this.devices.remove(event.recipientId, fcmToken)
    ): Promise<{ deliveredDeviceIds: string[]; retry: boolean }> {
        const deliveredDeviceIds: string[] = [];
        let retry = false;
        const notification = departureAt
            ? {
                  ...MESSAGE[event.type],
                  body:
                      'Sua carona parte às ' +
                      `${new Intl.DateTimeFormat('pt-BR', {
                          timeZone: 'America/Sao_Paulo',
                          hour: '2-digit',
                          minute: '2-digit',
                      }).format(departureAt)}. ` +
                      'Prepare-se para o embarque.',
              }
            : MESSAGE[event.type];
        for (let offset = 0; offset < devices.length; offset += BATCH_SIZE) {
            const ttl = departureAt ? departureAt.getTime() - Date.now() : undefined;
            if (ttl !== undefined && ttl <= 0) break;
            const batch = devices.slice(offset, offset + BATCH_SIZE);
            let response;
            try {
                response = await this.messaging.sendEachForMulticast({
                    tokens: batch.map((device) => device.fcmToken),
                    notification,
                    android: {
                        priority: 'high',
                        notification: { channelId: CHANNEL_ID, tag: event.id },
                        ...(ttl !== undefined ? { ttl } : {}),
                    },
                    data: {
                        type: event.type,
                        requestId: event.requestId,
                        rideId: event.rideId,
                        eventId: event.id,
                        recipientId: event.recipientId,
                    },
                });
            } catch (error) {
                retry = true;
                this.logger.warn(`Notification delivery failed: ${this.errorCode(error)}`);
                continue;
            }
            for (const [index, result] of response.responses.entries()) {
                if (result.success) {
                    deliveredDeviceIds.push(batch[index].id);
                    continue;
                }
                const code = result.error?.code;
                if (
                    code === 'messaging/registration-token-not-registered' ||
                    code === 'messaging/invalid-registration-token'
                ) {
                    await removeInvalid(batch[index].fcmToken);
                    deliveredDeviceIds.push(batch[index].id);
                } else {
                    retry = true;
                    this.logger.warn(`Notification delivery failed: ${code ?? 'unknown'}`);
                }
            }
        }
        return { deliveredDeviceIds, retry };
    }

    private async markProcessed(event: NotificationOutboxEvent): Promise<void> {
        await this.db
            .update(notificationOutbox)
            .set({ processedAt: new Date(), processingAt: null })
            .where(
                and(
                    eq(notificationOutbox.id, event.id),
                    eq(notificationOutbox.processingAt, event.processingAt!)
                )
            );
    }

    private async scheduleRetry(event: NotificationOutboxEvent, error: unknown): Promise<void> {
        const exhausted = event.attempts >= MAX_ATTEMPTS;
        const delay = Math.min(RETRY_BASE_MS * 2 ** (event.attempts - 1), 60 * 60_000);
        await this.db
            .update(notificationOutbox)
            .set({
                processingAt: null,
                nextAttemptAt: new Date(Date.now() + delay),
                ...(exhausted ? { processedAt: new Date() } : {}),
            })
            .where(
                and(
                    eq(notificationOutbox.id, event.id),
                    eq(notificationOutbox.processingAt, event.processingAt!)
                )
            );
        this.logger.warn(
            `Notification ${exhausted ? 'exhausted' : 'will retry'}: ${this.errorCode(error)}`
        );
    }

    private errorCode(error: unknown): string {
        return typeof error === 'object' && error !== null && 'code' in error
            ? String(error.code)
            : 'unknown';
    }
}
