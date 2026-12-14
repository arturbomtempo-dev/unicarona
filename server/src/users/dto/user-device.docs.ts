import { ApiProperty, ApiSchema } from '@nestjs/swagger';

@ApiSchema({ name: 'RegisterDeviceRequest', description: 'Registration of an Android device.' })
export class RegisterDeviceBodyDoc {
    @ApiProperty({
        description:
            'Native FCM token of this device. It can change and is unique across all accounts.',
        example: 'fcm_example_token_0123456789abcdef',
        minLength: 20,
        maxLength: 4096,
    })
    fcmToken: string;

    @ApiProperty({
        description: 'Device platform. In this version, Android only.',
        enum: ['android'],
        example: 'android',
    })
    platform: 'android';
}

@ApiSchema({
    name: 'RemoveDeviceRequest',
    description: 'FCM token to unlink from the current account.',
})
export class RemoveDeviceBodyDoc {
    @ApiProperty({
        description:
            'Native FCM token registered by the current account. A token from another account is ' +
            'not removed.',
        example: 'fcm_example_token_0123456789abcdef',
        minLength: 20,
        maxLength: 4096,
    })
    fcmToken: string;
}

@ApiSchema({ name: 'DeviceResponse', description: 'Device linked to the current account.' })
export class DeviceResponseDoc {
    @ApiProperty({ description: 'Link identifier.', format: 'uuid' })
    id: string;

    @ApiProperty({ description: 'Device platform.', enum: ['android'] })
    platform: 'android';

    @ApiProperty({ description: 'Link creation date.', format: 'date-time' })
    createdAt: string;

    @ApiProperty({ description: 'Last token synchronization.', format: 'date-time' })
    lastSeenAt: string;
}
