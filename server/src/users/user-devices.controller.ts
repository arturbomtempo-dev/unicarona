import { Body, Controller, Delete, HttpCode, HttpStatus, Put } from '@nestjs/common';
import {
    ApiBody,
    ApiNoContentResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ApiAuthenticated, ApiValidationError } from '../common/swagger/api-docs.decorators.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import {
    DeviceResponseDoc,
    RegisterDeviceBodyDoc,
    RemoveDeviceBodyDoc,
} from './dto/user-device.docs.js';
import {
    deviceTokenSchema,
    registerDeviceSchema,
    type DeviceTokenDto,
    type RegisterDeviceDto,
} from './dto/user-device.dto.js';
import { UserDevicesRepository } from './user-devices.repository.js';

@ApiTags('Devices')
@ApiAuthenticated()
@Controller('users/me/devices')
export class UserDevicesController {
    constructor(private readonly devices: UserDevicesRepository) {}

    @Put()
    @ApiOperation({
        summary: 'Link a device to the account',
        description:
            'Registers the Android FCM token on the account identified by the JWT. Repeating the ' +
            'same token updates the last synchronization date. If the device changed accounts, ' +
            'the link is transferred. Several tokens can belong to the same account. The token ' +
            'is not returned in the response.',
    })
    @ApiBody({ type: RegisterDeviceBodyDoc })
    @ApiOkResponse({ description: 'Link created or updated.', type: DeviceResponseDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [
            { field: 'fcmToken', message: 'Token do dispositivo inválido.' },
            { field: 'platform', message: 'Plataforma inválida.' },
        ],
    })
    async register(
        @CurrentUser() user: AuthenticatedUser,
        @Body(new ZodValidationPipe(registerDeviceSchema)) dto: RegisterDeviceDto
    ): Promise<DeviceResponseDoc> {
        const device = await this.devices.register(user.userId, dto.fcmToken);
        return {
            id: device.id,
            platform: 'android',
            createdAt: device.createdAt.toISOString(),
            lastSeenAt: device.lastSeenAt.toISOString(),
        };
    }

    @Delete()
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({
        summary: 'Unlink a device from the account',
        description:
            "Removes only the token that belongs to the JWT's account. Repeating the removal or " +
            'sending a token from another account also responds with no content. Use it on ' +
            'sign-out, when the permission is revoked or before registering a new token.',
    })
    @ApiBody({ type: RemoveDeviceBodyDoc })
    @ApiNoContentResponse({ description: 'Token unlinked, if it belonged to the account.' })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'fcmToken', message: 'Token do dispositivo inválido.' }],
    })
    async remove(
        @CurrentUser() user: AuthenticatedUser,
        @Body(new ZodValidationPipe(deviceTokenSchema)) dto: DeviceTokenDto
    ): Promise<void> {
        await this.devices.remove(user.userId, dto.fcmToken);
    }
}
