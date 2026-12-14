import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { PushNotificationsService } from './push-notifications.service.js';
import { RideRemindersConsumer } from './ride-reminders.consumer.js';
import { RideRemindersScheduler } from './ride-reminders.scheduler.js';
import { RideRemindersService } from './ride-reminders.service.js';

@Module({
    imports: [UsersModule],
    providers: [
        PushNotificationsService,
        RideRemindersService,
        RideRemindersConsumer,
        RideRemindersScheduler,
    ],
    exports: [PushNotificationsService],
})
export class NotificationsModule {}
