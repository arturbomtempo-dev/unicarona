import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { RideRequestsController } from './ride-requests.controller.js';
import { RideRequestsRepository } from './ride-requests.repository.js';
import { RideRequestsService } from './ride-requests.service.js';

@Module({
    imports: [NotificationsModule, PaymentsModule, UsersModule],
    controllers: [RideRequestsController],
    providers: [RideRequestsService, RideRequestsRepository],
})
export class RideRequestsModule {}
