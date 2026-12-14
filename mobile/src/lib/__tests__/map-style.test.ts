import {
    boundsAround,
    headingAlong,
    metersPerPoint,
    routeAhead,
    withBackground,
    withoutIcons,
    withReadableLabels,
} from '../map-style';

const palette = { text: '#fafafa', secondaryText: '#a1a1aa', halo: '#09090b' };

describe('map style', () => {
    it('lightens only the text labels of the dark map', () => {
        const style = withReadableLabels(
            {
                layers: [
                    { id: 'water', type: 'fill', paint: { 'fill-color': '#000' } },
                    { id: 'place_city', type: 'symbol', layout: { 'text-field': '{name}' } },
                    {
                        id: 'highway_name_other',
                        type: 'symbol',
                        layout: { 'text-field': '{name}' },
                    },
                    { id: 'road_oneway', type: 'symbol', layout: { 'icon-image': 'oneway' } },
                ],
            },
            palette
        );

        expect(style.layers[0].paint).toEqual({ 'fill-color': '#000' });
        expect(style.layers[1].paint).toMatchObject({
            'text-color': '#fafafa',
            'text-halo-color': '#09090b',
        });
        expect(style.layers[2].paint).toMatchObject({ 'text-color': '#a1a1aa' });
        expect(style.layers[3].paint).toBeUndefined();
    });

    it('frames every point of the ride', () => {
        expect(
            boundsAround([
                { latitude: -19.93, longitude: -43.99 },
                { latitude: -19.92, longitude: -43.98 },
            ])
        ).toEqual([-43.99, -19.93, -43.98, -19.92]);
        expect(boundsAround([])).toBeNull();
    });

    it('drops points of interest and paints the background', () => {
        const style = withBackground(
            withoutIcons({
                layers: [
                    { id: 'background', type: 'background', paint: { 'background-color': 'gray' } },
                    { id: 'poi_transit', type: 'symbol' },
                    { id: 'airport', type: 'symbol' },
                    { id: 'road', type: 'line' },
                ],
            }),
            'white'
        );

        expect(style.layers.map((layer) => layer.id)).toEqual(['background', 'road']);
        expect(style.layers[0].paint).toEqual({ 'background-color': 'white' });
    });

    it('starts the route at the car and keeps only what is ahead', () => {
        const route = [
            { latitude: -19.95, longitude: -43.97 },
            { latitude: -19.94, longitude: -43.97 },
            { latitude: -19.93, longitude: -43.97 },
        ];

        expect(routeAhead(route, { latitude: -19.9401, longitude: -43.97 })).toEqual([
            { latitude: -19.9401, longitude: -43.97 },
            { latitude: -19.93, longitude: -43.97 },
        ]);
        expect(routeAhead(route, { latitude: -19.5, longitude: -43.5 })).toBe(route);
        expect(routeAhead(route, null)).toBe(route);
    });

    it('points the car where it is going and ignores GPS jitter', () => {
        const north = headingAlong([
            { latitude: -19.95, longitude: -43.97 },
            { latitude: -19.94, longitude: -43.97 },
        ]);
        const east = headingAlong([
            { latitude: -19.95, longitude: -43.97 },
            { latitude: -19.95, longitude: -43.96 },
            { latitude: -19.95, longitude: -43.95999 },
        ]);

        expect(north).toBeCloseTo(0, 0);
        expect(east).toBeCloseTo(90, 0);
        expect(headingAlong([{ latitude: -19.95, longitude: -43.97 }])).toBeNull();
    });

    it('starts the line at the front of the car instead of under it', () => {
        const straight = [
            { latitude: -19.95, longitude: -43.97 },
            { latitude: -19.94, longitude: -43.97 },
        ];
        const ahead = routeAhead(straight, straight[0], 100);

        expect(ahead[0].latitude).toBeCloseTo(-19.95 + 100 / 111_195, 5);
        expect(ahead.at(-1)).toEqual(straight[1]);
        expect(routeAhead(straight, straight[0], 5_000)).toEqual([]);
    });

    it('converts screen points to meters for the current zoom', () => {
        expect(metersPerPoint(0, 0)).toBeCloseTo(78_271.5, 0);
        expect(metersPerPoint(0, 16)).toBeCloseTo(1.19, 2);
    });
});
