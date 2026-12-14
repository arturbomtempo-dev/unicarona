import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import type { Env } from '../config/env.schema.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { JwtStrategy } from './jwt.strategy.js';
import { SessionsModule } from './sessions.module.js';
import { ACCESS_TOKEN_TTL_SECONDS, JWT_ALGORITHM, JWT_AUDIENCE, JWT_ISSUER } from './tokens.js';

@Module({
    imports: [
        UsersModule,
        PassportModule,
        SessionsModule,
        JwtModule.registerAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService<Env, true>) => ({
                secret: config.get('JWT_SECRET', { infer: true }),
                signOptions: {
                    algorithm: JWT_ALGORITHM,
                    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
                    issuer: JWT_ISSUER,
                    audience: JWT_AUDIENCE,
                },
                verifyOptions: {
                    algorithms: [JWT_ALGORITHM],
                    issuer: JWT_ISSUER,
                    audience: JWT_AUDIENCE,
                },
            }),
        }),
    ],
    controllers: [AuthController],
    providers: [AuthService, JwtStrategy, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AuthModule {}
