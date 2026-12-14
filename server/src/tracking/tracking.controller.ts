import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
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
import { rideParamsSchema } from '../rides/dto/ride.dto.js';
import { RIDE_NOT_FOUND_MESSAGE } from '../rides/rides.service.js';
import { START_TOLERANCE_MINUTES } from '../rides/start-deadline.js';
import { recordLocationSchema, type RecordLocationDto } from './dto/location.dto.js';
import type { RideTrackingResponse, TrackedLocationResponse } from './dto/tracking-response.dto.js';
import { RecordLocationBodyDoc, RideTrackingDoc, TrackedLocationDoc } from './dto/tracking.docs.js';
import { SHARING_CLOSED_MESSAGE, TrackingService } from './tracking.service.js';
import { SHARING_LEAD_MINUTES } from './tracking-window.js';

const RIDE_ID_PARAM = {
    name: 'id',
    description: 'Ride identifier.',
    format: 'uuid',
    example: '0b6d2f4e-1c1a-4d38-9f3e-4a1f0f6f7b21',
};

const INVALID_RIDE_ID = {
    statusCode: 400,
    error: 'Bad Request',
    message: VALIDATION_ERROR_MESSAGE,
    errors: [{ field: 'id', message: 'Identificador de carona inválido.' }],
};

@ApiTags('Live tracking')
@ApiAuthenticated()
@Controller('rides')
export class TrackingController {
    constructor(private readonly trackingService: TrackingService) {}

    @Post(':id/locations')
    @ApiOperation({
        summary: "Send the driver's location",
        description:
            "The ride's driver sends the phone's current position. Valid from " +
            `${SHARING_LEAD_MINUTES} minutes before departure until the ride ends (or until ` +
            `${START_TOLERANCE_MINUTES} minutes after departure, if it is not started). The ` +
            'position is stored to draw the path and relayed immediately, through Supabase ' +
            'Realtime, to the approved passengers who are following. The app should send it at ' +
            'most every 5 seconds.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiBody({ type: RecordLocationBodyDoc })
    @ApiCreatedResponse({ description: 'Position recorded.', type: TrackedLocationDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'latitude', message: 'A latitude deve estar entre -90 e 90.' }],
    })
    @ApiNotFoundResponse({
        description: 'The ride does not exist or belongs to another driver.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: RIDE_NOT_FOUND_MESSAGE },
    })
    @ApiConflictResponse({
        description: 'Outside the sharing window, or the ride was cancelled or completed.',
        type: ErrorResponseDoc,
        example: { statusCode: 409, error: 'Conflict', message: SHARING_CLOSED_MESSAGE },
    })
    record(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string },
        @Body(new ZodValidationPipe(recordLocationSchema)) dto: RecordLocationDto
    ): Promise<TrackedLocationResponse> {
        return this.trackingService.record(user.userId, params.id, dto);
    }

    @Get(':id/tracking')
    @ApiOperation({
        summary: 'Follow the ride live',
        description:
            "Returns the path already travelled, the driver's last position and the Supabase " +
            "Realtime channel where the next positions arrive. Only the driver and the ride's " +
            'approved passengers have access; for everyone else the ride does not exist.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiOkResponse({ description: 'Tracking state.', type: RideTrackingDoc })
    @ApiValidationError(INVALID_RIDE_ID)
    @ApiNotFoundResponse({
        description:
            'The ride does not exist or the user is neither the driver nor an approved ' +
            'passenger.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: RIDE_NOT_FOUND_MESSAGE },
    })
    find(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string }
    ): Promise<RideTrackingResponse> {
        return this.trackingService.find(user.userId, params.id);
    }
}
