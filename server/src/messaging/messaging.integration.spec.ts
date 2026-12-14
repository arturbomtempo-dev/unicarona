import { Injectable, Module, type OnModuleInit } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import type { EventMessage } from './event-message.js';
import { EventsWorker } from './events-worker.js';
import { MessageBroker } from './message-broker.js';
import {
    MESSAGING_UNAVAILABLE_MESSAGE,
    MessagingUnavailableError,
} from './messaging-unavailable.error.js';
import { MessagingModule } from './messaging.module.js';

const BROKER_URL = process.env.AMQP_TEST_URL;

interface SeatRelease {
    rideId: string;
    seats: number;
}

interface Deferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => (resolve = done));
    return { promise, resolve };
}

@Injectable()
class SeatReleaseProbe implements OnModuleInit {
    readonly released = new Map<string, Deferred<number>>();
    readonly attempts = new Map<string, number>();
    failFirstAttempt = false;

    constructor(private readonly worker: EventsWorker) {}

    onModuleInit(): void {
        this.worker.register<SeatRelease>('rides', 'seat.released', (message) =>
            this.release(message)
        );
    }

    expect(rideId: string): Promise<number> {
        const pending = deferred<number>();
        this.released.set(rideId, pending);
        return pending.promise;
    }

    private release({ payload }: EventMessage<SeatRelease>): Promise<void> {
        const attempt = (this.attempts.get(payload.rideId) ?? 0) + 1;
        this.attempts.set(payload.rideId, attempt);
        if (this.failFirstAttempt && attempt === 1) {
            return Promise.reject(new Error('transient failure'));
        }
        this.released.get(payload.rideId)?.resolve(payload.seats + 1);
        return Promise.resolve();
    }
}

@Module({ providers: [SeatReleaseProbe] })
class SeatReleaseProbeModule {}

function createModule(amqpUrl: string | undefined): Promise<TestingModule> {
    return Test.createTestingModule({
        imports: [
            ConfigModule.forRoot({
                isGlobal: true,
                ignoreEnvFile: true,
                load: [() => ({ AMQP_URL: amqpUrl })],
            }),
            MessagingModule,
            SeatReleaseProbeModule,
        ],
    }).compile();
}

describe('Messaging without a broker', () => {
    let moduleRef: TestingModule;

    beforeAll(async () => {
        moduleRef = await createModule(undefined);
        await moduleRef.init();
    });

    afterAll(() => moduleRef.close());

    it('responds 503 when publishing without AMQP_URL', async () => {
        const publishing = moduleRef
            .get(MessageBroker)
            .publish('rides', 'seat.released', { rideId: 'ride-1', seats: 1 });

        await expect(publishing).rejects.toBeInstanceOf(MessagingUnavailableError);
        await expect(publishing).rejects.toMatchObject({
            status: 503,
            message: MESSAGING_UNAVAILABLE_MESSAGE,
        });
    });
});

describe.skipIf(!BROKER_URL)('Messaging with RabbitMQ', () => {
    let moduleRef: TestingModule;
    let broker: MessageBroker;
    let probe: SeatReleaseProbe;

    beforeAll(async () => {
        moduleRef = await createModule(BROKER_URL);
        await moduleRef.init();
        broker = moduleRef.get(MessageBroker);
        probe = moduleRef.get(SeatReleaseProbe);
        await vi.waitUntil(() => broker.isReady(), { timeout: 10_000 });
    });

    afterAll(() => moduleRef.close());

    it('delivers a published event to the worker, which hands the result back to the module', async () => {
        const rideId = crypto.randomUUID();
        const released = probe.expect(rideId);

        const message = await broker.publish<SeatRelease>('rides', 'seat.released', {
            rideId,
            seats: 2,
        });

        expect(message).toMatchObject({ queue: 'rides', type: 'seat.released' });
        await expect(released).resolves.toBe(3);
    });

    it('retries an event once when its handler fails', async () => {
        probe.failFirstAttempt = true;
        const rideId = crypto.randomUUID();
        const released = probe.expect(rideId);

        await broker.publish<SeatRelease>('rides', 'seat.released', { rideId, seats: 0 });

        await expect(released).resolves.toBe(1);
        expect(probe.attempts.get(rideId)).toBe(2);
        probe.failFirstAttempt = false;
    });
});
