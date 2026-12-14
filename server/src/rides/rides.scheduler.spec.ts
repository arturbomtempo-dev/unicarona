import { describeScheduledCycle } from '../testing/scheduled-cycle-contract.js';
import { RidesScheduler } from './rides.scheduler.js';
import type { RidesService } from './rides.service.js';

describe('RidesScheduler', () => {
    describeScheduledCycle({
        pollMs: 30_000,
        failureMessage: 'Rides scheduler cycle failed',
        create: (work) => {
            const scheduler = new RidesScheduler({
                publishNoShowEvents: work,
            } as unknown as RidesService);
            return {
                start: () => scheduler.onModuleInit(),
                stop: () => scheduler.onModuleDestroy(),
                tick: () => scheduler.tick(),
            };
        },
    });
});
