import { ApiProperty, ApiSchema } from '@nestjs/swagger';

class RoleMetricsDoc {
    @ApiProperty({
        description:
            'Completed rides in the role. For drivers, each trip counts once, even without ' +
            'passengers; for passengers, only approved participations.',
        type: 'integer',
        minimum: 0,
        example: 12,
    })
    completedRides: number;

    @ApiProperty({
        description:
            'Average of all ratings received in this role on completed rides, rounded to two ' +
            'decimal places. Null when no rating has been received.',
        type: Number,
        nullable: true,
        minimum: 1,
        maximum: 5,
        example: 4.75,
    })
    averageRating: number | null;

    @ApiProperty({
        description: 'Number of received ratings used in the average for this role.',
        type: 'integer',
        minimum: 0,
        example: 8,
    })
    ratingCount: number;
}

@ApiSchema({ name: 'DriverMetrics', description: 'Personal history as a driver.' })
export class DriverMetricsDoc extends RoleMetricsDoc {
    @ApiProperty({
        description: "Approved passenger participations in the driver's completed rides.",
        type: 'integer',
        minimum: 0,
        example: 24,
    })
    passengersTransported: number;

    @ApiProperty({
        description:
            'Historical sum, in cents, of the driverShareCents of paid payments linked to ' +
            'approved requests on completed rides. Excludes the platform and PIX fees.',
        type: 'integer',
        minimum: 0,
        example: 12000,
    })
    totalEarnedCents: number;

    @ApiProperty({
        description:
            'Part of the total earned that refers to rides completed within the month interval. ' +
            'Uses the departure time when the completion date is missing in old records.',
        type: 'integer',
        minimum: 0,
        example: 3500,
    })
    monthlyEarningsCents: number;
}

@ApiSchema({ name: 'PassengerMetrics', description: 'Personal history as a passenger.' })
export class PassengerMetricsDoc extends RoleMetricsDoc {
    @ApiProperty({
        description:
            'Historical sum, in cents, of the amountCents of paid payments for approved requests ' +
            'on completed rides. Includes the fare and the fee paid by the passenger.',
        type: 'integer',
        minimum: 0,
        example: 7200,
    })
    totalSpentCents: number;
}

@ApiSchema({ name: 'MetricsMonth', description: 'Current month used for the monthly earnings.' })
export class MetricsMonthDoc {
    @ApiProperty({
        description:
            'Inclusive start of the current month in the given time zone, represented in UTC.',
        format: 'date-time',
        example: '2026-11-01T03:00:00.000Z',
    })
    startAt: string;

    @ApiProperty({
        description:
            'Exclusive start of the next month in the given time zone, represented in UTC.',
        format: 'date-time',
        example: '2026-12-01T03:00:00.000Z',
    })
    endAt: string;

    @ApiProperty({
        description: 'Time zone used to define the month boundaries.',
        example: 'America/Sao_Paulo',
    })
    timeZone: string;
}

@ApiSchema({ name: 'MetricsResponse', description: 'Metrics of the authenticated user.' })
export class MetricsResponseDoc {
    @ApiProperty({ description: 'Indicators as a driver.', type: DriverMetricsDoc })
    driver: DriverMetricsDoc;

    @ApiProperty({ description: 'Indicators as a passenger.', type: PassengerMetricsDoc })
    passenger: PassengerMetricsDoc;

    @ApiProperty({
        description: "Period of the driver's monthly earnings.",
        type: MetricsMonthDoc,
    })
    month: MetricsMonthDoc;
}
