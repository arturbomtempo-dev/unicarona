import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { EVENT_QUEUES, type EventMessage, type EventQueue } from './event-message.js';
import { MessageBroker } from './message-broker.js';

export type EventHandler<TPayload = unknown> = (message: EventMessage<TPayload>) => Promise<void>;

@Injectable()
export class EventsWorker implements OnApplicationBootstrap {
    private readonly logger = new Logger(EventsWorker.name);
    private readonly handlers = new Map<string, EventHandler>();

    constructor(private readonly broker: MessageBroker) {}

    register<TPayload>(queue: EventQueue, type: string, handler: EventHandler<TPayload>): void {
        const key = this.key(queue, type);
        if (this.handlers.has(key)) {
            throw new Error(`A handler for ${key} is already registered`);
        }
        this.handlers.set(key, handler as EventHandler);
    }

    async onApplicationBootstrap(): Promise<void> {
        for (const queue of EVENT_QUEUES) {
            await this.broker.consume(queue, (message) => this.dispatch(message));
        }
    }

    private async dispatch(message: EventMessage): Promise<void> {
        const handler = this.handlers.get(this.key(message.queue, message.type));
        if (!handler) {
            this.logger.warn(`No handler for ${this.key(message.queue, message.type)}, ignoring`);
            return;
        }
        await handler(message);
    }

    private key(queue: EventQueue, type: string): string {
        return `${queue}.${type}`;
    }
}
