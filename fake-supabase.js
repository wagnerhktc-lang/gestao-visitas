/* Supabase de mentira para os testes no navegador (guarda tudo no localStorage). Não faz parte do sistema.
   Imita o que o sistema usa: select com eq/neq/in/order/range/limit/count, upsert, delete e o login.
   window.__maxRows (padrão 1000) imita o limite de linhas por pedido do Supabase. */
(function(){
  const KEY = "fake_db", USER = { id: "u1", email: "teste@hktc.com.br" };
  const vazio = { gerentes: [], visitas: [], observacoes: [], indicados: [] };
  const load = () => JSON.parse(localStorage.getItem(KEY) || JSON.stringify(vazio));
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  const wait = v => new Promise(r => setTimeout(() => r(v), window.__latencia ?? 350));
  const falha = () => window.__falha ? { data: null, error: { message: "TypeError: Failed to fetch" } } : null;

  function consulta(name){
    const q = { filtros: [], ordem: null, faixa: null, limite: null, contar: false };
    const b = {
      select(cols, opt){ q.contar = !!(opt && opt.count); return b; },
      eq(k, v){ q.filtros.push(r => r[k] === v); return b; },
      neq(k, v){ q.filtros.push(r => r[k] !== v); return b; },
      in(k, vs){ q.filtros.push(r => vs.includes(r[k])); return b; },
      order(k){ q.ordem = k; return b; },
      range(a, z){ q.faixa = [a, z]; return b; },
      limit(n){ q.limite = n; return b; },
      then(ok, err){
        const f = falha(); if(f) return wait(f).then(ok, err);
        window.__pedidos = (window.__pedidos || 0) + 1;
        let linhas = load()[name].filter(r => q.filtros.every(fn => fn(r)));
        if(q.ordem) linhas = linhas.slice().sort((x, y) => String(x[q.ordem]).localeCompare(String(y[q.ordem])));
        const total = linhas.length;
        if(q.faixa) linhas = linhas.slice(q.faixa[0], q.faixa[1] + 1);
        if(q.limite != null) linhas = linhas.slice(0, q.limite);
        linhas = linhas.slice(0, window.__maxRows ?? 1000);
        return wait({ data: linhas.map(r => ({ ...r })), error: null, count: q.contar ? total : null }).then(ok, err);
      }
    };
    return b;
  }
  const table = name => ({
    select: (cols, opt) => consulta(name).select(cols, opt),
    upsert: o => {
      if(falha()) return wait(falha());
      const d = load(), row = { ...o }; Object.keys(row).forEach(k => row[k] === undefined && delete row[k]);
      const i = d[name].findIndex(x => x.id === o.id);
      if(i >= 0) d[name][i] = { ...d[name][i], ...row };
      else { if(name === "observacoes") row.criado_em = new Date().toISOString(); d[name].push(row); }
      save(d); return wait({ data: null, error: null });
    },
    delete: () => ({ eq: (k, v) => {
      if(falha()) return wait(falha());
      const d = load(); d[name] = d[name].filter(x => x[k] !== v);
      if(name === "gerentes") ["visitas", "observacoes", "indicados"].forEach(t => d[t] = d[t].filter(x => x.gerente_id !== v));
      save(d); return wait({ data: null, error: null });
    } })
  });
  window.supabase = { createClient: () => ({
    from: table,
    auth: {
      signInWithPassword: ({ email, password }) => {
        if(email === USER.email && password === "123456"){ localStorage.setItem("fake_sess", "1"); return wait({ data: { user: USER, session: { user: USER } }, error: null }); }
        return wait({ data: {}, error: { message: "Invalid login credentials" } });
      },
      getSession: () => Promise.resolve({ data: { session: localStorage.getItem("fake_sess") ? { user: USER } : null } }),
      signOut: () => { localStorage.removeItem("fake_sess"); return Promise.resolve({}); },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
      resetPasswordForEmail: () => wait({ error: null }),
      updateUser: () => wait({ error: null })
    }
  }) };
})();
