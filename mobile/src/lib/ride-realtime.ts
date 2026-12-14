import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { RealtimeConnection, TrackedLocation } from './tracking-api';

let cached: { connection: RealtimeConnection; client: SupabaseClient } | null = null;

function clientFor(connection: RealtimeConnection): SupabaseClient {
    if (cached?.connection.url === connection.url && cached.connection.key === connection.key) {
        return cached.client;
    }
    const client = createClient(connection.url, connection.key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    cached = { connection, client };
    return client;
}

export function subscribeToRideLocations(
    connection: RealtimeConnection,
    channel: string,
    event: string,
    onLocation: (location: TrackedLocation) => void
): () => void {
    const client = clientFor(connection);
    const subscription = client
        .channel(channel)
        .on('broadcast', { event }, ({ payload }) => onLocation(payload as TrackedLocation))
        .subscribe();
    return () => {
        void client.removeChannel(subscription);
    };
}
