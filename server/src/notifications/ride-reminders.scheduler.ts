import {
    Injectable,
    Logger,
    type OnApplicationBootstrap,
    type OnModuleDestroy,
} from '@nestjs/common';
import { RideRemindersService } from './ride-reminders.service.js';

const POLL_MS = 5_000;

@Injectable()
export class RideRemindersScheduler implements OnApplicationBootstrap, OnModuleDestroy {
    private readonly logger = new Logger(RideRemindersScheduler.name);
    private timer: ReturnType<typeof setInterval> | undefined;
    private running = false;

    constructor(private readonly reminders: RideRemindersService) {}

    onApplicationBootstrap(): void {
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
            await this.reminders.publishDue();
        } catch {
            this.logger.error('Ride reminder scheduler cycle failed');
        } finally {
            this.running = false;
        }
    }
}
