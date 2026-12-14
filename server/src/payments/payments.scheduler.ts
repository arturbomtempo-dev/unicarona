import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';

const POLL_MS = 5_000;

@Injectable()
export class PaymentsScheduler implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PaymentsScheduler.name);
    private timer: ReturnType<typeof setInterval> | undefined;
    private running = false;

    constructor(private readonly payments: PaymentsService) {}

    onModuleInit(): void {
        if (process.env.NODE_ENV === 'test') return;
        this.timer = setInterval(() => void this.tick(), POLL_MS);
        this.timer.unref();
        void this.tick();
    }

    onModuleDestroy(): void {
        if (this.timer) clearInterval(this.timer);
    }

    async tick(): Promise<void> {
        if (this.running) return;
        this.running = true;
        try {
            await this.payments.publishDueEvents();
        } catch {
            this.logger.error('Payments scheduler cycle failed');
        } finally {
            this.running = false;
        }
    }
}
