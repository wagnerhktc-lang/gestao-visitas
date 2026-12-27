/* Ficha do gerente: observações, clientes indicados e histórico de visitas */
let fichaId = null;
$("#iCnpj").addEventListener("input", e => e.target.value = maskCnpj(e.target.value));
$("#iCep").addEventListener("input", e => e.target.value = maskCep(e.target.value));

function abrirFicha(id){
  fichaId = id;
  ["dashboard", "gerentes", "visitas", "relatorios"].forEach(v => $("#view-" + v).hidden = true);
  voltarPagina1("historico");
  $("#view-ficha").hidden = false;
  setNav("gerentes");
  resetO(); resetI(); renderF(); window.scrollTo({ top: 0 }); $("#conteudo").focus({ preventScroll: true });
}
$("#fHead").onclick = e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.a === "voltar"){ document.querySelector('[data-view="gerentes"]').click(); $("#conteudo").focus(); }
  if(b.dataset.a === "imprimir") imprimirFicha(fichaId);
  if(b.dataset.a === "agendar"){ document.querySelector('[data-view="visitas"]').click(); $("#vGerente").value = fichaId; $("#vData").focus(); }
  if(b.dataset.a === "editar"){ document.querySelector('[data-view="gerentes"]').click(); editG(fichaId); }
};

function renderF(){
  const g = db.gerentes.find(x => x.id === fichaId);
  if(!g){ document.querySelector('[data-view="gerentes"]').click(); return; }
  const cor = BANK_COLOR[g.banco], sc = t => t.toLowerCase().replace(/\s+/g, "-");
  const vs = db.visitas.filter(v => v.gerenteId === g.id).sort((a,b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  const obs = (db.observacoes || []).filter(o => o.gerenteId === g.id).sort((a,b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""));
  const ind = (db.indicados || []).filter(i => i.gerenteId === g.id);
  $("#fAviso").hidden = db.fichaOk !== false;
  $("#fHead").innerHTML = `<div style="margin-bottom:16px"><button class="btn sm" type="button" data-a="voltar">← Voltar para Gerentes</button></div>
    <div class="fh">
    <span class="av lg" style="background:${cor}22;color:var(--accent)">${ini(g.nome)}</span>
    <div><div class="fname">${esc(g.nome)}</div>
      <div class="meta"><span class="dot" style="background:${cor}"></span>${esc(g.banco)} • ${esc(g.tel)}</div>${det(g) ? `<div class="meta">${det(g)}</div>` : ""}</div>
    <div class="fstats">
      <div><b>${vs.length}</b><span>Visitas</span></div>
      <div><b>${vs.filter(v => v.status === "Realizada").length}</b><span>Realizadas</span></div>
      <div><b>${vs.filter(v => v.status === "Agendada").length}</b><span>Agendadas</span></div>
      <div><b>${ind.length}</b><span>Indicados</span></div>
      <div><b>${ind.filter(i => i.status === "Fechado").length}</b><span>Fechados</span></div>
    </div>
    <div class="acts"><button class="btn sm primary" data-a="agendar">Agendar visita</button>
      <button class="btn sm" data-a="editar">Editar gerente</button>
      <button class="btn sm" data-a="imprimir">Imprimir ficha</button></div></div>`;
  $("#oList").innerHTML = obs.length ? obs.map(o => `<div class="item" style="--bk:${cor}"><div class="info">
      <div class="meta">${dtHora(o.criadoEm)}${o.editadoEm ? " • editada em " + dtHora(o.editadoEm) : ""}</div><div class="otext">${esc(o.texto)}</div></div>
      <div class="acts"><button class="btn sm" data-a="oedit" data-id="${o.id}">Editar</button>
      <button class="btn sm danger" data-a="odel" data-id="${o.id}">Excluir</button></div></div>`).join("")
    : `<div class="empty">Nenhuma observação registrada.</div>`;
  $("#iList").innerHTML = ind.length ? ind.map(i => `<div class="item" style="--bk:${cor}"><span class="av">${ini(i.empresa)}</span>
      <div class="info"><div class="name">${esc(i.empresa)} <span class="badge ${sc(i.status)}">${esc(i.status)}</span></div>
      <div class="meta">Responsável: ${esc(i.responsavel)}</div>
      <div class="meta">CNPJ ${esc(i.cnpj)} • CEP ${esc(i.cep)}</div></div>
      <div class="acts"><button class="btn sm" data-a="iedit" data-id="${i.id}">Editar</button>
      <button class="btn sm danger" data-a="idel" data-id="${i.id}">Excluir</button></div></div>`).join("")
    : `<div class="empty">Nenhum cliente indicado cadastrado.</div>`;
  const rh = paginar("historico", vs);
  $("#hList").innerHTML = vs.length ? rh.itens.map(v => {
    const late = v.status === "Agendada" && v.data < today();
    return `<div class="item" style="--bk:${cor}"><div class="info">
      <div class="name">${fmtDate(v.data)}${v.hora ? " às " + v.hora : ""} <span class="badge ${late ? "atrasada" : v.status.toLowerCase()}">${late ? "Atrasada" : v.status}</span></div>
      ${v.obs ? `<div class="note">${esc(v.obs)}</div>` : ""}</div></div>`;
  }).join("") : `<div class="empty">Nenhuma visita registrada para este gerente.</div>`;
  $("#hPager").innerHTML = htmlPaginador("historico", rh, "histórico de visitas");
}

function resetO(){
  $("#oForm").reset(); $("#oId").value = ""; $("#oLabel").textContent = "Nova observação";
  $("#oSave").textContent = "Salvar observação"; $("#oCancel").hidden = true;
}
$("#oCancel").onclick = resetO;
$("#oForm").onsubmit = async e => {
  e.preventDefault();
  const texto = $("#oTexto").value.trim(); if(!texto) return;
  const id = $("#oId").value, edit = !!id;
  try{
    await api("POST", "/api/observacoes", { id: id || uid(), gerenteId: fichaId, texto, editadoEm: edit ? new Date().toISOString() : undefined });
    resetO(); await refresh(); toast(edit ? "Observação atualizada." : "Observação salva.");
  }catch(err){ toast(err.message); }
};
$("#oList").onclick = async e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.a === "oedit"){
    const o = (db.observacoes || []).find(x => x.id === b.dataset.id); if(!o) return;
    $("#oId").value = o.id; $("#oTexto").value = o.texto; $("#oLabel").textContent = "Editar observação";
    $("#oSave").textContent = "Atualizar observação"; $("#oCancel").hidden = false; $("#oTexto").focus();
  }
  if(b.dataset.a === "odel"){
    if(!await confirmBox("Excluir esta observação?")) return;
    try{ await api("DELETE", "/api/observacoes/" + b.dataset.id); await refresh(); toast("Observação excluída."); }
    catch(err){ toast(err.message); }
  }
};

async function duplicadosCnpj(x){
  return (await acharDuplicados("indicados", "cnpj", x.cnpj, x.id)).slice(0, 3).map(a => `• ${a.empresa}, indicado por ${a.gerenteTxt}`);
}
vigiaDuplicado("#iCnpj", async v => !cnpjValido(v) ? [] : (await acharDuplicados("indicados", "cnpj", v, $("#iId").value)).map(a => `${a.empresa} (indicado por ${a.gerenteTxt})`));

function resetI(){ $("#iForm").reset(); $("#iId").value = ""; $("#iCancel").hidden = true; $("#iTitle").textContent = "Clientes indicados"; }
$("#iCancel").onclick = resetI;
async function salvarIndicado(){
  const x = { id: $("#iId").value || uid(), gerenteId: fichaId, empresa: $("#iEmpresa").value.trim(), responsavel: $("#iResp").value.trim(),
    cnpj: $("#iCnpj").value.trim(), cep: $("#iCep").value.trim(), status: $("#iStatus").value };
  if(!cnpjValido(x.cnpj)) return toast("CNPJ inválido. Confira os 14 dígitos.");
  if(x.cep.replace(/\D/g, "").length !== 8) return toast("CEP inválido. Informe os 8 dígitos.");
  try{
    const dups = await duplicadosCnpj(x);
    if(dups.length && !await confirmBox("Atenção, este CNPJ já foi indicado:\n" + dups.join("\n") + "\n\nSalvar mesmo assim?", "Salvar mesmo assim")) return;
  }catch(err){ /* a checagem é só um aviso */ }
  try{ await api("POST", "/api/indicados", x); resetI(); await refresh(); toast("Cliente indicado salvo."); }
  catch(err){ toast(err.message); }
}
$("#iForm").onsubmit = e => { e.preventDefault(); comTrava(e.submitter || e.target.querySelector("[type=submit]"), salvarIndicado); };
$("#iList").onclick = async e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.a === "iedit"){
    const i = (db.indicados || []).find(x => x.id === b.dataset.id); if(!i) return;
    $("#iId").value = i.id; $("#iEmpresa").value = i.empresa; $("#iResp").value = i.responsavel;
    $("#iCnpj").value = i.cnpj; $("#iCep").value = i.cep; $("#iStatus").value = i.status;
    $("#iTitle").textContent = "Editar cliente indicado"; $("#iCancel").hidden = false; $("#iEmpresa").focus();
  }
  if(b.dataset.a === "idel"){
    if(!await confirmBox("Excluir este cliente indicado?")) return;
    try{ await api("DELETE", "/api/indicados/" + b.dataset.id); await refresh(); toast("Cliente indicado excluído."); }
    catch(err){ toast(err.message); }
  }
};

