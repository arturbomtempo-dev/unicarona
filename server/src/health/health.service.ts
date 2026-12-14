import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';

export interface HealthStatus {
    status: 'ok';
    database: 'up';
    uptime: number;
    timestamp: string;
}

@Injectable()
export class HealthService {
    private readonly logger = new Logger(HealthService.name);

    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async check(): Promise<HealthStatus> {
        await this.pingDatabase();

        return {
            status: 'ok',
            database: 'up',
            uptime: Math.floor(process.uptime()),
            timestamp: new Date().toISOString(),
        };
    }

    private async pingDatabase(): Promise<void> {
        try {
            await this.db.execute(sql`select 1`);
        } catch (error) {
            this.logger.error('Database unreachable', error);
            throw new ServiceUnavailableException({
                status: 'error',
                database: 'down',
            });
        }
    }
}
