import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { MAX_SEATS } from './ride.dto.js';
import { SEARCH_RADIUS_METERS } from './ride-search.dto.js';
import { RideResponseDoc } from './ride.docs.js';

@ApiSchema({
    name: 'SearchRidesQuery',
    description: 'Route and day searched. All parameters are required.',
})
export class SearchRidesQueryDoc {
    @ApiProperty({
        description: 'Latitude of the origin chosen among the suggestions, between -90 and 90.',
        minimum: -90,
        maximum: 90,
        example: -19.9372,
    })
    originLatitude: number;

    @ApiProperty({
        description: 'Longitude of the origin chosen among the suggestions, between -180 and 180.',
        minimum: -180,
        maximum: 180,
        example: -43.9879,
    })
    originLongitude: number;

    @ApiProperty({
        description:
            'Latitude of the destination chosen among the suggestions, between -90 and 90.',
        minimum: -90,
        maximum: 90,
        example: -19.9227,
    })
    destinationLatitude: number;

    @ApiProperty({
        description:
            'Longitude of the destination chosen among the suggestions, between -180 and 180.',
        minimum: -180,
        maximum: 180,
        example: -43.9925,
    })
    destinationLongitude: number;

    @ApiProperty({
        description:
            'Day of the ride in the format YYYY-MM-DD, from today onwards, in Brasília time.',
        format: 'date',
        example: '2026-10-21',
    })
    date: string;
}

@ApiSchema({ name: 'RideDriver', description: "Public data of the ride's driver." })
export class RideDriverDoc {
    @ApiProperty({
        description: 'Driver identifier. Use it to open their public profile.',
        format: 'uuid',
    })
    id: string;

    @ApiProperty({ example: 'Lucas Fernandes' })
    name: string;

    @ApiProperty({ example: 'PUC Minas Coração Eucarístico' })
    university: string;

    @ApiProperty({
        description: 'Public address of the profile photo, or `null` when there is no photo.',
        type: String,
        nullable: true,
        example: null,
    })
    avatarUrl: string | null;
}

@ApiSchema({
    name: 'RideSearchResult',
    description:
        "Ride found in the search, with the driver and the distance between the ride's points " +
        'and the searched points.',
})
export class RideSearchResultDoc extends RideResponseDoc {
    @ApiProperty({
        description: 'Seats that can still be approved, after discounting approved requests.',
        minimum: 1,
        maximum: MAX_SEATS,
        example: 1,
    })
    declare seats: number;

    @ApiProperty({ type: RideDriverDoc })
    driver: RideDriverDoc;

    @ApiProperty({
        description:
            "Distance in meters, rounded, between the ride's origin and the searched origin. It " +
            `never exceeds ${SEARCH_RADIUS_METERS}.`,
        minimum: 0,
        maximum: SEARCH_RADIUS_METERS,
        example: 240,
    })
    originDistanceMeters: number;

    @ApiProperty({
        description:
            "Distance in meters, rounded, between the ride's destination and the searched " +
            `destination. It never exceeds ${SEARCH_RADIUS_METERS}. It is the sort criterion of ` +
            'the list.',
        minimum: 0,
        maximum: SEARCH_RADIUS_METERS,
        example: 85,
    })
    destinationDistanceMeters: number;

    @ApiProperty({
        description:
            'Active request of the logged-in user for this ride: `pending` (awaiting the ' +
            'driver), `approved` (seat approved) or `null` (no active request, so it can be ' +
            'requested). Rejected or cancelled requests do not count, because the ride can be ' +
            'requested again.',
        enum: ['pending', 'approved'],
        type: String,
        nullable: true,
        example: null,
    })
    myRequestStatus: 'pending' | 'approved' | null;
}
