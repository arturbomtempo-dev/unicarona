import {
    ConflictException,
    ForbiddenException,
    HttpException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PushNotificationsService } from '../notifications/push-notifications.service.js';
import { PaymentChargeFailedError, PaymentsService } from '../payments/payments.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { MIN_DEPARTURE_LEAD_MINUTES } from '../rides/dto/ride.dto.js';
import type { CreateRideRequestDto } from './dto/ride-request.dto.js';
import {
    toRideRequestResponse,
    type RideRequestResponse,
} from './dto/ride-request-response.dto.js';
import {
    ActiveRideRequestExistsError,
    OwnRideRequestError,
    RideDepartureTooSoonError,
    RideMissingError,
    RideRequestCancelClosedError,
    RideRequestNoSeatsError,
    RideRequestNotCancellableError,
    RideRequestNotFoundError,
    RideRequestNotPendingError,
    RideRequestOwnershipError,
    RideRequestRideNotOpenError,
    RideRequestsRepository,
} from './ride-requests.repository.js';

export const CPF_REQUIRED_MESSAGE =
    'Informe o seu CPF no perfil para solicitar uma carona. Ele é necessário para gerar o PIX.';
export const RIDE_NOT_FOUND_MESSAGE = 'Carona não encontrada.';
export const RIDE_NOT_REQUESTABLE_MESSAGE =
    'Só é possível solicitar caronas publicadas que ainda não começaram.';
export const RIDE_DEPARTURE_TOO_SOON_MESSAGE =
    'Só é possível solicitar caronas que partem daqui a mais de ' +
    `${MIN_DEPARTURE_LEAD_MINUTES} minutos.`;
export const OWN_RIDE_REQUEST_MESSAGE = 'Você não pode solicitar a própria carona.';
export const DUPLICATE_REQUEST_MESSAGE = 'Você já tem uma solicitação ativa para esta carona.';
export const REQUEST_NOT_FOUND_MESSAGE = 'Solicitação não encontrada.';
export const REQUEST_NOT_PENDING_MESSAGE =
    'Só é possível responder solicitações que ainda estão pendentes.';
export const REQUEST_NO_SEATS_MESSAGE = 'Esta carona não tem mais vagas disponíveis.';
export const REQUEST_RIDE_NOT_OPEN_MESSAGE =
    'Só é possível aprovar solicitações de caronas que ainda não começaram.';
export const REQUEST_REJECT_CLOSED_MESSAGE =
    'Só é possível recusar solicitações de caronas que ainda não começaram.';
export const REQUEST_NOT_CANCELLABLE_MESSAGE =
    'Só é possível cancelar solicitações pendentes ou aprovadas.';
export const REQUEST_CANCEL_CLOSED_MESSAGE =
    'Não é possível cancelar depois que a corrida já começou.';

@Injectable()
export class RideRequestsService {
    constructor(
        private readonly rideRequests: RideRequestsRepository,
        private readonly notifications: PushNotificationsService,
        private readonly payments: PaymentsService,
        private readonly users: UsersRepository
    ) {}

    async create(passengerId: string, dto: CreateRideRequestDto): Promise<RideRequestResponse> {
        const passenger = await this.users.findById(passengerId);
        if (!passenger?.cpf) {
            throw new ConflictException(CPF_REQUIRED_MESSAGE);
        }
        try {
            const created = await this.rideRequests.createForPassenger(
                {
                    id: randomUUID(),
                    rideId: dto.rideId,
                    passengerId,
                },
                new Date(Date.now() + MIN_DEPARTURE_LEAD_MINUTES * 60_000)
            );
            this.notifications.kick();
            return this.requireDetailed(created.id);
        } catch (error) {
            if (error instanceof RideMissingError) {
                throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);
            }
            if (error instanceof OwnRideRequestError) {
                throw new ForbiddenException(OWN_RIDE_REQUEST_MESSAGE);
            }
            if (error instanceof RideRequestRideNotOpenError) {
                throw new ConflictException(RIDE_NOT_REQUESTABLE_MESSAGE);
            }
            if (error instanceof RideDepartureTooSoonError) {
                throw new ConflictException(RIDE_DEPARTURE_TOO_SOON_MESSAGE);
            }
            if (error instanceof ActiveRideRequestExistsError) {
                throw new ConflictException(DUPLICATE_REQUEST_MESSAGE);
            }
            if (error instanceof RideRequestNoSeatsError) {
                throw new ConflictException(REQUEST_NO_SEATS_MESSAGE);
            }
            throw error;
        }
    }

    async listMine(passengerId: string): Promise<RideRequestResponse[]> {
        const rows = await this.rideRequests.listByPassenger(passengerId);
        return rows.map(toRideRequestResponse);
    }

    async listIncoming(driverId: string): Promise<RideRequestResponse[]> {
        const rows = await this.rideRequests.listIncomingByDriver(driverId);
        return rows.map(toRideRequestResponse);
    }

    async approve(driverId: string, requestId: string): Promise<RideRequestResponse> {
        try {
            const updated = await this.rideRequests.approveForDriver(requestId, driverId);
            await this.chargeOrRevert(updated.id);
            await this.rideRequests.enqueueApprovedNotification(updated.id);
            this.notifications.kick();
            return this.requireDetailed(updated.id);
        } catch (error) {
            throw this.mapDriverDecisionError(error);
        }
    }

    async reject(driverId: string, requestId: string): Promise<RideRequestResponse> {
        try {
            const updated = await this.rideRequests.rejectForDriver(requestId, driverId);
            this.notifications.kick();
            return this.requireDetailed(updated.id);
        } catch (error) {
            if (error instanceof RideRequestRideNotOpenError) {
                throw new ConflictException(REQUEST_REJECT_CLOSED_MESSAGE);
            }
            throw this.mapDriverDecisionError(error);
        }
    }

    async cancel(passengerId: string, requestId: string): Promise<RideRequestResponse> {
        try {
            const updated = await this.rideRequests.cancelForPassenger(requestId, passengerId);
            this.notifications.kick();
            await this.payments.refundForRequest(updated.id);
            return this.requireDetailed(updated.id);
        } catch (error) {
            if (
                error instanceof RideRequestOwnershipError ||
                error instanceof RideRequestNotFoundError
            ) {
                throw new NotFoundException(REQUEST_NOT_FOUND_MESSAGE);
            }
            if (error instanceof RideRequestNotCancellableError) {
                throw new ConflictException(REQUEST_NOT_CANCELLABLE_MESSAGE);
            }
            if (error instanceof RideRequestCancelClosedError) {
                throw new ConflictException(REQUEST_CANCEL_CLOSED_MESSAGE);
            }
            throw error;
        }
    }

    private async requireDetailed(id: string): Promise<RideRequestResponse> {
        const row = await this.rideRequests.findDetailedById(id);
        if (!row) {
            throw new NotFoundException(REQUEST_NOT_FOUND_MESSAGE);
        }
        return toRideRequestResponse(row);
    }

    private async chargeOrRevert(requestId: string): Promise<void> {
        try {
            await this.payments.chargeApprovedRequest(requestId);
        } catch (error) {
            await this.rideRequests.revertApproval(requestId);
            if (error instanceof PaymentChargeFailedError) {
                throw this.payments.toBadGateway();
            }
            throw error;
        }
    }

    private mapDriverDecisionError(error: unknown): never {
        if (error instanceof HttpException) {
            throw error;
        }
        if (
            error instanceof RideRequestOwnershipError ||
            error instanceof RideRequestNotFoundError
        ) {
            throw new NotFoundException(REQUEST_NOT_FOUND_MESSAGE);
        }
        if (error instanceof RideRequestNotPendingError) {
            throw new ConflictException(REQUEST_NOT_PENDING_MESSAGE);
        }
        if (error instanceof RideRequestNoSeatsError) {
            throw new ConflictException(REQUEST_NO_SEATS_MESSAGE);
        }
        if (error instanceof RideRequestRideNotOpenError) {
            throw new ConflictException(REQUEST_RIDE_NOT_OPEN_MESSAGE);
        }
        throw error;
    }
}
