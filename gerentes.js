/* Cadastro e lista de gerentes */
$("#gTel").addEventListener("input", e => {
  let v = e.target.value.replace(/\D/g,"").slice(0,11);
  if(v.length > 6) v = `(${v.slice(0,2)}) ${v.slice(2, v.length > 10 ? 7 : 6)}-${v.slice(v.length > 10 ? 7 : 6)}`;
  else if(v.length > 2) v = `(${v.slice(0,2)}) ${v.slice(2)}`;
  else if(v.length) v = `(${v}`;
  e.target.value = v;
});
async function salvarGerente(){
  const g = { id: $("#gId").value || uid(), nome: $("#gNome").value.trim(), tel: $("#gTel").value.trim(), banco: $("#gBanco").value,
    email: $("#gEmail").value.trim().toLowerCase(), agencia: $("#gAgencia").value.trim(), cargo: $("#gCargo").value.trim(), regiao: $("#gRegiao").value.trim() };
  if(!g.nome || !g.banco) return;
  try{
    const dups = await duplicadosGerente(g);
    if(dups.length && !await confirmBox("Atenção, possível cadastro duplicado:\n" + dups.join("\n") + "\n\nSalvar mesmo assim?", "Salvar mesmo assim")) return;
  }catch(err){ /* a checagem é só um aviso: se falhar, o cadastro continua */ }
  try{ await api("POST", "/api/gerentes", g); resetG(); await refresh(); toast("Gerente salvo."); }
  catch(err){ toast(err.message); }
}
$("#gForm").onsubmit = e => { e.preventDefault(); comTrava(e.submitter || e.target.querySelector("[type=submit]"), salvarGerente); };
async function duplicadosGerente(g){
  const [t, m] = await Promise.all([acharDuplicados("gerentes", "tel", g.tel, g.id), acharDuplicados("gerentes", "email", g.email, g.id)]);
  const nome = x => `${x.nome} (${x.banco})`;
  return [...t.slice(0, 3).map(x => `• Telefone ${g.tel} já cadastrado: ${nome(x)}`), ...m.slice(0, 3).map(x => `• E-mail ${g.email} já cadastrado: ${nome(x)}`)];
}
vigiaDuplicado("#gTel", async v => (await acharDuplicados("gerentes", "tel", v, $("#gId").value)).map(x => `${x.nome} (${x.banco})`));
vigiaDuplicado("#gEmail", async v => (await acharDuplicados("gerentes", "email", v.toLowerCase(), $("#gId").value)).map(x => `${x.nome} (${x.banco})`));

function resetG(){
  $("#gForm").reset(); $("#gId").value = ""; $("#gTitle").textContent = "Novo gerente"; $("#gCancel").hidden = true;
}
$("#gCancel").onclick = resetG;
function editG(id){
  const g = db.gerentes.find(x => x.id === id); if(!g) return;
  $("#gId").value = g.id; $("#gNome").value = g.nome; $("#gTel").value = g.tel; $("#gBanco").value = g.banco;
  $("#gEmail").value = g.email; $("#gAgencia").value = g.agencia; $("#gCargo").value = g.cargo; $("#gRegiao").value = g.regiao;
  $("#gTitle").textContent = "Editar gerente"; $("#gCancel").hidden = false; $("#gNome").focus();
}
async function delG(id){
  const n = db.visitas.filter(v => v.gerenteId === id).length;
  const ok = await confirmBox(n ? `Excluir este gerente e suas ${n} visita(s)?` : "Excluir este gerente?");
  if(!ok) return;
  try{ await api("DELETE", "/api/gerentes/" + id); await refresh(); toast("Gerente excluído."); }
  catch(err){ toast(err.message); }
}
const det = g => [g.email, g.agencia && "Ag. " + g.agencia, g.cargo, g.regiao].filter(Boolean).map(esc).join(" • ");
function renderG(){
  $("#gAviso").hidden = db.gerExtraOk !== false;
  const q = $("#gBusca").value.toLowerCase(), b = $("#gFiltroBanco").value;
  const rows = db.gerentes.filter(g => (!b || g.banco === b) && [g.nome, g.tel, g.email, g.agencia, g.cargo, g.regiao].join(" ").toLowerCase().includes(q))
    .sort((a,c) => a.nome.localeCompare(c.nome));
  const r = paginar("gerentes", rows);
  $("#gList").innerHTML = rows.length ? r.itens.map(g => {
    const total = db.visitas.filter(v => v.gerenteId === g.id).length;
    return `<div class="item" style="--bk:${BANK_COLOR[g.banco]}">
      <span class="av">${ini(g.nome)}</span>
      <div class="info"><div class="name">${esc(g.nome)}</div>
      <div class="meta"><span class="dot" style="background:${BANK_COLOR[g.banco]}"></span>${esc(g.banco)} • ${esc(g.tel)} • ${total} visita(s)</div>${det(g) ? `<div class="meta">${det(g)}</div>` : ""}</div>
      <div class="acts">
        <button class="btn sm primary" data-a="ficha" data-id="${g.id}">Abrir ficha</button>
        <button class="btn sm" data-a="visit" data-id="${g.id}">Agendar visita</button>
        <button class="btn sm" data-a="edit" data-id="${g.id}">Editar</button>
        <button class="btn sm danger" data-a="del" data-id="${g.id}">Excluir</button>
      </div></div>`;
  }).join("") : `<div class="empty">Nenhum gerente encontrado. Cadastre o primeiro no formulário ao lado.</div>`;
  $("#gPager").innerHTML = htmlPaginador("gerentes", r, "gerentes cadastrados");
}
$("#gList").onclick = e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.a === "edit") editG(b.dataset.id);
  if(b.dataset.a === "del") delG(b.dataset.id);
  if(b.dataset.a === "ficha") abrirFicha(b.dataset.id);
  if(b.dataset.a === "visit"){
    document.querySelector('[data-view="visitas"]').click();
    $("#vGerente").value = b.dataset.id; $("#vData").focus();
  }
};
["#gBusca","#gFiltroBanco"].forEach(s => $(s).addEventListener("input", () => { voltarPagina1("gerentes"); renderG(); }));

