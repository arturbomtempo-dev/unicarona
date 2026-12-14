import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Patch,
    Post,
    Query,
    UseGuards,
} from '@nestjs/common';
import {
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiQuery,
    ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ApiAuthenticated, ApiValidationError } from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import {
    ACTIVE_WALLET_REQUIRED_MESSAGE,
    ActiveWalletGuard,
} from '../wallets/active-wallet.guard.js';
import { MAX_HISTORY_RESULTS, type RideHistoryEntry } from './dto/ride-history-response.dto.js';
import { RideHistoryEntryDoc } from './dto/ride-history.docs.js';
import type { RideResponse } from './dto/ride-response.dto.js';
import type { RideSearchResult } from './dto/ride-search-response.dto.js';
import { RideSearchResultDoc, SearchRidesQueryDoc } from './dto/ride-search.docs.js';
import {
    MAX_SEARCH_RESULTS,
    RIDE_TIME_ZONE,
    SEARCH_RADIUS_METERS,
    searchRidesQuerySchema,
    type SearchRidesQuery,
} from './dto/ride-search.dto.js';
import {
    CreateRideBodyDoc,
    RidePriceDoc,
    RideResponseDoc,
    UpdateRideBodyDoc,
} from './dto/ride.docs.js';
import {
    createRideSchema,
    MIN_DEPARTURE_LEAD_MINUTES,
    rideParamsSchema,
    updateRideSchema,
    type CreateRideDto,
    type UpdateRideDto,
} from './dto/ride.dto.js';
import { ridePrice, type RidePrice } from './ride-pricing.js';
import {
    DRIVER_MODE_REQUIRED_MESSAGE,
    RIDE_ALREADY_CANCELLED_MESSAGE,
    RIDE_NOT_EDITABLE_MESSAGE,
    RIDE_NOT_FOUND_MESSAGE,
    RIDE_NOT_IN_PROGRESS_MESSAGE,
    RIDE_NOT_STARTABLE_MESSAGE,
    RIDE_SEATS_BELOW_APPROVED_MESSAGE,
    RIDE_START_EXPIRED_MESSAGE,
    RidesService,
    USER_NOT_FOUND_MESSAGE,
} from './rides.service.js';
import { START_TOLERANCE_MINUTES } from './start-deadline.js';

const RIDE_ID_PARAM = {
    name: 'id',
    description: 'Ride identifier. It must be a ride of the logged-in user.',
    format: 'uuid',
    example: '0b6d2f4e-1c1a-4d38-9f3e-4a1f0f6f7b21',
};

const RIDE_NOT_FOUND = {
    description: 'The ride does not exist or belongs to another driver.',
    type: ErrorResponseDoc,
    example: { statusCode: 404, error: 'Not Found', message: RIDE_NOT_FOUND_MESSAGE },
};

const RIDE_CONFLICT = {
    description:
        'The ride was already cancelled, or has already started or finished. Only rides awaiting ' +
        'start can be changed.',
    type: ErrorResponseDoc,
    examples: {
        cancelled: {
            summary: 'Ride cancelled',
            value: { statusCode: 409, error: 'Conflict', message: RIDE_ALREADY_CANCELLED_MESSAGE },
        },
        started: {
            summary: 'Ride started or completed',
            value: { statusCode: 409, error: 'Conflict', message: RIDE_NOT_EDITABLE_MESSAGE },
        },
        seats: {
            summary: 'Seats below approvals',
            value: {
                statusCode: 409,
                error: 'Conflict',
                message: RIDE_SEATS_BELOW_APPROVED_MESSAGE,
            },
        },
    },
};

const INVALID_RIDE_ID = {
    statusCode: 400,
    error: 'Bad Request',
    message: VALIDATION_ERROR_MESSAGE,
    errors: [{ field: 'id', message: 'Identificador de carona inválido.' }],
};

@ApiTags('Rides')
@ApiAuthenticated()
@Controller('rides')
export class RidesController {
    constructor(private readonly ridesService: RidesService) {}

    @Get('pricing')
    @ApiOperation({
        summary: 'Get the ride price',
        description:
            'Returns the fixed ride price, the same for all rides and based on the average bus ' +
            'fare in Belo Horizonte, the transaction fee and the total the passenger pays. The ' +
            'driver does not choose the price. Use it to show the amount before publishing.',
    })
    @ApiOkResponse({ description: 'Current price.', type: RidePriceDoc })
    pricing(): RidePrice {
        return ridePrice();
    }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({
        summary: 'Publish a ride',
        description:
            'Publishes a ride listing for the logged-in user. Requires an active payout wallet ' +
            'and driver mode turned on in the profile (`offersRides`). Origin and destination ' +
            'come from the address suggestions, with coordinates, and are stored as geographic ' +
            'points for proximity search. The price is fixed: the response carries the stored ' +
            'amount and the passenger total.',
    })
    @ApiBody({ type: CreateRideBodyDoc })
    @ApiCreatedResponse({ description: 'Ride published.', type: RideResponseDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [
            {
                field: 'origin.latitude',
                message: 'Escolha o endereço de origem entre as sugestões.',
            },
            {
                field: 'departureAt',
                message: 'A partida precisa ser daqui a pelo menos 30 minutos.',
            },
            { field: 'vehiclePlate', message: 'Placa inválida. Use o formato ABC1D23 ou ABC1234.' },
        ],
    })
    @ApiForbiddenResponse({
        description:
            'The driver does not have an active wallet yet (no wallet or onboarding in ' +
            'progress), or the user is in passenger mode.',
        type: ErrorResponseDoc,
        examples: {
            wallet: {
                summary: 'Wallet not active',
                value: {
                    statusCode: 403,
                    error: 'Forbidden',
                    message: ACTIVE_WALLET_REQUIRED_MESSAGE,
                },
            },
            passengerMode: {
                summary: 'Passenger mode',
                value: {
                    statusCode: 403,
                    error: 'Forbidden',
                    message: DRIVER_MODE_REQUIRED_MESSAGE,
                },
            },
        },
    })
    @ApiNotFoundResponse({
        description: 'The account was deleted while the token was still valid.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: USER_NOT_FOUND_MESSAGE },
    })
    @UseGuards(ActiveWalletGuard)
    create(
        @CurrentUser() user: AuthenticatedUser,
        @Body(new ZodValidationPipe(createRideSchema)) dto: CreateRideDto
    ): Promise<RideResponse> {
        return this.ridesService.create(user.userId, dto);
    }

    @Get('mine')
    @ApiOperation({
        summary: 'List my published rides',
        description:
            "Lists the logged-in user's rides that are awaiting start or in progress, from the " +
            'nearest departure to the furthest. Cancelled and completed rides do not appear.',
    })
    @ApiOkResponse({ description: "Driver's active rides.", type: [RideResponseDoc] })
    listMine(@CurrentUser() user: AuthenticatedUser): Promise<RideResponse[]> {
        return this.ridesService.listMine(user.userId);
    }

    @Get('search')
    @ApiOperation({
        summary: 'Search rides',
        description:
            'Searches rides awaiting start on the chosen day whose origin and destination are ' +
            `each within ${SEARCH_RADIUS_METERS / 1000} km of the searched points. Send the ` +
            'coordinates of the chosen address suggestions. The day follows Brasília time ' +
            `(${RIDE_TIME_ZONE}). Rides departing in ${MIN_DEPARTURE_LEAD_MINUTES} minutes or ` +
            'less do not appear, because they can no longer be requested. Rides whose seats are ' +
            'already reserved by pending or approved requests are also left out, and the ' +
            "`seats` field carries the seats that can still be requested. The user's own rides " +
            'are left out. The list goes from the ride with the destination closest to the ' +
            'searched destination to the furthest; on a tie, the one departing first. Returns at ' +
            `most ${MAX_SEARCH_RESULTS} rides. With no result, the list is empty.`,
    })
    @ApiQuery({ type: SearchRidesQueryDoc })
    @ApiOkResponse({
        description: 'Rides found, from the nearest destination to the furthest.',
        type: [RideSearchResultDoc],
    })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [
            {
                field: 'originLatitude',
                message: 'Escolha o endereço de origem entre as sugestões.',
            },
            {
                field: 'destinationLongitude',
                message: 'Escolha o endereço de destino entre as sugestões.',
            },
            { field: 'date', message: 'Escolha uma data a partir de hoje.' },
        ],
    })
    search(
        @CurrentUser() user: AuthenticatedUser,
        @Query(new ZodValidationPipe(searchRidesQuerySchema)) query: SearchRidesQuery
    ): Promise<RideSearchResult[]> {
        return this.ridesService.search(user.userId, query);
    }

    @Get('history')
    @ApiOperation({
        summary: 'Get my ride history',
        description:
            'Lists the completed rides the logged-in user took part in, both those offered as a ' +
            'driver and those taken as a passenger with an approved seat. The `role` field ' +
            'tells their role in each one. Cancelled rides (by the driver or due to no-show), ' +
            'rides not yet started or in progress do not appear, nor do rides whose passenger ' +
            'request was rejected, cancelled or expired. Each user sees only their own history. ' +
            'Each ride carries the ratings the user sent, those they received (without ' +
            'identifying who sent them) and how many people are still left to rate, so rides stay ' +
            'in the history after being rated. The list goes from the most recent completed ride ' +
            `to the oldest and returns at most ${MAX_HISTORY_RESULTS} rides. Without completed ` +
            'rides, the list is empty.',
    })
    @ApiOkResponse({
        description: 'Completed rides, from newest to oldest.',
        type: [RideHistoryEntryDoc],
    })
    history(@CurrentUser() user: AuthenticatedUser): Promise<RideHistoryEntry[]> {
        return this.ridesService.history(user.userId);
    }

    @Patch(':id')
    @ApiOperation({
        summary: 'Edit a ride',
        description:
            "Changes the departure time and number of seats of one of the logged-in user's rides " +
            'that has not started yet. The price does not change. Send only what changed, but at ' +
            'least one of the two fields. The new number of seats cannot be lower than the ' +
            'pending or approved requests.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiBody({ type: UpdateRideBodyDoc })
    @ApiOkResponse({ description: 'Ride updated.', type: RideResponseDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [
            { field: 'seats', message: 'A carona pode ter no máximo 4 vagas.' },
            { field: 'id', message: 'Identificador de carona inválido.' },
        ],
    })
    @ApiNotFoundResponse(RIDE_NOT_FOUND)
    @ApiConflictResponse(RIDE_CONFLICT)
    update(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string },
        @Body(new ZodValidationPipe(updateRideSchema)) dto: UpdateRideDto
    ): Promise<RideResponse> {
        return this.ridesService.update(user.userId, params.id, dto);
    }

    @Post(':id/cancel')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Cancel a ride',
        description:
            "Cancels one of the logged-in user's rides that has not started yet. It stops " +
            'appearing in search and can no longer be requested or edited. The pending and ' +
            'approved requests of that ride are also cancelled. The listing is kept with the ' +
            '`cancelled` status.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiOkResponse({ description: 'Ride cancelled.', type: RideResponseDoc })
    @ApiValidationError(INVALID_RIDE_ID)
    @ApiNotFoundResponse(RIDE_NOT_FOUND)
    @ApiConflictResponse(RIDE_CONFLICT)
    cancel(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string }
    ): Promise<RideResponse> {
        return this.ridesService.cancel(user.userId, params.id);
    }

    @Post(':id/start')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Start the ride',
        description:
            "Marks the start of the ride for one of the logged-in user's rides. It can be done at " +
            `any time before departure and up to ${START_TOLERANCE_MINUTES} minutes after it. ` +
            'After that period without a start, the ride is automatically cancelled due to driver ' +
            'no-show (`cancelled_no_show`), passengers who paid are refunded and everyone ' +
            'receives a notification. On start, the ride becomes `in_progress`, can no longer ' +
            'be edited or cancelled, requests still pending are rejected and approved passengers ' +
            'receive a notification.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiOkResponse({ description: 'Ride started.', type: RideResponseDoc })
    @ApiValidationError(INVALID_RIDE_ID)
    @ApiNotFoundResponse(RIDE_NOT_FOUND)
    @ApiConflictResponse({
        description:
            'The ride was cancelled (by the driver or due to no-show), has already started or ' +
            `ended, or the departure passed more than ${START_TOLERANCE_MINUTES} minutes ago.`,
        type: ErrorResponseDoc,
        examples: {
            cancelled: {
                summary: 'Ride cancelled',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: RIDE_ALREADY_CANCELLED_MESSAGE,
                },
            },
            started: {
                summary: 'Ride already started or completed',
                value: { statusCode: 409, error: 'Conflict', message: RIDE_NOT_STARTABLE_MESSAGE },
            },
            expired: {
                summary: `Departure passed more than ${START_TOLERANCE_MINUTES} minutes ago`,
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: RIDE_START_EXPIRED_MESSAGE,
                },
            },
        },
    })
    start(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string }
    ): Promise<RideResponse> {
        return this.ridesService.start(user.userId, params.id);
    }

    @Post(':id/complete')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Complete the ride',
        description:
            "Marks the end of the ride for one of the logged-in user's rides that is in " +
            'progress. The ride becomes `completed`, which enables ratings, history and metrics, ' +
            'and approved passengers receive a notification.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiOkResponse({ description: 'Ride completed.', type: RideResponseDoc })
    @ApiValidationError(INVALID_RIDE_ID)
    @ApiNotFoundResponse(RIDE_NOT_FOUND)
    @ApiConflictResponse({
        description: 'The ride was cancelled, has not started yet or has already ended.',
        type: ErrorResponseDoc,
        examples: {
            cancelled: {
                summary: 'Ride cancelled',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: RIDE_ALREADY_CANCELLED_MESSAGE,
                },
            },
            notInProgress: {
                summary: 'Ride not in progress',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: RIDE_NOT_IN_PROGRESS_MESSAGE,
                },
            },
        },
    })
    complete(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string }
    ): Promise<RideResponse> {
        return this.ridesService.complete(user.userId, params.id);
    }
}
