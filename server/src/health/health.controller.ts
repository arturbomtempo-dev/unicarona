import { Controller, Get } from '@nestjs/common';
import {
    ApiOkResponse,
    ApiOperation,
    ApiProperty,
    ApiSchema,
    ApiServiceUnavailableResponse,
    ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator.js';
import { HealthService } from './health.service.js';

@ApiSchema({ name: 'HealthStatus', description: 'API and database status.' })
class HealthResponseDoc {
    @ApiProperty({ description: 'API status.', enum: ['ok'], example: 'ok' })
    status: 'ok';

    @ApiProperty({ description: 'Database status.', enum: ['up'], example: 'up' })
    database: 'up';

    @ApiProperty({ description: 'Seconds since the API started.', example: 3600 })
    uptime: number;

    @ApiProperty({ description: 'Time of the check (ISO 8601, UTC).', format: 'date-time' })
    timestamp: string;
}

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
    constructor(private readonly health: HealthService) {}

    @Get()
    @ApiOperation({
        summary: 'Check whether the API and database are up',
        description:
            'Public route, used by the hosting provider (Render) as a health check and by the ' +
            'server status card of the web and mobile apps. It is never redirected to HTTPS so ' +
            'the hosting provider can always query it.',
    })
    @ApiOkResponse({ description: 'API and database responding.', type: HealthResponseDoc })
    @ApiServiceUnavailableResponse({
        description: 'The API is up, but the database did not respond.',
        example: { status: 'error', database: 'down' },
    })
    check() {
        return this.health.check();
    }
}
