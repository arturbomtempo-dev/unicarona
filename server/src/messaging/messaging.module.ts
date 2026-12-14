import { Global, Module } from '@nestjs/common';
import { EventsWorker } from './events-worker.js';
import { MessageBroker } from './message-broker.js';

@Global()
@Module({
    providers: [MessageBroker, EventsWorker],
    exports: [MessageBroker, EventsWorker],
})
export class MessagingModule {}
