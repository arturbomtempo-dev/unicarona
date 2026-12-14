import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Env } from '../config/env.schema.js';
import { readAccessTokenCookie } from './auth-transport.js';
import type { AuthenticatedUser } from './decorators/current-user.decorator.js';
import { SessionsRepository } from './sessions.repository.js';
import { JWT_ALGORITHM, JWT_AUDIENCE, JWT_ISSUER, type AccessTokenPayload } from './tokens.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
    constructor(
        config: ConfigService<Env, true>,
        private readonly sessions: SessionsRepository
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromExtractors([
                ExtractJwt.fromAuthHeaderAsBearerToken(),
                readAccessTokenCookie,
            ]),
            secretOrKey: config.get('JWT_SECRET', { infer: true }),
            algorithms: [JWT_ALGORITHM],
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE,
            ignoreExpiration: false,
        });
    }

    async validate(payload: Partial<AccessTokenPayload>): Promise<AuthenticatedUser> {
        if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') {
            throw new UnauthorizedException();
        }

        const active = await this.sessions.findActiveWithUser(payload.sid);

        if (!active || active.user.id !== payload.sub || active.user.status !== 'active') {
            throw new UnauthorizedException();
        }

        return { userId: active.user.id, sessionId: active.session.id };
    }
}
