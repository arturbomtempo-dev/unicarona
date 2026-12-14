import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerException, ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { clientIpOf } from '../../common/client-ip.js';

export const TOO_MANY_ATTEMPTS_MESSAGE =
    'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.';

@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
    protected async getTracker(request: Record<string, any>): Promise<string> {
        const { body, user } = request as Request & { user?: { userId?: string } };
        const ip = clientIpOf(request as Request);

        if (user?.userId) {
            return `user:${user.userId}`;
        }

        const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
        return email ? `${ip}|${email}` : (ip ?? 'unknown');
    }

    protected async throwThrottlingException(_context: ExecutionContext): Promise<void> {
        throw new ThrottlerException(TOO_MANY_ATTEMPTS_MESSAGE);
    }
}
