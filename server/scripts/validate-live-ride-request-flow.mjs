const baseUrl = process.env.API_BASE_URL ?? 'http://127.0.0.1:8000/api';
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;

const searchParams = new URLSearchParams({
    originLatitude: '-19.9372',
    originLongitude: '-43.9879',
    destinationLatitude: '-19.9227',
    destinationLongitude: '-43.9925',
    date: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
});

async function request(path, options = {}) {
    const response = await fetch(`${baseUrl}${path}`, options);
    const text = await response.text();
    let body;
    try {
        body = text ? JSON.parse(text) : null;
    } catch {
        body = text;
    }
    return { status: response.status, body };
}

const health = await request('/health');
if (health.status !== 200 || health.body?.database !== 'up') {
    console.error(JSON.stringify({ ok: false, step: 'health', health }, null, 2));
    process.exit(1);
}

const login = await request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
});

const accessToken = login.body?.accessToken;
if (![200, 201].includes(login.status) || !accessToken) {
    const mineUnauthorized = await request('/ride-requests/mine');
    const incomingUnauthorized = await request('/ride-requests/incoming');
    const partialOk = mineUnauthorized.status === 401 && incomingUnauthorized.status === 401;
    console.log(
        JSON.stringify(
            {
                ok: partialOk,
                mode: 'api-smoke-without-credentials',
                health: health.body,
                loginStatus: login.status,
                protectedRoutesRequireAuth: partialOk,
                note: 'API and database are up. Set SMOKE_EMAIL and SMOKE_PASSWORD to validate search and requests with a real account.',
            },
            null,
            2
        )
    );
    process.exit(partialOk ? 0 : 1);
}

const auth = { Authorization: `Bearer ${accessToken}` };

const search = await request(`/rides/search?${searchParams}`, { headers: auth });
if (search.status !== 200 || !Array.isArray(search.body)) {
    console.error(JSON.stringify({ ok: false, step: 'search', search }, null, 2));
    process.exit(1);
}

const ride = search.body[0];
if (!ride?.id) {
    console.log(
        JSON.stringify(
            {
                ok: true,
                note: 'API and database are OK; no published ride in range to test POST /ride-requests.',
                health: health.body,
                searchCount: search.body.length,
            },
            null,
            2
        )
    );
    process.exit(0);
}

const mineBefore = await request('/ride-requests/mine', { headers: auth });
const existing = Array.isArray(mineBefore.body)
    ? mineBefore.body.find(
          (item) => item.ride?.id === ride.id && ['pending', 'approved'].includes(item.status)
      )
    : undefined;

let created = null;
if (!existing) {
    const create = await request('/ride-requests', {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ rideId: ride.id }),
    });
    if (create.status !== 201) {
        console.error(
            JSON.stringify({ ok: false, step: 'create', create, rideId: ride.id }, null, 2)
        );
        process.exit(1);
    }
    created = create.body;
}

const mineAfter = await request('/ride-requests/mine', { headers: auth });
const active = Array.isArray(mineAfter.body)
    ? mineAfter.body.find(
          (item) => item.ride?.id === ride.id && ['pending', 'approved'].includes(item.status)
      )
    : undefined;

console.log(
    JSON.stringify(
        {
            ok: true,
            health: health.body,
            searchCount: search.body.length,
            rideId: ride.id,
            rideSeatsShown: ride.seats,
            createdRequestId: created?.id ?? existing?.id ?? null,
            activeStatus: active?.status ?? null,
        },
        null,
        2
    )
);
