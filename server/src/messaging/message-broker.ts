import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    connect,
    type Channel,
    type ChannelModel,
    type ConfirmChannel,
    type ConsumeMessage,
    type RecoveringChannelModel,
} from 'amqplib';
import { randomUUID } from 'node:crypto';
import type { Env } from '../config/env.schema.js';
import {
    EVENT_QUEUES,
    EVENTS_EXCHANGE,
    queueName,
    routingKey,
    type EventMessage,
    type EventQueue,
} from './event-message.js';
import { MessagingUnavailableError } from './messaging-unavailable.error.js';

const PREFETCH = 10;
const MAX_RECONNECT_DELAY_MS = 30_000;

type MessageListener = (message: EventMessage) => Promise<void>;

interface Consumer {
    queue: EventQueue;
    listener: MessageListener;
}

@Injectable()
export class MessageBroker implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(MessageBroker.name);
    private readonly consumers: Consumer[] = [];
    private connection: RecoveringChannelModel | undefined;
    private publishChannel: ConfirmChannel | undefined;
    private consumeChannel: Channel | undefined;

    constructor(private readonly config: ConfigService<Env, true>) {}

    async onModuleInit(): Promise<void> {
        const url = this.config.get('AMQP_URL', { infer: true });
        if (!url) {
            this.logger.warn('AMQP_URL is not set: publishing events will respond 503');
            return;
        }

        this.connection = await connect(url, {
            recovery: {
                waitForConnect: false,
                maxDelay: MAX_RECONNECT_DELAY_MS,
                setup: (model: ChannelModel) => this.setup(model),
            },
        });
        this.connection.on('connect', () => this.logger.log('Connected to the message broker'));
        this.connection.on('disconnect', (error: Error) => {
            this.publishChannel = undefined;
            this.consumeChannel = undefined;
            this.logger.warn(`Message broker disconnected: ${error.message}`);
        });
        this.connection.on('connect-failed', (error: Error) =>
            this.logger.warn(`Message broker connection failed: ${error.message}`)
        );
        this.connection.on('error', (error: Error) =>
            this.logger.error(`Message broker error: ${error.message}`)
        );
    }

    async onModuleDestroy(): Promise<void> {
        await this.connection?.close();
    }

    isReady(): boolean {
        return this.publishChannel !== undefined && this.consumeChannel !== undefined;
    }

    async publish<TPayload>(
        queue: EventQueue,
        type: string,
        payload: TPayload
    ): Promise<EventMessage<TPayload>> {
        const channel = this.publishChannel;
        if (!channel) throw new MessagingUnavailableError();

        const message: EventMessage<TPayload> = {
            id: randomUUID(),
            queue,
            type,
            payload,
            publishedAt: new Date().toISOString(),
        };

        try {
            channel.publish(
                EVENTS_EXCHANGE,
                routingKey(queue, type),
                Buffer.from(JSON.stringify(message)),
                {
                    persistent: true,
                    contentType: 'application/json',
                    messageId: message.id,
                    type,
                }
            );
            await channel.waitForConfirms();
        } catch (error) {
            this.logger.error(`Event ${queue}.${type} was not accepted by the broker`, error);
            throw new MessagingUnavailableError();
        }

        return message;
    }

    async consume(queue: EventQueue, listener: MessageListener): Promise<void> {
        const consumer = { queue, listener };
        this.consumers.push(consumer);
        if (this.consumeChannel) await this.startConsumer(this.consumeChannel, consumer);
    }

    private async setup(model: ChannelModel): Promise<void> {
        const publishChannel = await model.createConfirmChannel();
        await publishChannel.assertExchange(EVENTS_EXCHANGE, 'topic', { durable: true });
        for (const queue of EVENT_QUEUES) {
            await publishChannel.assertQueue(queueName(queue), { durable: true });
            await publishChannel.bindQueue(queueName(queue), EVENTS_EXCHANGE, `${queue}.#`);
        }

        const consumeChannel = await model.createChannel();
        await consumeChannel.prefetch(PREFETCH);
        for (const consumer of this.consumers) {
            await this.startConsumer(consumeChannel, consumer);
        }

        this.publishChannel = publishChannel;
        this.consumeChannel = consumeChannel;
    }

    private async startConsumer(channel: Channel, { queue, listener }: Consumer): Promise<void> {
        await channel.consume(queueName(queue), (delivery) => {
            if (delivery) void this.deliver(channel, delivery, listener);
        });
    }

    private async deliver(
        channel: Channel,
        delivery: ConsumeMessage,
        listener: MessageListener
    ): Promise<void> {
        let message: EventMessage;
        try {
            message = JSON.parse(delivery.content.toString('utf8')) as EventMessage;
        } catch {
            this.logger.error(`Discarding unreadable message on ${delivery.fields.routingKey}`);
            channel.nack(delivery, false, false);
            return;
        }

        try {
            await listener(message);
            channel.ack(delivery);
        } catch (error) {
            const retry = !delivery.fields.redelivered;
            this.logger.error(
                `Event ${delivery.fields.routingKey} failed${retry ? ', retrying once' : ', discarded'}`,
                error
            );
            channel.nack(delivery, false, retry);
        }
    }
}
