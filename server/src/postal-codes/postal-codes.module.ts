import { Module } from '@nestjs/common';
import { PostalCodeGateway } from './postal-code-gateway.js';
import { PostalCodesController } from './postal-codes.controller.js';
import { ViaCepPostalCodeGateway } from './viacep-postal-code-gateway.js';

@Module({
    controllers: [PostalCodesController],
    providers: [{ provide: PostalCodeGateway, useClass: ViaCepPostalCodeGateway }],
})
export class PostalCodesModule {}
