import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { RidePlaceDoc } from '../../rides/dto/ride.docs.js';
import { RideRequestPersonDoc } from '../../ride-requests/dto/ride-request.docs.js';

@ApiSchema({
    name: 'CreateRatingRequest',
    description: 'Rating given by someone who took part in the ride.',
})
export class CreateRatingBodyDoc {
    @ApiProperty({
        description:
            'Who is being rated. The passenger rates the driver; the driver rates each approved ' +
            'passenger.',
        format: 'uuid',
    })
    rateeId: string;

    @ApiProperty({ description: 'Score from 1 to 5.', minimum: 1, maximum: 5, example: 5 })
    score: number;

    @ApiProperty({
        description: 'Optional comment, up to 500 characters.',
        required: false,
        nullable: true,
        example: 'Pontual e educado.',
    })
    comment?: string | null;
}

@ApiSchema({ name: 'RatingResponse', description: 'Rating recorded.' })
export class RatingResponseDoc {
    @ApiProperty({ format: 'uuid' })
    id: string;

    @ApiProperty({ format: 'uuid' })
    rideId: string;

    @ApiProperty({ format: 'uuid' })
    rateeId: string;

    @ApiProperty({ minimum: 1, maximum: 5 })
    score: number;

    @ApiProperty({ nullable: true })
    comment: string | null;

    @ApiProperty({ format: 'date-time' })
    createdAt: string;
}

@ApiSchema({ name: 'RatingTarget', description: 'Person the user can rate on the ride.' })
export class RatingTargetDoc {
    @ApiProperty({ type: RideRequestPersonDoc })
    user: RideRequestPersonDoc;

    @ApiProperty({ description: 'Role of the rated person.', enum: ['driver', 'passenger'] })
    role: string;

    @ApiProperty({
        description:
            'Rating already sent by the logged-in user, or `null` if they have not rated yet.',
        type: RatingResponseDoc,
        nullable: true,
    })
    rating: RatingResponseDoc | null;
}

@ApiSchema({
    name: 'RideRatingsResponse',
    description: 'Pending and submitted ratings of the ride.',
})
export class RideRatingsDoc {
    @ApiProperty({ format: 'uuid' })
    rideId: string;

    @ApiProperty({ description: '`true` when the ride has already been completed (`completed`).' })
    canRate: boolean;

    @ApiProperty({ type: [RatingTargetDoc] })
    targets: RatingTargetDoc[];
}

@ApiSchema({
    name: 'PendingRatingResponse',
    description: 'Completed ride with people the user has not rated yet.',
})
export class PendingRatingDoc {
    @ApiProperty({ format: 'uuid' })
    rideId: string;

    @ApiProperty({ type: RidePlaceDoc })
    origin: RidePlaceDoc;

    @ApiProperty({ type: RidePlaceDoc })
    destination: RidePlaceDoc;

    @ApiProperty({ format: 'date-time' })
    departureAt: string;

    @ApiProperty({ format: 'date-time', nullable: true })
    completedAt: string | null;

    @ApiProperty({
        description: 'Only the people the user has not rated yet on this ride.',
        type: [RatingTargetDoc],
    })
    targets: RatingTargetDoc[];
}
