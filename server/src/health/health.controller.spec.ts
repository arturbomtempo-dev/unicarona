import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

describe('HealthController', () => {
    let controller: HealthController;

    const healthServiceMock = {
        check: vi.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [HealthController],
            providers: [{ provide: HealthService, useValue: healthServiceMock }],
        }).compile();

        controller = module.get<HealthController>(HealthController);
    });

    it('delegates the check to HealthService', async () => {
        const expected = {
            status: 'ok' as const,
            database: 'up' as const,
            uptime: 1,
            timestamp: new Date().toISOString(),
        };
        healthServiceMock.check.mockResolvedValue(expected);

        await expect(controller.check()).resolves.toEqual(expected);
        expect(healthServiceMock.check).toHaveBeenCalledOnce();
    });
});
