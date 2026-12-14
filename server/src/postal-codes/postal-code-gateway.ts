export interface PostalCodeAddress {
    postalCode: string;
    address: string;
    province: string;
    city: string;
    state: string;
}

export class PostalCodeLookupError extends Error {}

export abstract class PostalCodeGateway {
    abstract find(postalCode: string): Promise<PostalCodeAddress | null>;
}
