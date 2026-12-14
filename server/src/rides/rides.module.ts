import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { UsersModule } from '../users/users.module.js';
import { WalletsModule } from '../wallets/wallets.module.js';
import { RidesConsumer } from './rides.consumer.js';
import { RidesController } from './rides.controller.js';
import { RidesRepository } from './rides.repository.js';
import { RidesScheduler } from './rides.scheduler.js';
import { RidesService } from './rides.service.js';

@Module({
    imports: [UsersModule, WalletsModule, PaymentsModule, NotificationsModule],
    controllers: [RidesController],
    providers: [RidesService, RidesRepository, RidesConsumer, RidesScheduler],
    exports: [RidesRepository],
})
export class RidesModule {}
