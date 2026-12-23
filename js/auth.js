/* Login, recuperação de senha e inicialização do sistema */
/* ---------- Login (Supabase) ---------- */
let recovering = /type=recovery/.test(location.hash);
function showAuth(){
  $("#splash").hidden = true;
  $("#app").hidden = true; $("#auth").hidden = false;
  $("#authForm").hidden = false; $("#recForm").hidden = true; $("#aPass").value = "";
  $("#aUser").focus();
}
function showRec(){
  $("#app").hidden = true; $("#auth").hidden = false;
  $("#authForm").hidden = true; $("#recForm").hidden = false;
  $("#recCancel").hidden = !me; $("#rPass").value = ""; $("#recErr").textContent = ""; $("#rPass").focus();
}
async function enter(user, focar){
  me = { username: user.email }; $("#whoami").textContent = user.email;
  $("#auth").hidden = true; $("#app").hidden = false; $("#aUser").value = ""; $("#authErr").textContent = "";
  document.querySelector('[data-view="dashboard"]').click();
  resetV(); resetG();
  $("#splash").hidden = true;
  await carregar();
  if(focar) $("#conteudo").focus({ preventScroll: true });
}
const msgAuth = ptErro;
const semConfig = () => { if(sb) return false; $("#authErr").textContent = "Ainda não configurado: preencha SUPABASE_URL e SUPABASE_KEY no início do script do index.html, salve e atualize a página (Ctrl+F5)."; return true; };
$("#authForm").onsubmit = async e => {
  e.preventDefault(); if(semConfig()) return; $("#authErr").textContent = "";
  const { data, error } = await sb.auth.signInWithPassword({ email: $("#aUser").value.trim(), password: $("#aPass").value });
  if(error) return $("#authErr").textContent = msgAuth(error.message);
  await enter(data.user, true);
};
$("#forgotBtn").onclick = async () => {
  if(semConfig()) return;
  const email = $("#aUser").value.trim();
  if(!email){ $("#authErr").textContent = "Digite seu e-mail no campo acima e clique de novo."; return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  $("#authErr").textContent = error ? msgAuth(error.message) : "";
  toast(error ? "Não foi possível enviar o e-mail." : "Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha.");
};
$("#recForm").onsubmit = async e => {
  e.preventDefault();
  const { error } = await sb.auth.updateUser({ password: $("#rPass").value });
  if(error) return $("#recErr").textContent = ptErro(error.message);
  toast("Senha alterada com sucesso.");
  recovering = false; history.replaceState(null, "", location.pathname);
  const { data } = await sb.auth.getSession();
  data.session ? await enter(data.session.user) : showAuth();
};
$("#recCancel").onclick = () => { $("#auth").hidden = true; $("#app").hidden = false; };
$("#pwBtn").onclick = showRec;
$("#logoutBtn").onclick = async () => { await sb.auth.signOut(); location.reload(); };
async function boot(){
  try{
    const url = SUPABASE_URL.trim(), key = SUPABASE_KEY.trim();
    if(!window.supabase) throw new Error("Não foi possível carregar a biblioteca do Supabase. Verifique a conexão com a internet.");
    if(/^COLE_/.test(url) || /^COLE_/.test(key)) throw new Error("Configure a URL e a chave do Supabase no início do script (arquivo index.html).");
    if(/^sb_secret_/.test(key)) throw new Error("Você colou a chave SECRETA. Use a chave PUBLISHABLE (começa com sb_publishable_).");
    if(!/^sb_publishable_|^eyJ/.test(key)) throw new Error("SUPABASE_KEY inválida. Use a chave publishable (sb_publishable_...).");
    if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)) throw new Error("SUPABASE_URL inválida. Use o formato https://xxxxxxxx.supabase.co");
    sb = window.supabase.createClient(url, key, { auth: { flowType: "implicit" } });
    sb.auth.onAuthStateChange(ev => { if(ev === "PASSWORD_RECOVERY"){ recovering = true; showRec(); } });
    const { data } = await sb.auth.getSession();
    if(recovering) return showRec();
    if(/otp_expired|access_denied/.test(location.hash)){
      history.replaceState(null, "", location.pathname); showAuth();
      $("#authErr").textContent = "Link expirado ou inválido. Use “Esqueci minha senha” para receber outro."; return;
    }
    data.session ? await enter(data.session.user) : showAuth();
  }catch(err){ showAuth(); $("#authErr").textContent = err.message; }
}
boot();

