import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { LocationIqRoutePlanner } from './route-planner.js';

const API_KEY = 'pk.locationiq-secret';

const GAMELEIRA = { latitude: -19.9372, longitude: -43.9879 };
const PUC_CORACAO_EUCARISTICO = { latitude: -19.9227, longitude: -43.9925 };

function plannerWithKey(key: string | undefined) {
    const config = { get: () => key } as unknown as ConfigService<Env, true>;
    return new LocationIqRoutePlanner(config);
}

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

const drivingRoute = {
    code: 'Ok',
    routes: [
        {
            distance: 2481.7,
            duration: 412.4,
            geometry: {
                type: 'LineString',
                coordinates: [
                    [-43.9879, -19.9372],
                    [-43.9901, -19.9301],
                    [-43.9925, -19.9227],
                ],
            },
        },
        {
            distance: 3100,
            duration: 600,
            geometry: { type: 'LineString', coordinates: [[-43.9, -19.9]] },
        },
    ],
};

describe('LocationIqRoutePlanner', () => {
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('asks LocationIQ for the full driving route, longitude first, as GeoJSON', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValue(jsonResponse(drivingRoute));
        const timeout = vi.spyOn(AbortSignal, 'timeout');

        await plannerWithKey(API_KEY).plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO);

        const url = fetchMock.mock.calls[0][0] as URL;
        expect(`${url.origin}${url.pathname}`).toBe(
            'https://us1.locationiq.com/v1/directions/driving/-43.9879,-19.9372;-43.9925,-19.9227'
        );
        expect(Object.fromEntries(url.searchParams)).toEqual({
            key: API_KEY,
            overview: 'full',
            geometries: 'geojson',
            steps: 'false',
        });
        expect(timeout).toHaveBeenCalledWith(6000);
    });

    it('turns the GeoJSON path into points and rounds the distance and the duration', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(drivingRoute));

        await expect(
            plannerWithKey(API_KEY).plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO)
        ).resolves.toEqual({
            path: [
                { latitude: -19.9372, longitude: -43.9879 },
                { latitude: -19.9301, longitude: -43.9901 },
                { latitude: -19.9227, longitude: -43.9925 },
            ],
            distanceMeters: 2482,
            durationSeconds: 412,
        });
    });

    it('does not call LocationIQ without a key, so tracking works with no route drawn', async () => {
        const fetchMock = vi.spyOn(globalThis, 'fetch');

        await expect(
            plannerWithKey(undefined).plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO)
        ).resolves.toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([401, 429, 500])(
        'returns no route and logs only the status when LocationIQ answers %i',
        async (status) => {
            vi.spyOn(globalThis, 'fetch').mockResolvedValue(
                jsonResponse({ error: 'Invalid key' }, status)
            );

            await expect(
                plannerWithKey(API_KEY).plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO)
            ).resolves.toBeNull();
            expect(warn).toHaveBeenCalledWith(`LocationIQ directions responded ${status}`);
        }
    );

    it.each([
        ['there is no road between the points', { code: 'NoRoute', routes: [] }],
        [
            'LocationIQ reports an error even if it sends a route',
            { ...drivingRoute, code: 'NoSegment' },
        ],
        ['the answer has no route', { code: 'Ok' }],
        ['the route has no geometry', { code: 'Ok', routes: [{ distance: 10, duration: 5 }] }],
        [
            'the route path is empty',
            { code: 'Ok', routes: [{ distance: 10, duration: 5, geometry: { coordinates: [] } }] },
        ],
    ])('returns no route when %s', async (_, body) => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(body));

        await expect(
            plannerWithKey(API_KEY).plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO)
        ).resolves.toBeNull();
    });

    it.each([
        ['the network fails', () => Promise.reject(new TypeError('fetch failed'))],
        [
            'LocationIQ takes longer than 6 seconds',
            () => Promise.reject(new DOMException('The operation timed out', 'TimeoutError')),
        ],
        [
            'the answer is not JSON',
            () => Promise.resolve(new Response('<html>Bad gateway</html>', { status: 200 })),
        ],
    ])('returns no route instead of failing when %s', async (_, respond) => {
        vi.spyOn(globalThis, 'fetch').mockImplementation(respond);

        await expect(
            plannerWithKey(API_KEY).plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO)
        ).resolves.toBeNull();
        expect(warn).toHaveBeenCalledWith('LocationIQ directions is unreachable');
    });

    it('never writes the LocationIQ key in the logs', async () => {
        vi.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse({}, 403))
            .mockRejectedValueOnce(new TypeError(`request to ?key=${API_KEY} failed`));
        const planner = plannerWithKey(API_KEY);

        await planner.plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO);
        await planner.plan(GAMELEIRA, PUC_CORACAO_EUCARISTICO);

        expect(warn).toHaveBeenCalledTimes(2);
        expect(JSON.stringify(warn.mock.calls)).not.toContain(API_KEY);
    });
});
