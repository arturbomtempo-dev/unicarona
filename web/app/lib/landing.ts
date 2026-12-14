export interface LandingSection {
    id: string;
    label: string;
}

export const LANDING_SECTIONS: readonly LandingSection[] = [
    { id: 'como-funciona', label: 'Como funciona' },
    { id: 'recursos', label: 'Recursos' },
    { id: 'preco', label: 'Preço' },
    { id: 'seguranca', label: 'Segurança' },
];

export const SAMPLE_FARE_CENTS = 501;
export const CONVENIENCE_FEE_CENTS = 99;

export function rideTotalCents(fareCents: number, feeCents: number): number {
    return fareCents + feeCents;
}

export const SAMPLE_TOTAL_CENTS = rideTotalCents(SAMPLE_FARE_CENTS, CONVENIENCE_FEE_CENTS);

export const LAUNCH_UNIVERSITIES = ['PUC Minas', 'UFMG', 'CEFET-MG'] as const;
