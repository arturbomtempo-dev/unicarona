import type { User } from '../users.table.js';

export interface UserResponse {
    id: string;
    name: string;
    email: string;
    phone: string;
    cpf: string | null;
    university: string;
    avatarUrl: string | null;
    status: User['status'];
    offersRides: boolean;
    createdAt: string;
}

export function toUserResponse(user: User): UserResponse {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        cpf: user.cpf,
        university: user.university,
        avatarUrl: user.avatarUrl,
        status: user.status,
        offersRides: user.offersRides,
        createdAt: user.createdAt.toISOString(),
    };
}
