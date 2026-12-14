import type { MapProps } from '@maplibre/maplibre-react-native';

export const MAP_STYLE_URL = {
    light: 'https://tiles.openfreemap.org/styles/positron',
    dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

export type MapStyle = MapProps['mapStyle'];
export type LngLatPoint = { latitude: number; longitude: number };

interface LabelPalette {
    text: string;
    secondaryText: string;
    halo: string;
}

interface MapPalette extends LabelPalette {
    background: string;
}

interface StyleLayer {
    id: string;
    type: string;
    layout?: Record<string, unknown>;
    paint?: Record<string, unknown>;
}

const SECONDARY_LABEL_LAYERS = /name|oneway/;
const ICON_LAYERS = /^poi|^airport$/;
const ROUTE_SNAP_METERS = 300;

const loadedStyles = new Map<string, MapStyle>();

export function withoutIcons<T extends { layers: StyleLayer[] }>(style: T): T {
    return { ...style, layers: style.layers.filter((layer) => !ICON_LAYERS.test(layer.id)) };
}

export function withBackground<T extends { layers: StyleLayer[] }>(style: T, color: string): T {
    return {
        ...style,
        layers: style.layers.map((layer) =>
            layer.type === 'background'
                ? { ...layer, paint: { ...layer.paint, 'background-color': color } }
                : layer
        ),
    };
}

export function withReadableLabels<T extends { layers: StyleLayer[] }>(
    style: T,
    palette: LabelPalette
): T {
    return {
        ...style,
        layers: style.layers.map((layer) =>
            layer.type === 'symbol' && layer.layout?.['text-field']
                ? {
                      ...layer,
                      paint: {
                          ...layer.paint,
                          'text-color': SECONDARY_LABEL_LAYERS.test(layer.id)
                              ? palette.secondaryText
                              : palette.text,
                          'text-halo-color': palette.halo,
                          'text-halo-width': 1.5,
                      },
                  }
                : layer
        ),
    };
}

export async function loadMapStyle(
    theme: 'light' | 'dark',
    palette: MapPalette
): Promise<MapStyle> {
    const key = `${theme}:${JSON.stringify(palette)}`;
    const cached = loadedStyles.get(key);
    if (cached) return cached;
    const response = await fetch(MAP_STYLE_URL[theme]);
    if (!response.ok) throw new Error(`Map style responded ${response.status}`);
    const base = withoutIcons((await response.json()) as { layers: StyleLayer[] });
    const style = (theme === 'dark'
        ? withReadableLabels(base, palette)
        : withBackground(base, palette.background)) as unknown as MapStyle;
    loadedStyles.set(key, style);
    return style;
}

function metersBetween(a: LngLatPoint, b: LngLatPoint): number {
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
    const haversine =
        Math.sin(toRadians(b.latitude - a.latitude) / 2) ** 2 +
        Math.cos(toRadians(a.latitude)) *
            Math.cos(toRadians(b.latitude)) *
            Math.sin(toRadians(b.longitude - a.longitude) / 2) ** 2;
    return 2 * 6_371_000 * Math.asin(Math.sqrt(haversine));
}

export function metersPerPoint(latitude: number, zoom: number): number {
    return (78_271.517 * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom;
}

function trimStart(line: LngLatPoint[], meters: number): LngLatPoint[] {
    let left = meters;
    for (let index = 1; index < line.length; index++) {
        const from = line[index - 1];
        const to = line[index];
        const segment = metersBetween(from, to);
        if (segment >= left) {
            const ratio = segment === 0 ? 0 : left / segment;
            return [
                {
                    latitude: from.latitude + (to.latitude - from.latitude) * ratio,
                    longitude: from.longitude + (to.longitude - from.longitude) * ratio,
                },
                ...line.slice(index),
            ];
        }
        left -= segment;
    }
    return [];
}

export function routeAhead(
    route: LngLatPoint[],
    driver: LngLatPoint | null,
    skipMeters = 0
): LngLatPoint[] {
    if (!driver || route.length < 2) return route;
    let nearest = 0;
    let nearestDistance = Infinity;
    route.forEach((point, index) => {
        const distance = metersBetween(point, driver);
        if (distance < nearestDistance) {
            nearest = index;
            nearestDistance = distance;
        }
    });
    if (nearestDistance > ROUTE_SNAP_METERS) return route;
    const ahead = [driver, ...route.slice(nearest + 1)];
    return skipMeters > 0 ? trimStart(ahead, skipMeters) : ahead;
}

export function boundsAround(
    points: LngLatPoint[]
): [west: number, south: number, east: number, north: number] | null {
    if (points.length === 0) return null;
    const longitudes = points.map((point) => point.longitude);
    const latitudes = points.map((point) => point.latitude);
    return [
        Math.min(...longitudes),
        Math.min(...latitudes),
        Math.max(...longitudes),
        Math.max(...latitudes),
    ];
}

const HEADING_MIN_METERS = 8;

export function headingAlong(points: LngLatPoint[]): number | null {
    const last = points.at(-1);
    if (!last) return null;
    for (let index = points.length - 2; index >= 0; index--) {
        const previous = points[index];
        if (metersBetween(previous, last) < HEADING_MIN_METERS) continue;
        const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
        const fromLatitude = toRadians(previous.latitude);
        const toLatitude = toRadians(last.latitude);
        const deltaLongitude = toRadians(last.longitude - previous.longitude);
        const y = Math.sin(deltaLongitude) * Math.cos(toLatitude);
        const x =
            Math.cos(fromLatitude) * Math.sin(toLatitude) -
            Math.sin(fromLatitude) * Math.cos(toLatitude) * Math.cos(deltaLongitude);
        return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    }
    return null;
}
