import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { RIDE_FARE_CENTS, RIDE_FEE_CENTS } from '../ride-pricing.js';
import { MAX_SEATS, MIN_DEPARTURE_LEAD_MINUTES } from './ride.dto.js';

const DEPARTURE_RULE =
    'Departure date and time in ISO 8601 with time zone. It must be at least ' +
    `${MIN_DEPARTURE_LEAD_MINUTES} minutes from now.`;
const SEATS_RULE = `Seats offered to passengers, from 1 to ${MAX_SEATS}.`;

@ApiSchema({
    name: 'RidePlace',
    description: 'Address chosen among the address suggestions, with its coordinates.',
})
export class RidePlaceDoc {
    @ApiProperty({
        description:
            'Name of the place shown to the driver and passengers. From 3 to 255 characters.',
        example: 'Estação Gameleira',
        minLength: 3,
        maxLength: 255,
    })
    label: string;

    @ApiProperty({
        description: 'Latitude of the chosen suggestion, between -90 and 90.',
        example: -19.9372,
        minimum: -90,
        maximum: 90,
    })
    latitude: number;

    @ApiProperty({
        description: 'Longitude of the chosen suggestion, between -180 and 180.',
        example: -43.9879,
        minimum: -180,
        maximum: 180,
    })
    longitude: number;
}

@ApiSchema({ name: 'CreateRideRequest', description: 'Ride listing data.' })
export class CreateRideBodyDoc {
    @ApiProperty({ description: 'Starting point.', type: RidePlaceDoc })
    origin: RidePlaceDoc;

    @ApiProperty({
        description: 'Arrival point.',
        type: RidePlaceDoc,
        example: {
            label: 'PUC Minas, Campus Coração Eucarístico',
            latitude: -19.9227,
            longitude: -43.9925,
        },
    })
    destination: RidePlaceDoc;

    @ApiProperty({
        description: DEPARTURE_RULE,
        format: 'date-time',
        example: '2026-10-17T07:20:00-03:00',
    })
    departureAt: string;

    @ApiProperty({ description: SEATS_RULE, minimum: 1, maximum: MAX_SEATS, example: 2 })
    seats: number;

    @ApiProperty({
        description: 'Car model. From 2 to 60 characters.',
        example: 'Chevrolet Onix 2022',
        minLength: 2,
        maxLength: 60,
    })
    vehicleModel: string;

    @ApiProperty({
        description:
            'License plate in the Mercosul (ABC1D23) or old (ABC1234) format. Hyphens, spaces ' +
            'and lowercase are accepted and normalized.',
        example: 'RNU4E19',
    })
    vehiclePlate: string;
}

@ApiSchema({
    name: 'UpdateRideRequest',
    description: 'Partial update of the listing: send the departure time, the seats or both.',
})
export class UpdateRideBodyDoc {
    @ApiProperty({
        description: `${DEPARTURE_RULE} To change only the time, keep the ride's current date.`,
        format: 'date-time',
        example: '2026-10-17T07:40:00-03:00',
        required: false,
    })
    departureAt?: string;

    @ApiProperty({
        description: `${SEATS_RULE} It cannot be lower than the number of pending or approved requests.`,
        minimum: 1,
        maximum: MAX_SEATS,
        required: false,
    })
    seats?: number;
}

@ApiSchema({
    name: 'RidePrice',
    description:
        'Fixed ride price, the same for all rides, plus the transaction fee. Values in cents.',
})
export class RidePriceDoc {
    @ApiProperty({
        description: 'Fixed ride price, based on the average bus fare in Belo Horizonte.',
        example: RIDE_FARE_CENTS,
    })
    fareCents: number;

    @ApiProperty({ description: 'Payment transaction fee.', example: RIDE_FEE_CENTS })
    feeCents: number;

    @ApiProperty({
        description: 'Total each passenger pays.',
        example: RIDE_FARE_CENTS + RIDE_FEE_CENTS,
    })
    totalCents: number;
}

@ApiSchema({ name: 'RideVehicle', description: 'Car used on the ride.' })
export class RideVehicleDoc {
    @ApiProperty({ example: 'Chevrolet Onix 2022' })
    model: string;

    @ApiProperty({ description: 'Normalized license plate, without hyphen.', example: 'RNU4E19' })
    plate: string;
}

@ApiSchema({ name: 'RideResponse', description: 'Ride listing published by the driver.' })
export class RideResponseDoc {
    @ApiProperty({ description: 'Ride identifier.', format: 'uuid' })
    id: string;

    @ApiProperty({ type: RidePlaceDoc })
    origin: RidePlaceDoc;

    @ApiProperty({ type: RidePlaceDoc })
    destination: RidePlaceDoc;

    @ApiProperty({ format: 'date-time', example: '2026-10-17T10:20:00.000Z' })
    departureAt: string;

    @ApiProperty({ minimum: 1, maximum: MAX_SEATS, example: 2 })
    seats: number;

    @ApiProperty({ type: RideVehicleDoc })
    vehicle: RideVehicleDoc;

    @ApiProperty({
        description: 'Price recorded when the ride was published. It does not change afterwards.',
        type: RidePriceDoc,
    })
    price: RidePriceDoc;

    @ApiProperty({
        description:
            '`published` (awaiting start), `in_progress`, `completed`, `cancelled` (cancelled by ' +
            'the driver) or `cancelled_no_show` (cancelled due to no-show).',
        enum: ['published', 'in_progress', 'completed', 'cancelled', 'cancelled_no_show'],
        example: 'published',
    })
    status: string;

    @ApiProperty({
        description: 'When the driver started the ride. Null until it starts.',
        format: 'date-time',
        nullable: true,
        example: null,
    })
    startedAt: string | null;

    @ApiProperty({
        description: 'When the driver completed the ride. Null until it ends.',
        format: 'date-time',
        nullable: true,
        example: null,
    })
    completedAt: string | null;

    @ApiProperty({ format: 'date-time' })
    createdAt: string;

    @ApiProperty({ format: 'date-time' })
    updatedAt: string;
}
