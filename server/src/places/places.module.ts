import { Module } from '@nestjs/common';
import { LocationIqPlacesGateway } from './locationiq-places-gateway.js';
import { PlacesGateway } from './places-gateway.js';
import { PlacesController } from './places.controller.js';
import { PlacesService } from './places.service.js';

@Module({
    controllers: [PlacesController],
    providers: [PlacesService, { provide: PlacesGateway, useClass: LocationIqPlacesGateway }],
})
export class PlacesModule {}
