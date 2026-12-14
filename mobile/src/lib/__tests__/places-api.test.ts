import { ApiError, type ApiClient } from '../api-client';
import { isSamePlace, searchPlaceSuggestions, type PlaceSuggestion } from '../places-api';

const puc: PlaceSuggestion = {
    id: '2',
    label: 'PUC Minas',
    description: 'Coração Eucarístico, Belo Horizonte',
    latitude: -19.9227,
    longitude: -43.9925,
};

function apiWith(get: jest.Mock) {
    return { get } as unknown as ApiClient;
}

describe('places api', () => {
    it('asks for suggestions with the trimmed and encoded text', async () => {
        const get = jest.fn().mockResolvedValue([puc]);

        await expect(searchPlaceSuggestions(apiWith(get), '  PUC Coração ')).resolves.toEqual([
            puc,
        ]);
        expect(get).toHaveBeenCalledWith('/places/autocomplete?q=PUC%20Cora%C3%A7%C3%A3o');
    });

    it('turns an unavailable search into an error with the message to show', async () => {
        const get = jest.fn().mockRejectedValue(
            new ApiError('http', 'Unavailable', {
                status: 503,
                serverMessage: 'A busca de endereço está indisponível no momento.',
            })
        );

        await expect(searchPlaceSuggestions(apiWith(get), 'PUC')).rejects.toThrow(
            'A busca de endereço está indisponível no momento.'
        );
    });

    it('compares places by their coordinates', () => {
        expect(isSamePlace(puc, { latitude: -19.9227, longitude: -43.9925 })).toBe(true);
        expect(isSamePlace(puc, { latitude: -19.9372, longitude: -43.9925 })).toBe(false);
    });
});
