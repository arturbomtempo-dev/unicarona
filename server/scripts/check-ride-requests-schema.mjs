import 'dotenv/config';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });

try {
    const [table] = await sql`
        select exists (
            select 1
            from information_schema.tables
            where table_schema = 'public' and table_name = 'ride_requests'
        ) as ride_requests_table
    `;

    const columns = await sql`
        select column_name
        from information_schema.columns
        where table_schema = 'public' and table_name = 'ride_requests'
        order by column_name
    `;

    const indexes = await sql`
        select indexname
        from pg_indexes
        where schemaname = 'public' and tablename = 'ride_requests'
        order by indexname
    `;

    const migrations = await sql`
        select id, hash, created_at
        from drizzle.__drizzle_migrations
        where id::text like '%0007%' or hash is not null
        order by created_at desc
        limit 5
    `.catch(() => []);

    const columnNames = columns.map((row) => row.column_name);
    const indexNames = indexes.map((row) => row.indexname);

    console.log(
        JSON.stringify(
            {
                rideRequestsTable: Boolean(table?.ride_requests_table),
                hasRespondedAt: columnNames.includes('responded_at'),
                columns: columnNames,
                hasActiveUniqueIndex: indexNames.includes(
                    'ride_requests_ride_passenger_active_unique'
                ),
                indexes: indexNames,
                recentMigrations: migrations.map((row) => ({
                    id: row.id,
                    hash: row.hash,
                    createdAt: row.created_at,
                })),
            },
            null,
            2
        )
    );
} finally {
    await sql.end({ timeout: 5 });
}
