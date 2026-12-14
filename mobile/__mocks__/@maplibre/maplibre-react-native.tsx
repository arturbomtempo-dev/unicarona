import type { ReactNode } from 'react';
import { View } from 'react-native';

function Passthrough({ children }: { children?: ReactNode }) {
    return <View>{children}</View>;
}

export const Map = Passthrough;
export const GeoJSONSource = Passthrough;
export const Camera = () => null;
export const Layer = () => null;
export const Images = () => null;
