import 'dotenv/config';
import bcrypt from 'bcrypt';
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import postgres from 'postgres';

const EMAIL_PREFIX = 'medicao.rnf';
const PASSENGERS = 20;
const SEARCH_RIDES = 200;
const [command, outputPath] = process.argv.slice(2);
const apiUrl = (process.env.LOCAL_API_URL ?? 'http://localhost:8000/api').replace(/\/$/, '');
const sql = postgres(process.env.DATABASE_URL, { max: 1 });

const tomorrow = () => {
    const date = new Date(Date.now() + 86_400_000);
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date);
};

const jitter = (value, meters) => value + ((Math.random() - 0.5) * 2 * meters) / 110_000;

async function clean() {
    const deleted =
        await sql`delete from users where email like ${`${EMAIL_PREFIX}%`} returning id`;
    console.log(JSON.stringify({ ok: true, deletedUsers: deleted.length }));
}

async function create() {
    await clean();
    const password = randomBytes(18).toString('base64url');
    const passwordHash = await bcrypt.hash(password, 12);
    const account = (email, offersRides) => ({
        id: randomUUID(),
        name: email.split('@')[0],
        email,
        phone: '31999999999',
        university: 'PUC Minas',
        password_hash: passwordHash,
        offers_rides: offersRides,
    });
    const driver = account(`${EMAIL_PREFIX}.motorista@pucminas.edu.br`, true);
    const passengers = Array.from({ length: PASSENGERS }, (_, index) =>
        account(`${EMAIL_PREFIX}.passageiro${index}@pucminas.edu.br`, false)
    );
    await sql`insert into users ${sql([driver, ...passengers])}`;

    const trackedRideId = randomUUID();
    await sql`
        insert into rides (
            id, driver_id, origin_label, origin_location, destination_label, destination_location,
            departure_at, seats, vehicle_model, vehicle_plate, fare_cents, fee_cents, status, started_at
        ) values (
            ${trackedRideId}, ${driver.id}, 'Medicao RNF005',
            ST_SetSRID(ST_MakePoint(-43.9879, -19.9372), 4326)::geography, 'PUC Minas',
            ST_SetSRID(ST_MakePoint(-43.9925, -19.9227), 4326)::geography,
            now() - interval '5 minutes', 3, 'Chevrolet Onix 2022', 'RNU4E19', 501, 99,
            'in_progress', now()
        )
    `;
    await sql`
        insert into ride_requests (id, ride_id, passenger_id, status, responded_at)
        values (${randomUUID()}, ${trackedRideId}, ${passengers[0].id}, 'approved', now())
    `;

    const day = tomorrow();
    for (let index = 0; index < SEARCH_RIDES; index += 1) {
        const hour = String(6 + (index % 16)).padStart(2, '0');
        await sql`
            insert into rides (
                id, driver_id, origin_label, origin_location, destination_label,
                destination_location, departure_at, seats, vehicle_model, vehicle_plate,
                fare_cents, fee_cents
            ) values (
                ${randomUUID()}, ${driver.id}, 'Medicao RNF003',
                ST_SetSRID(ST_MakePoint(${jitter(-43.9879, 700)}, ${jitter(-19.9372, 700)}), 4326)::geography,
                'PUC Minas',
                ST_SetSRID(ST_MakePoint(${jitter(-43.9925, 700)}, ${jitter(-19.9227, 700)}), 4326)::geography,
                ${`${day}T${hour}:00:00-03:00`}, 3, 'Chevrolet Onix 2022', 'RNU4E19', 501, 99
            )
        `;
    }

    const login = async (email) => {
        const response = await fetch(`${apiUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Client': 'mobile' },
            body: JSON.stringify({ email, password }),
        });
        if (!response.ok) throw new Error(`Login failed for ${email}: ${response.status}`);
        return (await response.json()).accessToken;
    };

    const fixtures = {
        rideId: trackedRideId,
        searchDate: day,
        driverToken: await login(driver.email),
        passengerTokens: await Promise.all(passengers.map((passenger) => login(passenger.email))),
    };
    writeFileSync(outputPath, JSON.stringify(fixtures));
    console.log(
        JSON.stringify({
            ok: true,
            rideId: trackedRideId,
            searchDate: day,
            searchRides: SEARCH_RIDES,
        })
    );
}

try {
    if (command === 'create') await create();
    else if (command === 'clean') await clean();
    else throw new Error('Use: create <output.json> | clean');
} finally {
    await sql.end({ timeout: 5 });
}
