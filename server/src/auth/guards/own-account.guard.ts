import {
    ForbiddenException,
    Injectable,
    type CanActivate,
    type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { validationError } from '../../common/validation/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../decorators/current-user.decorator.js';

export const NOT_OWNER_MESSAGE = 'Você só pode alterar ou excluir a sua própria conta.';
export const INVALID_USER_ID_MESSAGE = 'Identificador de usuário inválido.';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class OwnAccountGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<Request>();
        const id = request.params.id;
        const user = request.user as AuthenticatedUser | undefined;

        if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
            throw validationError([{ field: 'id', message: INVALID_USER_ID_MESSAGE }]);
        }

        if (!user || user.userId !== id.toLowerCase()) {
            throw new ForbiddenException(NOT_OWNER_MESSAGE);
        }

        return true;
    }
}
