/* Funções de apoio usadas por todas as telas */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ini = n => n.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase();
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const fmtDate = d => d ? d.split("-").reverse().join("/") : "";
const dtHora = iso => iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";

function toast(msg){
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), Math.max(2200, msg.length * 60));
}
// Janela de confirmação: Esc ou "Voltar" cancelam; o foco inicial fica em "Voltar" (opção segura)
function confirmBox(msg, label = "Excluir"){
  return new Promise(res => {
    $("#dlgMsg").textContent = msg; $("#dlgYes").textContent = label;
    const d = $("#dlg"); let r = false;
    $("#dlgYes").onclick = () => { r = true; d.close(); };
    $("#dlgNo").onclick = () => d.close();
    d.onclose = () => { if(d.open) return; res(r); }; // ignora um "close" atrasado da janela anterior
    d.showModal(); $("#dlgNo").focus();
  });
}
// Indicador de carregamento (barra no topo enquanto há chamadas ao banco)
let ocupado = 0;
function busy(n){ ocupado = Math.max(0, ocupado + n); document.body.classList.toggle("busy", ocupado > 0); }
const skeleton = (n = 3) => Array.from({ length: n }, () => '<div class="skel" aria-hidden="true"></div>').join("");
// Mostra um aviso logo abaixo do campo quando o valor já existe (a busca é feita pelo sistema, no banco)
function vigiaDuplicado(sel, buscar){
  const campo = $(sel), aviso = document.createElement("small");
  aviso.className = "dup"; aviso.hidden = true; aviso.setAttribute("role", "status");
  campo.insertAdjacentElement("afterend", aviso);
  campo.addEventListener("input", () => { aviso.hidden = true; });
  campo.addEventListener("change", async () => {
    aviso.hidden = true; const v = campo.value.trim(); if(!v) return;
    let achados = []; try{ achados = await buscar(v); }catch(e){}
    if(achados.length){ aviso.textContent = "⚠ Já cadastrado: " + achados.slice(0, 3).join("; "); aviso.hidden = false; }
  });
}
// Evita clique duplo: o botão fica desativado enquanto a ação está em andamento
async function comTrava(botao, fn){
  if(botao.disabled) return;
  botao.disabled = true;
  try{ return await fn(); } finally{ botao.disabled = false; }
}
