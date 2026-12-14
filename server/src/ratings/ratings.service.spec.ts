import { NotFoundException } from '@nestjs/common';
import type { Ride } from '../rides/rides.table.js';
import { RatingAlreadyExistsError, type RatingsRepository } from './ratings.repository.js';
import { RatingsService, RIDE_NOT_FOUND_MESSAGE } from './ratings.service.js';

const DRIVER_ID = '7a0f4d2e-0b1c-4f5e-9a8b-1c2d3e4f5a6b';
const PASSENGER_ID = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
const RIDE_ID = '0b6d2f4e-1c1a-4d38-9f3e-4a1f0f6f7b21';

const passenger = {
    id: PASSENGER_ID,
    name: 'Camila Rocha',
    university: 'PUC Minas',
    avatarUrl: null,
};

function buildService(overrides: Partial<Record<keyof RatingsRepository, unknown>> = {}) {
    const repository = {
        findRide: vi.fn().mockResolvedValue({
            id: RIDE_ID,
            driverId: DRIVER_ID,
            status: 'completed',
        } as Ride),
        listApprovedPassengers: vi.fn().mockResolvedValue([passenger]),
        findDriver: vi.fn().mockResolvedValue({ ...passenger, id: DRIVER_ID, name: 'Bruno' }),
        listByRater: vi.fn().mockResolvedValue([]),
        insert: vi.fn(),
        ...overrides,
    };
    return new RatingsService(repository as unknown as RatingsRepository);
}

describe('RatingsService', () => {
    it('hides a ride whose driver account no longer exists', async () => {
        const service = buildService({ findDriver: vi.fn().mockResolvedValue(null) });

        await expect(service.list(PASSENGER_ID, RIDE_ID)).rejects.toThrow(
            new NotFoundException(RIDE_NOT_FOUND_MESSAGE)
        );
    });

    it('turns a repeated rating into a conflict', async () => {
        const service = buildService({
            insert: vi.fn().mockRejectedValue(new RatingAlreadyExistsError()),
        });

        await expect(
            service.create(PASSENGER_ID, RIDE_ID, { rateeId: DRIVER_ID, score: 5, comment: null })
        ).rejects.toMatchObject({ status: 409 });
    });

    it('lets any other failure while saving the rating reach the caller unchanged', async () => {
        const failure = new Error('connection lost');
        const service = buildService({ insert: vi.fn().mockRejectedValue(failure) });

        await expect(
            service.create(PASSENGER_ID, RIDE_ID, { rateeId: DRIVER_ID, score: 5, comment: null })
        ).rejects.toBe(failure);
    });
});
