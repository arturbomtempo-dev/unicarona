import 'dotenv/config';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL, { max: 1 });
try {
    const rows = await sql`
        select email, status
        from users
        where email in (
            'camila.rocha@pucminas.edu.br',
            'bruno.andrade@pucminas.edu.br',
            'pedro.lima@pucminas.edu.br'
        )
        order by email
    `;
    console.log(JSON.stringify({ count: rows.length, users: rows }, null, 2));
} finally {
    await sql.end({ timeout: 5 });
}
