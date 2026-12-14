import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { ApiAuthenticated } from '../common/swagger/api-docs.decorators.js';
import type { MetricsResponse } from './dto/metrics-response.dto.js';
import { MetricsResponseDoc } from './dto/metrics.docs.js';
import { MetricsService } from './metrics.service.js';

@ApiTags('Metrics')
@ApiAuthenticated()
@Controller('metrics')
export class MetricsController {
    constructor(private readonly metrics: MetricsService) {}

    @Get('me')
    @ApiOperation({
        summary: 'Get my metrics as a driver and passenger',
        description:
            "Returns only the authenticated user's metrics in both roles, regardless of the " +
            'active perspective. Counts completed trips, approved participations and received ' +
            'ratings in the corresponding role. Values come exclusively from paid local payments ' +
            'of completed rides, without querying Asaas: the driver receives the net share and ' +
            'the passenger spends the total paid. Pending or refunding payments are not ' +
            'included. Monthly earnings use the completion date in the current month in São ' +
            'Paulo, with the departure time as reference for old records without a completion ' +
            'date. Without history, counts and values are zero; without ratings, the average is ' +
            'null.',
    })
    @ApiOkResponse({ description: 'Personal metrics in both roles.', type: MetricsResponseDoc })
    get(@CurrentUser() user: AuthenticatedUser): Promise<MetricsResponse> {
        return this.metrics.get(user.userId);
    }
}
