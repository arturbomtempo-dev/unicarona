import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { SessionsModule } from '../auth/sessions.module.js';
import { AvatarProcessor } from './avatar-processor.js';
import { PasswordHasher } from './password-hasher.js';
import { UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';
import { UserDevicesController } from './user-devices.controller.js';
import { UserDevicesRepository } from './user-devices.repository.js';

@Module({
    imports: [SessionsModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
    controllers: [UsersController, UserDevicesController],
    providers: [
        UsersService,
        UsersRepository,
        UserDevicesRepository,
        PasswordHasher,
        AvatarProcessor,
    ],
    exports: [UsersRepository, UserDevicesRepository, PasswordHasher],
})
export class UsersModule {}
