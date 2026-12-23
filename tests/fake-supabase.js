/* Supabase de mentira para os testes no navegador (guarda tudo no localStorage). Não faz parte do sistema. */
(function(){
  const KEY = "fake_db", USER = { id: "u1", email: "teste@hktc.com.br" };
  const vazio = { gerentes: [], visitas: [], observacoes: [], indicados: [] };
  const load = () => JSON.parse(localStorage.getItem(KEY) || JSON.stringify(vazio));
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  const wait = v => new Promise(r => setTimeout(() => r(v), window.__latencia ?? 350));
  const falha = () => window.__falha ? { data: null, error: { message: "TypeError: Failed to fetch" } } : null;
  const table = name => ({
    select: () => wait(falha() || { data: load()[name].map(r => ({ ...r })), error: null }),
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
