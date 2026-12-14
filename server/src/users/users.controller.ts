import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Patch,
    Post,
    Res,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import {
    ApiBody,
    ApiConflictResponse,
    ApiConsumes,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiPayloadTooLargeResponse,
    ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { clearAuthCookies } from '../auth/auth-transport.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { AuthThrottlerGuard } from '../auth/guards/auth-throttler.guard.js';
import { NOT_OWNER_MESSAGE, OwnAccountGuard } from '../auth/guards/own-account.guard.js';
import {
    ApiAuthenticated,
    ApiTooManyAttempts,
    ApiValidationError,
} from '../common/swagger/api-docs.decorators.js';
import { ErrorResponseDoc } from '../common/swagger/error-responses.js';
import {
    VALIDATION_ERROR_MESSAGE,
    ZodValidationPipe,
} from '../common/validation/zod-validation.pipe.js';
import type { Env } from '../config/env.schema.js';
import {
    AVATAR_FIELD,
    AvatarUploadErrorsInterceptor,
    avatarUploadOptions,
} from './avatar-upload.js';
import { createUserSchema, type CreateUserDto } from './dto/create-user.dto.js';
import { updateUserSchema, type UpdateUserDto } from './dto/update-user.dto.js';
import type { UserResponse } from './dto/user-response.dto.js';
import { CreateUserBodyDoc, UpdateUserBodyDoc, UserResponseDoc } from './dto/user.docs.js';
import { UsersService } from './users.service.js';

const PHOTO_TOO_LARGE = {
    description: 'The photo exceeded 5 MB.',
    type: ErrorResponseDoc,
    example: {
        statusCode: 413,
        error: 'Payload Too Large',
        message: 'A foto de perfil deve ter no máximo 5 MB.',
    },
};

const USER_NOT_FOUND = {
    description: 'The account was deleted while the token was still valid.',
    type: ErrorResponseDoc,
    example: { statusCode: 404, error: 'Not Found', message: 'Usuário não encontrado.' },
};

@ApiTags('Users')
@Controller('users')
export class UsersController {
    private readonly secureCookies: boolean;

    constructor(
        private readonly usersService: UsersService,
        config: ConfigService<Env, true>
    ) {
        this.secureCookies = config.get('NODE_ENV', { infer: true }) === 'production';
    }

    @Public()
    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({
        summary: 'Sign up a user',
        description:
            "Creates the student's single account, which acts as both passenger and driver. Only " +
            'accepts an academic `.edu.br` email and stores the password with bcrypt. Public ' +
            'route. Send `multipart/form-data` to include the photo, or JSON without a photo.',
    })
    @ApiConsumes('multipart/form-data', 'application/json')
    @ApiBody({ type: CreateUserBodyDoc })
    @ApiCreatedResponse({
        description: 'Account created. The password is never returned in the response.',
        type: UserResponseDoc,
    })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [
            { field: 'email', message: 'E-mail institucional inválido.' },
            { field: 'cpf', message: 'Informe um CPF válido.' },
            {
                field: 'password',
                message: 'A senha deve ter pelo menos um caractere especial, como ! @ # $ %.',
            },
        ],
    })
    @ApiConflictResponse({
        description: 'An account with this email (case-insensitive) or this CPF already exists.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 409,
            error: 'Conflict',
            message: 'Já existe uma conta com este e-mail.',
        },
    })
    @ApiPayloadTooLargeResponse(PHOTO_TOO_LARGE)
    @UseInterceptors(
        AvatarUploadErrorsInterceptor,
        FileInterceptor(AVATAR_FIELD, avatarUploadOptions)
    )
    register(
        @Body(new ZodValidationPipe(createUserSchema)) dto: CreateUserDto,
        @UploadedFile() avatar?: Express.Multer.File
    ): Promise<UserResponse> {
        return this.usersService.register(dto, avatar?.buffer);
    }

    @Get('me')
    @ApiAuthenticated()
    @ApiOperation({
        summary: 'View my own profile',
        description:
            "Returns the data of the token's owner, including whether they are in driver mode " +
            '(`offersRides`).',
    })
    @ApiOkResponse({ description: "Logged-in user's data.", type: UserResponseDoc })
    @ApiNotFoundResponse(USER_NOT_FOUND)
    me(@CurrentUser() user: AuthenticatedUser): Promise<UserResponse> {
        return this.usersService.getProfile(user.userId);
    }

    @Patch(':id')
    @UseGuards(OwnAccountGuard, AuthThrottlerGuard)
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @ApiAuthenticated()
    @ApiOperation({
        summary: "Update a user's profile",
        description:
            'Partial update: send only what changed. The `id` in the URL must be the logged-in ' +
            "user's; another person's id responds `403`. Each field sent goes through the same " +
            'rules as sign-up. To change the password, also send `currentPassword` (the current ' +
            'password); when it changes, the session in use stays active and all other sessions ' +
            'of the account are ended. `offersRides` switches the profile perspective between ' +
            'driver (`true`) and passenger (`false`). To change the photo use ' +
            '`multipart/form-data`; to remove it, `removeAvatar=true`. An `id` that is not a ' +
            'UUID responds `400`.',
    })
    @ApiConsumes('multipart/form-data', 'application/json')
    @ApiBody({ type: UpdateUserBodyDoc })
    @ApiParam({
        name: 'id',
        description:
            "Id of the user to update. It must be the logged-in user's (the `id` from `GET " +
            '/api/users/me`).',
        format: 'uuid',
        example: '67fdf23b-7792-492d-a1ef-ed1733bce087',
    })
    @ApiOkResponse({ description: 'Profile updated.', type: UserResponseDoc })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [
            { field: 'phone', message: 'Informe um celular com DDD, como (31) 99999-9999.' },
            { field: 'cpf', message: 'Informe um CPF válido.' },
            { field: 'currentPassword', message: 'Senha atual incorreta.' },
        ],
    })
    @ApiConflictResponse({
        description: 'The new email or the new CPF already belongs to another account.',
        type: ErrorResponseDoc,
        example: {
            statusCode: 409,
            error: 'Conflict',
            message: 'Já existe uma conta com este e-mail.',
        },
    })
    @ApiForbiddenResponse({
        description: "The `id` in the URL is not the logged-in user's.",
        type: ErrorResponseDoc,
        example: { statusCode: 403, error: 'Forbidden', message: NOT_OWNER_MESSAGE },
    })
    @ApiPayloadTooLargeResponse(PHOTO_TOO_LARGE)
    @ApiNotFoundResponse(USER_NOT_FOUND)
    @ApiTooManyAttempts('10 per minute per user')
    @UseInterceptors(
        AvatarUploadErrorsInterceptor,
        FileInterceptor(AVATAR_FIELD, avatarUploadOptions)
    )
    update(
        @CurrentUser() user: AuthenticatedUser,
        @Body(new ZodValidationPipe(updateUserSchema)) dto: UpdateUserDto,
        @UploadedFile() avatar?: Express.Multer.File
    ): Promise<UserResponse> {
        return this.usersService.updateProfile(user.userId, user.sessionId, dto, avatar?.buffer);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @UseGuards(OwnAccountGuard)
    @ApiAuthenticated()
    @ApiOperation({
        summary: "Delete a user's account",
        description:
            'Permanent hard delete: removes the user, all sessions, the profile photo and the ' +
            'linked devices, and clears the login cookies. The `id` in the URL must be the ' +
            "logged-in user's; another person's id responds `403` and an `id` that is not a UUID " +
            'responds `400`. The email becomes free for a new sign-up. There is no way to undo ' +
            'it.',
    })
    @ApiParam({
        name: 'id',
        description:
            "Id of the user to delete. It must be the logged-in user's (the `id` from `GET " +
            '/api/users/me`).',
        format: 'uuid',
        example: '67fdf23b-7792-492d-a1ef-ed1733bce087',
    })
    @ApiValidationError({
        statusCode: 400,
        error: 'Bad Request',
        message: VALIDATION_ERROR_MESSAGE,
        errors: [{ field: 'id', message: 'Identificador de usuário inválido.' }],
    })
    @ApiForbiddenResponse({
        description: "The `id` in the URL is not the logged-in user's.",
        type: ErrorResponseDoc,
        example: { statusCode: 403, error: 'Forbidden', message: NOT_OWNER_MESSAGE },
    })
    @ApiNoContentResponse({ description: 'Account deleted.' })
    @ApiNotFoundResponse(USER_NOT_FOUND)
    async delete(
        @CurrentUser() user: AuthenticatedUser,
        @Res({ passthrough: true }) response: Response
    ): Promise<void> {
        await this.usersService.deleteAccount(user.userId);
        clearAuthCookies(response, this.secureCookies);
    }
}
