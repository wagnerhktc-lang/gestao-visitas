/* Comunicação com o Supabase. As telas chamam api(método, rota, dados) e recebem objetos prontos. */
let db = { gerentes: [], visitas: [], observacoes: [], indicados: [] };
let sb, gerExtra = true;
const TAMANHO_LOTE = 1000;   // o Supabase devolve no máximo ~1000 linhas por pedido
let LIMITE_LOTES = 50;       // trava de segurança: até 50.000 linhas por tabela

// Lê a tabela inteira em lotes (sem isso, o que passar de 1000 linhas some sem aviso)
async function lerTudo(tabela, colunas){
  const linhas = []; let total = null;
  for(let i = 0; i < LIMITE_LOTES; i++){
    const r = await sb.from(tabela).select(colunas, { count: "exact" }).order("id").range(linhas.length, linhas.length + TAMANHO_LOTE - 1);
    if(r.error) return { data: null, error: r.error };
    total = r.count ?? total; linhas.push(...r.data);
    if(!r.data.length || (total !== null && linhas.length >= total)) return { data: linhas, error: null, truncado: false };
  }
  return { data: linhas, error: null, truncado: true };
}

// Procura registros que já usam o mesmo valor (telefone, e-mail ou CNPJ). É só um aviso: se a busca falhar, o cadastro segue.
async function acharDuplicados(tabela, campo, valor, idAtual){
  if(!valor) return [];
  try{
    let q = sb.from(tabela).select(tabela === "gerentes" ? "id,nome,banco" : "id,empresa,gerente_id").eq(campo, valor);
    if(idAtual) q = q.neq("id", idAtual);
    const r = await q.limit(5); if(r.error) return [];
    if(tabela === "indicados" && r.data.length){
      const g = await sb.from("gerentes").select("id,nome,banco").in("id", [...new Set(r.data.map(x => x.gerente_id))]);
      const por = new Map((g.data || []).map(x => [x.id, `${x.nome} (${x.banco})`]));
      return r.data.map(x => ({ ...x, gerenteTxt: por.get(x.gerente_id) || "outro gerente" }));
    }
    return r.data;
  }catch(e){ return []; }
}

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
      lerTudo("gerentes", "id,nome,tel,banco,email,agencia,cargo,regiao"),
      lerTudo("visitas", "id,gerente_id,data,hora,status,obs"),
      lerTudo("observacoes", "id,gerente_id,texto,criado_em,editado_em"),
      lerTudo("indicados", "id,gerente_id,empresa,responsavel,cnpj,cep,status")
    ]);
    gerExtra = true;
    if(g.error && /column|schema cache/i.test(g.error.message)){ gerExtra = false; g = await lerTudo("gerentes", "id,nome,tel,banco"); } // banco ainda sem as colunas novas
    const fichaOk = !o.error && !i.error; // tolera banco ainda sem as tabelas da ficha
    return {
      gerentes: ok(g).map(x => ({ id: x.id, nome: x.nome, tel: x.tel, banco: x.banco, email: x.email || "", agencia: x.agencia || "", cargo: x.cargo || "", regiao: x.regiao || "" })),
      gerExtraOk: gerExtra,
      visitas: ok(v).map(x => ({ id: x.id, gerenteId: x.gerente_id, data: x.data, hora: x.hora || "", status: x.status, obs: x.obs || "" })),
      observacoes: fichaOk ? o.data.map(x => ({ id: x.id, gerenteId: x.gerente_id, texto: x.texto, criadoEm: x.criado_em, editadoEm: x.editado_em || "" })) : [],
      indicados: fichaOk ? i.data.map(x => ({ id: x.id, gerenteId: x.gerente_id, empresa: x.empresa, responsavel: x.responsavel, cnpj: x.cnpj || "", cep: x.cep || "", status: x.status || "Novo" })) : [],
      fichaOk,
      truncado: [g, v, o, i].some(r => r.truncado)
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
