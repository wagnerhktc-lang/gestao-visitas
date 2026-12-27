/* Estrutura geral: tema, navegação, carregamento, aplicativo instalável */
/* ---------- Tema ---------- */
function setTheme(t){
  document.documentElement.setAttribute("data-theme", t);
  $("#themeBtn").textContent = t === "dark" ? "☀️ Modo claro" : "🌙 Modo escuro";
  try{ localStorage.setItem("gv_theme", t); }catch(e){}
}
(function(){
  let t; try{ t = localStorage.getItem("gv_theme"); }catch(e){}
  if(!t) t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  setTheme(t);
})();
$("#themeBtn").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");


/* ---------- Navegação ---------- */
function setNav(view){
  document.querySelectorAll(".tab").forEach(x => x.dataset.view === view ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
}
document.querySelectorAll(".tab").forEach(b => b.onclick = e => {
  setNav(b.dataset.view);
  ["dashboard", "gerentes", "visitas", "relatorios"].forEach(v => $("#view-" + v).hidden = b.dataset.view !== v);
  $("#view-ficha").hidden = true;
  if(b.dataset.view === "relatorios") renderRel();
  if(e.isTrusted) $("#conteudo").focus(); // quem navega pelo teclado continua dentro da nova tela
});

function renderAll(){
  renderStats(); renderSelect(); renderG(); renderV(); renderD(); renderGraficos();
  if(!$("#vCal").hidden) renderCal();
  if(!$("#view-relatorios").hidden) renderRel();
  if(!$("#view-ficha").hidden) renderF();
  $("#avisoGlobal").hidden = !db.truncado;
}

/* ---------- Carregamento dos dados ---------- */
function mostrarCarregando(){
  $("#stats").innerHTML = Array(4).fill('<div class="stat"><div class="skel" style="height:44px"></div></div>').join("");
  ["#gList", "#vList", "#dLemb", "#dProx", "#dBancos", "#chMes", "#chTaxa", "#chBanco"].forEach(s => { $(s).innerHTML = skeleton(2); });
}
function erroCarga(msg){
  const painel = `<div class="empty">Não foi possível carregar os dados.<br><small>${esc(msg)}</small><br>
    <button class="btn sm" type="button" data-retry style="margin-top:10px">Tentar novamente</button></div>`;
  ["#gList", "#vList", "#dLemb"].forEach(s => { $(s).innerHTML = painel; });
  ["#stats", "#dProx", "#dBancos", "#chMes", "#chTaxa", "#chBanco"].forEach(s => { $(s).innerHTML = ""; });
}
async function carregar(){
  mostrarCarregando();
  try{ await refresh(); }catch(err){ erroCarga(err.message); }
}
document.addEventListener("click", e => { if(e.target.closest("[data-retry]")) carregar(); });

/* ---------- Aviso de privacidade (LGPD) ---------- */
document.addEventListener("click", e => { if(e.target.closest("[data-priv]")) $("#privDlg").showModal(); });
$("#privClose").onclick = () => $("#privDlg").close();


/* ---------- Aplicativo instalável (PWA) ---------- */
let promptInstalar = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstalar = e; $("#installBtn").hidden = false; });
$("#installBtn").onclick = async () => {
  if(!promptInstalar) return;
  promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; $("#installBtn").hidden = true;
};
window.addEventListener("appinstalled", () => { $("#installBtn").hidden = true; toast("Aplicativo instalado."); });
if("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
