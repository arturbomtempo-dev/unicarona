import type { Href } from 'expo-router';

export interface PublicProfile {
    id: string;
    name: string;
    university: string;
    avatarUrl: string | null;
    rating: number | null;
    ridesCount: number;
}

export type PublicProfileParams = {
    id: string;
    name?: string;
    university?: string;
    avatarUrl?: string;
    rating?: string;
    ridesCount?: string;
};

function profileHref(
    pathname: '/motorista/[id]' | '/passageiro/[id]',
    profile: PublicProfile
): Href {
    const params: PublicProfileParams = {
        id: profile.id,
        name: profile.name,
        university: profile.university,
        ridesCount: String(profile.ridesCount),
    };
    if (profile.avatarUrl) params.avatarUrl = profile.avatarUrl;
    if (profile.rating !== null) params.rating = String(profile.rating);
    return { pathname, params };
}

export function driverProfileHref(profile: PublicProfile): Href {
    return profileHref('/motorista/[id]', profile);
}

export function passengerProfileHref(profile: PublicProfile): Href {
    return profileHref('/passageiro/[id]', profile);
}

export function parsePublicProfile(params: PublicProfileParams): PublicProfile {
    const rating = Number(params.rating);
    const ridesCount = Number(params.ridesCount);
    return {
        id: params.id,
        name: params.name ?? '',
        university: params.university ?? '',
        avatarUrl: params.avatarUrl || null,
        rating: params.rating && Number.isFinite(rating) ? rating : null,
        ridesCount: Number.isFinite(ridesCount) ? ridesCount : 0,
    };
}

export function formatRating(rating: number): string {
    return rating.toFixed(1).replace('.', ',');
}
