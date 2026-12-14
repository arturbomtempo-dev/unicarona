import { randomUUID } from 'node:crypto';
import type { EventMessage, EventQueue } from '../messaging/event-message.js';
import { MessagingUnavailableError } from '../messaging/messaging-unavailable.error.js';

type Listener = (message: EventMessage) => Promise<void>;

export class InMemoryMessageBroker {
    readonly published: EventMessage[] = [];
    unavailable = false;
    private readonly listeners = new Map<EventQueue, Listener[]>();

    isReady(): boolean {
        return !this.unavailable;
    }

    async publish<TPayload>(
        queue: EventQueue,
        type: string,
        payload: TPayload
    ): Promise<EventMessage<TPayload>> {
        if (this.unavailable) throw new MessagingUnavailableError();

        const message: EventMessage<TPayload> = {
            id: randomUUID(),
            queue,
            type,
            payload,
            publishedAt: new Date().toISOString(),
        };
        this.published.push(message);
        for (const listener of this.listeners.get(queue) ?? []) {
            await listener(message);
        }
        return message;
    }

    async consume(queue: EventQueue, listener: Listener): Promise<void> {
        this.listeners.set(queue, [...(this.listeners.get(queue) ?? []), listener]);
    }

    reset(): void {
        this.published.length = 0;
        this.unavailable = false;
    }
}
