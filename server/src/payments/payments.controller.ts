import {
    Body,
    Controller,
    Get,
    Headers,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    ApiBody,
    ApiHeader,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { timingSafeEqual } from 'node:crypto';
import { Public } from '../auth/decorators/public.decorator.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ApiAuthenticated } from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import { ZodValidationPipe } from '../common/validation/zod-validation.pipe.js';
import type { Env } from '../config/env.schema.js';
import { rideRequestParamsSchema } from '../ride-requests/dto/ride-request.dto.js';
import {
    AsaasAuthorizationBodyDoc,
    AsaasAuthorizationResponseDoc,
    AsaasWebhookBodyDoc,
    PaymentResponseDoc,
} from './dto/payment.docs.js';
import {
    asaasAuthorizationSchema,
    asaasWebhookSchema,
    type AsaasAuthorizationDto,
    type AsaasAuthorizationResponse,
    type AsaasWebhookDto,
} from './dto/payment.dto.js';
import type { PaymentResponse } from './dto/payment-response.dto.js';
import { PAYMENT_NOT_FOUND_MESSAGE, PaymentsService } from './payments.service.js';

export const INVALID_WEBHOOK_TOKEN_MESSAGE = 'Token do webhook inválido.';

function sameToken(received: string | undefined, expected: string | undefined): boolean {
    if (!received || !expected) return false;
    const a = Buffer.from(received);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
}

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
    constructor(
        private readonly paymentsService: PaymentsService,
        private readonly config: ConfigService<Env, true>
    ) {}

    @Get('ride-requests/:id')
    @ApiAuthenticated()
    @ApiOperation({
        summary: 'Get the PIX payment of a request',
        description:
            "Returns the PIX charge of the logged-in passenger's approved request, with the QR " +
            'code and the copy-and-paste code while it is pending. The charge is valid for 15 ' +
            'minutes: after that the seat is released and the driver is notified. Each query ' +
            'checks the payment on Asaas, so the confirmation shows up even if the webhook is ' +
            'late.',
    })
    @ApiParam({
        name: 'id',
        description: 'Request identifier.',
        format: 'uuid',
        example: '7c2f0a1b-3d4e-5f60-8a9b-0c1d2e3f4a5b',
    })
    @ApiOkResponse({ description: 'Charge of the request.', type: PaymentResponseDoc })
    @ApiNotFoundResponse({
        description: 'The request has no charge or does not belong to the logged-in user.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: PAYMENT_NOT_FOUND_MESSAGE },
    })
    get(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideRequestParamsSchema)) params: { id: string }
    ): Promise<PaymentResponse> {
        return this.paymentsService.getForPassenger(params.id, user.userId);
    }

    @Public()
    @Post('webhooks/asaas')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiHeader({
        name: 'asaas-access-token',
        required: true,
        description: 'Token configured in the Asaas webhook (`ASAAS_WEBHOOK_TOKEN`).',
    })
    @ApiOperation({
        summary: 'Receive payment notifications from Asaas',
        description:
            'Route called by Asaas, not by the app. A received or confirmed payment secures the ' +
            "seat, transfers the driver's share through the split and notifies the driver. If " +
            'the payment arrives after expiration or cancellation, a refund is scheduled. A ' +
            'completed refund marks the charge as refunded. Other events are ignored.',
    })
    @ApiBody({ type: AsaasWebhookBodyDoc })
    @ApiNoContentResponse({ description: 'Event processed or ignored.' })
    @ApiUnauthorizedResponse({
        description: 'The header token does not match the configured one.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 401,
            error: 'Unauthorized',
            message: INVALID_WEBHOOK_TOKEN_MESSAGE,
        },
    })
    async receiveAsaasWebhook(
        @Headers('asaas-access-token') token: string | undefined,
        @Body(new ZodValidationPipe(asaasWebhookSchema)) body: AsaasWebhookDto
    ): Promise<void> {
        if (!sameToken(token, this.config.get('ASAAS_WEBHOOK_TOKEN', { infer: true }))) {
            throw new UnauthorizedException(INVALID_WEBHOOK_TOKEN_MESSAGE);
        }
        if (body.payment) {
            await this.paymentsService.handleWebhookEvent(body.event, body.payment.id);
        }
    }

    @Public()
    @Post('webhooks/asaas/authorizations')
    @HttpCode(HttpStatus.OK)
    @ApiHeader({
        name: 'asaas-access-token',
        required: true,
        description: 'Token configured in the Asaas security mechanism (`ASAAS_WEBHOOK_TOKEN`).',
    })
    @ApiOperation({
        summary: 'Authorize critical Asaas operations',
        description:
            'Route called by Asaas, not by the app, in the withdrawal validation mechanism. It ' +
            'automatically approves the PIX refund that the platform itself requested (same ' +
            'amount as a refund requested within the last hour) and refuses any other operation. ' +
            'Without this route configured, every refund waits for manual authorization in the ' +
            'Asaas dashboard.',
    })
    @ApiBody({ type: AsaasAuthorizationBodyDoc })
    @ApiOkResponse({
        description: 'Approval or refusal of the operation.',
        type: AsaasAuthorizationResponseDoc,
    })
    @ApiUnauthorizedResponse({
        description: 'The header token does not match the configured one.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 401,
            error: 'Unauthorized',
            message: INVALID_WEBHOOK_TOKEN_MESSAGE,
        },
    })
    async authorizeAsaasAction(
        @Headers('asaas-access-token') token: string | undefined,
        @Body(new ZodValidationPipe(asaasAuthorizationSchema)) body: AsaasAuthorizationDto
    ): Promise<AsaasAuthorizationResponse> {
        if (!sameToken(token, this.config.get('ASAAS_WEBHOOK_TOKEN', { infer: true }))) {
            throw new UnauthorizedException(INVALID_WEBHOOK_TOKEN_MESSAGE);
        }
        return this.paymentsService.authorizeCriticalAction(body.type, body.pixRefund?.value);
    }
}
