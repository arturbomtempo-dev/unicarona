import { Logger } from '@nestjs/common';

export interface ScheduledCycle {
    start(): void;
    stop(): void;
    tick(): Promise<void>;
}

export interface ScheduledCycleContract {
    pollMs: number;
    failureMessage: string;
    create: (work: () => Promise<unknown>) => ScheduledCycle;
}

export function describeScheduledCycle({
    pollMs,
    failureMessage,
    create,
}: ScheduledCycleContract): void {
    let errorLog: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        vi.useFakeTimers();
        errorLog = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    it('does not poll while the tests run, so each test drives the cycle itself', async () => {
        const work = vi.fn().mockResolvedValue(undefined);
        const cycle = create(work);

        cycle.start();
        await vi.advanceTimersByTimeAsync(pollMs * 3);

        expect(work).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
        expect(() => cycle.stop()).not.toThrow();
    });

    it(`runs a cycle as soon as the app starts and then every ${pollMs / 1000} seconds`, async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const work = vi.fn().mockResolvedValue(undefined);
        const cycle = create(work);

        cycle.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(work).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(pollMs - 1);
        expect(work).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1);
        expect(work).toHaveBeenCalledTimes(2);

        await vi.advanceTimersByTimeAsync(pollMs * 2);
        expect(work).toHaveBeenCalledTimes(4);
        cycle.stop();
    });

    it('does not keep the process alive just because of the timer', () => {
        vi.stubEnv('NODE_ENV', 'production');
        const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
        const cycle = create(vi.fn().mockResolvedValue(undefined));

        cycle.start();

        const timer = setIntervalSpy.mock.results[0].value as ReturnType<typeof setInterval>;
        expect(timer.hasRef()).toBe(false);
        cycle.stop();
    });

    it('skips the cycles that come while the previous one is still running', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        let finishFirstCycle: () => void = () => undefined;
        const work = vi
            .fn()
            .mockImplementationOnce(
                () => new Promise<void>((resolve) => (finishFirstCycle = resolve))
            )
            .mockResolvedValue(undefined);
        const cycle = create(work);

        cycle.start();
        await vi.advanceTimersByTimeAsync(pollMs * 3);
        expect(work).toHaveBeenCalledTimes(1);

        finishFirstCycle();
        await vi.advanceTimersByTimeAsync(pollMs);
        expect(work).toHaveBeenCalledTimes(2);
        cycle.stop();
    });

    it('logs a failed cycle without its details and keeps polling', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const work = vi
            .fn()
            .mockRejectedValueOnce(new Error('connection to postgres://user:secret@host refused'))
            .mockResolvedValue(undefined);
        const cycle = create(work);

        cycle.start();
        await vi.advanceTimersByTimeAsync(0);
        expect(errorLog).toHaveBeenCalledTimes(1);
        expect(errorLog).toHaveBeenCalledWith(failureMessage);

        await vi.advanceTimersByTimeAsync(pollMs);
        expect(work).toHaveBeenCalledTimes(2);
        expect(errorLog).toHaveBeenCalledTimes(1);
        cycle.stop();
    });

    it('never rejects when a cycle is run by hand, and logs nothing when it succeeds', async () => {
        const work = vi
            .fn()
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error('broker unavailable'));
        const cycle = create(work);

        await expect(cycle.tick()).resolves.toBeUndefined();
        expect(errorLog).not.toHaveBeenCalled();

        await expect(cycle.tick()).resolves.toBeUndefined();
        expect(errorLog).toHaveBeenCalledWith(failureMessage);
    });

    it('stops polling when the app shuts down', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const work = vi.fn().mockResolvedValue(undefined);
        const cycle = create(work);

        cycle.start();
        await vi.advanceTimersByTimeAsync(0);
        cycle.stop();
        await vi.advanceTimersByTimeAsync(pollMs * 5);

        expect(work).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });
}
