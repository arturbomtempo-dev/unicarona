import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { RidePlaceDoc } from '../../rides/dto/ride.docs.js';
import { SHARING_LEAD_MINUTES } from '../tracking-window.js';
import { MAX_ACCURACY_METERS } from './location.dto.js';

@ApiSchema({
    name: 'RecordLocationRequest',
    description: "Current position of the driver, read from the phone's GPS.",
})
export class RecordLocationBodyDoc {
    @ApiProperty({
        description: 'Latitude of the position, between -90 and 90.',
        example: -19.9301,
        minimum: -90,
        maximum: 90,
    })
    latitude: number;

    @ApiProperty({
        description: 'Longitude of the position, between -180 and 180.',
        example: -43.9902,
        minimum: -180,
        maximum: 180,
    })
    longitude: number;

    @ApiProperty({
        description:
            `GPS-reported uncertainty radius, in meters, from 0 to ${MAX_ACCURACY_METERS}. ` +
            'Optional.',
        example: 8,
        minimum: 0,
        maximum: MAX_ACCURACY_METERS,
        required: false,
        nullable: true,
    })
    accuracyMeters?: number | null;
}

@ApiSchema({ name: 'TrackedLocation', description: 'A recorded position of the driver.' })
export class TrackedLocationDoc {
    @ApiProperty({ example: -19.9301 })
    latitude: number;

    @ApiProperty({ example: -43.9902 })
    longitude: number;

    @ApiProperty({
        description: 'GPS uncertainty radius in meters, or `null` if the phone did not report it.',
        nullable: true,
        example: 8,
    })
    accuracyMeters: number | null;

    @ApiProperty({ description: 'When the API received the position.', format: 'date-time' })
    recordedAt: string;
}

@ApiSchema({
    name: 'RealtimeConnection',
    description: 'How to connect to Supabase Realtime to receive live positions.',
})
export class RealtimeConnectionDoc {
    @ApiProperty({ example: 'https://abcdefghijklmnop.supabase.co' })
    url: string;

    @ApiProperty({
        description:
            'Public project key. It is not a secret: it only allows listening to public ' +
            'channels.',
        example: 'sb_publishable_xxxxxxxxxxxxxxxx',
    })
    key: string;
}

@ApiSchema({ name: 'RoutePoint', description: 'Point of a path.' })
export class RoutePointDoc {
    @ApiProperty({ example: -19.893 })
    latitude: number;

    @ApiProperty({ example: -43.9435 })
    longitude: number;
}

@ApiSchema({
    name: 'PlannedRoute',
    description: 'Suggested driving path from pickup to destination, computed by LocationIQ.',
})
export class PlannedRouteDoc {
    @ApiProperty({
        description: 'Points of the path, from pickup to destination.',
        type: [RoutePointDoc],
    })
    path: RoutePointDoc[];

    @ApiProperty({ description: 'Path distance in meters.', example: 8935 })
    distanceMeters: number;

    @ApiProperty({ description: 'Estimated driving time, in seconds.', example: 763 })
    durationSeconds: number;
}

@ApiSchema({ name: 'TrackingDriver', description: 'Ride driver, for the passenger.' })
export class TrackingDriverDoc {
    @ApiProperty({ example: 'Bruno Andrade' })
    name: string;

    @ApiProperty({ description: 'Profile photo, or `null`.', nullable: true, example: null })
    avatarUrl: string | null;
}

@ApiSchema({ name: 'TrackingVehicle', description: 'Ride car.' })
export class TrackingVehicleDoc {
    @ApiProperty({ example: 'Chevrolet Onix 2022' })
    model: string;

    @ApiProperty({ example: 'RNU4E19' })
    plate: string;
}

@ApiSchema({
    name: 'RideTracking',
    description: 'Live tracking state of a ride.',
})
export class RideTrackingDoc {
    @ApiProperty({ format: 'uuid' })
    rideId: string;

    @ApiProperty({
        description: "Who is querying: the ride's driver or an approved passenger.",
        enum: ['driver', 'passenger'],
        example: 'passenger',
    })
    viewerRole: string;

    @ApiProperty({
        enum: ['published', 'in_progress', 'completed', 'cancelled', 'cancelled_no_show'],
        example: 'in_progress',
    })
    status: string;

    @ApiProperty({ type: RidePlaceDoc })
    origin: RidePlaceDoc;

    @ApiProperty({ type: RidePlaceDoc })
    destination: RidePlaceDoc;

    @ApiProperty({ format: 'date-time' })
    departureAt: string;

    @ApiProperty({ format: 'date-time', nullable: true, example: null })
    startedAt: string | null;

    @ApiProperty({ format: 'date-time', nullable: true, example: null })
    completedAt: string | null;

    @ApiProperty({
        description:
            `Whether the driver is sharing the location right now: from ${SHARING_LEAD_MINUTES} ` +
            'minutes before departure until the ride ends.',
        example: true,
    })
    sharing: boolean;

    @ApiProperty({
        description: 'From when the location starts being shared.',
        format: 'date-time',
    })
    sharingStartsAt: string;

    @ApiProperty({
        description:
            'Supabase Realtime channel where new positions arrive. It is secret: only the driver ' +
            'and approved passengers receive it.',
        example: 'ride-tracking:6f1c2b9e-4a7d-4c1e-9b3a-2d8e5f7a1c40',
    })
    channel: string;

    @ApiProperty({
        description: 'Name of the broadcast event on the channel.',
        example: 'location',
    })
    event: string;

    @ApiProperty({
        description:
            'Supabase URL and public (publishable) key to listen to the channel. `null` when the ' +
            'API has no key configured: in that case the app queries this route again every few ' +
            'seconds.',
        type: RealtimeConnectionDoc,
        nullable: true,
    })
    realtime: RealtimeConnectionDoc | null;

    @ApiProperty({
        description:
            "Driving path from the driver's position to the next stop, recomputed when they move " +
            'more than 150 meters. `null` when the ride has ended, or if the routing service is ' +
            'not configured or does not respond.',
        type: PlannedRouteDoc,
        nullable: true,
    })
    plannedRoute: PlannedRouteDoc | null;

    @ApiProperty({
        description:
            'Driving path from pickup to destination, sent only while the driver is heading to ' +
            'the pickup (`plannedRoute.target` equals `pickup`), so the map can show the full ' +
            'trip. In other cases it is `null`. The `target` field is not included.',
        type: PlannedRouteDoc,
        nullable: true,
    })
    rideRoute: PlannedRouteDoc | null;

    @ApiProperty({
        description:
            'Driving distance from pickup to destination, in meters, used to compute ride ' +
            'progress. `null` without the routing service or when the ride has ended.',
        nullable: true,
        example: 8935,
    })
    tripDistanceMeters: number | null;

    @ApiProperty({ type: TrackingDriverDoc, nullable: true })
    driver: TrackingDriverDoc | null;

    @ApiProperty({ type: TrackingVehicleDoc })
    vehicle: TrackingVehicleDoc;

    @ApiProperty({ type: TrackedLocationDoc, nullable: true })
    lastLocation: TrackedLocationDoc | null;

    @ApiProperty({
        description: 'All recorded positions, from oldest to newest.',
        type: [TrackedLocationDoc],
    })
    path: TrackedLocationDoc[];
}
