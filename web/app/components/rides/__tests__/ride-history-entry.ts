import type { RideHistoryEntry, RideHistoryPerson } from '@/lib/rides-api';

export const bruno: RideHistoryPerson = { id: 'u1', name: 'Bruno Andrade', avatarUrl: null };
export const camila: RideHistoryPerson = { id: 'u2', name: 'Camila Ribeiro', avatarUrl: null };
export const lucas: RideHistoryPerson = { id: 'u3', name: 'Lucas Fernandes', avatarUrl: null };

export function historyEntry(overrides: Partial<RideHistoryEntry> = {}): RideHistoryEntry {
    return {
        id: 'r1',
        origin: { label: 'Estação Gameleira', latitude: -19.9372, longitude: -43.9879 },
        destination: { label: 'PUC Minas', latitude: -19.9227, longitude: -43.9925 },
        departureAt: new Date(2026, 8, 15, 7, 20).toISOString(),
        seats: 3,
        vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
        price: { fareCents: 501, feeCents: 99, totalCents: 600 },
        status: 'completed',
        startedAt: new Date(2026, 8, 15, 7, 22).toISOString(),
        completedAt: new Date(2026, 8, 15, 7, 55).toISOString(),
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

export const asDriver = (
    passengers: RideHistoryPerson[],
    overrides: Partial<RideHistoryEntry> = {}
) =>
    historyEntry({
        role: 'driver',
        driver: camila,
        passengers,
        earnedCents: 1002,
        ...overrides,
    });
