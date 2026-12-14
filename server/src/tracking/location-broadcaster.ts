export interface BroadcastLocation {
    latitude: number;
    longitude: number;
    accuracyMeters: number | null;
    recordedAt: string;
}

export abstract class LocationBroadcaster {
    abstract publish(channel: string, location: BroadcastLocation): Promise<void>;
}

export class SupabaseLocationBroadcaster extends LocationBroadcaster {
    constructor(
        private readonly supabaseUrl: string,
        private readonly serviceRoleKey: string,
        private readonly event: string
    ) {
        super();
    }

    async publish(channel: string, location: BroadcastLocation): Promise<void> {
        const response = await fetch(`${this.supabaseUrl}/realtime/v1/api/broadcast`, {
            method: 'POST',
            headers: {
                apikey: this.serviceRoleKey,
                Authorization: `Bearer ${this.serviceRoleKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                messages: [
                    { topic: channel, event: this.event, payload: location, private: false },
                ],
            }),
            signal: AbortSignal.timeout(5_000),
        });
        if (!response.ok) {
            throw new Error(`Supabase Realtime broadcast failed with status ${response.status}`);
        }
    }
}
