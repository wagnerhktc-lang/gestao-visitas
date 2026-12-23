/* Dashboard: indicadores, lembretes, gráficos e exportação para Excel */
function renderStats(){
  const mes = today().slice(0,7);
  const ag = db.visitas.filter(v => v.status === "Agendada");
  const cards = [
    [db.gerentes.length, "Gerentes cadastrados"],
    [ag.length, "Visitas agendadas"],
    [ag.filter(v => v.data < today()).length, "Visitas atrasadas"],
    [db.visitas.filter(v => v.status === "Realizada" && v.data.startsWith(mes)).length, "Realizadas no mês"]
  ];
  $("#stats").innerHTML = cards.map(([n,l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join("");
}

function renderD(){
  const hoje = today();
  const lemb = db.visitas.filter(v => v.status === "Agendada" && v.data <= hoje)
    .map(v => ({ v, g: db.gerentes.find(x => x.id === v.gerenteId) })).filter(x => x.g)
    .sort((a,b) => (a.v.data + a.v.hora).localeCompare(b.v.data + b.v.hora));
  $("#dLemb").innerHTML = lemb.length ? lemb.slice(0, 8).map(({v,g}) => {
    const late = v.data < hoje;
    return `<div class="item" style="--bk:${BANK_COLOR[g.banco]}"><span class="av">${ini(g.nome)}</span>
      <div class="info"><div class="name">${esc(g.nome)} <span class="badge ${late ? "atrasada" : "agendada"}">${late ? "Atrasada" : "Hoje"}</span></div>
      <div class="meta"><span class="dot" style="background:${BANK_COLOR[g.banco]}"></span>${esc(g.banco)} • ${fmtDate(v.data)}${v.hora ? " às " + v.hora : ""} • ${esc(g.tel)}</div></div>
      <div class="acts"><button class="btn sm primary" data-a="done" data-id="${v.id}">Marcar realizada</button>
      <button class="btn sm" data-a="edit" data-id="${v.id}">Editar</button></div></div>`;
  }).join("") + (lemb.length > 8 ? `<div class="meta">+ ${lemb.length - 8} outras visitas pendentes. Veja todas em Visitas.</div>` : "")
    : `<div class="empty">Tudo em dia: nenhuma visita atrasada ou marcada para hoje.</div>`;
  $("#navBadge").hidden = !lemb.length; $("#navBadge").textContent = lemb.length;
  const prox = db.visitas.filter(v => v.status === "Agendada")
    .map(v => ({ v, g: db.gerentes.find(x => x.id === v.gerenteId) })).filter(x => x.g)
    .sort((a,b) => (a.v.data + a.v.hora).localeCompare(b.v.data + b.v.hora)).slice(0, 6);
  $("#dProx").innerHTML = prox.length ? prox.map(({v,g}) => `<div class="item" style="--bk:${BANK_COLOR[g.banco]}">
      <span class="av">${ini(g.nome)}</span>
      <div class="info"><div class="name">${esc(g.nome)}${v.data < hoje ? ' <span class="badge atrasada">Atrasada</span>' : ""}</div>
      <div class="meta"><span class="dot" style="background:${BANK_COLOR[g.banco]}"></span>${esc(g.banco)} • ${fmtDate(v.data)}${v.hora ? " às " + v.hora : ""}</div></div></div>`).join("")
    : `<div class="empty">Nenhuma visita agendada no momento.</div>`;
  const bancos = Object.keys(BANK_COLOR), cont = b => db.gerentes.filter(g => g.banco === b).length;
  const max = Math.max(1, ...bancos.map(cont));
  $("#dBancos").innerHTML = bancos.map(b => `<div class="bar" style="--bk:${BANK_COLOR[b]}"><span>${b}</span>
    <div class="tr"><i style="width:${cont(b) / max * 100}%"></i></div><b>${cont(b)}</b></div>`).join("");
}

function renderGraficos(){
  const hoje = today(), n = +$("#chMeses").value || 6, H = 150;
  const meses = visitasPorMes(db.visitas, hoje, n), max = Math.max(1, ...meses.map(m => m.total));
  const resumo = meses.map(m => `${m.rotulo}: ${m.total} (${m.realizadas} realizadas, ${m.agendadas} agendadas, ${m.canceladas} canceladas)`).join("; ");
  $("#chMes").innerHTML = `<div class="mchart" role="img" aria-label="Visitas por mês. ${esc(resumo)}">` + meses.map(m => {
    const h = m.total ? Math.max(6, Math.round(m.total / max * H)) : 2;
    return `<div class="mcol"><span class="mtot">${m.total || ""}</span>
      <div class="mbar${m.total ? "" : " vazio"}" style="height:${h}px" title="${m.rotulo}: ${m.total} visita(s)">
        <i class="s-ok" style="flex:${m.realizadas}"></i><i class="s-agd" style="flex:${m.agendadas}"></i><i class="s-can" style="flex:${m.canceladas}"></i></div>
      <span class="mlab">${m.rotulo}</span></div>`;
  }).join("") + `</div>`;

  const t = taxaRealizacao(db.visitas, hoje);
  if(!t.base){
    $("#chTaxa").innerHTML = `<div class="empty" style="margin-top:14px">Ainda não há visitas vencidas para calcular a taxa.</div><p class="cap">Visitas futuras agendadas: ${t.futuras}.</p>`;
  }else{
    const a = t.realizadas / t.base * 100, b = a + t.atrasadas / t.base * 100;
    $("#chTaxa").innerHTML = `<div class="donut-wrap">
      <div class="donut" role="img" aria-label="Taxa de visitas realizadas: ${t.pct}%" style="background:conic-gradient(var(--ok) 0 ${a}%,var(--danger) ${a}% ${b}%,var(--muted) ${b}% 100%)">
        <div class="donut-in"><b>${t.pct}%</b><span>realizadas</span></div></div>
      <ul class="dleg"><li><i style="background:var(--ok)"></i>Realizadas<b>${t.realizadas}</b></li>
        <li><i style="background:var(--danger)"></i>Atrasadas<b>${t.atrasadas}</b></li>
        <li><i style="background:var(--muted)"></i>Canceladas<b>${t.canceladas}</b></li></ul></div>
      <p class="cap">Realizadas ÷ (realizadas + atrasadas + canceladas). Não conta as ${t.futuras} visita(s) futura(s).</p>`;
  }

  const pb = visitasPorBanco(db.visitas, db.gerentes), mx = Math.max(1, ...pb.map(x => x.total));
  $("#chBanco").innerHTML = pb.map(x => `<div class="bar" style="--bk:${BANK_COLOR[x.banco]}" title="${esc(x.banco)}: ${x.total} visita(s), ${x.realizadas} realizada(s)">
    <span>${esc(x.banco)}</span><div class="tr"><i style="width:${x.total / mx * 100}%"></i></div><b>${x.total}</b></div>`).join("")
    + (pb.some(x => x.total) ? "" : `<p class="cap">Nenhuma visita registrada ainda.</p>`);
}
$("#chMeses").onchange = renderGraficos;

/* ---------- Lembretes do Dashboard ---------- */
$("#dLemb").onclick = e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.a === "done") markDone(b.dataset.id);
  if(b.dataset.a === "edit"){ document.querySelector('[data-view="visitas"]').click(); setVisMode(false); editV(b.dataset.id); }
};


/* ---------- Exportar para Excel ---------- */
function exportarExcel(){
  if(!window.XLSX){ toast("Não foi possível carregar o gerador de Excel. Verifique a internet e tente de novo."); return; }
  const gn = id => (db.gerentes.find(g => g.id === id) || {}).nome || "";
  const gb = id => (db.gerentes.find(g => g.id === id) || {}).banco || "";
  const wb = XLSX.utils.book_new();
  const add = (nome, linhas, larguras) => {
    const ws = XLSX.utils.json_to_sheet(linhas); ws["!cols"] = larguras.map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, nome);
  };
  add("Gerentes", db.gerentes.slice().sort((a,b) => a.nome.localeCompare(b.nome)).map(g => ({ Nome: g.nome, Telefone: g.tel, "E-mail": g.email, Banco: g.banco, Agência: g.agencia, Cargo: g.cargo, Região: g.regiao })), [34, 18, 32, 20, 12, 28, 28]);
  add("Visitas", db.visitas.slice().sort((a,b) => (b.data + b.hora).localeCompare(a.data + a.hora)).map(v => ({
    Gerente: gn(v.gerenteId), Banco: gb(v.gerenteId), Data: fmtDate(v.data), Horário: v.hora, Status: v.status, Observações: v.obs })), [34, 20, 12, 10, 12, 60]);
  add("Clientes indicados", (db.indicados || []).map(i => ({
    Gerente: gn(i.gerenteId), Banco: gb(i.gerenteId), Empresa: i.empresa, Responsável: i.responsavel, CNPJ: i.cnpj, CEP: i.cep, Status: i.status })), [34, 20, 34, 30, 20, 12, 16]);
  add("Observações", (db.observacoes || []).slice().sort((a,b) => (b.criadoEm || "").localeCompare(a.criadoEm || "")).map(o => ({
    Gerente: gn(o.gerenteId), Data: dtHora(o.criadoEm), Observação: o.texto })), [34, 18, 90]);
  XLSX.writeFile(wb, "gestao-visitas-" + today() + ".xlsx");
  toast("Arquivo Excel gerado.");
}
$("#exportBtn").onclick = exportarExcel;

