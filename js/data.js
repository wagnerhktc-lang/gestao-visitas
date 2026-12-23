/* Comunicação com o Supabase. As telas chamam api(método, rota, dados) e recebem objetos prontos. */
let db = { gerentes: [], visitas: [], observacoes: [], indicados: [] };
let sb, gerExtra = true;

function dbErr(error){
  if(/JWT|expired|not authenticated/i.test(error.message)){ showAuth(); return new Error("Sessão expirada. Entre novamente."); }
  return new Error(ptErro(error.message));
}
async function api(method, url, b){ busy(1); try{ return await apiRun(method, url, b); } finally{ busy(-1); } }
// Traduz as operações do sistema para o banco de dados Supabase
async function apiRun(method, url, b){
  const ok = r => { if(r.error) throw dbErr(r.error); return r.data; };
  if(url === "/api/data"){
    let [g, v, o, i] = await Promise.all([
      sb.from("gerentes").select("id,nome,tel,banco,email,agencia,cargo,regiao"),
      sb.from("visitas").select("id,gerente_id,data,hora,status,obs"),
      sb.from("observacoes").select("id,gerente_id,texto,criado_em,editado_em"),
      sb.from("indicados").select("id,gerente_id,empresa,responsavel,cnpj,cep,status")
    ]);
    gerExtra = true;
    if(g.error && /column|schema cache/i.test(g.error.message)){ gerExtra = false; g = await sb.from("gerentes").select("id,nome,tel,banco"); } // banco ainda sem as colunas novas
    const fichaOk = !o.error && !i.error; // tolera banco ainda sem as tabelas da ficha
    return {
      gerentes: ok(g).map(x => ({ id: x.id, nome: x.nome, tel: x.tel, banco: x.banco, email: x.email || "", agencia: x.agencia || "", cargo: x.cargo || "", regiao: x.regiao || "" })),
      gerExtraOk: gerExtra,
      visitas: ok(v).map(x => ({ id: x.id, gerenteId: x.gerente_id, data: x.data, hora: x.hora || "", status: x.status, obs: x.obs || "" })),
      observacoes: fichaOk ? o.data.map(x => ({ id: x.id, gerenteId: x.gerente_id, texto: x.texto, criadoEm: x.criado_em, editadoEm: x.editado_em || "" })) : [],
      indicados: fichaOk ? i.data.map(x => ({ id: x.id, gerenteId: x.gerente_id, empresa: x.empresa, responsavel: x.responsavel, cnpj: x.cnpj || "", cep: x.cep || "", status: x.status || "Novo" })) : [],
      fichaOk
    };
  }
  const id = url.split("/")[3];
  if(url.startsWith("/api/gerentes"))
    return ok(method === "DELETE" ? await sb.from("gerentes").delete().eq("id", id)
      : await sb.from("gerentes").upsert(gerExtra ? { id: b.id, nome: b.nome, tel: b.tel, banco: b.banco, email: b.email, agencia: b.agencia, cargo: b.cargo, regiao: b.regiao } : { id: b.id, nome: b.nome, tel: b.tel, banco: b.banco }));
  if(url.startsWith("/api/visitas"))
    return ok(method === "DELETE" ? await sb.from("visitas").delete().eq("id", id)
      : await sb.from("visitas").upsert({ id: b.id, gerente_id: b.gerenteId, data: b.data, hora: b.hora, status: b.status, obs: b.obs }));
  if(url.startsWith("/api/observacoes"))
    return ok(method === "DELETE" ? await sb.from("observacoes").delete().eq("id", id)
      : await sb.from("observacoes").upsert({ id: b.id, gerente_id: b.gerenteId, texto: b.texto, editado_em: b.editadoEm }));
  if(url.startsWith("/api/indicados"))
    return ok(method === "DELETE" ? await sb.from("indicados").delete().eq("id", id)
      : await sb.from("indicados").upsert({ id: b.id, gerente_id: b.gerenteId, empresa: b.empresa, responsavel: b.responsavel, cnpj: b.cnpj, cep: b.cep, status: b.status }));
}
async function refresh(){
  const tinhaFoco = document.activeElement && document.activeElement !== document.body;
  db = await api("GET", "/api/data"); renderAll();
  // se o item em foco foi removido pela atualização, devolve o foco para a área de conteúdo
  if(tinhaFoco && document.activeElement === document.body) $("#conteudo").focus({ preventScroll: true });
}
