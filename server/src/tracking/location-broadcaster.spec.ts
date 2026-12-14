import { SupabaseLocationBroadcaster, type BroadcastLocation } from './location-broadcaster.js';
import { LOCATION_EVENT } from './tracking-window.js';

const SUPABASE_URL = 'https://project.supabase.co';
const SERVICE_ROLE_KEY = 'service-role-secret';
const CHANNEL = 'ride:6f1c2a9e-secret-token';

const position: BroadcastLocation = {
    latitude: -19.9301,
    longitude: -43.9901,
    accuracyMeters: 8,
    recordedAt: '2026-11-20T12:00:05.000Z',
};

function broadcaster() {
    return new SupabaseLocationBroadcaster(SUPABASE_URL, SERVICE_ROLE_KEY, LOCATION_EVENT);
}

describe('SupabaseLocationBroadcaster', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('sends the position to the ride channel through the Realtime broadcast endpoint', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValue(new Response(null, { status: 202 }));

        await broadcaster().publish(CHANNEL, position);

        const [url, rawInit] = fetchMock.mock.calls[0];
        const init = rawInit as RequestInit;
        expect(url).toBe(`${SUPABASE_URL}/realtime/v1/api/broadcast`);
        expect(init.method).toBe('POST');
        expect(init.headers).toEqual({
            apikey: SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json',
        });
        expect(JSON.parse(init.body as string)).toEqual({
            messages: [{ topic: CHANNEL, event: 'location', payload: position, private: false }],
        });
    });

    it('sends a position without accuracy as null', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValue(new Response(null, { status: 202 }));

        await broadcaster().publish(CHANNEL, { ...position, accuracyMeters: null });

        const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
        expect(body.messages[0].payload.accuracyMeters).toBeNull();
    });

    it('gives up after 5 seconds, so a slow Supabase does not hold the driver request', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 202 }));
        const timeout = vi.spyOn(AbortSignal, 'timeout');

        await broadcaster().publish(CHANNEL, position);

        expect(timeout).toHaveBeenCalledWith(5_000);
    });

    it.each([200, 202])('accepts the %i answer of Supabase', async (status) => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status }));

        await expect(broadcaster().publish(CHANNEL, position)).resolves.toBeUndefined();
    });

    it.each([401, 429, 500])(
        'fails with the status when Supabase answers %i, without the service key',
        async (status) => {
            vi.spyOn(globalThis, 'fetch').mockResolvedValue(
                new Response('{"message":"Invalid API key"}', { status })
            );

            const failure = (await broadcaster()
                .publish(CHANNEL, position)
                .catch((error: unknown) => error)) as Error;

            expect(failure.message).toBe(
                `Supabase Realtime broadcast failed with status ${status}`
            );
            expect(failure.message).not.toContain(SERVICE_ROLE_KEY);
        }
    );

    it('lets a network failure reach the tracking service, which keeps the position', async () => {
        const offline = new TypeError('fetch failed');
        vi.spyOn(globalThis, 'fetch').mockRejectedValue(offline);

        await expect(broadcaster().publish(CHANNEL, position)).rejects.toBe(offline);
    });
});
