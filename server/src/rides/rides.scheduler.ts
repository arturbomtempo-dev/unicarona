import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { RidesService } from './rides.service.js';

const POLL_MS = 30_000;

@Injectable()
export class RidesScheduler implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(RidesScheduler.name);
    private timer: ReturnType<typeof setInterval> | undefined;
    private running = false;

    constructor(private readonly rides: RidesService) {}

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
            await this.rides.publishNoShowEvents();
        } catch {
            this.logger.error('Rides scheduler cycle failed');
        } finally {
            this.running = false;
        }
    }
}
