import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';

const DRIVER_EMAIL = process.env.SEED_DRIVER_EMAIL;
const PASSENGER_EMAIL = process.env.SEED_PASSENGER_EMAIL;
const MARKER_PREFIX = 'Seed';
const MINUTE = 60_000;

const scenarios = [
    {
        label: 'Seed rating',
        status: 'completed',
        departureMinutes: -120,
        startedMinutes: -100,
        completedMinutes: -50,
        request: 'approved',
    },
    {
        label: 'Seed driver no-show',
        status: 'published',
        departureMinutes: -20,
        request: 'approved',
    },
    {
        label: 'Seed next ride',
        status: 'published',
        departureMinutes: 180,
        request: 'approved',
    },
    {
        label: 'Seed pending request',
        status: 'published',
        departureMinutes: 300,
        request: 'pending',
    },
];

if (!DRIVER_EMAIL || !PASSENGER_EMAIL) {
    console.error('Set SEED_DRIVER_EMAIL and SEED_PASSENGER_EMAIL to existing accounts.');
    process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1 });
const after = (minutes) => new Date(Date.now() + minutes * MINUTE);

try {
    const [driver] = await sql`select id from users where email = ${DRIVER_EMAIL}`;
    const [passenger] = await sql`select id from users where email = ${PASSENGER_EMAIL}`;
    if (!driver || !passenger) {
        console.error(JSON.stringify({ ok: false, reason: 'seed users not found' }, null, 2));
        process.exit(1);
    }

    await sql`
        delete from rides
        where driver_id = ${driver.id} and origin_label like ${MARKER_PREFIX + '%'}
    `;
    if (process.argv[2] === 'clean') {
        console.log(JSON.stringify({ ok: true, cleaned: true }, null, 2));
        process.exit(0);
    }

    const created = [];
    for (const scenario of scenarios) {
        const rideId = randomUUID();
        const departureAt = after(scenario.departureMinutes);
        const startedAt = scenario.startedMinutes ? after(scenario.startedMinutes) : null;
        const completedAt = scenario.completedMinutes ? after(scenario.completedMinutes) : null;
        await sql`
            insert into rides (
                id, driver_id, origin_label, origin_location, destination_label,
                destination_location, departure_at, seats, vehicle_model, vehicle_plate,
                fare_cents, fee_cents, status, started_at, completed_at
            ) values (
                ${rideId}, ${driver.id}, ${scenario.label},
                ST_SetSRID(ST_MakePoint(-43.9879, -19.9372), 4326)::geography,
                'PUC Minas',
                ST_SetSRID(ST_MakePoint(-43.9925, -19.9227), 4326)::geography,
                ${departureAt}, 3, 'Chevrolet Onix 2022', 'RNU4E19',
                501, 99, ${scenario.status}, ${startedAt}, ${completedAt}
            )
        `;
        await sql`
            insert into ride_requests (id, ride_id, passenger_id, status, responded_at)
            values (
                ${randomUUID()}, ${rideId}, ${passenger.id}, ${scenario.request},
                ${scenario.request === 'approved' ? departureAt : null}
            )
        `;
        created.push({ scenario: scenario.label, rideId, status: scenario.status });
    }

    console.log(
        JSON.stringify(
            { ok: true, driver: DRIVER_EMAIL, passenger: PASSENGER_EMAIL, created },
            null,
            2
        )
    );
} finally {
    await sql.end({ timeout: 5 });
}
