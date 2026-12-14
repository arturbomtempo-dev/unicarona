import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export interface AuthenticatedUser {
    userId: string;
    sessionId: string;
}

export const CurrentUser = createParamDecorator(
    (_data: unknown, context: ExecutionContext): AuthenticatedUser =>
        context.switchToHttp().getRequest<Request>().user as AuthenticatedUser
);
