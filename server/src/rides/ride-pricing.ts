export const RIDE_FARE_CENTS = 501;
export const RIDE_FEE_CENTS = 99;

export interface RidePrice {
    fareCents: number;
    feeCents: number;
    totalCents: number;
}

export function ridePrice(fareCents = RIDE_FARE_CENTS, feeCents = RIDE_FEE_CENTS): RidePrice {
    return { fareCents, feeCents, totalCents: fareCents + feeCents };
}
