import { createClient } from '@supabase/supabase-js';
import { writeFileSync } from 'node:fs';

const API_URL = (process.env.API_URL ?? 'https://unicarona-api.onrender.com/api').replace(
    /\/$/,
    ''
);
const { DRIVER_TOKEN, PASSENGER_TOKEN, RIDE_ID } = process.env;
const DURATION_MS = Number(process.env.DURATION_MS ?? 120_000);
const SEND_INTERVAL_MS = 5_000;
const LIMIT_MS = 10_000;
const START = { latitude: -19.9372, longitude: -43.9879 };
const END = { latitude: -19.9227, longitude: -43.9925 };

const LISTEN_ONLY = !DRIVER_TOKEN;

if (!PASSENGER_TOKEN || !RIDE_ID) {
    console.error('Set PASSENGER_TOKEN and RIDE_ID (and DRIVER_TOKEN to simulate the driver).');
    process.exit(1);
}

const call = async (token, method, path, body) => {
    const response = await fetch(`${API_URL}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
    });
    if (!response.ok) {
        throw new Error(`${method} ${path} failed: ${response.status} ${await response.text()}`);
    }
    return response.json();
};

const tracking = await call(PASSENGER_TOKEN, 'GET', `/rides/${RIDE_ID}/tracking`);
if (!tracking.realtime) throw new Error('The API returned no Realtime connection.');
if (!tracking.sharing) throw new Error(`The ride is not sharing location (${tracking.status}).`);

const supabase = createClient(tracking.realtime.url, tracking.realtime.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const sent = new Map();
const received = [];

await new Promise((resolve, reject) => {
    supabase
        .channel(tracking.channel)
        .on('broadcast', { event: tracking.event }, ({ payload }) => {
            received.push({ recordedAt: payload.recordedAt, receivedAt: Date.now() });
        })
        .subscribe((status) => {
            if (status === 'SUBSCRIBED') resolve();
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error(status));
        });
});

const steps = LISTEN_ONLY ? 0 : Math.floor(DURATION_MS / SEND_INTERVAL_MS);
const startedAt = Date.now();
if (LISTEN_ONLY) await new Promise((resolve) => setTimeout(resolve, DURATION_MS));
for (let step = 0; step < steps; step += 1) {
    const progress = step / Math.max(1, steps - 1);
    const sentAt = Date.now();
    const location = await call(DRIVER_TOKEN, 'POST', `/rides/${RIDE_ID}/locations`, {
        latitude: START.latitude + (END.latitude - START.latitude) * progress,
        longitude: START.longitude + (END.longitude - START.longitude) * progress,
        accuracyMeters: 5,
    });
    sent.set(location.recordedAt, { sentAt, apiRespondedAt: Date.now() });
    const wait = startedAt + (step + 1) * SEND_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}
await new Promise((resolve) => setTimeout(resolve, 5_000));
await supabase.removeAllChannels();

const deliveries = LISTEN_ONLY
    ? received.map((item) => ({
          recordedAt: item.recordedAt,
          recordedToPassengerMs: item.receivedAt - Date.parse(item.recordedAt),
          receivedAt: item.receivedAt,
      }))
    : received
          .filter((item) => sent.has(item.recordedAt))
          .map((item) => {
              const { sentAt, apiRespondedAt } = sent.get(item.recordedAt);
              return {
                  recordedAt: item.recordedAt,
                  apiMs: apiRespondedAt - sentAt,
                  deliveryMs: item.receivedAt - sentAt,
                  receivedAt: item.receivedAt,
              };
          });
const gaps = deliveries
    .slice(1)
    .map((item, index) => item.receivedAt - deliveries[index].receivedAt);

const stats = (values) => {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const at = (p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
    return {
        avg: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length),
        min: sorted[0],
        med: at(50),
        p95: at(95),
        max: sorted[sorted.length - 1],
    };
};

const report = {
    executedAt: new Date(startedAt).toISOString(),
    apiUrl: API_URL,
    rideId: RIDE_ID,
    mode: LISTEN_ONLY ? 'listen-only' : 'simulated-driver',
    sendIntervalMs: SEND_INTERVAL_MS,
    limitMs: LIMIT_MS,
    locationsSent: LISTEN_ONLY ? null : sent.size,
    locationsReceived: deliveries.length,
    lost: LISTEN_ONLY ? null : sent.size - deliveries.length,
    apiResponseMs: LISTEN_ONLY ? null : stats(deliveries.map((item) => item.apiMs)),
    sendToPassengerMs: LISTEN_ONLY ? null : stats(deliveries.map((item) => item.deliveryMs)),
    recordedToPassengerMs: LISTEN_ONLY
        ? stats(deliveries.map((item) => item.recordedToPassengerMs))
        : null,
    intervalBetweenUpdatesMs: stats(gaps),
    withinLimit:
        deliveries.length > 1 &&
        gaps.every((gap) => gap <= LIMIT_MS) &&
        (LISTEN_ONLY || sent.size === deliveries.length),
    deliveries,
};

console.log(JSON.stringify({ ...report, deliveries: undefined }, null, 2));
if (process.env.REPORT_PATH)
    writeFileSync(process.env.REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`);
process.exit(report.withinLimit ? 0 : 1);
