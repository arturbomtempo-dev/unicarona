import { describeScheduledCycle } from '../testing/scheduled-cycle-contract.js';
import { PaymentsScheduler } from './payments.scheduler.js';
import type { PaymentsService } from './payments.service.js';

describe('PaymentsScheduler', () => {
    describeScheduledCycle({
        pollMs: 5_000,
        failureMessage: 'Payments scheduler cycle failed',
        create: (work) => {
            const scheduler = new PaymentsScheduler({
                publishDueEvents: work,
            } as unknown as PaymentsService);
            return {
                start: () => scheduler.onModuleInit(),
                stop: () => scheduler.onModuleDestroy(),
                tick: () => scheduler.tick(),
            };
        },
    });
});
