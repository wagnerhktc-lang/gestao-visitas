/* Relatórios em PDF. O PDF é gerado pelo navegador: na janela de impressão, escolha "Salvar como PDF". */
let logoImpressao = "assets/logo.svg";
// versão azul-marinho do logotipo (o original é branco e sumiria no papel)
const logoPronto = fetch("assets/logo.svg").then(r => r.text())
  .then(t => { logoImpressao = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(t.replace(/#fff\b/gi, "#102239")); })
  .catch(() => {});
const semAcento = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pctTxt = r => r.taxa == null ? "—" : r.taxa + "%";
const detalhesGerente = g => [g.tel, g.email, g.agencia && "Ag. " + g.agencia, g.cargo, g.regiao].filter(Boolean).map(esc).join(" · ");

function cabecalho(titulo, sub){
  return `<header class="rel-top"><img class="rel-logo" src="${logoImpressao}" alt="HKTC do Brasil"><div><h1>${esc(titulo)}</h1><p>${esc(sub)}</p></div></header>`;
}
function rodape(){
  return `<footer class="rel-rodape">Emitido em ${dtHora(new Date().toISOString())}${me ? " por " + esc(me.username) : ""} · Gestão de Visitas · Documento com dados pessoais, para uso interno (LGPD).</footer>`;
}
// cols: [["Título", true se for número], ...]; linhas: listas de células já escapadas
function tabela(cols, linhas, pe = ""){
  const n = i => cols[i][1] ? ' class="n"' : "";
  return `<table><thead><tr>${cols.map((c, i) => `<th${n(i)}>${c[0]}</th>`).join("")}</tr></thead>
    <tbody>${linhas.map(l => `<tr>${l.map((c, i) => `<td${n(i)}>${c}</td>`).join("")}</tr>`).join("")}</tbody>${pe ? `<tfoot><tr>${pe.map((c, i) => `<td${n(i)}>${c}</td>`).join("")}</tr></tfoot>` : ""}</table>`;
}
const kpi = (n, l) => `<div class="rk"><b>${n}</b><span>${l}</span></div>`;
const kpis = lista => `<div class="rel-kpis">${lista.map(([n, l]) => kpi(n, l)).join("")}</div>`;

function htmlRelatorio(rel){
  const porBanco = rel.tipo === "banco", g = rel.geral;
  const nomeG = (db.gerentes.find(x => x.id === rel.gerenteId) || {}).nome;
  const escopo = porBanco ? (rel.banco ? "Banco: " + rel.banco : "Todos os bancos") : (rel.gerenteId ? "Gerente: " + nomeG : "Todos os gerentes");
  let h = cabecalho("Relatório mensal de visitas", `${rel.rotuloMes} · ${porBanco ? "Por banco" : "Por gerente"} · ${escopo}`)
    + kpis([[g.total, "Visitas"], [g.realizadas, "Realizadas"], [g.agendadas, "Agendadas"], [g.atrasadas, "Atrasadas"], [g.canceladas, "Canceladas"], [pctTxt(g), "Taxa de realização"]]);
  if(!rel.grupos.length) return h + `<p class="rel-vazio">Nenhuma visita registrada neste período.</p>` + rodape();
  if(rel.grupos.length > 1){
    h += `<h2>Resumo por ${porBanco ? "banco" : "gerente"}</h2>` + tabela(
      [[porBanco ? "Banco" : "Gerente"], porBanco ? ["Gerentes visitados", 1] : ["Banco"], ["Visitas", 1], ["Realizadas", 1], ["Agendadas", 1], ["Atrasadas", 1], ["Canceladas", 1], ["Taxa", 1]],
      rel.grupos.map(x => [esc(x.titulo), porBanco ? x.resumo.gerentes : esc(x.sub), x.resumo.total, x.resumo.realizadas, x.resumo.agendadas, x.resumo.atrasadas, x.resumo.canceladas, pctTxt(x.resumo)]),
      ["Total", porBanco ? g.gerentes : "", g.total, g.realizadas, g.agendadas, g.atrasadas, g.canceladas, pctTxt(g)]);
  }
  h += `<h2>Detalhamento das visitas</h2>`;
  rel.grupos.forEach(x => {
    h += `<section class="rel-grupo"><h3>${esc(x.titulo)}<small>${x.sub ? esc(x.sub) + " · " : ""}${x.resumo.total} visita(s) · ${x.resumo.realizadas} realizada(s) · taxa ${pctTxt(x.resumo)}</small></h3>`;
    if(x.gerente) h += `<p class="rel-meta">${detalhesGerente(x.gerente)}</p>`;
    h += x.visitas.length
      ? tabela([["Data"], ["Hora"], [porBanco ? "Gerente" : "Banco"], ["Status"], ["Observações"]], x.visitas.map(v => [fmtDate(v.data), esc(v.hora || "—"), esc(porBanco ? v.gerente : v.banco), esc(v.status), esc(v.obs)]))
      : `<p class="rel-vazio">Nenhuma visita neste mês.</p>`;
    h += `</section>`;
  });
  if(rel.gerentesSemVisita) h += `<p class="rel-meta">${rel.gerentesSemVisita} gerente(s) sem visitas neste mês.</p>`;
  if(rel.gerenteId){
    const ind = (db.indicados || []).filter(i => i.gerenteId === rel.gerenteId);
    h += `<h2>Clientes indicados</h2>` + (ind.length ? tabela([["Empresa"], ["Responsável"], ["CNPJ"], ["CEP"], ["Status"]], ind.map(i => [esc(i.empresa), esc(i.responsavel), esc(i.cnpj), esc(i.cep), esc(i.status)])) : `<p class="rel-vazio">Nenhum cliente indicado.</p>`);
  }
  return h + rodape();
}

function htmlFichaImpressao(g){
  const hoje = today();
  const vs = db.visitas.filter(v => v.gerenteId === g.id).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  const obs = (db.observacoes || []).filter(o => o.gerenteId === g.id).sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""));
  const ind = (db.indicados || []).filter(i => i.gerenteId === g.id), t = taxaRealizacao(vs, hoje);
  const dado = (r, v) => `<div><b>${r}</b>${v ? esc(v) : "—"}</div>`;
  return cabecalho("Ficha do gerente", g.nome + " · " + g.banco)
    + `<div class="rel-dados">${dado("Banco", g.banco)}${dado("Telefone", g.tel)}${dado("E-mail", g.email)}${dado("Agência", g.agencia)}${dado("Cargo", g.cargo)}${dado("Região", g.regiao)}</div>`
    + kpis([[vs.length, "Visitas"], [t.realizadas, "Realizadas"], [t.futuras, "Agendadas"], [t.atrasadas, "Atrasadas"], [ind.length, "Indicados"], [ind.filter(i => i.status === "Fechado").length, "Fechados"]])
    + `<h2>Observações</h2>` + (obs.length ? tabela([["Data"], ["Observação"]], obs.map(o => [dtHora(o.criadoEm), esc(o.texto).replace(/\n/g, "<br>")])) : `<p class="rel-vazio">Nenhuma observação registrada.</p>`)
    + `<h2>Clientes indicados</h2>` + (ind.length ? tabela([["Empresa"], ["Responsável"], ["CNPJ"], ["CEP"], ["Status"]], ind.map(i => [esc(i.empresa), esc(i.responsavel), esc(i.cnpj), esc(i.cep), esc(i.status)])) : `<p class="rel-vazio">Nenhum cliente indicado.</p>`)
    + `<h2>Histórico de visitas</h2>` + (vs.length ? tabela([["Data"], ["Hora"], ["Status"], ["Observações"]], vs.map(v => [fmtDate(v.data), esc(v.hora || "—"), esc(v.status === "Agendada" && v.data < hoje ? "Atrasada" : v.status), esc(v.obs)])) : `<p class="rel-vazio">Nenhuma visita registrada.</p>`)
    + rodape();
}

async function imprimirHtml(html, nomeArquivo){
  const area = $("#printArea"), tituloAntes = document.title;
  area.innerHTML = html; document.title = nomeArquivo; // o navegador usa o título como nome sugerido do PDF
  await Promise.all([...area.querySelectorAll("img")].map(i => i.decode ? i.decode().catch(() => {}) : null));
  const limpar = () => { area.innerHTML = ""; document.title = tituloAntes; window.removeEventListener("afterprint", limpar); };
  window.addEventListener("afterprint", limpar);
  window.print();
}
async function imprimirFicha(id){
  const g = db.gerentes.find(x => x.id === id); if(!g) return;
  await logoPronto; await imprimirHtml(folha(htmlFichaImpressao(g)), "Ficha-" + semAcento(g.nome));
}

const folha = h => `<article class="rel">${h}</article>`; // o estilo do relatório depende deste contêiner
const paramsRel = () => { // só vale o filtro do tipo escolhido (o outro pode ter sobrado de uma escolha anterior)
  const tipo = $("#rTipo").value;
  return { tipo, mes: $("#rAno").value + "-" + $("#rMes").value, banco: tipo === "banco" ? $("#rBanco").value : "", gerenteId: tipo === "gerente" ? $("#rGerente").value : "", hoje: today() };
};
function popularRelatorios(){
  const mes = $("#rMes");
  if(!mes.options.length){
    mes.innerHTML = MESES_LONGOS.map((m, i) => `<option value="${String(i + 1).padStart(2, "0")}">${m[0].toUpperCase() + m.slice(1)}</option>`).join("");
    mes.value = String(new Date().getMonth() + 1).padStart(2, "0");
  }
  const atual = new Date().getFullYear(), de = Math.min(atual, ...db.visitas.map(v => +v.data.slice(0, 4))), ano = $("#rAno"), av = ano.value;
  ano.innerHTML = Array.from({ length: atual + 1 - de + 1 }, (_, i) => de + i).map(a => `<option>${a}</option>`).join("");
  ano.value = av || String(atual);
  const gs = $("#rGerente"), gv = gs.value;
  gs.innerHTML = '<option value="">Todos os gerentes</option>' + db.gerentes.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map(g => `<option value="${g.id}">${esc(g.nome)} — ${esc(g.banco)}</option>`).join("");
  gs.value = gv;
}
function renderRel(){
  popularRelatorios();
  const tipo = $("#rTipo").value; $("#rBancoBox").hidden = tipo !== "banco"; $("#rGerBox").hidden = tipo !== "gerente";
  $("#rPrevia").innerHTML = folha(htmlRelatorio(relatorioMensal(db.visitas, db.gerentes, paramsRel())));
}
["#rTipo", "#rMes", "#rAno", "#rBanco", "#rGerente"].forEach(s => $(s).addEventListener("change", renderRel));
logoPronto.then(() => { if(!$("#view-relatorios").hidden) renderRel(); });
$("#rForm").onsubmit = async e => {
  e.preventDefault(); await logoPronto;
  const p = paramsRel(), nomeG = (db.gerentes.find(x => x.id === p.gerenteId) || {}).nome;
  await imprimirHtml(folha(htmlRelatorio(relatorioMensal(db.visitas, db.gerentes, p))),
    "Relatorio-visitas-" + p.mes + "-" + semAcento(p.tipo === "banco" ? (p.banco || "todos-os-bancos") : (nomeG || "todos-os-gerentes")));
};
