import { Logger } from '@nestjs/common';
import type { EventMessage, EventQueue } from './event-message.js';
import { EventsWorker } from './events-worker.js';
import type { MessageBroker } from './message-broker.js';

type Listener = (message: EventMessage) => Promise<void>;

function startWorker() {
    const listeners = new Map<EventQueue, Listener>();
    const broker = {
        consume: vi.fn((queue: EventQueue, listener: Listener) => {
            listeners.set(queue, listener);
            return Promise.resolve();
        }),
    };
    const worker = new EventsWorker(broker as unknown as MessageBroker);
    const deliver = (message: EventMessage) => listeners.get(message.queue)!(message);
    return { worker, broker, deliver };
}

function event(queue: EventQueue, type: string, payload: unknown = {}): EventMessage {
    return {
        id: `${queue}-${type}`,
        queue,
        type,
        payload,
        publishedAt: '2026-11-20T12:00:00.000Z',
    };
}

describe('EventsWorker', () => {
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('listens to the payments, notifications and rides queues when the app starts', async () => {
        const { worker, broker } = startWorker();

        await worker.onApplicationBootstrap();

        expect(broker.consume.mock.calls.map(([queue]) => queue)).toEqual([
            'payments',
            'notifications',
            'rides',
        ]);
    });

    it('hands each event only to the handler of its queue and type', async () => {
        const { worker, deliver } = startWorker();
        const refund = vi.fn().mockResolvedValue(undefined);
        const reminder = vi.fn().mockResolvedValue(undefined);
        worker.register('payments', 'refund.requested', refund);
        worker.register('notifications', 'ride_reminder', reminder);
        await worker.onApplicationBootstrap();
        const message = event('payments', 'refund.requested', { paymentId: 'payment-1' });

        await deliver(message);

        expect(refund).toHaveBeenCalledWith(message);
        expect(reminder).not.toHaveBeenCalled();
    });

    it('does not mix up the same event type on different queues', async () => {
        const { worker, deliver } = startWorker();
        const ridesHandler = vi.fn().mockResolvedValue(undefined);
        worker.register('rides', 'cancelled', ridesHandler);
        await worker.onApplicationBootstrap();

        await deliver(event('payments', 'cancelled'));

        expect(ridesHandler).not.toHaveBeenCalled();
    });

    it('accepts and ignores an event nobody handles, so the broker does not retry it', async () => {
        const { worker, deliver } = startWorker();
        await worker.onApplicationBootstrap();

        await expect(deliver(event('rides', 'unknown.event'))).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith('No handler for rides.unknown.event, ignoring');
    });

    it('lets a handler failure reach the broker, which retries the event', async () => {
        const { worker, deliver } = startWorker();
        const failure = new Error('Asaas unavailable');
        worker.register('payments', 'refund.requested', vi.fn().mockRejectedValue(failure));
        await worker.onApplicationBootstrap();

        await expect(deliver(event('payments', 'refund.requested'))).rejects.toBe(failure);
    });

    it('finds a handler registered after the queues started listening', async () => {
        const { worker, deliver } = startWorker();
        await worker.onApplicationBootstrap();
        const handler = vi.fn().mockResolvedValue(undefined);
        worker.register('rides', 'no_show', handler);

        await deliver(event('rides', 'no_show'));

        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('refuses a second handler for the same queue and type', () => {
        const { worker } = startWorker();
        worker.register('notifications', 'ride_reminder', vi.fn());

        expect(() => worker.register('notifications', 'ride_reminder', vi.fn())).toThrow(
            'A handler for notifications.ride_reminder is already registered'
        );
    });
});
