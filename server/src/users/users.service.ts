import {
    BadRequestException,
    ConflictException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SessionsRepository } from '../auth/sessions.repository.js';
import { validationError } from '../common/validation/zod-validation.pipe.js';
import { FileStorage, type StoredFile } from '../storage/file-storage.js';
import { AVATAR_CONTENT_TYPE, AvatarProcessor, InvalidImageError } from './avatar-processor.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import { toUserResponse, type UserResponse } from './dto/user-response.dto.js';
import { PasswordHasher } from './password-hasher.js';
import {
    CpfAlreadyInUseError,
    EmailAlreadyInUseError,
    UsersRepository,
} from './users.repository.js';
import type { User } from './users.table.js';

const EMAIL_IN_USE_MESSAGE = 'Já existe uma conta com este e-mail.';
export const CPF_IN_USE_MESSAGE = 'Já existe uma conta com este CPF.';
const USER_NOT_FOUND_MESSAGE = 'Usuário não encontrado.';

@Injectable()
export class UsersService {
    private readonly logger = new Logger(UsersService.name);

    constructor(
        private readonly users: UsersRepository,
        private readonly passwordHasher: PasswordHasher,
        private readonly avatarProcessor: AvatarProcessor,
        private readonly storage: FileStorage,
        private readonly sessions: SessionsRepository
    ) {}

    async register(dto: CreateUserDto, avatar?: Buffer): Promise<UserResponse> {
        if (await this.users.existsByEmail(dto.email)) {
            throw new ConflictException(EMAIL_IN_USE_MESSAGE);
        }
        if (await this.users.existsByCpf(dto.cpf)) {
            throw new ConflictException(CPF_IN_USE_MESSAGE);
        }

        const [avatarImage, passwordHash] = await Promise.all([
            avatar ? this.processAvatar(avatar) : undefined,
            this.passwordHasher.hash(dto.password),
        ]);

        const id = randomUUID();
        const storedAvatar = avatarImage ? await this.uploadAvatar(id, avatarImage) : undefined;

        try {
            const user = await this.users.create({
                id,
                name: dto.name,
                email: dto.email,
                phone: dto.phone,
                cpf: dto.cpf,
                university: dto.university,
                passwordHash,
                avatarUrl: storedAvatar?.publicUrl ?? null,
            });

            this.logger.log(`User ${user.id} registered`);
            return toUserResponse(user);
        } catch (error) {
            await this.discard(storedAvatar);

            if (error instanceof EmailAlreadyInUseError) {
                throw new ConflictException(EMAIL_IN_USE_MESSAGE);
            }
            if (error instanceof CpfAlreadyInUseError) {
                throw new ConflictException(CPF_IN_USE_MESSAGE);
            }
            throw error;
        }
    }

    async getProfile(userId: string): Promise<UserResponse> {
        const user = await this.users.findById(userId);

        if (!user) {
            throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
        }

        return toUserResponse(user);
    }

    async updateProfile(
        userId: string,
        currentSessionId: string,
        { removeAvatar, currentPassword, password, ...changes }: UpdateUserDto,
        avatar?: Buffer
    ): Promise<UserResponse> {
        if (avatar && removeAvatar) {
            throw validationError([
                {
                    field: 'avatar',
                    message: 'Envie uma foto nova ou peça para remover a atual, não os dois.',
                },
            ]);
        }

        const hasChanges =
            password !== undefined || Object.values(changes).some((value) => value !== undefined);

        if (!hasChanges && !avatar && !removeAvatar) {
            throw new BadRequestException('Informe ao menos um dado para atualizar.');
        }

        const current = await this.users.findById(userId);

        if (!current) {
            throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
        }

        const emailChanged = changes.email !== undefined && changes.email !== current.email;
        const passwordChanged = password !== undefined;

        if (passwordChanged) {
            await this.assertCurrentPassword(current, currentPassword);
        }

        if (emailChanged && (await this.users.existsByEmail(changes.email!))) {
            throw new ConflictException(EMAIL_IN_USE_MESSAGE);
        }

        if (
            changes.cpf !== undefined &&
            changes.cpf !== current.cpf &&
            (await this.users.existsByCpf(changes.cpf, userId))
        ) {
            throw new ConflictException(CPF_IN_USE_MESSAGE);
        }

        const newAvatar = avatar
            ? await this.uploadAvatar(userId, await this.processAvatar(avatar))
            : undefined;
        const avatarUrl = newAvatar ? newAvatar.publicUrl : removeAvatar ? null : undefined;
        const passwordHash =
            password !== undefined ? await this.passwordHasher.hash(password) : undefined;

        let updated: User | undefined;
        try {
            updated = await this.users.update(userId, { ...changes, avatarUrl, passwordHash });
        } catch (error) {
            await this.discard(newAvatar);
            if (error instanceof EmailAlreadyInUseError) {
                throw new ConflictException(EMAIL_IN_USE_MESSAGE);
            }
            if (error instanceof CpfAlreadyInUseError) {
                throw new ConflictException(CPF_IN_USE_MESSAGE);
            }
            throw error;
        }

        if (!updated) {
            await this.discard(newAvatar);
            throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
        }

        if (avatarUrl !== undefined && current.avatarUrl && current.avatarUrl !== avatarUrl) {
            await this.removeAvatarByUrl(current.avatarUrl);
        }

        if (passwordChanged) {
            await this.sessions.revokeOthers(userId, currentSessionId);
            this.logger.log(`User ${userId} changed their password; other sessions revoked`);
        }

        this.logger.log(`User ${userId} updated their profile`);
        return toUserResponse(updated);
    }

    async deleteAccount(userId: string): Promise<void> {
        const deleted = await this.users.delete(userId);

        if (!deleted) {
            throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
        }

        if (deleted.avatarUrl) {
            await this.removeAvatarByUrl(deleted.avatarUrl);
        }

        this.logger.log(`User ${userId} deleted their account`);
    }

    private async assertCurrentPassword(user: User, currentPassword?: string): Promise<void> {
        const matches =
            currentPassword !== undefined &&
            (await this.passwordHasher.verify(currentPassword, user.passwordHash));

        if (!matches) {
            throw validationError([
                { field: 'currentPassword', message: 'Senha atual incorreta.' },
            ]);
        }
    }

    private uploadAvatar(userId: string, image: Buffer): Promise<StoredFile> {
        return this.storage.upload(
            `users/${userId}/${randomUUID()}.webp`,
            image,
            AVATAR_CONTENT_TYPE
        );
    }

    private async removeAvatarByUrl(publicUrl: string): Promise<void> {
        const path = this.storage.pathFromPublicUrl(publicUrl);

        if (path) {
            await this.storage.remove(path);
        }
    }

    private async processAvatar(avatar: Buffer): Promise<Buffer> {
        try {
            return await this.avatarProcessor.process(avatar);
        } catch (error) {
            if (error instanceof InvalidImageError) {
                throw validationError([
                    { field: 'avatar', message: 'Envie uma imagem JPG, PNG ou WebP válida.' },
                ]);
            }
            throw error;
        }
    }

    private async discard(file: StoredFile | undefined): Promise<void> {
        if (file) {
            await this.storage.remove(file.path);
        }
    }
}
