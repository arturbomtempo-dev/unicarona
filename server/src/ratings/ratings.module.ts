import { Module } from '@nestjs/common';
import { PendingRatingsController, RatingsController } from './ratings.controller.js';
import { RatingsRepository } from './ratings.repository.js';
import { RatingsService } from './ratings.service.js';

@Module({
    controllers: [RatingsController, PendingRatingsController],
    providers: [RatingsService, RatingsRepository],
})
export class RatingsModule {}
