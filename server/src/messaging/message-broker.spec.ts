import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { connect, type ChannelModel, type ConsumeMessage } from 'amqplib';
import { EventEmitter } from 'node:events';
import type { Env } from '../config/env.schema.js';
import type { EventMessage } from './event-message.js';
import { MessageBroker } from './message-broker.js';
import {
    MESSAGING_UNAVAILABLE_MESSAGE,
    MessagingUnavailableError,
} from './messaging-unavailable.error.js';

vi.mock('amqplib', () => ({ connect: vi.fn() }));

const BROKER_URL = 'amqps://user:secret@broker.example/vhost';

type OnDelivery = (delivery: ConsumeMessage | null) => void;

interface RecoveryOptions {
    recovery: {
        waitForConnect: boolean;
        maxDelay: number;
        setup: (model: ChannelModel) => Promise<void>;
    };
}

class FakeConnection extends EventEmitter {
    readonly close = vi.fn().mockResolvedValue(undefined);
}

function fakePublishChannel() {
    return {
        assertExchange: vi.fn().mockResolvedValue({}),
        assertQueue: vi.fn().mockResolvedValue({}),
        bindQueue: vi.fn().mockResolvedValue({}),
        publish: vi.fn().mockReturnValue(true),
        waitForConfirms: vi.fn().mockResolvedValue(undefined),
    };
}

function fakeConsumeChannel() {
    const listeners = new Map<string, OnDelivery>();
    return {
        listeners,
        prefetch: vi.fn().mockResolvedValue(undefined),
        consume: vi.fn((queue: string, onDelivery: OnDelivery) => {
            listeners.set(queue, onDelivery);
            return Promise.resolve({ consumerTag: `tag-${queue}` });
        }),
        ack: vi.fn(),
        nack: vi.fn(),
    };
}

function configWith(url: string | undefined) {
    return { get: () => url } as unknown as ConfigService<Env, true>;
}

function delivery(
    content: string | EventMessage,
    { routingKey = 'rides.seat.released', redelivered = false } = {}
): ConsumeMessage {
    const body = typeof content === 'string' ? content : JSON.stringify(content);
    return {
        content: Buffer.from(body),
        fields: { routingKey, redelivered, deliveryTag: 1, exchange: 'unicarona.events' },
        properties: {},
    } as unknown as ConsumeMessage;
}

const seatReleased: EventMessage = {
    id: '0b9c5c33-8e7f-4a8e-9d55-7c1f2a3b4c5d',
    queue: 'rides',
    type: 'seat.released',
    payload: { rideId: 'ride-1', seats: 1 },
    publishedAt: '2026-11-20T12:00:00.000Z',
};

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function startBroker(url: string | null = BROKER_URL) {
    const connection = new FakeConnection();
    vi.mocked(connect).mockResolvedValue(connection as never);
    const broker = new MessageBroker(configWith(url ?? undefined));
    await broker.onModuleInit();

    async function connectToBroker() {
        const channels = { publish: fakePublishChannel(), consume: fakeConsumeChannel() };
        const model = {
            createConfirmChannel: vi.fn().mockResolvedValue(channels.publish),
            createChannel: vi.fn().mockResolvedValue(channels.consume),
        };
        const [, options] = vi.mocked(connect).mock.calls[0] as unknown as [
            string,
            RecoveryOptions,
        ];
        await options.recovery.setup(model as unknown as ChannelModel);
        connection.emit('connect');
        return { ...channels, model };
    }

    return { broker, connection, connectToBroker };
}

describe('MessageBroker', () => {
    let log: ReturnType<typeof vi.spyOn>;
    let warn: ReturnType<typeof vi.spyOn>;
    let error: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        vi.mocked(connect).mockReset();
        log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
        warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
        error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('without AMQP_URL', () => {
        it('warns once and never tries to connect', async () => {
            const { broker } = await startBroker(null);

            expect(connect).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith(
                'AMQP_URL is not set: publishing events will respond 503'
            );
            expect(broker.isReady()).toBe(false);
        });

        it('answers 503 to every publication', async () => {
            const { broker } = await startBroker(null);

            const publishing = broker.publish('payments', 'refund.requested', { paymentId: 'p' });

            await expect(publishing).rejects.toBeInstanceOf(MessagingUnavailableError);
            await expect(publishing).rejects.toMatchObject({
                status: 503,
                message: MESSAGING_UNAVAILABLE_MESSAGE,
            });
        });

        it('keeps the consumers and shuts down without a connection', async () => {
            const { broker } = await startBroker(null);

            await expect(broker.consume('rides', vi.fn())).resolves.toBeUndefined();
            await expect(broker.onModuleDestroy()).resolves.toBeUndefined();
        });
    });

    describe('connection', () => {
        it('connects in the background with automatic reconnection up to 30 seconds apart', async () => {
            const { broker } = await startBroker();

            expect(connect).toHaveBeenCalledWith(BROKER_URL, {
                recovery: {
                    waitForConnect: false,
                    maxDelay: 30_000,
                    setup: expect.any(Function),
                },
            });
            expect(broker.isReady()).toBe(false);
        });

        it('declares the durable exchange, the three durable queues and their bindings', async () => {
            const { broker, connectToBroker } = await startBroker();

            const { publish, consume, model } = await connectToBroker();

            expect(model.createConfirmChannel).toHaveBeenCalledTimes(1);
            expect(publish.assertExchange).toHaveBeenCalledWith('unicarona.events', 'topic', {
                durable: true,
            });
            expect(publish.assertQueue.mock.calls).toEqual([
                ['unicarona.payments', { durable: true }],
                ['unicarona.notifications', { durable: true }],
                ['unicarona.rides', { durable: true }],
            ]);
            expect(publish.bindQueue.mock.calls).toEqual([
                ['unicarona.payments', 'unicarona.events', 'payments.#'],
                ['unicarona.notifications', 'unicarona.events', 'notifications.#'],
                ['unicarona.rides', 'unicarona.events', 'rides.#'],
            ]);
            expect(consume.prefetch).toHaveBeenCalledWith(10);
            expect(broker.isReady()).toBe(true);
            expect(log).toHaveBeenCalledWith('Connected to the message broker');
        });

        it('stays unavailable when the broker setup fails', async () => {
            const { broker } = await startBroker();
            const [, options] = vi.mocked(connect).mock.calls[0] as unknown as [
                string,
                RecoveryOptions,
            ];
            const model = {
                createConfirmChannel: vi.fn().mockRejectedValue(new Error('access refused')),
                createChannel: vi.fn(),
            };

            await expect(options.recovery.setup(model as unknown as ChannelModel)).rejects.toThrow(
                'access refused'
            );
            expect(broker.isReady()).toBe(false);
        });

        it('becomes unavailable on disconnect and ready again once reconnected', async () => {
            const { broker, connection, connectToBroker } = await startBroker();
            await connectToBroker();

            connection.emit('disconnect', new Error('Heartbeat timeout'));

            expect(broker.isReady()).toBe(false);
            expect(warn).toHaveBeenCalledWith('Message broker disconnected: Heartbeat timeout');
            await expect(broker.publish('rides', 'seat.released', {})).rejects.toBeInstanceOf(
                MessagingUnavailableError
            );

            await connectToBroker();
            expect(broker.isReady()).toBe(true);
        });

        it('logs failed connection attempts and connection errors', async () => {
            const { connection } = await startBroker();

            connection.emit('connect-failed', new Error('ECONNREFUSED'));
            connection.emit('error', new Error('Channel closed by server'));

            expect(warn).toHaveBeenCalledWith('Message broker connection failed: ECONNREFUSED');
            expect(error).toHaveBeenCalledWith('Message broker error: Channel closed by server');
        });

        it('closes the connection when the app shuts down', async () => {
            const { broker, connection } = await startBroker();

            await broker.onModuleDestroy();

            expect(connection.close).toHaveBeenCalledTimes(1);
        });
    });

    describe('publish', () => {
        it('sends a persistent JSON event to the queue routing key and waits for the confirmation', async () => {
            const { broker, connectToBroker } = await startBroker();
            const { publish } = await connectToBroker();

            const message = await broker.publish('payments', 'refund.requested', {
                paymentId: 'payment-1',
            });

            expect(message).toEqual({
                id: expect.stringMatching(
                    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
                ),
                queue: 'payments',
                type: 'refund.requested',
                payload: { paymentId: 'payment-1' },
                publishedAt: expect.any(String),
            });
            expect(new Date(message.publishedAt).toISOString()).toBe(message.publishedAt);
            const [exchange, routingKey, content, options] = publish.publish.mock.calls[0] as [
                string,
                string,
                Buffer,
                object,
            ];
            expect(exchange).toBe('unicarona.events');
            expect(routingKey).toBe('payments.refund.requested');
            expect(JSON.parse(content.toString('utf8'))).toEqual(message);
            expect(options).toEqual({
                persistent: true,
                contentType: 'application/json',
                messageId: message.id,
                type: 'refund.requested',
            });
            expect(publish.waitForConfirms).toHaveBeenCalledTimes(1);
        });

        it('gives each event its own id', async () => {
            const { broker, connectToBroker } = await startBroker();
            await connectToBroker();

            const first = await broker.publish('rides', 'seat.released', {});
            const second = await broker.publish('rides', 'seat.released', {});

            expect(first.id).not.toBe(second.id);
        });

        it('answers 503 when the broker does not confirm the event', async () => {
            const { broker, connectToBroker } = await startBroker();
            const { publish } = await connectToBroker();
            const refusal = new Error('message nacked');
            publish.waitForConfirms.mockRejectedValue(refusal);

            await expect(
                broker.publish('notifications', 'ride_reminder', { eventId: 'e' })
            ).rejects.toBeInstanceOf(MessagingUnavailableError);
            expect(error).toHaveBeenCalledWith(
                'Event notifications.ride_reminder was not accepted by the broker',
                refusal
            );
        });

        it('answers 503 when the channel closes while publishing', async () => {
            const { broker, connectToBroker } = await startBroker();
            const { publish } = await connectToBroker();
            publish.publish.mockImplementation(() => {
                throw new Error('Channel closed');
            });

            await expect(broker.publish('rides', 'no_show', {})).rejects.toBeInstanceOf(
                MessagingUnavailableError
            );
            expect(publish.waitForConfirms).not.toHaveBeenCalled();
        });
    });

    describe('consume', () => {
        it('starts the consumers registered before the connection once it is ready', async () => {
            const { broker, connectToBroker } = await startBroker();
            await broker.consume('payments', vi.fn());
            await broker.consume('rides', vi.fn());

            const { consume } = await connectToBroker();

            expect(consume.consume.mock.calls.map(([queue]) => queue)).toEqual([
                'unicarona.payments',
                'unicarona.rides',
            ]);
        });

        it('starts a consumer registered after the connection right away', async () => {
            const { broker, connectToBroker } = await startBroker();
            const { consume } = await connectToBroker();

            await broker.consume('notifications', vi.fn());

            expect(consume.consume).toHaveBeenCalledWith(
                'unicarona.notifications',
                expect.any(Function)
            );
        });

        it('subscribes every consumer again on the new channel after a reconnection', async () => {
            const { broker, connection, connectToBroker } = await startBroker();
            await broker.consume('rides', vi.fn());
            await connectToBroker();

            connection.emit('disconnect', new Error('Connection reset'));
            const { consume } = await connectToBroker();

            expect(consume.consume).toHaveBeenCalledWith('unicarona.rides', expect.any(Function));
        });

        it('hands the parsed event to the listener and acknowledges it after it succeeds', async () => {
            const { broker, connectToBroker } = await startBroker();
            const listener = vi.fn().mockResolvedValue(undefined);
            await broker.consume('rides', listener);
            const { consume } = await connectToBroker();
            const message = delivery(seatReleased);

            consume.listeners.get('unicarona.rides')!(message);
            await settle();

            expect(listener).toHaveBeenCalledWith(seatReleased);
            expect(consume.ack).toHaveBeenCalledWith(message);
            expect(consume.nack).not.toHaveBeenCalled();
        });

        it('does not acknowledge before the listener finishes', async () => {
            const { broker, connectToBroker } = await startBroker();
            let finish: () => void = () => undefined;
            await broker.consume('rides', () => new Promise<void>((resolve) => (finish = resolve)));
            const { consume } = await connectToBroker();

            consume.listeners.get('unicarona.rides')!(delivery(seatReleased));
            await settle();
            expect(consume.ack).not.toHaveBeenCalled();

            finish();
            await settle();
            expect(consume.ack).toHaveBeenCalledTimes(1);
        });

        it('puts a failed event back in the queue to be tried once more', async () => {
            const { broker, connectToBroker } = await startBroker();
            await broker.consume('rides', vi.fn().mockRejectedValue(new Error('database down')));
            const { consume } = await connectToBroker();
            const message = delivery(seatReleased);

            consume.listeners.get('unicarona.rides')!(message);
            await settle();

            expect(consume.nack).toHaveBeenCalledWith(message, false, true);
            expect(consume.ack).not.toHaveBeenCalled();
            expect(error).toHaveBeenCalledWith(
                'Event rides.seat.released failed, retrying once',
                expect.any(Error)
            );
        });

        it('discards an event that fails again after the retry', async () => {
            const { broker, connectToBroker } = await startBroker();
            await broker.consume('rides', vi.fn().mockRejectedValue(new Error('database down')));
            const { consume } = await connectToBroker();
            const message = delivery(seatReleased, { redelivered: true });

            consume.listeners.get('unicarona.rides')!(message);
            await settle();

            expect(consume.nack).toHaveBeenCalledWith(message, false, false);
            expect(error).toHaveBeenCalledWith(
                'Event rides.seat.released failed, discarded',
                expect.any(Error)
            );
        });

        it('discards an unreadable message without calling the listener', async () => {
            const { broker, connectToBroker } = await startBroker();
            const listener = vi.fn();
            await broker.consume('payments', listener);
            const { consume } = await connectToBroker();
            const message = delivery('{not json', { routingKey: 'payments.refund.requested' });

            consume.listeners.get('unicarona.payments')!(message);
            await settle();

            expect(listener).not.toHaveBeenCalled();
            expect(consume.nack).toHaveBeenCalledWith(message, false, false);
            expect(error).toHaveBeenCalledWith(
                'Discarding unreadable message on payments.refund.requested'
            );
        });

        it('ignores the empty delivery sent when the broker cancels the consumer', async () => {
            const { broker, connectToBroker } = await startBroker();
            const listener = vi.fn();
            await broker.consume('rides', listener);
            const { consume } = await connectToBroker();

            consume.listeners.get('unicarona.rides')!(null);
            await settle();

            expect(listener).not.toHaveBeenCalled();
            expect(consume.ack).not.toHaveBeenCalled();
            expect(consume.nack).not.toHaveBeenCalled();
        });
    });
});
