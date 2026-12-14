import { Injectable, type OnModuleInit } from '@nestjs/common';
import { EventsWorker } from '../messaging/events-worker.js';
import {
    PAYMENT_EXPIRE_EVENT,
    PAYMENT_REFUND_EVENT,
    type PaymentEventPayload,
} from './payments.events.js';
import { PaymentsService } from './payments.service.js';

@Injectable()
export class PaymentsConsumer implements OnModuleInit {
    constructor(
        private readonly events: EventsWorker,
        private readonly payments: PaymentsService
    ) {}

    onModuleInit(): void {
        this.events.register<PaymentEventPayload>(
            'payments',
            PAYMENT_EXPIRE_EVENT,
            async (message) => {
                await this.payments.expirePayment(message.payload.paymentId);
            }
        );
        this.events.register<PaymentEventPayload>(
            'payments',
            PAYMENT_REFUND_EVENT,
            async (message) => {
                await this.payments.refundPayment(message.payload.paymentId);
            }
        );
    }
}
