import { Injectable, Logger, UnauthorizedException, type OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { toUserResponse, type UserResponse } from '../users/dto/user-response.dto.js';
import { PasswordHasher } from '../users/password-hasher.js';
import { UsersRepository } from '../users/users.repository.js';
import type { User } from '../users/users.table.js';
import type { IssuedTokens } from './auth-transport.js';
import type { LoginDto } from './dto/login.dto.js';
import { SessionsRepository } from './sessions.repository.js';
import type { ClientType, Session } from './sessions.table.js';
import {
    ACCESS_TOKEN_TTL_SECONDS,
    REFRESH_REUSE_GRACE_MS,
    REFRESH_TOKEN_TTL_MS,
    createRefreshSecret,
    formatRefreshToken,
    hashRefreshSecret,
    hashesMatch,
    parseRefreshToken,
    type AccessTokenPayload,
} from './tokens.js';

export const INVALID_CREDENTIALS_MESSAGE = 'E-mail ou senha incorretos.';
export const SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Faça login novamente.';

export interface ClientContext {
    clientType: ClientType;
    userAgent?: string;
    ipAddress?: string;
}

export interface LogoutCredentials {
    accessToken?: string;
    refreshToken?: string;
}

export interface AuthResult {
    user: UserResponse;
    tokens: IssuedTokens;
}

@Injectable()
export class AuthService implements OnModuleInit {
    private readonly logger = new Logger(AuthService.name);
    private timingSafeDummyHash = '';

    constructor(
        private readonly users: UsersRepository,
        private readonly sessions: SessionsRepository,
        private readonly passwordHasher: PasswordHasher,
        private readonly jwt: JwtService
    ) {}

    async onModuleInit(): Promise<void> {
        this.timingSafeDummyHash = await this.passwordHasher.hash(randomUUID());
    }

    async login(dto: LoginDto, context: ClientContext): Promise<AuthResult> {
        const user = await this.users.findByEmail(dto.email);
        const passwordMatches = await this.passwordHasher.verify(
            dto.password,
            user?.passwordHash ?? this.timingSafeDummyHash
        );

        if (!user || !passwordMatches || user.status !== 'active') {
            throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
        }

        const secret = createRefreshSecret();
        const session = await this.sessions.create({
            id: randomUUID(),
            userId: user.id,
            clientType: context.clientType,
            refreshTokenHash: hashRefreshSecret(secret),
            userAgent: context.userAgent?.slice(0, 255),
            ipAddress: context.ipAddress?.slice(0, 45),
            expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        });

        this.logger.log(`User ${user.id} signed in (session ${session.id}, ${session.clientType})`);
        return {
            user: toUserResponse(user),
            tokens: await this.issueTokens(user, session, secret),
        };
    }

    async refresh(refreshToken: string | undefined, clientType: ClientType): Promise<AuthResult> {
        const parsed = parseRefreshToken(refreshToken);
        const session = parsed ? await this.sessions.findById(parsed.sessionId) : undefined;

        if (!parsed || !session || !this.isUsable(session, clientType)) {
            throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE);
        }

        const presentedHash = hashRefreshSecret(parsed.secret);

        if (!hashesMatch(session.refreshTokenHash, presentedHash)) {
            await this.handleStaleToken(session, presentedHash);
            throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE);
        }

        const user = await this.users.findById(session.userId);

        if (!user || user.status !== 'active') {
            await this.sessions.revoke(session.id);
            throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE);
        }

        const secret = createRefreshSecret();
        const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
        const rotated = await this.sessions.rotate({
            id: session.id,
            currentHash: presentedHash,
            nextHash: hashRefreshSecret(secret),
            expiresAt,
        });

        if (!rotated) {
            throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE);
        }

        return {
            user: toUserResponse(user),
            tokens: await this.issueTokens(user, { ...session, expiresAt }, secret),
        };
    }

    async logout({ accessToken, refreshToken }: LogoutCredentials): Promise<void> {
        const sessionId =
            (await this.sessionFromAccessToken(accessToken)) ??
            (await this.sessionFromRefreshToken(refreshToken));

        if (sessionId) {
            await this.sessions.revoke(sessionId);
            this.logger.log(`Session ${sessionId} signed out`);
        }
    }

    private async sessionFromAccessToken(token: string | undefined): Promise<string | undefined> {
        if (!token) {
            return undefined;
        }

        try {
            const { sub, sid } = await this.jwt.verifyAsync<AccessTokenPayload>(token);
            const session = await this.sessions.findById(sid);
            return session?.userId === sub ? session.id : undefined;
        } catch {
            return undefined;
        }
    }

    private async sessionFromRefreshToken(token: string | undefined): Promise<string | undefined> {
        const parsed = parseRefreshToken(token);
        const session = parsed ? await this.sessions.findById(parsed.sessionId) : undefined;

        return parsed &&
            session &&
            hashesMatch(session.refreshTokenHash, hashRefreshSecret(parsed.secret))
            ? session.id
            : undefined;
    }

    private isUsable(session: Session, clientType: ClientType): boolean {
        return (
            session.revokedAt === null &&
            session.expiresAt.getTime() > Date.now() &&
            session.clientType === clientType
        );
    }

    private async handleStaleToken(session: Session, presentedHash: string): Promise<void> {
        if (!hashesMatch(session.previousRefreshTokenHash, presentedHash)) {
            return;
        }

        const rotatedMsAgo = Date.now() - (session.rotatedAt?.getTime() ?? 0);

        if (rotatedMsAgo > REFRESH_REUSE_GRACE_MS) {
            await this.sessions.revoke(session.id);
            this.logger.warn(
                `Refresh token reuse detected on session ${session.id}; session revoked`
            );
        }
    }

    private async issueTokens(user: User, session: Session, secret: string): Promise<IssuedTokens> {
        const payload: AccessTokenPayload = { sub: user.id, sid: session.id };
        const accessToken = await this.jwt.signAsync(payload);

        return {
            accessToken,
            accessTokenExpiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000),
            refreshToken: formatRefreshToken(session.id, secret),
            refreshTokenExpiresAt: session.expiresAt,
        };
    }
}
