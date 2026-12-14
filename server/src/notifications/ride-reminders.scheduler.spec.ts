import { describeScheduledCycle } from '../testing/scheduled-cycle-contract.js';
import { RideRemindersScheduler } from './ride-reminders.scheduler.js';
import type { RideRemindersService } from './ride-reminders.service.js';

describe('RideRemindersScheduler', () => {
    describeScheduledCycle({
        pollMs: 5_000,
        failureMessage: 'Ride reminder scheduler cycle failed',
        create: (work) => {
            const scheduler = new RideRemindersScheduler({
                publishDue: work,
            } as unknown as RideRemindersService);
            return {
                start: () => scheduler.onApplicationBootstrap(),
                stop: () => scheduler.onModuleDestroy(),
                tick: () => scheduler.tick(),
            };
        },
    });
});
