import { customType } from 'drizzle-orm/pg-core';

export interface GeoPoint {
    latitude: number;
    longitude: number;
}

const EWKB_SRID_FLAG = 0x20000000;

export function parseEwkbPoint(hex: string): GeoPoint {
    const buffer = Buffer.from(hex, 'hex');
    const littleEndian = buffer.readUInt8(0) === 1;
    const readUInt32 = (offset: number) =>
        littleEndian ? buffer.readUInt32LE(offset) : buffer.readUInt32BE(offset);
    const readDouble = (offset: number) =>
        littleEndian ? buffer.readDoubleLE(offset) : buffer.readDoubleBE(offset);
    const coordinatesOffset = readUInt32(1) & EWKB_SRID_FLAG ? 9 : 5;
    return {
        longitude: readDouble(coordinatesOffset),
        latitude: readDouble(coordinatesOffset + 8),
    };
}

export const geographyPoint = customType<{ data: GeoPoint; driverData: string }>({
    dataType: () => 'geography(Point,4326)',
    toDriver: ({ latitude, longitude }) => `SRID=4326;POINT(${longitude} ${latitude})`,
    fromDriver: parseEwkbPoint,
});
