import { describeOnboarding } from './wallet-onboarding.js';

const DURATION = 40;
const createdAt = new Date('2026-10-04T12:00:00Z');
const after = (seconds: number) => new Date(createdAt.getTime() + seconds * 1000);

const statesAt = (seconds: number) =>
    describeOnboarding(createdAt, after(seconds), DURATION).steps.map((step) => step.state);

describe('describeOnboarding', () => {
    it('starts with the data already sent and the activation e-mail going out', () => {
        expect(statesAt(0)).toEqual(['done', 'in_progress', 'pending', 'pending', 'pending']);
    });

    it('moves through the steps in order as time passes', () => {
        expect(statesAt(8)).toEqual(['done', 'done', 'in_progress', 'pending', 'pending']);
        expect(statesAt(20)).toEqual(['done', 'done', 'done', 'in_progress', 'pending']);
        expect(statesAt(36)).toEqual(['done', 'done', 'done', 'done', 'in_progress']);
    });

    it('is active with every step done once the duration has passed', () => {
        const result = describeOnboarding(createdAt, after(40), DURATION);

        expect(result.status).toBe('active');
        expect(result.steps.every((step) => step.state === 'done')).toBe(true);
        expect(result.secondsRemaining).toBeNull();
    });

    it('stays in progress and counts down the seconds before the end', () => {
        const result = describeOnboarding(createdAt, after(15), DURATION);

        expect(result.status).toBe('in_progress');
        expect(result.secondsRemaining).toBe(25);
    });

    it('treats a clock slightly behind the creation time as the start', () => {
        const result = describeOnboarding(createdAt, after(-3), DURATION);

        expect(result.status).toBe('in_progress');
        expect(result.secondsRemaining).toBe(40);
    });
});
