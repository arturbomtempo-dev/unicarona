import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ApiAuthenticated, ApiValidationError } from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import { CreateRideRequestBodyDoc, RideRequestResponseDoc } from './dto/ride-request.docs.js';
import {
    createRideRequestSchema,
    rideRequestParamsSchema,
    type CreateRideRequestDto,
} from './dto/ride-request.dto.js';
import type { RideRequestResponse } from './dto/ride-request-response.dto.js';
import {
    DUPLICATE_REQUEST_MESSAGE,
    OWN_RIDE_REQUEST_MESSAGE,
    REQUEST_CANCEL_CLOSED_MESSAGE,
    REQUEST_NOT_CANCELLABLE_MESSAGE,
    REQUEST_NOT_FOUND_MESSAGE,
    REQUEST_NOT_PENDING_MESSAGE,
    REQUEST_NO_SEATS_MESSAGE,
    REQUEST_REJECT_CLOSED_MESSAGE,
    REQUEST_RIDE_NOT_OPEN_MESSAGE,
    RIDE_DEPARTURE_TOO_SOON_MESSAGE,
    RIDE_NOT_FOUND_MESSAGE,
    RIDE_NOT_REQUESTABLE_MESSAGE,
    RideRequestsService,
} from './ride-requests.service.js';

const REQUEST_ID_PARAM = {
    name: 'id',
    description: 'Request identifier.',
    format: 'uuid',
    example: '7c2f0a1b-3d4e-5f60-8a9b-0c1d2e3f4a5b',
};

const INVALID_REQUEST_ID = {
    statusCode: 400,
    error: 'Bad Request',
    message: VALIDATION_ERROR_MESSAGE,
    errors: [{ field: 'id', message: 'Identificador de solicitação inválido.' }],
};

const REQUEST_NOT_FOUND = {
    description:
        'The request does not exist or does not belong to the logged-in user in this role.',
    type: ErrorResponseDoc,
    example: { statusCode: 404, error: 'Not Found', message: REQUEST_NOT_FOUND_MESSAGE },
};

@ApiTags('Ride requests')
@ApiAuthenticated()
@Controller('ride-requests')
export class RideRequestsController {
    constructor(private readonly rideRequestsService: RideRequestsService) {}

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({
        summary: 'Request a seat on a ride',
        description:
            'Creates a pending request from the logged-in user for a published ride. The ride ' +
            'must depart in more than 30 minutes, have an active driver, cannot belong to the ' +
            'user, must still have an unreserved seat, and the passenger cannot have another ' +
            'pending or approved request for the same ride. After creation, a driver with a ' +
            'registered Android device receives a push notification. Delivery happens in the ' +
            'background and depends on the notification permission on the device.',
    })
    @ApiBody({ type: CreateRideRequestBodyDoc })
    @ApiCreatedResponse({ description: 'Request created.', type: RideRequestResponseDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'rideId', message: 'Identificador de carona inválido.' }],
    })
    @ApiNotFoundResponse({
        description: 'The given ride does not exist.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: RIDE_NOT_FOUND_MESSAGE },
    })
    @ApiForbiddenResponse({
        description: 'The user tried to request their own ride.',
        type: ErrorResponseDoc,
        example: { statusCode: 403, error: 'Forbidden', message: OWN_RIDE_REQUEST_MESSAGE },
    })
    @ApiConflictResponse({
        description:
            'The ride is not published, the driver is inactive, the departure is in 30 minutes ' +
            'or less, there is no free seat left, or the passenger already has an active request ' +
            'for it.',
        type: ErrorResponseDoc,
        examples: {
            notPublished: {
                summary: 'Ride unavailable',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: RIDE_NOT_REQUESTABLE_MESSAGE,
                },
            },
            tooSoon: {
                summary: 'Departure too close',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: RIDE_DEPARTURE_TOO_SOON_MESSAGE,
                },
            },
            duplicate: {
                summary: 'Request already exists',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: DUPLICATE_REQUEST_MESSAGE,
                },
            },
            noSeats: {
                summary: 'No seats left for new requests',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_NO_SEATS_MESSAGE,
                },
            },
        },
    })
    create(
        @CurrentUser() user: AuthenticatedUser,
        @Body(new ZodValidationPipe(createRideRequestSchema)) dto: CreateRideRequestDto
    ): Promise<RideRequestResponse> {
        return this.rideRequestsService.create(user.userId, dto);
    }

    @Get('mine')
    @ApiOperation({
        summary: 'List my requests',
        description:
            "Lists the logged-in passenger's requests, from newest to oldest, with the ride " +
            "summary and the driver's data.",
    })
    @ApiOkResponse({
        description: "Passenger's requests.",
        type: [RideRequestResponseDoc],
    })
    listMine(@CurrentUser() user: AuthenticatedUser): Promise<RideRequestResponse[]> {
        return this.rideRequestsService.listMine(user.userId);
    }

    @Get('incoming')
    @ApiOperation({
        summary: 'List received requests',
        description:
            "Lists the requests for the logged-in driver's rides, from newest to oldest, with " +
            "the ride summary and the passenger's profile.",
    })
    @ApiOkResponse({
        description: 'Requests received by the driver.',
        type: [RideRequestResponseDoc],
    })
    listIncoming(@CurrentUser() user: AuthenticatedUser): Promise<RideRequestResponse[]> {
        return this.rideRequestsService.listIncoming(user.userId);
    }

    @Post(':id/approve')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Approve a request',
        description:
            "Approves a pending request for one of the logged-in driver's rides. The approval " +
            'respects the number of seats and the number of requests already approved; if there ' +
            'is no seat, the request stays pending and the response is a conflict. After ' +
            'approval, a passenger with a registered Android device receives a push ' +
            'notification. Delivery happens in the background and depends on the permission on ' +
            'the device.',
    })
    @ApiParam(REQUEST_ID_PARAM)
    @ApiOkResponse({ description: 'Request approved.', type: RideRequestResponseDoc })
    @ApiValidationError(INVALID_REQUEST_ID)
    @ApiNotFoundResponse(REQUEST_NOT_FOUND)
    @ApiConflictResponse({
        description:
            'The request is not pending, the ride is no longer published, or there are no seats.',
        type: ErrorResponseDoc,
        examples: {
            notPending: {
                summary: 'Request already answered',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_NOT_PENDING_MESSAGE,
                },
            },
            noSeats: {
                summary: 'No seats',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_NO_SEATS_MESSAGE,
                },
            },
            rideClosed: {
                summary: 'Ride already started or finished',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_RIDE_NOT_OPEN_MESSAGE,
                },
            },
        },
    })
    approve(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideRequestParamsSchema)) params: { id: string }
    ): Promise<RideRequestResponse> {
        return this.rideRequestsService.approve(user.userId, params.id);
    }

    @Post(':id/reject')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Reject a request',
        description:
            "Rejects a pending request for one of the logged-in driver's rides that has not " +
            'started yet. Requests that were already approved, rejected or cancelled cannot be ' +
            'rejected again. After the rejection, a passenger with a registered Android device ' +
            'receives a push notification. Delivery happens in the background and depends on the ' +
            'notification permission on the device.',
    })
    @ApiParam(REQUEST_ID_PARAM)
    @ApiOkResponse({ description: 'Request rejected.', type: RideRequestResponseDoc })
    @ApiValidationError(INVALID_REQUEST_ID)
    @ApiNotFoundResponse(REQUEST_NOT_FOUND)
    @ApiConflictResponse({
        description: 'The request is no longer pending, or the ride has already started.',
        type: ErrorResponseDoc,
        examples: {
            notPending: {
                summary: 'Request already answered',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_NOT_PENDING_MESSAGE,
                },
            },
            rideClosed: {
                summary: 'Ride already started',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_REJECT_CLOSED_MESSAGE,
                },
            },
        },
    })
    reject(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideRequestParamsSchema)) params: { id: string }
    ): Promise<RideRequestResponse> {
        return this.rideRequestsService.reject(user.userId, params.id);
    }

    @Post(':id/cancel')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Cancel a request',
        description:
            'Cancels a pending or approved request of the logged-in passenger. Cancellation is ' +
            'only allowed while the ride is still awaiting start (`published`). Once the ride ' +
            'starts, the request can no longer be cancelled. The cancellation and the notice to ' +
            'the driver are recorded in the same transaction. The push notification is sent to ' +
            "the driver's registered devices, with retries on temporary failures; delivery is " +
            'not guaranteed. Tapping the notification opens the requests center screen. A charge ' +
            'that has not been paid yet is cancelled; when the payment was already confirmed, ' +
            'the refund is requested and processed asynchronously.',
    })
    @ApiParam(REQUEST_ID_PARAM)
    @ApiOkResponse({ description: 'Request cancelled.', type: RideRequestResponseDoc })
    @ApiValidationError(INVALID_REQUEST_ID)
    @ApiNotFoundResponse(REQUEST_NOT_FOUND)
    @ApiConflictResponse({
        description:
            'The request is neither pending nor approved, or the ride has already started.',
        type: ErrorResponseDoc,
        examples: {
            notCancellable: {
                summary: 'Status cannot be cancelled',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_NOT_CANCELLABLE_MESSAGE,
                },
            },
            rideStarted: {
                summary: 'Ride already started',
                value: {
                    statusCode: 409,
                    error: 'Conflict',
                    message: REQUEST_CANCEL_CLOSED_MESSAGE,
                },
            },
        },
    })
    cancel(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideRequestParamsSchema)) params: { id: string }
    ): Promise<RideRequestResponse> {
        return this.rideRequestsService.cancel(user.userId, params.id);
    }
}
