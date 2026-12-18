const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function run() {
  if (!process.env.DATABASE_URL) {
    console.error('Defina DATABASE_URL antes de executar.');
    process.exit(1);
  }

  const dbFile = path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'visitas.db');
  if (!fs.existsSync(dbFile)) {
    console.error('Banco de dados SQLite não encontrado em: ' + dbFile);
    process.exit(1);
  }

  const sslConfig =
    process.env.PGSSLMODE === 'disable'
      ? false
      : { rejectUnauthorized: process.env.PGSSL_REJECT_UNAUTHORIZED === 'true' };

  const sqlite = new DatabaseSync(dbFile);
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: sslConfig,
  });

  const users = sqlite.prepare('SELECT id, username, hash, admin FROM users').all();
  const gerentes = sqlite.prepare('SELECT id, nome, tel, banco FROM gerentes').all();
  const visitas = sqlite.prepare('SELECT id, gerente_id, data, hora, status, obs FROM visitas').all();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const u of users) {
      await client.query(
        `INSERT INTO public.users (id, username, hash, admin)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        [u.id, u.username, u.hash, u.admin]
      );
    }

    for (const g of gerentes) {
      await client.query(
        `INSERT INTO public.gerentes (id, nome, tel, banco)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        [g.id, g.nome, g.tel, g.banco]
      );
    }

    for (const v of visitas) {
      await client.query(
        `INSERT INTO public.visitas (id, gerente_id, data, hora, status, obs)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO NOTHING`,
        [v.id, v.gerente_id, v.data, v.hora, v.status, v.obs]
      );
    }

    await client.query('COMMIT');
    console.log(
      `Migração concluída: ${users.length} users, ${gerentes.length} gerentes, ${visitas.length} visitas.`
    );
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
