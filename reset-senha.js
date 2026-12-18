// Redefine a senha de um usuário diretamente no banco Supabase.
// Uso (com o servidor parado ou rodando):
//   DATABASE_URL="postgresql://..." node reset-senha.js usuario@email.com NovaSenha123
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const [usuario, senha] = process.argv.slice(2);
if (!usuario || !senha) {
  console.log('Uso: node reset-senha.js USUARIO NOVA_SENHA');
  process.exit(1);
}
if (senha.length < 6) {
  console.log('A senha precisa ter ao menos 6 caracteres.');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.log('Defina DATABASE_URL antes de executar.');
  process.exit(1);
}

async function run() {
  const sslConfig =
    process.env.PGSSLMODE === 'disable'
      ? false
      : { rejectUnauthorized: process.env.PGSSL_REJECT_UNAUTHORIZED === 'true' };

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: sslConfig,
  });
  try {
    const hash = bcrypt.hashSync(senha, 10);
    const r = await pool.query(
      'UPDATE public.users SET hash = $1 WHERE username = $2',
      [hash, usuario.trim().toLowerCase()]
    );
    console.log(
      r.rowCount
        ? 'Senha redefinida com sucesso. Entre com a nova senha.'
        : 'Usuário não encontrado.'
    );
  } finally {
    await pool.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
