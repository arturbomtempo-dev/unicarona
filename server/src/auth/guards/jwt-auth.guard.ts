import { Injectable, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

export const UNAUTHENTICATED_MESSAGE = 'Faça login para continuar.';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
    constructor(private readonly reflector: Reflector) {
        super();
    }

    canActivate(context: ExecutionContext) {
        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);

        return isPublic ? true : super.canActivate(context);
    }

    handleRequest<TUser>(error: unknown, user: TUser | false): TUser {
        if (error || !user) {
            throw new UnauthorizedException(UNAUTHENTICATED_MESSAGE);
        }
        return user;
    }
}
