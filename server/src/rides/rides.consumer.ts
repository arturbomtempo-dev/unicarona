import { Injectable, type OnModuleInit } from '@nestjs/common';
import { EventsWorker } from '../messaging/events-worker.js';
import { RIDE_NO_SHOW_EVENT, type RideEventPayload } from './rides.events.js';
import { RidesService } from './rides.service.js';

@Injectable()
export class RidesConsumer implements OnModuleInit {
    constructor(
        private readonly events: EventsWorker,
        private readonly rides: RidesService
    ) {}

    onModuleInit(): void {
        this.events.register<RideEventPayload>('rides', RIDE_NO_SHOW_EVENT, async (message) => {
            await this.rides.cancelForNoShow(message.payload.rideId);
        });
    }
}
