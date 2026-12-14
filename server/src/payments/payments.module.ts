import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { WalletsModule } from '../wallets/wallets.module.js';
import { PaymentsConsumer } from './payments.consumer.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsRepository } from './payments.repository.js';
import { PaymentsService } from './payments.service.js';
import { PaymentsScheduler } from './payments.scheduler.js';

@Module({
    imports: [NotificationsModule, WalletsModule],
    controllers: [PaymentsController],
    providers: [PaymentsService, PaymentsRepository, PaymentsConsumer, PaymentsScheduler],
    exports: [PaymentsService],
})
export class PaymentsModule {}
