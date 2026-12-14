import { Inject, Injectable } from '@nestjs/common';
import { eq, sql, type SQL } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { payments } from '../payments/payments.table.js';
import { ratings } from '../ratings/ratings.table.js';
import { rideRequests } from '../ride-requests/ride-requests.table.js';
import { rides } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';
import type { MetricsResponse } from './dto/metrics-response.dto.js';

export const METRICS_TIME_ZONE = 'America/Sao_Paulo';

const qualifiedSubquery = <T>(query: SQL<T>): SQL<T> => sql<T>`${query}`;

const approvedParticipation = (userId: string): SQL => sql`exists (
    select 1 from ${rideRequests}
    where ${rideRequests.rideId} = ${rides.id}
      and ${rideRequests.passengerId} = ${userId}
      and ${rideRequests.status} = 'approved'
)`;

const receivedRatings = (userId: string, role: 'driver' | 'passenger'): SQL => sql`
    from ${ratings}
    inner join ${rides} on ${rides.id} = ${ratings.rideId}
    where ${ratings.rateeId} = ${userId}
      and ${rides.status} = 'completed'
      and ${role === 'driver' ? sql`${rides.driverId} = ${userId}` : sql`${rides.driverId} <> ${userId} and ${approvedParticipation(userId)}`}
`;

const settledPayments = (userId: string, role: 'driver' | 'passenger'): SQL => sql`
    from ${payments}
    inner join ${rideRequests} on ${rideRequests.id} = ${payments.requestId}
    inner join ${rides} on ${rides.id} = ${rideRequests.rideId}
    where ${payments.status} = 'paid'
      and ${rideRequests.status} = 'approved'
      and ${rides.status} = 'completed'
      and ${role === 'driver' ? sql`${rides.driverId} = ${userId} and ${payments.driverId} = ${userId}` : sql`${rideRequests.passengerId} = ${userId} and ${payments.passengerId} = ${userId}`}
`;

@Injectable()
export class MetricsService {
    constructor(@Inject(DRIZZLE) private readonly db: Database) {}

    async get(userId: string, now = new Date()): Promise<MetricsResponse> {
        const localMonth = sql`date_trunc('month', ${now.toISOString()}::timestamptz at time zone ${METRICS_TIME_ZONE})`;
        const startAt = sql`(${localMonth} at time zone ${METRICS_TIME_ZONE})`;
        const endAt = sql`((${localMonth} + interval '1 month') at time zone ${METRICS_TIME_ZONE})`;
        const driverPayments = settledPayments(userId, 'driver');
        const passengerPayments = settledPayments(userId, 'passenger');
        const driverRatings = receivedRatings(userId, 'driver');
        const passengerRatings = receivedRatings(userId, 'passenger');
        const completionDate = sql`coalesce(${rides.completedAt}, ${rides.departureAt})`;

        const [row] = await this.db
            .select({
                driverCompletedRides: qualifiedSubquery(sql<number>`(
                    select count(*) from ${rides}
                    where ${rides.driverId} = ${userId} and ${rides.status} = 'completed'
                )`).mapWith(Number),
                passengersTransported: qualifiedSubquery(sql<number>`(
                    select count(*) from ${rideRequests}
                    inner join ${rides} on ${rides.id} = ${rideRequests.rideId}
                    where ${rides.driverId} = ${userId}
                      and ${rides.status} = 'completed'
                      and ${rideRequests.status} = 'approved'
                )`).mapWith(Number),
                driverAverageRating: qualifiedSubquery(sql<number | null>`(
                    select round(avg(${ratings.score}), 2) ${driverRatings}
                )`).mapWith(Number),
                driverRatingCount: qualifiedSubquery(sql<number>`(
                    select count(*) ${driverRatings}
                )`).mapWith(Number),
                totalEarnedCents: qualifiedSubquery(sql<number>`(
                    select coalesce(sum(${payments.driverShareCents}), 0) ${driverPayments}
                )`).mapWith(Number),
                monthlyEarningsCents: qualifiedSubquery(sql<number>`(
                    select coalesce(sum(${payments.driverShareCents}), 0) ${driverPayments}
                      and ${completionDate} >= ${startAt} and ${completionDate} < ${endAt}
                )`).mapWith(Number),
                passengerCompletedRides: qualifiedSubquery(sql<number>`(
                    select count(*) from ${rides}
                    where ${rides.status} = 'completed' and ${rides.driverId} <> ${userId}
                      and ${approvedParticipation(userId)}
                )`).mapWith(Number),
                passengerAverageRating: qualifiedSubquery(sql<number | null>`(
                    select round(avg(${ratings.score}), 2) ${passengerRatings}
                )`).mapWith(Number),
                passengerRatingCount: qualifiedSubquery(sql<number>`(
                    select count(*) ${passengerRatings}
                )`).mapWith(Number),
                totalSpentCents: qualifiedSubquery(sql<number>`(
                    select coalesce(sum(${payments.amountCents}), 0) ${passengerPayments}
                )`).mapWith(Number),
                monthStartAt: sql<string>`to_char(${startAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
                monthEndAt: sql<string>`to_char(${endAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
            })
            .from(users)
            .where(eq(users.id, userId));

        return {
            driver: {
                completedRides: row.driverCompletedRides,
                passengersTransported: row.passengersTransported,
                averageRating: row.driverAverageRating,
                ratingCount: row.driverRatingCount,
                totalEarnedCents: row.totalEarnedCents,
                monthlyEarningsCents: row.monthlyEarningsCents,
            },
            passenger: {
                completedRides: row.passengerCompletedRides,
                averageRating: row.passengerAverageRating,
                ratingCount: row.passengerRatingCount,
                totalSpentCents: row.totalSpentCents,
            },
            month: {
                startAt: row.monthStartAt,
                endAt: row.monthEndAt,
                timeZone: METRICS_TIME_ZONE,
            },
        };
    }
}
