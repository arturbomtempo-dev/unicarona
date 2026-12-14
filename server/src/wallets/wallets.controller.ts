import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
    ApiBadGatewayResponse,
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiPreconditionFailedResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiServiceUnavailableResponse,
    ApiTags,
    ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ApiAuthenticated, ApiValidationError } from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import { createWalletSchema, type CreateWalletDto } from './dto/create-wallet.dto.js';
import type { WalletDetailsResponse, WalletResponse } from './dto/wallet-response.dto.js';
import {
    CreateWalletBodyDoc,
    WalletDetailsResponseDoc,
    WalletResponseDoc,
} from './dto/wallet.docs.js';
import {
    ASAAS_FAILURE_MESSAGE,
    ASAAS_UNAVAILABLE_MESSAGE,
    CPF_IN_USE_MESSAGE,
    NOT_A_DRIVER_MESSAGE,
    WALLET_ALREADY_EXISTS_MESSAGE,
    WALLET_CPF_REQUIRED_MESSAGE,
    WALLET_NOT_ACTIVE_MESSAGE,
    WALLET_NOT_FOUND_MESSAGE,
    WalletsService,
} from './wallets.service.js';

@ApiTags('Wallet')
@ApiAuthenticated()
@Controller('wallets/me')
export class WalletsController {
    constructor(private readonly walletsService: WalletsService) {}

    @Get()
    @ApiOperation({
        summary: "Get the driver's wallet",
        description:
            "Returns the logged-in user's wallet, with the onboarding progress. While onboarding " +
            'is in progress, `status` is `in_progress` and `secondsRemaining` says how much is ' +
            'left; the client should query again every few seconds until `status` becomes ' +
            '`active`. On real Asaas, the person receives an activation email, creates access ' +
            'and sends documents on the Asaas website; here that period is simulated. Responds ' +
            '404 if the wallet has not been created yet.',
    })
    @ApiOkResponse({ description: 'Wallet and onboarding progress.', type: WalletResponseDoc })
    @ApiNotFoundResponse({
        description: 'The person has not created the wallet yet.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: WALLET_NOT_FOUND_MESSAGE },
    })
    getMine(@CurrentUser() user: AuthenticatedUser): Promise<WalletResponse> {
        return this.walletsService.getByUser(user.userId);
    }

    @Get('details')
    @ApiOperation({
        summary: 'Get the wallet details',
        description:
            "Returns the active wallet's data for the details screen: holder, Asaas account " +
            '(branch and account), how much the platform has already transferred (received and ' +
            'to be released, in cents) and the address of the Asaas website, where the driver ' +
            'sees the current balance, the statement and makes withdrawals. The platform does ' +
            'not show the current balance or allow withdrawals: it only sees the transfers it ' +
            'sent itself. Only responds with the active wallet.',
    })
    @ApiOkResponse({
        description: 'Wallet details.',
        type: WalletDetailsResponseDoc,
    })
    @ApiNotFoundResponse({
        description: 'The person has not created the wallet yet.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: WALLET_NOT_FOUND_MESSAGE },
    })
    @ApiConflictResponse({
        description: 'The wallet onboarding is still in progress.',
        type: ErrorResponseDoc,
        example: { statusCode: 409, error: 'Conflict', message: WALLET_NOT_ACTIVE_MESSAGE },
    })
    @ApiBadGatewayResponse({
        description: 'Asaas did not respond.',
        type: ErrorResponseDoc,
        example: { statusCode: 502, error: 'Bad Gateway', message: ASAAS_FAILURE_MESSAGE },
    })
    @ApiServiceUnavailableResponse({
        description: 'The Asaas key is not configured on the server.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 503,
            error: 'Service Unavailable',
            message: ASAAS_UNAVAILABLE_MESSAGE,
        },
    })
    getDetails(@CurrentUser() user: AuthenticatedUser): Promise<WalletDetailsResponse> {
        return this.walletsService.getDetails(user.userId);
    }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({
        summary: "Create the driver's wallet",
        description:
            'Opens a subaccount on Asaas (sandbox) so the driver can receive the ride amounts. ' +
            "It uses the profile's name, email and phone and only asks for CPF, birth date and " +
            'address. Identity documents do not go through the API: the person sends them on the ' +
            'Asaas website, after activating access through the email Asaas sends. Only users in ' +
            'driver mode can create it, and each account has a single wallet.',
    })
    @ApiBody({ type: CreateWalletBodyDoc })
    @ApiCreatedResponse({
        description: 'Wallet created. Onboarding starts in progress.',
        type: WalletResponseDoc,
    })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [
            { field: 'postalCode', message: 'CEP inválido.' },
            { field: 'birthDate', message: 'Você precisa ter 18 anos ou mais.' },
        ],
    })
    @ApiForbiddenResponse({
        description: 'The account is not in driver mode.',
        type: ErrorResponseDoc,
        example: { statusCode: 403, error: 'Forbidden', message: NOT_A_DRIVER_MESSAGE },
    })
    @ApiPreconditionFailedResponse({
        description:
            'The account does not have a CPF in the profile yet (old accounts). The client ' +
            'should take the person to profile editing.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 412,
            error: 'Precondition Failed',
            message: WALLET_CPF_REQUIRED_MESSAGE,
        },
    })
    @ApiConflictResponse({
        description: 'The account already has a wallet.',
        type: ErrorResponseDoc,
        example: { statusCode: 409, error: 'Conflict', message: WALLET_ALREADY_EXISTS_MESSAGE },
    })
    @ApiUnprocessableEntityResponse({
        description:
            'Asaas already has a wallet with this CPF (for example, from an account deleted ' +
            'here). The client should tell the person to contact Asaas support.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 422,
            error: 'Unprocessable Entity',
            message: CPF_IN_USE_MESSAGE,
        },
    })
    @ApiBadGatewayResponse({
        description: 'Asaas did not respond or refused the API call.',
        type: ErrorResponseDoc,
        example: { statusCode: 502, error: 'Bad Gateway', message: ASAAS_FAILURE_MESSAGE },
    })
    @ApiServiceUnavailableResponse({
        description: 'The Asaas key is not configured on the server.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 503,
            error: 'Service Unavailable',
            message: ASAAS_UNAVAILABLE_MESSAGE,
        },
    })
    create(
        @CurrentUser() user: AuthenticatedUser,
        @Body(new ZodValidationPipe(createWalletSchema)) dto: CreateWalletDto
    ): Promise<WalletResponse> {
        return this.walletsService.create(user.userId, dto);
    }
}
