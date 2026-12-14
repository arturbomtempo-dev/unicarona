import { PostalCodeLookupError } from './postal-code-gateway.js';
import { ViaCepPostalCodeGateway } from './viacep-postal-code-gateway.js';

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

describe('ViaCepPostalCodeGateway', () => {
    const gateway = new ViaCepPostalCodeGateway();

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('maps the ViaCEP fields to the address', async () => {
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse({
                cep: '30535-901',
                logradouro: 'Avenida Dom José Gaspar',
                bairro: 'Coração Eucarístico',
                localidade: 'Belo Horizonte',
                uf: 'MG',
            })
        );

        await expect(gateway.find('30535901')).resolves.toEqual({
            postalCode: '30535901',
            address: 'Avenida Dom José Gaspar',
            province: 'Coração Eucarístico',
            city: 'Belo Horizonte',
            state: 'MG',
        });
        expect(fetchMock.mock.calls[0][0]).toBe('https://viacep.com.br/ws/30535901/json/');
    });

    it('returns empty text for the fields a generic postal code does not have', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            jsonResponse({ logradouro: '', bairro: '', localidade: 'Itabira', uf: 'MG' })
        );

        await expect(gateway.find('35900000')).resolves.toEqual({
            postalCode: '35900000',
            address: '',
            province: '',
            city: 'Itabira',
            state: 'MG',
        });
    });

    it('returns null when the postal code does not exist', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ erro: true }));

        await expect(gateway.find('99999999')).resolves.toBeNull();
    });

    it('returns null when ViaCEP rejects the format', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(
            new Response('Bad Request', { status: 400 })
        );

        await expect(gateway.find('12345678')).resolves.toBeNull();
    });

    it.each([
        ['an error status', () => new Response('oops', { status: 503 })],
        ['an unreadable body', () => new Response('<html>', { status: 200 })],
    ])('fails with a lookup error on %s', async (_label, respond) => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(respond());

        await expect(gateway.find('30535901')).rejects.toBeInstanceOf(PostalCodeLookupError);
    });

    it('fails with a lookup error when ViaCEP is unreachable', async () => {
        vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

        await expect(gateway.find('30535901')).rejects.toBeInstanceOf(PostalCodeLookupError);
    });
});
