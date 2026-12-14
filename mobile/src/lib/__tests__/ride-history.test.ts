import {
    filterRideHistory,
    groupRideHistoryByMonth,
    rideHistoryAmountCents,
    rideHistoryCounterpart,
    rideHistoryDate,
    rideHistoryRateeName,
    rideHistoryRateLabel,
    rideHistoryRatingStatus,
    recentRideHistory,
} from '../ride-history';
import type { RideHistoryEntry, RideHistoryPerson } from '../rides-api';

const bruno: RideHistoryPerson = { id: 'u1', name: 'Bruno Andrade', avatarUrl: null };
const camila: RideHistoryPerson = { id: 'u2', name: 'Camila Ribeiro', avatarUrl: null };
const lucas: RideHistoryPerson = { id: 'u3', name: 'Lucas Fernandes', avatarUrl: null };
const marina: RideHistoryPerson = { id: 'u4', name: 'Marina Costa', avatarUrl: null };

function ride(overrides: Partial<RideHistoryEntry> = {}): RideHistoryEntry {
    return {
        id: 'r1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: {
            label: 'PUC Minas - Campus Coração Eucarístico',
            latitude: -19.9227,
            longitude: -43.9925,
        },
        departureAt: '2026-09-15T10:20:00.000Z',
        seats: 3,
        vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
        price: { fareCents: 501, feeCents: 99, totalCents: 600 },
        status: 'completed',
        startedAt: '2026-09-15T10:22:00.000Z',
        completedAt: '2026-09-15T10:55:00.000Z',
        createdAt: '2026-09-10T12:00:00.000Z',
        updatedAt: '2026-09-15T10:55:00.000Z',
        role: 'passenger',
        driver: bruno,
        passengers: [],
        earnedCents: null,
        myRatings: [],
        receivedRatings: [],
        pendingRatingCount: 0,
        ...overrides,
    };
}

const asDriver = (passengers: RideHistoryPerson[], earnedCents = 0) =>
    ride({ role: 'driver', driver: camila, passengers, earnedCents });

describe('recentRideHistory', () => {
    it('selects the three latest completed rides of the chosen role across all dates', () => {
        const old = ride({ id: 'old', completedAt: '2026-08-01T10:00:00.000Z' });
        const middle = ride({ id: 'middle', completedAt: '2026-09-01T10:00:00.000Z' });
        const latest = ride({ id: 'latest', completedAt: '2026-12-05T10:00:00.000Z' });
        const fallback = ride({ id: 'fallback', completedAt: null });
        const offered = asDriver([lucas], 501);
        const cancelled = ride({ id: 'cancelled', status: 'cancelled' });
        const ongoing = ride({ id: 'ongoing', status: 'in_progress' });
        const input = [old, middle, latest, offered, cancelled, ongoing, fallback];
        const originalOrder = [...input];

        expect(recentRideHistory(input, 'passenger')).toEqual({
            rides: [latest, fallback, middle],
            hasMore: true,
        });
        expect(recentRideHistory(input, 'driver')).toEqual({ rides: [offered], hasMore: false });
        expect(input).toEqual(originalOrder);
    });

    it.each([0, 1, 2, 3, 4])(
        'shows view more only when %i rides exceed the visible limit',
        (count) => {
            const rides = Array.from({ length: count }, (_, index) =>
                ride({ id: `ride-${index}` })
            );
            const result = recentRideHistory(rides, 'passenger');
            expect(result.rides).toHaveLength(Math.min(3, count));
            expect(result.hasMore).toBe(count > 3);
        }
    );
});

describe('rideHistoryDate', () => {
    it('uses the moment the ride was completed', () => {
        expect(rideHistoryDate(ride())).toEqual(new Date('2026-09-15T10:55:00.000Z'));
    });

    it('falls back to the departure when the completion time is missing', () => {
        expect(rideHistoryDate(ride({ completedAt: null }))).toEqual(
            new Date('2026-09-15T10:20:00.000Z')
        );
    });
});

describe('filterRideHistory', () => {
    it('keeps only the rides of the chosen role, in the same order', () => {
        const taken = ride({ id: 'taken' });
        const offered = asDriver([lucas]);
        const older = ride({ id: 'older' });

        expect(filterRideHistory([taken, offered, older], 'passenger')).toEqual([taken, older]);
        expect(filterRideHistory([taken, offered, older], 'driver')).toEqual([offered]);
    });
});

describe('groupRideHistoryByMonth', () => {
    it('groups consecutive rides by the month they were completed, keeping the order', () => {
        const september = [
            ride({ id: 'a', completedAt: '2026-09-15T13:00:00.000Z' }),
            ride({ id: 'b', completedAt: '2026-09-02T13:00:00.000Z' }),
        ];
        const august = ride({ id: 'c', completedAt: '2026-08-25T13:00:00.000Z' });

        expect(groupRideHistoryByMonth([...september, august])).toEqual([
            { key: '2026-09', title: 'Setembro de 2026', rides: september },
            { key: '2026-08', title: 'Agosto de 2026', rides: [august] },
        ]);
    });

    it('separates the same month of different years', () => {
        const months = groupRideHistoryByMonth([
            ride({ completedAt: '2026-01-10T13:00:00.000Z' }),
            ride({ completedAt: '2025-01-10T13:00:00.000Z' }),
        ]);

        expect(months.map((month) => month.title)).toEqual(['Janeiro de 2026', 'Janeiro de 2025']);
    });

    it('returns no month for an empty history', () => {
        expect(groupRideHistoryByMonth([])).toEqual([]);
    });
});

describe('rideHistoryAmountCents', () => {
    it('shows what the passenger paid', () => {
        expect(rideHistoryAmountCents(ride())).toBe(600);
    });

    it('shows what the driver received', () => {
        expect(rideHistoryAmountCents(asDriver([lucas, marina], 1002))).toBe(1002);
    });

    it('shows zero for a driver who has not received yet', () => {
        expect(rideHistoryAmountCents(ride({ role: 'driver', earnedCents: null }))).toBe(0);
    });
});

describe('rideHistoryCounterpart', () => {
    it('names the driver for the passenger', () => {
        expect(rideHistoryCounterpart(ride())).toBe('por Bruno Andrade');
    });

    it('names the passengers for the driver', () => {
        expect(rideHistoryCounterpart(asDriver([lucas]))).toBe('com Lucas Fernandes');
        expect(rideHistoryCounterpart(asDriver([lucas, marina]))).toBe(
            'com Lucas Fernandes e Marina Costa'
        );
    });

    it('summarizes three or more passengers', () => {
        expect(rideHistoryCounterpart(asDriver([lucas, marina, bruno]))).toBe(
            'com Lucas Fernandes e mais 2'
        );
    });

    it('says nothing when the driver had no approved passenger', () => {
        expect(rideHistoryCounterpart(asDriver([]))).toBeNull();
    });
});

describe('rideHistoryRatingStatus', () => {
    const given = { rateeId: 'u1', score: 5, comment: null, createdAt: '2026-09-15T11:00:00.000Z' };

    it('asks for a rating while someone is still missing one', () => {
        expect(rideHistoryRatingStatus(ride({ pendingRatingCount: 1 }))).toBe('pending');
        expect(
            rideHistoryRatingStatus(
                ride({ role: 'driver', myRatings: [given], pendingRatingCount: 1 })
            )
        ).toBe('pending');
    });

    it('marks the ride as rated once everyone was rated', () => {
        expect(rideHistoryRatingStatus(ride({ myRatings: [given] }))).toBe('rated');
    });

    it('says nothing when there was nobody to rate', () => {
        expect(rideHistoryRatingStatus(asDriver([]))).toBeNull();
    });
});

describe('rideHistoryRateeName', () => {
    it('finds the driver or the passenger who received the rating', () => {
        const offered = asDriver([lucas, marina]);

        expect(rideHistoryRateeName(ride(), bruno.id)).toBe('Bruno Andrade');
        expect(rideHistoryRateeName(offered, marina.id)).toBe('Marina Costa');
        expect(rideHistoryRateeName(offered, 'unknown')).toBe('Participante');
    });
});

describe('rideHistoryRateLabel', () => {
    it('names who is left to rate', () => {
        expect(rideHistoryRateLabel(ride({ pendingRatingCount: 1 }))).toBe('Avaliar motorista');
        expect(rideHistoryRateLabel({ ...asDriver([lucas]), pendingRatingCount: 1 })).toBe(
            'Avaliar passageiro'
        );
        expect(rideHistoryRateLabel({ ...asDriver([lucas, marina]), pendingRatingCount: 2 })).toBe(
            'Avaliar passageiros'
        );
    });
});
