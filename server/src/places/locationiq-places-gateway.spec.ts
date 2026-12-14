import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { LocationIqPlacesGateway } from './locationiq-places-gateway.js';
import { PlacesLookupError, PlacesNotConfiguredError } from './places-gateway.js';

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function gatewayWithKey(key: string | undefined) {
    const config = { get: () => key } as unknown as ConfigService<Env, true>;
    return new LocationIqPlacesGateway(config);
}

const PUC_BUILDING = {
    place_id: '320444194245',
    lat: '-19.9230977',
    lon: '-43.9933903',
    display_name: 'PUC Minas Carreiras - Prédio 17, Coração Eucarístico, Belo Horizonte, Brasil',
    display_place: 'PUC Minas Carreiras - Prédio 17',
    display_address: 'Coração Eucarístico, Belo Horizonte, Minas Gerais, Brasil',
    address: {
        road: 'Avenida Dom José Gaspar',
        house_number: '500',
        suburb: 'Coração Eucarístico',
        city: 'Belo Horizonte',
        state: 'Minas Gerais',
    },
};

describe('LocationIqPlacesGateway', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('maps LocationIQ places to suggestions with numeric coordinates', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValue(jsonResponse([PUC_BUILDING]));

        await expect(gatewayWithKey('pk.test').autocomplete('puc minas')).resolves.toEqual([
            {
                id: '320444194245',
                label: 'PUC Minas Carreiras - Prédio 17',
                description: 'Avenida Dom José Gaspar, 500, Coração Eucarístico, Belo Horizonte',
                latitude: -19.9230977,
                longitude: -43.9933903,
            },
        ]);

        const url = fetchMock.mock.calls[0][0] as URL;
        expect(url.origin + url.pathname).toBe('https://api.locationiq.com/v1/autocomplete');
        expect(url.searchParams.get('key')).toBe('pk.test');
        expect(url.searchParams.get('q')).toBe('puc minas');
        expect(url.searchParams.get('countrycodes')).toBe('br');
        expect(url.searchParams.get('limit')).toBe('10');
        expect(url.searchParams.get('bounded')).toBe('1');
    });

    it('returns each place once when LocationIQ repeats it', async () => {
        const square = {
            ...PUC_BUILDING,
            place_id: '1',
            lat: '-19.9319',
            lon: '-43.9381',
            display_place: 'Praça da Liberdade',
        };
        const nearbySquare = { ...square, place_id: '2', lat: '-19.9322', lon: '-43.9379' };
        const otherCitySquare = { ...square, place_id: '3', lat: '-19.7671', lon: '-44.0864' };
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse([square, nearbySquare, { ...square, place_id: '4' }, otherCitySquare])
        );

        const suggestions = await gatewayWithKey('pk.test').autocomplete('praca da liberdade');

        expect(suggestions.map((suggestion) => suggestion.id)).toEqual(['1', '3']);
    });

    it('returns at most five suggestions', async () => {
        const places = Array.from({ length: 10 }, (_, index) => ({
            ...PUC_BUILDING,
            place_id: String(index),
            display_place: `Lugar ${index}`,
        }));
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(places));

        await expect(gatewayWithKey('pk.test').autocomplete('lugar')).resolves.toHaveLength(5);
    });

    it('falls back to the display address when the address parts are missing', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse([{ ...PUC_BUILDING, address: undefined }])
        );

        const [suggestion] = await gatewayWithKey('pk.test').autocomplete('puc minas');
        expect(suggestion.description).toBe(
            'Coração Eucarístico, Belo Horizonte, Minas Gerais, Brasil'
        );
    });

    it('returns an empty list when LocationIQ finds nothing', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse({ error: 'Unable to geocode' }, 404)
        );

        await expect(gatewayWithKey('pk.test').autocomplete('xqzwvk')).resolves.toEqual([]);
    });

    it('refuses to call LocationIQ without a key', async () => {
        const fetchMock = vi.spyOn(globalThis, 'fetch');

        await expect(gatewayWithKey(undefined).autocomplete('puc minas')).rejects.toBeInstanceOf(
            PlacesNotConfiguredError
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        ['an invalid key', jsonResponse({ error: 'Invalid key' }, 401)],
        ['the rate limit', jsonResponse({ error: 'Rate Limited Second' }, 429)],
        ['a server error', jsonResponse({}, 500)],
        ['an unreadable body', new Response('<html>', { status: 200 })],
    ])('reports %s as a lookup failure', async (_, response) => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

        await expect(gatewayWithKey('pk.test').autocomplete('puc minas')).rejects.toBeInstanceOf(
            PlacesLookupError
        );
    });

    it('reports a network failure as a lookup failure', async () => {
        vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

        await expect(gatewayWithKey('pk.test').autocomplete('puc minas')).rejects.toBeInstanceOf(
            PlacesLookupError
        );
    });
});
