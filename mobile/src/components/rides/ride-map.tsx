import {
    Camera,
    GeoJSONSource,
    Images,
    Layer,
    Map,
    type CameraRef,
} from '@maplibre/maplibre-react-native';
import { Crosshair } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import carMarkerDark from '../../../assets/images/car-marker-dark.png';
import carMarkerLight from '../../../assets/images/car-marker-light.png';
import destinationMarkerDark from '../../../assets/images/ride-destination-dark.png';
import destinationMarkerLight from '../../../assets/images/ride-destination-light.png';
import originMarkerDark from '../../../assets/images/ride-origin-dark.png';
import originMarkerLight from '../../../assets/images/ride-origin-light.png';
import { useGlide } from '@/hooks/use-glide';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import {
    boundsAround,
    loadMapStyle,
    metersPerPoint,
    MAP_STYLE_URL,
    routeAhead,
    type LngLatPoint,
    type MapStyle,
} from '@/lib/map-style';

export interface RideMapProps {
    origin: LngLatPoint;
    destination: LngLatPoint;
    plannedRoute?: LngLatPoint[];
    onwardRoute?: LngLatPoint[];
    driver: LngLatPoint | null;
    heading?: number | null;
    bottomInset?: number;
    className?: string;
}

type MapBounds = NonNullable<ReturnType<typeof boundsAround>>;

const MAP_FILL = { flex: 1 } as const;
const CAMERA_PADDING = { top: 72, right: 40, bottom: 40, left: 40 };
const ATTRIBUTION_POSITION = { top: 8, right: 8 };
const RECENTER_DURATION_MS = 600;
const CAR_FRONT_POINTS = 17;
const CAR_ICON_SIZE = 20 / 90;
const STOP_ICON_SIZE = 32 / 96;
const MAP_IMAGES = {
    'car-marker-light': carMarkerLight,
    'car-marker-dark': carMarkerDark,
    'ride-origin-light': originMarkerLight,
    'ride-origin-dark': originMarkerDark,
    'ride-destination-light': destinationMarkerLight,
    'ride-destination-dark': destinationMarkerDark,
};

const toLngLat = (point: LngLatPoint): [number, number] => [point.longitude, point.latitude];

const pointOf = (point: LngLatPoint): GeoJSON.Feature<GeoJSON.Point> => ({
    type: 'Feature',
    properties: {},
    geometry: { type: 'Point', coordinates: toLngLat(point) },
});

const lineOf = (points: LngLatPoint[]): GeoJSON.Feature<GeoJSON.LineString> => ({
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points.map(toLngLat) },
});

export function RideMap({
    origin,
    destination,
    plannedRoute = [],
    onwardRoute = [],
    driver,
    heading = null,
    bottomInset = 0,
    className,
}: RideMapProps) {
    const { theme, colors } = useTheme();
    const camera = useRef<CameraRef>(null);

    const bounds = useMemo<MapBounds>(
        () =>
            boundsAround([
                origin,
                destination,
                ...plannedRoute,
                ...onwardRoute,
                ...(driver ? [driver] : []),
            ]) ?? [origin.longitude, origin.latitude, destination.longitude, destination.latitude],
        [origin, destination, plannedRoute, onwardRoute, driver]
    );
    const padding = useMemo(
        () => ({ ...CAMERA_PADDING, bottom: CAMERA_PADDING.bottom + bottomInset }),
        [bottomInset]
    );
    const [initialView] = useState(() => ({ bounds, padding }));
    const shownDriver = useGlide(driver);
    const driverPoint = useMemo<GeoJSON.Feature<GeoJSON.Point> | null>(
        () =>
            shownDriver
                ? {
                      type: 'Feature',
                      properties: {},
                      geometry: { type: 'Point', coordinates: toLngLat(shownDriver) },
                  }
                : null,
        [shownDriver]
    );
    const [zoom, setZoom] = useState<number | null>(null);
    const carFrontMeters =
        shownDriver && zoom !== null
            ? CAR_FRONT_POINTS * metersPerPoint(shownDriver.latitude, zoom)
            : 0;
    const ahead = useMemo(
        () => routeAhead(plannedRoute, shownDriver, carFrontMeters),
        [plannedRoute, shownDriver, carFrontMeters]
    );
    const planned = useMemo(() => lineOf(ahead), [ahead]);
    const onward = useMemo(() => lineOf(onwardRoute), [onwardRoute]);
    const originPoint = useMemo(() => pointOf(origin), [origin]);
    const destinationPoint = useMemo(() => pointOf(destination), [destination]);
    const [loadedStyle, setLoadedStyle] = useState<{ theme: string; style: MapStyle } | null>(null);

    useEffect(() => {
        let current = true;
        loadMapStyle(theme, {
            text: colors.foreground,
            secondaryText: colors['muted-foreground'],
            halo: colors.background,
            background: colors.background,
        })
            .then((style) => {
                if (current) setLoadedStyle({ theme, style });
            })
            .catch(() => undefined);
        return () => {
            current = false;
        };
    }, [theme, colors]);

    const styleLoaded = loadedStyle?.theme === theme;
    const mapStyle = styleLoaded ? loadedStyle.style : MAP_STYLE_URL[theme];

    function recenter() {
        camera.current?.fitBounds(bounds, {
            padding,
            duration: RECENTER_DURATION_MS,
        });
    }

    return (
        <View
            className={cn('overflow-hidden rounded-3xl border border-border', className)}
            accessibilityLabel="Mapa do trajeto da carona, do embarque ao destino"
        >
            <Map
                key={`${theme}-${styleLoaded ? 'loaded' : 'remote'}`}
                style={MAP_FILL}
                mapStyle={mapStyle}
                compass={false}
                logo={false}
                touchRotate={false}
                touchPitch={false}
                attributionPosition={ATTRIBUTION_POSITION}
                onRegionIsChanging={(event) => setZoom(event.nativeEvent.zoom)}
                onRegionDidChange={(event) => setZoom(event.nativeEvent.zoom)}
            >
                <Camera ref={camera} initialViewState={initialView} />
                {onwardRoute.length > 1 ? (
                    <GeoJSONSource id="ride-onward-route" data={onward}>
                        <Layer
                            id="ride-onward-route-line"
                            type="line"
                            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                            paint={{
                                'line-color': colors.primary,
                                'line-width': 5,
                                'line-opacity': 0.35,
                            }}
                        />
                    </GeoJSONSource>
                ) : null}
                {ahead.length > 1 ? (
                    <GeoJSONSource id="ride-planned-route" data={planned}>
                        <Layer
                            id="ride-planned-route-line"
                            type="line"
                            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                            paint={{
                                'line-color': colors.primary,
                                'line-width': 5,
                                'line-opacity': 0.9,
                            }}
                        />
                    </GeoJSONSource>
                ) : null}
                <Images images={MAP_IMAGES} />
                <GeoJSONSource id="ride-origin" data={originPoint}>
                    <Layer
                        id="ride-origin-marker"
                        type="symbol"
                        layout={{
                            'icon-image': `ride-origin-${theme}`,
                            'icon-size': STOP_ICON_SIZE,
                            'icon-allow-overlap': true,
                            'icon-ignore-placement': true,
                        }}
                    />
                </GeoJSONSource>
                <GeoJSONSource id="ride-destination" data={destinationPoint}>
                    <Layer
                        id="ride-destination-marker"
                        type="symbol"
                        layout={{
                            'icon-image': `ride-destination-${theme}`,
                            'icon-size': STOP_ICON_SIZE,
                            'icon-anchor': 'bottom',
                            'icon-allow-overlap': true,
                            'icon-ignore-placement': true,
                        }}
                    />
                </GeoJSONSource>
                {driverPoint ? (
                    <GeoJSONSource id="ride-driver" data={driverPoint}>
                        <Layer
                            id="ride-driver-car"
                            type="symbol"
                            layout={{
                                'icon-image':
                                    theme === 'dark' ? 'car-marker-dark' : 'car-marker-light',
                                'icon-size': CAR_ICON_SIZE,
                                'icon-rotate': heading ?? 0,
                                'icon-rotation-alignment': 'map',
                                'icon-allow-overlap': true,
                                'icon-ignore-placement': true,
                            }}
                        />
                    </GeoJSONSource>
                ) : null}
            </Map>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Centralizar o mapa"
                onPress={recenter}
                className="absolute left-3 top-12 size-11 items-center justify-center rounded-full border border-border bg-card active:bg-accent"
            >
                <Crosshair size={20} color={colors.foreground} />
            </Pressable>
        </View>
    );
}
