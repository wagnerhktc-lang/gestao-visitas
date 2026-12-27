/* Visitas: formulário, lista e calendário */
$("#vForm").onsubmit = async e => {
  e.preventDefault();
  if(!db.gerentes.length){ toast("Cadastre um gerente primeiro."); return; }
  const v = {
    id: $("#vId").value || uid(), gerenteId: $("#vGerente").value, data: $("#vData").value,
    hora: $("#vHora").value, status: $("#vStatus").value, obs: $("#vObs").value.trim()
  };
  try{ await api("POST", "/api/visitas", v); resetV(); await refresh(); toast("Visita salva."); }
  catch(err){ toast(err.message); }
};
function resetV(){
  $("#vForm").reset(); $("#vId").value = ""; $("#vTitle").textContent = "Nova visita"; $("#vCancel").hidden = true;
  $("#vData").value = today();
}
$("#vCancel").onclick = resetV;
function editV(id){
  const v = db.visitas.find(x => x.id === id); if(!v) return;
  $("#vId").value = v.id; $("#vGerente").value = v.gerenteId; $("#vData").value = v.data;
  $("#vHora").value = v.hora; $("#vStatus").value = v.status; $("#vObs").value = v.obs;
  $("#vTitle").textContent = "Editar visita"; $("#vCancel").hidden = false; $("#vObs").focus();
}
async function delV(id){
  if(!await confirmBox("Excluir esta visita?")) return;
  try{ await api("DELETE", "/api/visitas/" + id); await refresh(); toast("Visita excluída."); }catch(err){ toast(err.message); }
}
async function markDone(id){
  const v = db.visitas.find(x => x.id === id); if(!v) return;
  try{ await api("POST", "/api/visitas", { ...v, status: "Realizada" }); await refresh(); toast("Visita marcada como realizada."); }
  catch(err){ toast(err.message); }
}
function renderV(){
  const q = $("#vBusca").value.toLowerCase(), s = $("#vFiltroStatus").value;
  const rows = db.visitas.map(v => ({ v, g: db.gerentes.find(x => x.id === v.gerenteId) })).filter(x => x.g)
    .filter(({v,g}) => (!s || v.status === s) && (g.nome + g.banco + v.obs).toLowerCase().includes(q))
    .sort((a,b) => (b.v.data + b.v.hora).localeCompare(a.v.data + a.v.hora));
  const r = paginar("visitas", rows);
  $("#vList").innerHTML = rows.length ? r.itens.map(({v,g}) => {
    const late = v.status === "Agendada" && v.data < today();
    const cls = late ? "atrasada" : v.status.toLowerCase();
    return `<div class="item" style="--bk:${BANK_COLOR[g.banco]}"><span class="av">${ini(g.nome)}</span><div class="info">
      <div class="name">${esc(g.nome)} <span class="badge ${cls}">${late ? "Atrasada" : v.status}</span></div>
      <div class="meta"><span class="dot" style="background:${BANK_COLOR[g.banco]}"></span>${esc(g.banco)} • ${fmtDate(v.data)}${v.hora ? " às " + v.hora : ""} • ${esc(g.tel)}</div>
      ${v.obs ? `<div class="note">${esc(v.obs)}</div>` : ""}</div>
      <div class="acts">
        ${v.status === "Agendada" ? `<button class="btn sm" data-a="done" data-id="${v.id}">Marcar realizada</button>` : ""}
        <button class="btn sm" data-a="edit" data-id="${v.id}">Editar</button>
        <button class="btn sm danger" data-a="del" data-id="${v.id}">Excluir</button>
      </div></div>`;
  }).join("") : `<div class="empty">Nenhuma visita encontrada. Agende a primeira no formulário ao lado.</div>`;
  $("#vPager").innerHTML = htmlPaginador("visitas", r, "visitas");
}
$("#vList").onclick = e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.a === "edit") editV(b.dataset.id);
  if(b.dataset.a === "del") delV(b.dataset.id);
  if(b.dataset.a === "done") markDone(b.dataset.id);
};
["#vBusca","#vFiltroStatus"].forEach(s => $(s).addEventListener("input", () => { voltarPagina1("visitas"); renderV(); }));


function renderSelect(){
  const cur = $("#vGerente").value;
  $("#vGerente").innerHTML = db.gerentes.length
    ? db.gerentes.slice().sort((a,b) => a.nome.localeCompare(b.nome)).map(g => `<option value="${g.id}">${esc(g.nome)} — ${esc(g.banco)}</option>`).join("")
    : `<option value="">Cadastre um gerente primeiro</option>`;
  if(cur) $("#vGerente").value = cur;
}

/* ---------- Calendário de visitas ---------- */
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
let calMes = (() => { const d = new Date(); d.setDate(1); return d; })();
function setVisMode(cal){
  $("#vListWrap").hidden = cal; $("#vCal").hidden = !cal;
  $("#segLista").classList.toggle("on", !cal); $("#segCal").classList.toggle("on", cal);
  $("#segLista").setAttribute("aria-pressed", !cal); $("#segCal").setAttribute("aria-pressed", cal);
  if(cal) renderCal();
}
$("#segLista").onclick = () => setVisMode(false);
$("#segCal").onclick = () => setVisMode(true);
function renderCal(){
  const ano = calMes.getFullYear(), mes = calMes.getMonth(), hoje = today();
  const dias = new Date(ano, mes + 1, 0).getDate(), lead = new Date(ano, mes, 1).getDay();
  const pref = ano + "-" + String(mes + 1).padStart(2, "0"), porDia = {};
  db.visitas.forEach(v => { if(v.data.slice(0, 7) === pref) (porDia[v.data] = porDia[v.data] || []).push(v); });
  let cells = "";
  for(let i = 0; i < lead; i++) cells += `<div class="cd out"></div>`;
  for(let d = 1; d <= dias; d++){
    const dt = pref + "-" + String(d).padStart(2, "0");
    const vs = (porDia[dt] || []).sort((a,b) => a.hora.localeCompare(b.hora));
    cells += `<div class="cd${dt === hoje ? " hoje" : ""}" data-d="${dt}"><button type="button" class="dn" data-dia="${dt}" aria-label="Dia ${d} de ${MESES[mes]}: ${(porDia[dt] || []).length} visita(s). Preencher a data no formulário">${d}</button>` +
      vs.slice(0, 3).map(v => {
        const g = db.gerentes.find(x => x.id === v.gerenteId); if(!g) return "";
        const late = v.status === "Agendada" && v.data < hoje;
        return `<button type="button" class="chip ${late ? "atrasada" : v.status.toLowerCase()}" data-id="${v.id}" style="--bk:${BANK_COLOR[g.banco]}" title="${esc(g.nome)} — ${esc(g.banco)}"><span>${v.hora ? v.hora + " " : ""}${esc(g.nome)}</span></button>`;
      }).join("") + (vs.length > 3 ? `<span class="more">+${vs.length - 3}</span>` : "") + `</div>`;
  }
  $("#vCal").innerHTML = `<div class="calnav"><button class="btn sm" type="button" data-n="-1" aria-label="Mês anterior">‹</button>
    <b>${MESES[mes]} de ${ano}</b>
    <button class="btn sm" type="button" data-n="1" aria-label="Próximo mês">›</button>
    <button class="btn sm" type="button" data-n="0">Hoje</button></div>
    <div class="cal"><div class="dw">Dom</div><div class="dw">Seg</div><div class="dw">Ter</div><div class="dw">Qua</div><div class="dw">Qui</div><div class="dw">Sex</div><div class="dw">Sáb</div>${cells}</div>`;
}
$("#vCal").onclick = e => {
  const n = e.target.closest("[data-n]");
  if(n){
    const k = +n.dataset.n;
    if(k === 0){ calMes = new Date(); calMes.setDate(1); } else calMes = new Date(calMes.getFullYear(), calMes.getMonth() + k, 1);
    renderCal(); const nb = $("#vCal").querySelector('[data-n="' + n.dataset.n + '"]'); if(nb) nb.focus(); return;
  }
  const c = e.target.closest(".chip"); if(c) return editV(c.dataset.id);
  const cell = e.target.closest(".cd[data-d]");
  if(cell){ $("#vData").value = cell.dataset.d; $("#vGerente").focus(); toast("Data " + fmtDate(cell.dataset.d) + " preenchida no formulário."); }
};

