import {
    applyDecorators,
    ForbiddenException,
    Injectable,
    UseGuards,
    type CanActivate,
    type ExecutionContext,
} from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import { WalletsService } from './wallets.service.js';

export const ACTIVE_WALLET_REQUIRED_MESSAGE =
    'Conclua a criação da sua carteira para publicar caronas.';

@Injectable()
export class ActiveWalletGuard implements CanActivate {
    constructor(private readonly walletsService: WalletsService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const { user } = context.switchToHttp().getRequest<Request & { user: AuthenticatedUser }>();

        if (!(await this.walletsService.hasActiveWallet(user.userId))) {
            throw new ForbiddenException(ACTIVE_WALLET_REQUIRED_MESSAGE);
        }
        return true;
    }
}

export function RequireActiveWallet() {
    return applyDecorators(
        UseGuards(ActiveWalletGuard),
        ApiForbiddenResponse({
            description:
                'The driver has not created the wallet yet or its onboarding has not finished.',
            type: ErrorResponseDoc,
            example: {
                statusCode: 403,
                error: 'Forbidden',
                message: ACTIVE_WALLET_REQUIRED_MESSAGE,
            },
        })
    );
}
