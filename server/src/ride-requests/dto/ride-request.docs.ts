import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { PaymentSummaryDoc } from '../../payments/dto/payment.docs.js';
import { RidePlaceDoc } from '../../rides/dto/ride.docs.js';

@ApiSchema({
    name: 'CreateRideRequestRequest',
    description: 'Request for a seat on a published ride.',
})
export class CreateRideRequestBodyDoc {
    @ApiProperty({
        description:
            'Identifier of the published ride the passenger wants to request. It must depart in ' +
            "more than 30 minutes, have an active driver and cannot be the user's own ride.",
        format: 'uuid',
        example: '0b6d2f4e-1c1a-4d38-9f3e-4a1f0f6f7b21',
    })
    rideId: string;
}

@ApiSchema({
    name: 'RideRequestPerson',
    description: 'Public data of the driver or passenger linked to the request.',
})
export class RideRequestPersonDoc {
    @ApiProperty({ format: 'uuid' })
    id: string;

    @ApiProperty({ example: 'Camila Rocha' })
    name: string;

    @ApiProperty({ example: 'PUC Minas' })
    university: string;

    @ApiProperty({
        description: 'Public URL of the profile photo, or `null` if there is none.',
        nullable: true,
        example: null,
    })
    avatarUrl: string | null;
}

@ApiSchema({
    name: 'RideRequestRideSummary',
    description: 'Summary of the ride associated with the request.',
})
export class RideRequestRideSummaryDoc {
    @ApiProperty({ format: 'uuid' })
    id: string;

    @ApiProperty({ type: RidePlaceDoc })
    origin: RidePlaceDoc;

    @ApiProperty({ type: RidePlaceDoc })
    destination: RidePlaceDoc;

    @ApiProperty({ format: 'date-time', example: '2026-10-17T10:20:00.000Z' })
    departureAt: string;

    @ApiProperty({ minimum: 1, maximum: 4, example: 2 })
    seats: number;

    @ApiProperty({
        description:
            '`published` (awaiting start), `in_progress`, `completed`, `cancelled` or ' +
            '`cancelled_no_show`.',
        enum: ['published', 'in_progress', 'completed', 'cancelled', 'cancelled_no_show'],
        example: 'published',
    })
    status: string;

    @ApiProperty({ type: RideRequestPersonDoc })
    driver: RideRequestPersonDoc;
}

@ApiSchema({
    name: 'RideRequestResponse',
    description: 'Seat request on a ride.',
})
export class RideRequestResponseDoc {
    @ApiProperty({ description: 'Request identifier.', format: 'uuid' })
    id: string;

    @ApiProperty({ description: 'Identifier of the requested ride.', format: 'uuid' })
    rideId: string;

    @ApiProperty({ description: 'Passenger identifier.', format: 'uuid' })
    passengerId: string;

    @ApiProperty({
        description:
            '`pending` (awaiting response), `approved` (seat secured), `rejected` (declined by ' +
            'the driver), `cancelled` (cancelled by the passenger or together with the ride) or ' +
            '`expired` (approved, but the PIX was not paid within 15 minutes and the seat was ' +
            'released).',
        enum: ['pending', 'approved', 'rejected', 'cancelled', 'expired'],
        example: 'pending',
    })
    status: string;

    @ApiProperty({
        description: 'When the driver approved or rejected, or `null` while pending.',
        format: 'date-time',
        nullable: true,
        example: null,
    })
    respondedAt: string | null;

    @ApiProperty({ format: 'date-time' })
    createdAt: string;

    @ApiProperty({ format: 'date-time' })
    updatedAt: string;

    @ApiProperty({ type: RideRequestRideSummaryDoc })
    ride: RideRequestRideSummaryDoc;

    @ApiProperty({ type: RideRequestPersonDoc })
    passenger: RideRequestPersonDoc;

    @ApiProperty({
        description:
            'PIX charge of the request. It is `null` until the driver approves. For the QR code, ' +
            'use `GET /api/payments/ride-requests/{id}`.',
        type: PaymentSummaryDoc,
        nullable: true,
    })
    payment: PaymentSummaryDoc | null;
}
