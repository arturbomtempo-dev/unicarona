import * as Location from 'expo-location';

export type LocationPermission = 'granted' | 'denied' | 'blocked';

function toPermission(response: Location.LocationPermissionResponse): LocationPermission {
    return response.granted ? 'granted' : response.canAskAgain ? 'denied' : 'blocked';
}

export async function requestLocationPermission(): Promise<LocationPermission> {
    const current = await Location.getForegroundPermissionsAsync();
    const permission = current.granted
        ? current
        : current.canAskAgain
          ? await Location.requestForegroundPermissionsAsync()
          : current;
    return toPermission(permission);
}
