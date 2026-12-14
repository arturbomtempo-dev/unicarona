import { Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';

export const BCRYPT_COST = 12;

@Injectable()
export class PasswordHasher {
    hash(password: string): Promise<string> {
        return bcrypt.hash(password, BCRYPT_COST);
    }

    verify(password: string, hash: string): Promise<boolean> {
        return bcrypt.compare(password, hash);
    }
}
