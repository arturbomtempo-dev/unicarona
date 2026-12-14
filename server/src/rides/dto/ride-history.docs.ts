import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { RIDE_FARE_CENTS } from '../ride-pricing.js';
import { RideResponseDoc } from './ride.docs.js';

@ApiSchema({
    name: 'RideHistoryPerson',
    description: 'Public data of a ride participant.',
})
export class RideHistoryPersonDoc {
    @ApiProperty({
        description: 'User identifier. Use it to open their public profile.',
        format: 'uuid',
    })
    id: string;

    @ApiProperty({ example: 'Camila Ribeiro' })
    name: string;

    @ApiProperty({
        description: 'Public address of the profile photo, or `null` when there is no photo.',
        type: String,
        nullable: true,
        example: null,
    })
    avatarUrl: string | null;
}

@ApiSchema({
    name: 'RideHistoryGivenRating',
    description: 'Rating the logged-in user sent to a ride participant.',
})
export class RideHistoryGivenRatingDoc {
    @ApiProperty({
        description:
            'Who received the rating: the `id` of the driver (in `driver`) or of one of the ' +
            'passengers (in `passengers`).',
        format: 'uuid',
    })
    rateeId: string;

    @ApiProperty({ description: 'Score from 1 to 5.', minimum: 1, maximum: 5, example: 5 })
    score: number;

    @ApiProperty({
        description: 'Comment sent, or `null` when there was no comment.',
        type: String,
        nullable: true,
        example: 'Pontual e muito educado.',
    })
    comment: string | null;

    @ApiProperty({ description: 'When the rating was sent.', format: 'date-time' })
    createdAt: string;
}

@ApiSchema({
    name: 'RideHistoryReceivedRating',
    description:
        'Rating the logged-in user received on the ride. It does not identify who sent it.',
})
export class RideHistoryReceivedRatingDoc {
    @ApiProperty({ description: 'Score from 1 to 5.', minimum: 1, maximum: 5, example: 4 })
    score: number;

    @ApiProperty({
        description: 'Comment received, or `null` when there was no comment.',
        type: String,
        nullable: true,
        example: null,
    })
    comment: string | null;

    @ApiProperty({ description: 'When the rating was sent.', format: 'date-time' })
    createdAt: string;
}

@ApiSchema({
    name: 'RideHistoryEntry',
    description: 'Completed ride the logged-in user took part in, as a driver or as a passenger.',
})
export class RideHistoryEntryDoc extends RideResponseDoc {
    @ApiProperty({
        description: 'Always `completed`: the history only includes completed rides.',
        enum: ['completed'],
        example: 'completed',
    })
    declare status: string;

    @ApiProperty({
        description: 'When the driver completed the ride. This is the date used to sort the list.',
        format: 'date-time',
        example: '2026-09-15T10:55:00.000Z',
    })
    declare completedAt: string;

    @ApiProperty({
        description:
            'Role of the logged-in user on this ride: `driver` (offered the ride) or `passenger` ' +
            '(had the seat approved).',
        enum: ['driver', 'passenger'],
        example: 'passenger',
    })
    role: 'driver' | 'passenger';

    @ApiProperty({ description: 'Driver who offered the ride.', type: RideHistoryPersonDoc })
    driver: RideHistoryPersonDoc;

    @ApiProperty({
        description:
            'Passengers with an approved seat, in the order they requested. Only filled in when ' +
            'the logged-in user is the driver; for the passenger the list is empty, so other ' +
            'passengers are not exposed.',
        type: [RideHistoryPersonDoc],
        example: [],
    })
    passengers: RideHistoryPersonDoc[];

    @ApiProperty({
        description:
            'How much the driver received for the ride, in cents: the sum of their share of the ' +
            'confirmed payments of approved passengers, already excluding the PIX fee. It is ' +
            '`null` when the logged-in user is the passenger, who paid the total in the `price` ' +
            'field.',
        type: Number,
        nullable: true,
        example: RIDE_FARE_CENTS,
    })
    earnedCents: number | null;

    @ApiProperty({
        description:
            'Ratings the logged-in user sent on this ride, from oldest to newest: to the driver ' +
            'when they were the passenger, or to each passenger when they were the driver. Empty ' +
            'until they have rated someone.',
        type: [RideHistoryGivenRatingDoc],
    })
    myRatings: RideHistoryGivenRatingDoc[];

    @ApiProperty({
        description:
            'Ratings the logged-in user received on this ride, without identifying who sent ' +
            'them, from oldest to newest. Empty until nobody has rated them.',
        type: [RideHistoryReceivedRatingDoc],
    })
    receivedRatings: RideHistoryReceivedRatingDoc[];

    @ApiProperty({
        description:
            'How many people on the ride the logged-in user can still rate: the driver for the ' +
            'passenger, or the approved passengers who have not received a score yet for the ' +
            'driver. Zero once everyone has been rated.',
        minimum: 0,
        example: 0,
    })
    pendingRatingCount: number;
}
