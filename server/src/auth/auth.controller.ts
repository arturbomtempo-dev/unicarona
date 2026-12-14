import {
    Body,
    Controller,
    Header,
    HttpCode,
    HttpStatus,
    Post,
    Req,
    Res,
    UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    ApiBody,
    ApiExtraModels,
    ApiNoContentResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
    getSchemaPath,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { clientIpOf } from '../common/client-ip.js';
import {
    ApiClientHeader,
    ApiTooManyAttempts,
    ApiValidationError,
} from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import type { Env } from '../config/env.schema.js';
import type { UserResponse } from '../users/dto/user-response.dto.js';
import {
    clearAuthCookies,
    readAccessToken,
    readRefreshToken,
    resolveClientType,
    setAuthCookies,
} from './auth-transport.js';
import { AuthService, type AuthResult } from './auth.service.js';
import { Public } from './decorators/public.decorator.js';
import {
    LoginBodyDoc,
    MobileAuthResponseDoc,
    RefreshTokenBodyDoc,
    WebAuthResponseDoc,
} from './dto/auth.docs.js';
import { loginSchema, type LoginDto } from './dto/login.dto.js';
import { refreshSchema, type RefreshDto } from './dto/refresh.dto.js';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard.js';

const ONE_MINUTE_MS = 60_000;

const AUTH_RESPONSE_SCHEMA = {
    oneOf: [
        { $ref: getSchemaPath(WebAuthResponseDoc) },
        { $ref: getSchemaPath(MobileAuthResponseDoc) },
    ],
};

const COOKIE_NOTE =
    'Web (without `X-Client`): tokens are set in the `HttpOnly` cookies `unicarona_access` (1 ' +
    'hour) and `unicarona_refresh` (30 days), both on path `/`, and the body only contains ' +
    '`user` and `accessTokenExpiresAt`. Mobile (`X-Client: mobile`): tokens are returned in the ' +
    'body.';

export interface WebAuthResponse {
    user: UserResponse;
    accessTokenExpiresAt: string;
}

export interface MobileAuthResponse extends WebAuthResponse {
    tokenType: 'Bearer';
    accessToken: string;
    refreshToken: string;
    refreshTokenExpiresAt: string;
}

@ApiTags('Authentication')
@ApiExtraModels(WebAuthResponseDoc, MobileAuthResponseDoc)
@Controller('auth')
@UseGuards(AuthThrottlerGuard)
export class AuthController {
    private readonly secureCookies: boolean;

    constructor(
        private readonly auth: AuthService,
        config: ConfigService<Env, true>
    ) {
        this.secureCookies = config.get('NODE_ENV', { infer: true }) === 'production';
    }

    @Public()
    @Post('login')
    @ApiOperation({
        summary: 'Sign in with email and password',
        description:
            'Creates a session and returns the access token (1 hour) and the refresh token (30 ' +
            `days). ${COOKIE_NOTE} Any credential failure responds with the same message, without ` +
            'revealing whether the email exists.',
    })
    @ApiClientHeader()
    @ApiBody({ type: LoginBodyDoc })
    @ApiOkResponse({ description: 'Login successful.', schema: AUTH_RESPONSE_SCHEMA })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'password', message: 'Informe a senha.' }],
    })
    @ApiUnauthorizedResponse({
        description:
            'Unknown email, wrong password or inactive account (always the same response).',
        type: ErrorResponseDoc,
        example: { statusCode: 401, error: 'Unauthorized', message: 'E-mail ou senha incorretos.' },
    })
    @ApiTooManyAttempts('5 per minute per email and IP')
    @HttpCode(HttpStatus.OK)
    @Header('Cache-Control', 'no-store')
    @Throttle({ default: { limit: 5, ttl: ONE_MINUTE_MS } })
    async login(
        @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response
    ): Promise<WebAuthResponse | MobileAuthResponse> {
        const clientType = resolveClientType(request);
        const result = await this.auth.login(dto, {
            clientType,
            userAgent: request.header('user-agent'),
            ipAddress: clientIpOf(request),
        });
        return this.respond(result, clientType === 'mobile', response);
    }

    @Public()
    @Post('refresh')
    @ApiOperation({
        summary: 'Refresh the session',
        description:
            'Exchanges the refresh token for new tokens. Call it when a protected route responds ' +
            '`401` and retry the request. The refresh token changes on every use: the previous ' +
            'one stops working, and if it is reused after 30 seconds the whole session is ended ' +
            `(possible theft). ${COOKIE_NOTE} A session created on web only refreshes as web, and ` +
            'a mobile one only as mobile.',
    })
    @ApiClientHeader()
    @ApiBody({ type: RefreshTokenBodyDoc, required: false })
    @ApiOkResponse({ description: 'Session refreshed.', schema: AUTH_RESPONSE_SCHEMA })
    @ApiUnauthorizedResponse({
        description:
            'Refresh token missing, invalid, expired, revoked or reused. Send the user to the ' +
            'login screen.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 401,
            error: 'Unauthorized',
            message: 'Sua sessão expirou. Faça login novamente.',
        },
    })
    @ApiTooManyAttempts('30 per minute per IP')
    @HttpCode(HttpStatus.OK)
    @Header('Cache-Control', 'no-store')
    @Throttle({ default: { limit: 30, ttl: ONE_MINUTE_MS } })
    async refresh(
        @Body(new ZodValidationPipe(refreshSchema)) dto: RefreshDto,
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response
    ): Promise<WebAuthResponse | MobileAuthResponse> {
        const clientType = resolveClientType(request);

        try {
            const result = await this.auth.refresh(
                readRefreshToken(request, clientType, dto.refreshToken),
                clientType
            );
            return this.respond(result, clientType === 'mobile', response);
        } catch (error) {
            if (clientType === 'web') {
                clearAuthCookies(response, this.secureCookies);
            }
            throw error;
        }
    }

    @Public()
    @Post('logout')
    @ApiOperation({
        summary: 'Sign out',
        description:
            'Ends the session on the server: its access token and refresh token stop working ' +
            'immediately and the browser cookies are cleared. The session is identified by the ' +
            'access token (Bearer or cookie) or, if it has already expired, by the refresh ' +
            'token. Other sessions of the account stay active. Responds `204` even when there is ' +
            'no session to end, so repeating the call is safe.',
    })
    @ApiClientHeader()
    @ApiBody({ type: RefreshTokenBodyDoc, required: false })
    @ApiNoContentResponse({ description: 'Session ended (or no session provided).' })
    @ApiTooManyAttempts('30 per minute per IP')
    @HttpCode(HttpStatus.NO_CONTENT)
    @Header('Cache-Control', 'no-store')
    @Throttle({ default: { limit: 30, ttl: ONE_MINUTE_MS } })
    async logout(
        @Body(new ZodValidationPipe(refreshSchema)) dto: RefreshDto,
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response
    ): Promise<void> {
        const clientType = resolveClientType(request);
        await this.auth.logout({
            accessToken: readAccessToken(request),
            refreshToken: readRefreshToken(request, clientType, dto.refreshToken),
        });
        clearAuthCookies(response, this.secureCookies);
    }

    private respond(
        { user, tokens }: AuthResult,
        isMobile: boolean,
        response: Response
    ): WebAuthResponse | MobileAuthResponse {
        const base: WebAuthResponse = {
            user,
            accessTokenExpiresAt: tokens.accessTokenExpiresAt.toISOString(),
        };

        if (!isMobile) {
            setAuthCookies(response, tokens, this.secureCookies);
            return base;
        }

        return {
            ...base,
            tokenType: 'Bearer',
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            refreshTokenExpiresAt: tokens.refreshTokenExpiresAt.toISOString(),
        };
    }
}
