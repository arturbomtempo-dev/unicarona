import { applyDecorators } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiCookieAuth,
    ApiHeader,
    ApiTooManyRequestsResponse,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDoc, ValidationErrorResponseDoc } from './error-responses.js';

export const BEARER_AUTH = 'bearer';
export const COOKIE_AUTH = 'cookie';

export function ApiAuthenticated() {
    return applyDecorators(
        ApiBearerAuth(BEARER_AUTH),
        ApiCookieAuth(COOKIE_AUTH),
        ApiUnauthorizedResponse({
            description:
                'No token, invalid or expired token, ended session or deactivated account. The ' +
                'client should call `POST /api/auth/refresh` once and retry the request.',
            type: ErrorResponseDoc,
            example: {
                statusCode: 401,
                error: 'Unauthorized',
                message: 'Faça login para continuar.',
            },
        })
    );
}

export function ApiValidationError(example: object) {
    return ApiBadRequestResponse({
        description:
            'Invalid data. `errors` lists every invalid field at once, with the message in ' +
            'Portuguese to display next to each field.',
        type: ValidationErrorResponseDoc,
        example,
    });
}

export function ApiTooManyAttempts(limit: string) {
    return ApiTooManyRequestsResponse({
        description: `Attempt limit reached (${limit}). Wait one minute.`,
        type: ErrorResponseDoc,
        example: {
            statusCode: 429,
            message: 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.',
        },
    });
}

export function ApiClientHeader() {
    return ApiHeader({
        name: 'X-Client',
        required: false,
        description:
            'Send `mobile` from the app: tokens are returned in the response body. Without the ' +
            'header the client is treated as web and the tokens are set in `HttpOnly` cookies, ' +
            'never in the body.',
        schema: { type: 'string', enum: ['mobile'] },
    });
}
