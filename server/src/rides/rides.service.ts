import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MessageBroker } from '../messaging/message-broker.js';
import { PushNotificationsService } from '../notifications/push-notifications.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { UsersRepository } from '../users/users.repository.js';
import {
    MAX_HISTORY_RESULTS,
    toRideHistoryEntry,
    type RideHistoryEntry,
} from './dto/ride-history-response.dto.js';
import { toRideResponse, type RideResponse } from './dto/ride-response.dto.js';
import { toRideSearchResult, type RideSearchResult } from './dto/ride-search-response.dto.js';
import {
    MAX_SEARCH_RESULTS,
    SEARCH_RADIUS_METERS,
    type SearchRidesQuery,
} from './dto/ride-search.dto.js';
import {
    MIN_DEPARTURE_LEAD_MINUTES,
    type CreateRideDto,
    type UpdateRideDto,
} from './dto/ride.dto.js';
import { RIDE_FARE_CENTS, RIDE_FEE_CENTS } from './ride-pricing.js';
import { RIDE_NO_SHOW_EVENT, type RideEventPayload } from './rides.events.js';
import { RideSeatsBelowApprovedError, RidesRepository } from './rides.repository.js';
import type { Ride } from './rides.table.js';
import { isPastStartDeadline, START_TOLERANCE_MINUTES } from './start-deadline.js';

export const USER_NOT_FOUND_MESSAGE = 'Usuário não encontrado.';
export const DRIVER_MODE_REQUIRED_MESSAGE =
    'Ative o modo motorista no perfil para oferecer caronas.';
export const RIDE_NOT_FOUND_MESSAGE = 'Carona não encontrada.';
export const RIDE_NOT_EDITABLE_MESSAGE = 'Só é possível alterar caronas que ainda não começaram.';
export const RIDE_ALREADY_CANCELLED_MESSAGE = 'Esta carona já foi cancelada.';
export const EMPTY_UPDATE_MESSAGE = 'Informe o novo horário ou a quantidade de vagas.';
export const RIDE_SEATS_BELOW_APPROVED_MESSAGE =
    'Não é possível deixar menos vagas do que as solicitações pendentes ou aprovadas.';
export const RIDE_START_EXPIRED_MESSAGE =
    `O prazo para iniciar acabou ${START_TOLERANCE_MINUTES} minutos depois do horário de ` +
    'saída. A carona é cancelada automaticamente e os passageiros são reembolsados.';

const REPUBLISH_AFTER_MS = 30_000;
export const RIDE_NOT_STARTABLE_MESSAGE = 'Esta corrida já foi iniciada ou concluída.';
export const RIDE_NOT_IN_PROGRESS_MESSAGE = 'Só é possível concluir uma corrida em andamento.';

@Injectable()
export class RidesService {
    private readonly logger = new Logger(RidesService.name);
    private readonly recentlyPublished = new Map<string, number>();

    constructor(
        private readonly rides: RidesRepository,
        private readonly users: UsersRepository,
        private readonly payments: PaymentsService,
        private readonly notifications: PushNotificationsService,
        private readonly broker: MessageBroker
    ) {}

    async create(driverId: string, dto: CreateRideDto): Promise<RideResponse> {
        const driver = await this.users.findById(driverId);
        if (!driver) {
            throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
        }
        if (!driver.offersRides) {
            throw new ForbiddenException(DRIVER_MODE_REQUIRED_MESSAGE);
        }

        const ride = await this.rides.create({
            id: randomUUID(),
            driverId,
            originLabel: dto.origin.label,
            originLocation: { latitude: dto.origin.latitude, longitude: dto.origin.longitude },
            destinationLabel: dto.destination.label,
            destinationLocation: {
                latitude: dto.destination.latitude,
                longitude: dto.destination.longitude,
            },
            departureAt: dto.departureAt,
            seats: dto.seats,
            vehicleModel: dto.vehicleModel,
            vehiclePlate: dto.vehiclePlate,
            fareCents: RIDE_FARE_CENTS,
            feeCents: RIDE_FEE_CENTS,
        });
        return toRideResponse(ride);
    }

    async listMine(driverId: string): Promise<RideResponse[]> {
        const rides = await this.rides.listActiveByDriver(driverId);
        return rides.map(toRideResponse);
    }

    async search(passengerId: string, query: SearchRidesQuery): Promise<RideSearchResult[]> {
        const rows = await this.rides.search({
            passengerId,
            origin: { latitude: query.originLatitude, longitude: query.originLongitude },
            destination: {
                latitude: query.destinationLatitude,
                longitude: query.destinationLongitude,
            },
            date: query.date,
            departingAfter: new Date(Date.now() + MIN_DEPARTURE_LEAD_MINUTES * 60_000),
            radiusMeters: SEARCH_RADIUS_METERS,
            limit: MAX_SEARCH_RESULTS,
        });
        return rows.map(toRideSearchResult);
    }

    async history(userId: string): Promise<RideHistoryEntry[]> {
        const rows = await this.rides.listHistory(userId, MAX_HISTORY_RESULTS);
        const ratings = await this.rides.listHistoryRatings(
            userId,
            rows.map((row) => row.ride.id)
        );
        return rows.map((row) => toRideHistoryEntry(row, userId, ratings));
    }

    async update(driverId: string, rideId: string, dto: UpdateRideDto): Promise<RideResponse> {
        if (dto.departureAt === undefined && dto.seats === undefined) {
            throw new BadRequestException(EMPTY_UPDATE_MESSAGE);
        }

        await this.findEditable(driverId, rideId);
        const updated = await this.rides
            .updatePublished(rideId, {
                departureAt: dto.departureAt,
                seats: dto.seats,
            })
            .catch((error: unknown) => {
                if (error instanceof RideSeatsBelowApprovedError) {
                    throw new ConflictException(RIDE_SEATS_BELOW_APPROVED_MESSAGE);
                }
                throw error;
            });
        if (!updated) {
            throw new ConflictException(RIDE_NOT_EDITABLE_MESSAGE);
        }
        return toRideResponse(updated);
    }

    async cancel(driverId: string, rideId: string): Promise<RideResponse> {
        await this.findEditable(driverId, rideId);
        const cancelled = await this.rides.updatePublished(rideId, {
            status: 'cancelled',
            cancelledAt: new Date(),
        });
        if (!cancelled) {
            throw new ConflictException(RIDE_NOT_EDITABLE_MESSAGE);
        }
        await this.payments.refundForRide(rideId);
        return toRideResponse(cancelled);
    }

    async start(driverId: string, rideId: string): Promise<RideResponse> {
        const ride = await this.findOwnedOrFail(driverId, rideId);
        this.assertNotCancelled(ride);
        if (ride.status !== 'published') {
            throw new ConflictException(RIDE_NOT_STARTABLE_MESSAGE);
        }
        const now = new Date();
        if (isPastStartDeadline(ride, now)) {
            throw new ConflictException(RIDE_START_EXPIRED_MESSAGE);
        }

        const started = await this.rides.start(rideId, now);
        if (!started) {
            throw new ConflictException(RIDE_NOT_STARTABLE_MESSAGE);
        }
        this.notifications.kick();
        return toRideResponse(started);
    }

    async complete(driverId: string, rideId: string): Promise<RideResponse> {
        const ride = await this.findOwnedOrFail(driverId, rideId);
        this.assertNotCancelled(ride);
        if (ride.status !== 'in_progress') {
            throw new ConflictException(RIDE_NOT_IN_PROGRESS_MESSAGE);
        }

        const completed = await this.rides.complete(rideId, new Date());
        if (!completed) {
            throw new ConflictException(RIDE_NOT_IN_PROGRESS_MESSAGE);
        }
        this.notifications.kick();
        return toRideResponse(completed);
    }

    async publishNoShowEvents(now = new Date()): Promise<number> {
        this.forgetStalePublications(now.getTime());
        const [overdue, unsettled] = await Promise.all([
            this.rides.listNoShow(now),
            this.rides.listUnsettledNoShow(),
        ]);
        let published = 0;
        for (const ride of [...overdue, ...unsettled]) {
            if (await this.publishNoShowEvent(ride.id, now.getTime())) published += 1;
        }
        return published;
    }

    async cancelForNoShow(rideId: string, now = new Date()): Promise<boolean> {
        const cancelled = await this.rides.cancelNoShow(rideId, now);
        const ride = cancelled ?? (await this.rides.findById(rideId));
        if (ride?.status !== 'cancelled_no_show') return false;

        await this.payments.refundForRide(rideId);
        if (!cancelled) return false;
        this.logger.log(`Ride ${rideId} cancelled because the driver did not start it`);
        this.notifications.kick();
        return true;
    }

    private async publishNoShowEvent(rideId: string, now: number): Promise<boolean> {
        const lastPublishedAt = this.recentlyPublished.get(rideId);
        if (lastPublishedAt !== undefined && now - lastPublishedAt < REPUBLISH_AFTER_MS) {
            return false;
        }
        try {
            await this.broker.publish<RideEventPayload>('rides', RIDE_NO_SHOW_EVENT, { rideId });
        } catch {
            this.logger.warn(`Ride event ${RIDE_NO_SHOW_EVENT} for ${rideId} was not published`);
            return false;
        }
        this.recentlyPublished.set(rideId, now);
        return true;
    }

    private forgetStalePublications(now: number): void {
        for (const [rideId, publishedAt] of this.recentlyPublished) {
            if (now - publishedAt >= REPUBLISH_AFTER_MS) this.recentlyPublished.delete(rideId);
        }
    }

    private async findOwnedOrFail(driverId: string, rideId: string): Promise<Ride> {
        const ride = await this.rides.findOwned(rideId, driverId);
        if (!ride) {
            throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);
        }
        return ride;
    }

    private assertNotCancelled(ride: Ride): void {
        if (ride.status === 'cancelled' || ride.status === 'cancelled_no_show') {
            throw new ConflictException(RIDE_ALREADY_CANCELLED_MESSAGE);
        }
    }

    private async findEditable(driverId: string, rideId: string): Promise<Ride> {
        const ride = await this.findOwnedOrFail(driverId, rideId);
        this.assertNotCancelled(ride);
        if (ride.status !== 'published') {
            throw new ConflictException(RIDE_NOT_EDITABLE_MESSAGE);
        }
        return ride;
    }
}
