import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { CreateRatingDto } from './dto/rating.dto.js';
import {
    toRatingResponse,
    type RatingPerson,
    type PendingRatingResponse,
    type RatingResponse,
    type RatingTargetResponse,
    type RideRatingsResponse,
} from './dto/rating-response.dto.js';
import { RatingAlreadyExistsError, RatingsRepository } from './ratings.repository.js';

const MAX_PENDING_RIDES = 20;
const MAX_GIVEN_RATINGS = 200;

export const RIDE_NOT_FOUND_MESSAGE = 'Carona não encontrada.';
export const RATEE_NOT_FOUND_MESSAGE = 'Essa pessoa não participou desta carona com você.';
export const RIDE_NOT_COMPLETED_MESSAGE =
    'Só é possível avaliar depois que a carona for concluída.';
export const ALREADY_RATED_MESSAGE = 'Você já avaliou essa pessoa nesta carona.';

@Injectable()
export class RatingsService {
    constructor(private readonly ratings: RatingsRepository) {}

    private async counterparts(
        userId: string,
        rideId: string
    ): Promise<{ status: string; people: { user: RatingPerson; role: 'driver' | 'passenger' }[] }> {
        const ride = await this.ratings.findRide(rideId);
        if (!ride) throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);

        if (ride.driverId === userId) {
            const passengers = await this.ratings.listApprovedPassengers(rideId);
            return {
                status: ride.status,
                people: passengers.map((user) => ({ user, role: 'passenger' as const })),
            };
        }

        const passengers = await this.ratings.listApprovedPassengers(rideId);
        if (!passengers.some((passenger) => passenger.id === userId)) {
            throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);
        }
        const driver = await this.ratings.findDriver(ride.driverId);
        if (!driver) throw new NotFoundException(RIDE_NOT_FOUND_MESSAGE);
        return { status: ride.status, people: [{ user: driver, role: 'driver' }] };
    }

    async list(userId: string, rideId: string): Promise<RideRatingsResponse> {
        const { status, people } = await this.counterparts(userId, rideId);
        const given = await this.ratings.listByRater(rideId, userId);
        const targets: RatingTargetResponse[] = people.map(({ user, role }) => {
            const rating = given.find((item) => item.rateeId === user.id);
            return { user, role, rating: rating ? toRatingResponse(rating) : null };
        });
        return { rideId, canRate: status === 'completed', targets };
    }

    async listPending(userId: string): Promise<PendingRatingResponse[]> {
        const completed = await this.ratings.listCompletedRidesOf(userId, MAX_PENDING_RIDES);
        const withTargets = await Promise.all(
            completed.map(async (ride) => ({ ride, ratings: await this.list(userId, ride.id) }))
        );
        return withTargets
            .map(({ ride, ratings }) => ({
                rideId: ride.id,
                origin: { label: ride.originLabel, ...ride.originLocation },
                destination: { label: ride.destinationLabel, ...ride.destinationLocation },
                departureAt: ride.departureAt.toISOString(),
                completedAt: ride.completedAt?.toISOString() ?? null,
                targets: ratings.targets.filter((target) => target.rating === null),
            }))
            .filter((item) => item.targets.length > 0);
    }

    async listGiven(userId: string): Promise<RatingResponse[]> {
        const given = await this.ratings.listGivenBy(userId, MAX_GIVEN_RATINGS);
        return given.map(toRatingResponse);
    }

    async create(userId: string, rideId: string, dto: CreateRatingDto): Promise<RatingResponse> {
        const { status, people } = await this.counterparts(userId, rideId);
        if (!people.some(({ user }) => user.id === dto.rateeId)) {
            throw new NotFoundException(RATEE_NOT_FOUND_MESSAGE);
        }
        if (status !== 'completed') {
            throw new ConflictException(RIDE_NOT_COMPLETED_MESSAGE);
        }
        try {
            const created = await this.ratings.insert({
                id: randomUUID(),
                rideId,
                raterId: userId,
                rateeId: dto.rateeId,
                score: dto.score,
                comment: dto.comment,
            });
            return toRatingResponse(created);
        } catch (error) {
            if (error instanceof RatingAlreadyExistsError) {
                throw new ConflictException(ALREADY_RATED_MESSAGE);
            }
            throw error;
        }
    }
}
