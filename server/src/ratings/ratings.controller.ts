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
import { createRatingSchema, type CreateRatingDto } from './dto/rating.dto.js';
import {
    CreateRatingBodyDoc,
    PendingRatingDoc,
    RatingResponseDoc,
    RideRatingsDoc,
} from './dto/rating.docs.js';
import type {
    PendingRatingResponse,
    RatingResponse,
    RideRatingsResponse,
} from './dto/rating-response.dto.js';
import {
    ALREADY_RATED_MESSAGE,
    RATEE_NOT_FOUND_MESSAGE,
    RatingsService,
    RIDE_NOT_COMPLETED_MESSAGE,
    RIDE_NOT_FOUND_MESSAGE,
} from './ratings.service.js';

const RIDE_ID_PARAM = {
    name: 'id',
    description: 'Ride identifier.',
    format: 'uuid',
    example: '0b6d2f4e-1c1a-4d38-9f3e-4a1f0f6f7b21',
};

const ride404 = {
    description:
        'The ride does not exist or the user is neither its driver nor an approved passenger.',
    type: ErrorResponseDoc,
    example: { statusCode: 404, error: 'Not Found', message: RIDE_NOT_FOUND_MESSAGE },
};

@ApiTags('Ratings')
@ApiAuthenticated()
@Controller('rides')
export class RatingsController {
    constructor(private readonly ratingsService: RatingsService) {}

    @Get(':id/ratings')
    @ApiOperation({
        summary: 'List who I can rate on the ride',
        description:
            'For the passenger, returns the driver; for the driver, the approved passengers. ' +
            'Each item carries the rating the user has already sent, or `null`. `canRate` is ' +
            'only `true` after the ride is completed.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiOkResponse({ description: 'People who can be rated.', type: RideRatingsDoc })
    @ApiNotFoundResponse(ride404)
    list(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string }
    ): Promise<RideRatingsResponse> {
        return this.ratingsService.list(user.userId, params.id);
    }

    @Post(':id/ratings')
    @ApiOperation({
        summary: 'Rate a driver or passenger',
        description:
            'Records the score (1 to 5) and the optional comment from someone who took part in ' +
            'the ride. Only valid once the ride is `completed`, and each person can be rated ' +
            'only once per rater on each ride.',
    })
    @ApiParam(RIDE_ID_PARAM)
    @ApiBody({ type: CreateRatingBodyDoc })
    @ApiCreatedResponse({ description: 'Rating recorded.', type: RatingResponseDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'score', message: 'A nota deve ser de 1 a 5.' }],
    })
    @ApiNotFoundResponse({
        description: 'The ride does not exist for the user, or the rated person did not take part.',
        type: ErrorResponseDoc,
        example: { statusCode: 404, error: 'Not Found', message: RATEE_NOT_FOUND_MESSAGE },
    })
    @ApiConflictResponse({
        description: 'The ride has not been completed yet, or the person has already been rated.',
        type: ErrorResponseDoc,
        examples: {
            notCompleted: {
                summary: 'Ride not completed',
                value: { statusCode: 409, error: 'Conflict', message: RIDE_NOT_COMPLETED_MESSAGE },
            },
            duplicate: {
                summary: 'Already rated',
                value: { statusCode: 409, error: 'Conflict', message: ALREADY_RATED_MESSAGE },
            },
        },
    })
    create(
        @CurrentUser() user: AuthenticatedUser,
        @Param(new ZodValidationPipe(rideParamsSchema)) params: { id: string },
        @Body(new ZodValidationPipe(createRatingSchema)) dto: CreateRatingDto
    ): Promise<RatingResponse> {
        return this.ratingsService.create(user.userId, params.id, dto);
    }
}

@ApiTags('Ratings')
@ApiAuthenticated()
@Controller('ratings')
export class PendingRatingsController {
    constructor(private readonly ratingsService: RatingsService) {}

    @Get('pending')
    @ApiOperation({
        summary: 'List pending ratings',
        description:
            'Lists, from newest to oldest, the last 20 completed rides in which the user was the ' +
            'driver or an approved passenger and there is still someone to rate. Each item ' +
            'carries only the people not yet rated.',
    })
    @ApiOkResponse({ description: 'Rides with pending ratings.', type: [PendingRatingDoc] })
    list(@CurrentUser() user: AuthenticatedUser): Promise<PendingRatingResponse[]> {
        return this.ratingsService.listPending(user.userId);
    }

    @Get('given')
    @ApiOperation({
        summary: 'List the ratings I sent',
        description:
            'Returns, from newest to oldest, the last 200 ratings sent by the logged-in user, ' +
            'with the ride and the rated person. Useful for showing the score given on each ' +
            'ride.',
    })
    @ApiOkResponse({ description: 'Ratings sent.', type: [RatingResponseDoc] })
    listGiven(@CurrentUser() user: AuthenticatedUser): Promise<RatingResponse[]> {
        return this.ratingsService.listGiven(user.userId);
    }
}
