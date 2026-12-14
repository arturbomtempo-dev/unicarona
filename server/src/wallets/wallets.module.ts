import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AsaasGateway } from './asaas/asaas-gateway.js';
import { HttpAsaasGateway } from './asaas/http-asaas-gateway.js';
import { WalletsController } from './wallets.controller.js';
import { WalletsRepository } from './wallets.repository.js';
import { WalletsService } from './wallets.service.js';

@Module({
    imports: [UsersModule],
    controllers: [WalletsController],
    providers: [
        WalletsService,
        WalletsRepository,
        { provide: AsaasGateway, useClass: HttpAsaasGateway },
    ],
    exports: [WalletsService, WalletsRepository, AsaasGateway],
})
export class WalletsModule {}
