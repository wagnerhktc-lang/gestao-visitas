const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');

if (!process.env.DATABASE_URL) {
  console.error('Defina DATABASE_URL com a connection string do Supabase.');
  process.exit(1);
}

// Segredo usado para assinar as sessões (prefira JWT_SECRET em produção; fallback em data/secret.key)
let SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const f = path.join(DATA_DIR, 'secret.key');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(48).toString('hex'));
  SECRET = fs.readFileSync(f, 'utf8');
}

// ---------- Banco de dados (Supabase Postgres) ----------
const sslConfig =
  process.env.PGSSLMODE === 'disable'
    ? false
    : { rejectUnauthorized: process.env.PGSSL_REJECT_UNAUTHORIZED === 'true' };

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslConfig,
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      hash TEXT NOT NULL,
      admin INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS public.gerentes (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      tel TEXT,
      banco TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS public.visitas (
      id TEXT PRIMARY KEY,
      gerente_id TEXT NOT NULL REFERENCES public.gerentes(id) ON DELETE CASCADE,
      data TEXT NOT NULL,
      hora TEXT,
      status TEXT NOT NULL,
      obs TEXT
    );
  `);
}

const BANCOS = ['Caixa Econômica', 'Banco do Brasil', 'Itaú', 'Santander', 'Bradesco', 'Casa de Câmbio'];
const STATUS = ['Agendada', 'Realizada', 'Cancelada'];
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const newId = () => crypto.randomUUID();
const validId = (s) => typeof s === 'string' && /^[\w-]{1,60}$/.test(s);
const publicUser = (u) => ({ username: u.username, admin: !!u.admin });

// ---------- App ----------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

function startSession(req, res, u) {
  const token = jwt.sign({ id: u.id }, SECRET, { expiresIn: '7d' });
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && isHttps,
    maxAge: 7 * 864e5,
  });
}

async function auth(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) throw new Error('sem token');
    const { id } = jwt.verify(token, SECRET);
    const { rows } = await pool.query(
      'SELECT id, username, admin FROM public.users WHERE id = $1',
      [id]
    );
    const u = rows[0];
    if (!u) throw new Error('sem usuário');
    req.user = u;
    next();
  } catch {
    res.status(401).json({ erro: 'Faça login para continuar.' });
  }
}

const adminOnly = (req, res, next) =>
  req.user.admin ? next() : res.status(403).json({ erro: 'Apenas administradores.' });

// Limite de tentativas de login: 10 a cada 15 minutos por IP
const tries = new Map();
function limiter(req, res, next) {
  const now = Date.now();
  let t = tries.get(req.ip);
  if (!t || now - t.t > 9e5) t = { n: 0, t: now };
  if (t.n >= 10) return res.status(429).json({ erro: 'Muitas tentativas. Aguarde 15 minutos.' });
  t.n++;
  tries.set(req.ip, t);
  next();
}

async function createUser(b, admin) {
  const username = str(b.username, 60).toLowerCase();
  const password = String(b.password ?? '');
  if (!/^[a-z0-9._@+-]{3,60}$/.test(username)) {
    return { erro: 'Usuário: 3 a 60 caracteres, sem espaços (pode ser um e-mail).' };
  }
  if (password.length < 6) {
    return { erro: 'A senha precisa ter ao menos 6 caracteres.' };
  }
  const exists = await pool.query('SELECT 1 FROM public.users WHERE username = $1', [username]);
  if (exists.rowCount > 0) return { erro: 'Esse usuário já existe.' };
  const id = newId();
  await pool.query(
    'INSERT INTO public.users (id, username, hash, admin) VALUES ($1, $2, $3, $4)',
    [id, username, bcrypt.hashSync(password, 10), admin]
  );
  return { user: { id, username, admin } };
}

// ---------- Autenticação ----------
app.get('/api/status', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS c FROM public.users');
    res.json({ hasUsers: rows[0].c > 0 });
  } catch (e) {
    next(e);
  }
});

app.post('/api/setup', limiter, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS c FROM public.users');
    if (rows[0].c > 0) return res.status(403).json({ erro: 'O sistema já foi configurado.' });
    const r = await createUser(req.body, 1);
    if (r.erro) return res.status(400).json(r);
    startSession(req, res, r.user);
    res.json({ user: publicUser(r.user) });
  } catch (e) {
    next(e);
  }
});

app.post('/api/login', limiter, async (req, res, next) => {
  try {
    const username = str(req.body.username, 60).toLowerCase();
    const password = String(req.body.password ?? '');
    const { rows } = await pool.query('SELECT * FROM public.users WHERE username = $1', [username]);
    const u = rows[0];
    if (!u || !bcrypt.compareSync(password, u.hash)) {
      return res.status(401).json({ erro: 'Usuário ou senha incorretos.' });
    }
    tries.delete(req.ip);
    startSession(req, res, u);
    res.json({ user: publicUser(u) });
  } catch (e) {
    next(e);
  }
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

// ---------- Dados ----------
app.get('/api/data', auth, async (req, res, next) => {
  try {
    const [gerentesRes, visitasRes] = await Promise.all([
      pool.query('SELECT id, nome, tel, banco FROM public.gerentes'),
      pool.query(
        'SELECT id, gerente_id AS "gerenteId", data, hora, status, obs FROM public.visitas'
      ),
    ]);
    res.json({ gerentes: gerentesRes.rows, visitas: visitasRes.rows });
  } catch (e) {
    next(e);
  }
});

app.post('/api/gerentes', auth, async (req, res, next) => {
  try {
    const b = req.body;
    const g = {
      id: validId(b.id) ? b.id : newId(),
      nome: str(b.nome, 120),
      tel: str(b.tel, 20),
      banco: str(b.banco, 40),
    };
    if (!g.nome || !BANCOS.includes(g.banco)) {
      return res.status(400).json({ erro: 'Informe o nome e escolha um banco válido.' });
    }
    await pool.query(
      `INSERT INTO public.gerentes (id, nome, tel, banco)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, tel = EXCLUDED.tel, banco = EXCLUDED.banco`,
      [g.id, g.nome, g.tel, g.banco]
    );
    res.json(g);
  } catch (e) {
    next(e);
  }
});

app.delete('/api/gerentes/:id', auth, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM public.gerentes WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.post('/api/visitas', auth, async (req, res, next) => {
  try {
    const b = req.body;
    const v = {
      id: validId(b.id) ? b.id : newId(),
      gerente_id: str(b.gerenteId, 60),
      data: str(b.data, 10),
      hora: str(b.hora, 5),
      status: str(b.status, 12),
      obs: str(b.obs, 1000),
    };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.data) || !STATUS.includes(v.status)) {
      return res.status(400).json({ erro: 'Data ou status inválido.' });
    }
    const gerente = await pool.query('SELECT 1 FROM public.gerentes WHERE id = $1', [v.gerente_id]);
    if (gerente.rowCount === 0) {
      return res.status(400).json({ erro: 'Gerente não encontrado.' });
    }
    await pool.query(
      `INSERT INTO public.visitas (id, gerente_id, data, hora, status, obs)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         gerente_id = EXCLUDED.gerente_id,
         data = EXCLUDED.data,
         hora = EXCLUDED.hora,
         status = EXCLUDED.status,
         obs = EXCLUDED.obs`,
      [v.id, v.gerente_id, v.data, v.hora, v.status, v.obs]
    );
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.delete('/api/visitas/:id', auth, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM public.visitas WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// ---------- Usuários (somente administrador) ----------
app.get('/api/users', auth, adminOnly, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, username, admin FROM public.users ORDER BY username'
    );
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/users', auth, adminOnly, async (req, res, next) => {
  try {
    const r = await createUser(req.body, 0);
    r.erro ? res.status(400).json(r) : res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.delete('/api/users/:id', auth, adminOnly, async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ erro: 'Você não pode excluir o seu próprio usuário.' });
    }
    await pool.query('DELETE FROM public.users WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 400).json({ erro: 'Requisição inválida.' });
});

initDb()
  .then(() =>
    app.listen(PORT, '0.0.0.0', () => console.log(`Sistema rodando em http://localhost:${PORT}`))
  )
  .catch((err) => {
    console.error('Falha ao conectar no Supabase:', err);
    process.exit(1);
  });
