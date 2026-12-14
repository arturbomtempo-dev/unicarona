import { Injectable, type OnModuleInit } from '@nestjs/common';
import { EventsWorker } from '../messaging/events-worker.js';
import { RIDE_REMINDER_EVENT, type RideReminderPayload } from './ride-reminders.events.js';
import { RideRemindersService } from './ride-reminders.service.js';

@Injectable()
export class RideRemindersConsumer implements OnModuleInit {
    constructor(
        private readonly events: EventsWorker,
        private readonly reminders: RideRemindersService
    ) {}

    onModuleInit(): void {
        this.events.register<RideReminderPayload>(
            'notifications',
            RIDE_REMINDER_EVENT,
            async (message) => {
                await this.reminders.deliver(message.payload.eventId);
            }
        );
    }
}
