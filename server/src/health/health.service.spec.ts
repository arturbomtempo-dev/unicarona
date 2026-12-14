import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DRIZZLE } from '../database/database.module.js';
import { HealthService } from './health.service.js';

describe('HealthService', () => {
    async function buildService(execute: () => Promise<unknown>) {
        const module: TestingModule = await Test.createTestingModule({
            providers: [HealthService, { provide: DRIZZLE, useValue: { execute } }],
        }).compile();

        return module.get<HealthService>(HealthService);
    }

    it('returns ok when the database is reachable', async () => {
        const service = await buildService(() => Promise.resolve([{ '?column?': 1 }]));

        const result = await service.check();

        expect(result.status).toBe('ok');
        expect(result.database).toBe('up');
    });

    it('returns the timestamp in ISO 8601 format', async () => {
        const service = await buildService(() => Promise.resolve([]));

        const { timestamp } = await service.check();

        expect(new Date(timestamp).toISOString()).toBe(timestamp);
    });

    it('throws 503 when the database query fails', async () => {
        const service = await buildService(() => Promise.reject(new Error('connection refused')));

        await expect(service.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
});
