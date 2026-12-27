-- =====================================================================
-- Gestão de Visitas - estrutura do banco (Supabase / PostgreSQL)
-- Cole este arquivo inteiro em: Supabase > SQL Editor > New query > Run
-- Pode rodar mais de uma vez sem problema.
-- =====================================================================

create table if not exists public.gerentes (
  id        text primary key default gen_random_uuid()::text,
  nome      text not null check (char_length(nome) between 1 and 120),
  tel       text check (char_length(tel) <= 20),
  banco     text not null check (banco in
            ('Caixa Econômica','Banco do Brasil','Itaú','Santander','Bradesco','Casa de Câmbio')),
  criado_em timestamptz not null default now()
);

create table if not exists public.visitas (
  id         text primary key default gen_random_uuid()::text,
  gerente_id text not null references public.gerentes(id) on delete cascade,
  data       date not null,
  hora       text check (char_length(hora) <= 5),
  status     text not null check (status in ('Agendada','Realizada','Cancelada')),
  obs        text check (char_length(obs) <= 1000),
  criado_em  timestamptz not null default now()
);

create index if not exists visitas_gerente_idx on public.visitas (gerente_id);

-- Segurança: somente usuários LOGADOS leem e gravam. Visitantes anônimos não têm acesso.
alter table public.gerentes enable row level security;
alter table public.visitas  enable row level security;

revoke all on public.gerentes, public.visitas from anon;
grant select, insert, update, delete on public.gerentes, public.visitas to authenticated;

drop policy if exists "equipe gerentes" on public.gerentes;
create policy "equipe gerentes" on public.gerentes
  for all to authenticated using (true) with check (true);

drop policy if exists "equipe visitas" on public.visitas;
create policy "equipe visitas" on public.visitas
  for all to authenticated using (true) with check (true);


-- =====================================================================
-- Ficha do gerente: observações e clientes indicados
-- =====================================================================
create table if not exists public.observacoes (
  id         text primary key default gen_random_uuid()::text,
  gerente_id text not null references public.gerentes(id) on delete cascade,
  texto      text not null check (char_length(texto) between 1 and 2000),
  criado_em  timestamptz not null default now()
);

create table if not exists public.indicados (
  id          text primary key default gen_random_uuid()::text,
  gerente_id  text not null references public.gerentes(id) on delete cascade,
  empresa     text not null check (char_length(empresa) between 1 and 160),
  responsavel text not null check (char_length(responsavel) between 1 and 120),
  cnpj        text check (char_length(cnpj) <= 18),
  cep         text check (char_length(cep) <= 9),
  criado_em   timestamptz not null default now()
);

create index if not exists observacoes_gerente_idx on public.observacoes (gerente_id);
create index if not exists indicados_gerente_idx   on public.indicados (gerente_id);

alter table public.observacoes enable row level security;
alter table public.indicados   enable row level security;

revoke all on public.observacoes, public.indicados from anon;
grant select, insert, update, delete on public.observacoes, public.indicados to authenticated;

drop policy if exists "equipe observacoes" on public.observacoes;
create policy "equipe observacoes" on public.observacoes
  for all to authenticated using (true) with check (true);

drop policy if exists "equipe indicados" on public.indicados;
create policy "equipe indicados" on public.indicados
  for all to authenticated using (true) with check (true);


-- =====================================================================
-- Atualização: status dos clientes indicados e edição das observações
-- =====================================================================
alter table public.indicados
  add column if not exists status text not null default 'Novo'
  check (status in ('Novo','Em contato','Fechado','Sem interesse'));

alter table public.observacoes
  add column if not exists editado_em timestamptz;


-- =====================================================================
-- Atualização: mais dados do gerente (e-mail, agência, cargo e região)
-- =====================================================================
alter table public.gerentes
  add column if not exists email   text check (char_length(email)   <= 120),
  add column if not exists agencia text check (char_length(agencia) <= 20),
  add column if not exists cargo   text check (char_length(cargo)   <= 80),
  add column if not exists regiao  text check (char_length(regiao)  <= 80);


-- =====================================================================
-- Atualização: aviso de duplicados e buscas mais rápidas
-- (e-mails passam a ser guardados em minúsculas, para a comparação funcionar)
-- =====================================================================
update public.gerentes set email = lower(trim(email))
  where email is not null and email <> lower(trim(email));

create index if not exists gerentes_tel_idx   on public.gerentes (tel);
create index if not exists gerentes_email_idx on public.gerentes (email);
create index if not exists indicados_cnpj_idx on public.indicados (cnpj);
create index if not exists visitas_data_idx   on public.visitas (data);
