"""Teste no navegador (Chromium) com Supabase simulado.
Como rodar:  pip install playwright  &&  playwright install chromium  &&  python tests/e2e.py
Cobre: login, painel, gráficos, ficha, calendário, navegação só pelo teclado, modo aplicativo e erros em português."""
import subprocess, sys, os, json, datetime, re, time
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORTA = 8765; URL = f"http://127.0.0.1:{PORTA}/"
SHOTS = os.environ.get("SHOTS", "/tmp/shots"); os.makedirs(SHOTS, exist_ok=True)
FAKE = open(os.path.join(RAIZ, "tests", "fake-supabase.js"), encoding="utf-8").read()
XLSX = "window.XLSX={utils:{book_new:()=>({sheets:{}}),json_to_sheet:r=>({rows:r}),book_append_sheet:(w,s,n)=>{w.sheets[n]=s.rows}},writeFile:(w,n)=>{window.__xlsx={nome:n,abas:w.sheets}}};"

hoje = datetime.date.today(); d = lambda n: (hoje + datetime.timedelta(days=n)).isoformat()
mes = lambda n: (hoje.replace(day=15) - datetime.timedelta(days=30 * n)).isoformat()
SEED = {"gerentes": [
  {"id": "g1", "nome": "Ana Souza", "tel": "(11) 91111-1111", "banco": "Itaú", "email": "ana@itau.com.br", "agencia": "0123", "cargo": "Gerente PJ", "regiao": "Zona Sul"},
  {"id": "g2", "nome": "Bruno Lima", "tel": "(11) 92222-2222", "banco": "Caixa Econômica", "email": "", "agencia": "", "cargo": "", "regiao": ""},
  {"id": "g3", "nome": "Carla Dias", "tel": "(11) 93333-3333", "banco": "Banco do Brasil", "email": "", "agencia": "", "cargo": "", "regiao": ""}],
 "visitas": [
  {"id": "v1", "gerente_id": "g1", "data": mes(0), "hora": "09:00", "status": "Realizada", "obs": ""},
  {"id": "v2", "gerente_id": "g1", "data": mes(1), "hora": "10:00", "status": "Realizada", "obs": ""},
  {"id": "v3", "gerente_id": "g2", "data": mes(1), "hora": "11:00", "status": "Cancelada", "obs": ""},
  {"id": "v4", "gerente_id": "g2", "data": mes(2), "hora": "14:00", "status": "Realizada", "obs": ""},
  {"id": "v5", "gerente_id": "g3", "data": mes(3), "hora": "15:00", "status": "Realizada", "obs": ""},
  {"id": "v6", "gerente_id": "g3", "data": d(-2), "hora": "16:00", "status": "Agendada", "obs": "Atrasada"},
  {"id": "v7", "gerente_id": "g1", "data": d(0), "hora": "08:30", "status": "Agendada", "obs": "Hoje"},
  {"id": "v8", "gerente_id": "g2", "data": d(5), "hora": "", "status": "Agendada", "obs": "Futura"}],
 "observacoes": [], "indicados": []}
# taxa esperada: realizadas=4, canceladas=1, atrasadas=1 (v6; v7 é hoje e v8 é futura) -> 4/6 = 67%
vis = SEED["visitas"]; re_ = sum(v["status"] == "Realizada" for v in vis); ca = sum(v["status"] == "Cancelada" for v in vis)
at = sum(v["status"] == "Agendada" and v["data"] < hoje.isoformat() for v in vis); PCT = round(re_ / (re_ + ca + at) * 100)

res = []; erros_console = []
def check(nome, cond, det=""):
    res.append(bool(cond)); print(("PASS " if cond else "FAIL ") + nome + (f"  -> {det}" if det and not cond else ""))

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORTA), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
def novo_contexto(b, **kw):
    ctx = b.new_context(service_workers="allow", locale="pt-BR", **kw)
    ctx.route(re.compile(r"supabase-js"), lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    ctx.route(re.compile(r"xlsx"), lambda r: r.fulfill(body=XLSX, content_type="application/javascript"))
    ctx.route(re.compile(r"fonts\.googleapis"), lambda r: r.fulfill(body="/* offline */", content_type="text/css"))
    ctx.route(re.compile(r"fonts\.gstatic"), lambda r: r.abort())
    ctx.add_init_script("window.__latencia = 700; if(!localStorage.getItem('fake_db')) localStorage.setItem('fake_db', %s);" % json.dumps(json.dumps(SEED)))
    return ctx
def tab_ate(pg, seletor, limite=60):
    for i in range(limite):
        if pg.evaluate("s => !!document.activeElement && document.activeElement.matches(s)", seletor): return i
        pg.keyboard.press("Tab")
    return -1
def toast(pg): return pg.inner_text("#toast")
def fala(pg, texto, t=4000):
    try: pg.wait_for_function("t => document.querySelector('#toast').textContent.includes(t)", arg=texto, timeout=t); return True
    except Exception: return False

try:
  with sync_playwright() as p:
    b = p.chromium.launch(); ctx = novo_contexto(b, viewport={"width": 1366, "height": 850}); pg = ctx.new_page()
    pg.on("pageerror", lambda e: erros_console.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and erros_console.append(m.text))

    # ---------- 1. Página, ícones e modo aplicativo ----------
    pg.goto(URL); pg.wait_for_selector("#authForm:visible")
    pg.evaluate("navigator.serviceWorker.ready"); pg.wait_for_timeout(500)  # espera o service worker terminar a primeira instalação
    check("título da página", pg.title() == "Gestão de Visitas a Gerentes Bancários")
    check("ícone da aba (SVG, PNG e ICO) declarado", pg.locator('link[rel=icon]').count() >= 3 and pg.locator('link[rel=apple-touch-icon]').count() == 1)
    man = pg.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
    check("manifesto com nome, display standalone e ícones 192/512/maskable", man["display"] == "standalone" and {i["sizes"] for i in man["icons"]} >= {"192x192", "512x512"} and any(i["purpose"] == "maskable" for i in man["icons"]))
    okicons = pg.evaluate("Promise.all(%s.map(u => fetch(u).then(r => r.status)))" % json.dumps([i["src"] for i in man["icons"]] + ["assets/logo.svg", "assets/favicon.svg", "favicon.ico", "assets/apple-touch-icon.png"]))
    check("todos os ícones e o logotipo respondem 200", all(s == 200 for s in okicons), okicons)
    pg.evaluate("navigator.serviceWorker.ready"); pg.reload(); pg.wait_for_selector("#authForm:visible")
    check("service worker ativo e controlando a página", pg.evaluate("!!navigator.serviceWorker.controller"))
    arqs = pg.evaluate("caches.open('gv-v1').then(c => c.keys()).then(k => k.map(r => new URL(r.url).pathname))")
    check("casca do sistema guardada no cache", "/index.html" in arqs and "/js/app.js" in arqs and "/assets/logo.svg" in arqs, len(arqs))
    ctx.set_offline(True); pg.reload(); ok_off = True
    try: pg.wait_for_selector("#authForm:visible", timeout=6000)
    except Exception: ok_off = False
    check("sem internet o sistema ainda abre a tela de login", ok_off); ctx.set_offline(False); pg.reload(); pg.wait_for_selector("#authForm:visible")

    # ---------- 2. Login e aviso LGPD ----------
    check("foco inicial no campo de e-mail", pg.evaluate("document.activeElement.id") == "aUser")
    check("aviso de privacidade (LGPD) na tela de login", "LGPD" in pg.inner_text(".lgpd") and "Lei nº 13.709/2018" in pg.inner_text(".lgpd"))
    pg.click(".lgpd [data-priv]"); check("janela do aviso de privacidade abre", pg.locator("#privDlg[open]").count() == 1)
    pg.keyboard.press("Escape"); check("Esc fecha o aviso de privacidade", pg.locator("#privDlg[open]").count() == 0)
    check("ao fechar o aviso o foco volta ao link que o abriu", pg.evaluate("document.activeElement.hasAttribute('data-priv')"))
    pg.focus("#aUser")
    pg.screenshot(path=f"{SHOTS}/01-login.png")
    pg.keyboard.type("teste@hktc.com.br"); pg.keyboard.press("Tab"); pg.keyboard.type("senhaerrada"); pg.keyboard.press("Enter")
    pg.wait_for_function("document.querySelector('#authErr').textContent.length > 0")
    check("login errado mostra erro em português", pg.inner_text("#authErr") == "E-mail ou senha incorretos.", pg.inner_text("#authErr"))
    pg.fill("#aPass", "123456"); pg.keyboard.press("Enter")
    try: pg.wait_for_function("document.querySelector('.skel') && document.body.classList.contains('busy')", timeout=4000); vi_skel = True
    except Exception: vi_skel = False
    check("indicador de carregamento (skeleton e barra no topo) aparece enquanto os dados chegam", vi_skel)
    pg.wait_for_selector("#view-dashboard .stat b"); pg.wait_for_function("!document.querySelector('.skel')")
    check("depois do login o foco vai para a área de conteúdo", pg.evaluate("document.activeElement.id") == "conteudo")

    # ---------- 3. Dashboard ----------
    check("indicadores: 3 gerentes e 3 visitas agendadas", pg.inner_text("#stats .stat:nth-child(1) b") == "3" and pg.inner_text("#stats .stat:nth-child(2) b") == "3")
    check("lembretes: atrasada e de hoje", pg.locator("#dLemb .item").count() == 2 and "Atrasada" in pg.inner_text("#dLemb") and "Hoje" in pg.inner_text("#dLemb"))
    check("selo do menu Visitas mostra 2 pendências", pg.inner_text("#navBadge") == "2")
    check("gráfico por mês: 6 colunas e 12 ao trocar o período", pg.locator("#chMes .mcol").count() == 6 and (pg.select_option("#chMeses", "12") or True) and pg.locator("#chMes .mcol").count() == 12)
    pg.select_option("#chMeses", "6")
    check(f"taxa de visitas realizadas = {PCT}%", pg.inner_text(".donut-in b") == f"{PCT}%", pg.inner_text(".donut-in b"))
    check("gráfico por banco: 6 bancos", pg.locator("#chBanco .bar").count() == 6)
    check("gráficos têm descrição para leitores de tela", "Visitas por mês." in pg.get_attribute("#chMes .mchart", "aria-label") and "67%" in pg.get_attribute(".donut", "aria-label") or str(PCT) in pg.get_attribute(".donut", "aria-label"))
    pg.screenshot(path=f"{SHOTS}/02-dashboard-claro.png", full_page=True)
    pg.click("#themeBtn"); pg.wait_for_timeout(500); pg.screenshot(path=f"{SHOTS}/03-dashboard-escuro.png", full_page=True); pg.click("#themeBtn"); pg.wait_for_timeout(500)
    pg.click("#exportBtn"); x = pg.evaluate("window.__xlsx")
    check("exportação para Excel gera 4 abas com as colunas novas", set(x["abas"]) == {"Gerentes", "Visitas", "Clientes indicados", "Observações"} and "E-mail" in x["abas"]["Gerentes"][0] and x["nome"].endswith(".xlsx"))

    # ---------- 4. Navegação só pelo teclado ----------
    pg.reload(); pg.wait_for_selector("#view-dashboard .stat b"); pg.wait_for_function("!document.querySelector('.skel')")
    pg.evaluate("document.body.focus()"); pg.keyboard.press("Tab")
    check("primeiro Tab cai no link “Pular para o conteúdo”", pg.evaluate("document.activeElement.className") == "skip" and pg.locator(".skip").bounding_box()["y"] >= 0)
    pg.keyboard.press("Enter"); check("Enter no link leva o foco ao conteúdo", pg.evaluate("document.activeElement.id") == "conteudo")
    n = tab_ate(pg, "#tab-gerentes"); check("menu lateral alcançável pelo Tab", n >= 0)
    pg.keyboard.press("Enter")
    check("Enter no menu abre Gerentes, marca a página atual e leva o foco ao conteúdo", pg.locator("#view-gerentes").is_visible() and pg.get_attribute("#tab-gerentes", "aria-current") == "page" and pg.get_attribute("#tab-dashboard", "aria-current") is None and pg.evaluate("document.activeElement.id") == "conteudo")
    check("campo Nome é o próximo foco", tab_ate(pg, "#gNome") >= 0)
    pg.keyboard.type("Diego Teste"); pg.keyboard.press("Tab"); pg.keyboard.type("11987654321"); pg.keyboard.press("Tab")
    pg.keyboard.press("ArrowDown"); pg.keyboard.press("Tab")
    for txt in ["diego@banco.com.br", "4567", "Gerente PJ", "Zona Norte"]: pg.keyboard.type(txt); pg.keyboard.press("Tab")
    check("telefone com máscara automática", pg.input_value("#gTel") == "(11) 98765-4321", pg.input_value("#gTel"))
    check("foco chega ao botão Salvar gerente", pg.evaluate("document.activeElement.textContent.trim()") == "Salvar gerente")
    pg.keyboard.press("Enter"); check("gerente salvo pelo teclado", fala(pg, "Gerente salvo."))
    pg.wait_for_function("document.querySelector('#gList').textContent.includes('Diego Teste')")
    check("card mostra e-mail, agência, cargo e região", all(t in pg.inner_text("#gList") for t in ["diego@banco.com.br", "Ag. 4567", "Gerente PJ", "Zona Norte"]))

    pg.fill("#gBusca", "diego"); pg.fill("#gBusca", "")
    pg.evaluate("[...document.querySelectorAll('#gList .item')].find(i => i.textContent.includes('Diego')).querySelector('[data-a=ficha]').focus()")
    pg.keyboard.press("Enter"); pg.wait_for_selector("#view-ficha:visible")
    check("ficha abre pelo teclado e o menu continua em Gerentes", "Diego Teste" in pg.inner_text("#fHead") and pg.get_attribute("#tab-gerentes", "aria-current") == "page" and pg.evaluate("document.activeElement.id") == "conteudo")
    tab_ate(pg, "#oTexto"); pg.keyboard.type("Prefere visitas pela manhã."); pg.keyboard.press("Tab"); pg.keyboard.press("Enter")
    check("observação salva pelo teclado", fala(pg, "Observação salva.") and "Prefere visitas" in pg.inner_text("#oList"))
    tab_ate(pg, '[data-a="oedit"]'); pg.keyboard.press("Enter")
    pg.fill("#oTexto", "Prefere visitas à tarde."); pg.press("#oTexto", "Tab"); pg.keyboard.press("Enter")
    check("observação editada aparece como editada", fala(pg, "Observação atualizada.") and "editada em" in pg.inner_text("#oList") and "à tarde" in pg.inner_text("#oList"))
    tab_ate(pg, '[data-a="odel"]'); pg.keyboard.press("Enter")
    check("confirmação abre com foco em “Voltar”", pg.locator("#dlg[open]").count() == 1 and pg.evaluate("document.activeElement.id") == "dlgNo")
    pg.keyboard.press("Escape")
    check("Esc cancela, devolve o foco ao botão e não apaga", pg.locator("#dlg[open]").count() == 0 and pg.evaluate("document.activeElement.dataset.a") == "odel" and "à tarde" in pg.inner_text("#oList"))
    for tecla in ["Enter", "Tab", "Enter"]: pg.keyboard.press(tecla); pg.wait_for_timeout(120)  # ritmo humano: o navegador precisa de um instante para mover o foco
    excl = fala(pg, "Observação excluída.", 8000)
    check("excluir confirmado pelo teclado", excl and "Nenhuma observação" in pg.inner_text("#oList"), (pg.inner_text("#toast"), pg.inner_text("#oList")[:60]))
    tab_ate(pg, "#iEmpresa"); pg.keyboard.type("ACME Ltda"); pg.keyboard.press("Tab"); pg.keyboard.type("Zé da Silva"); pg.keyboard.press("Tab")
    pg.keyboard.type("11111111111111"); pg.keyboard.press("Tab"); pg.keyboard.type("01310100"); pg.keyboard.press("Enter")
    check("CNPJ inválido é recusado com aviso em português", fala(pg, "CNPJ inválido"))
    pg.fill("#iCnpj", "11222333000181"); pg.keyboard.press("Enter")
    pg.wait_for_function("document.querySelector('#iList').textContent.includes('ACME')")
    check("cliente indicado salvo com máscara e status", "11.222.333/0001-81" in pg.inner_text("#iList") and "01310-100" in pg.inner_text("#iList") and "Novo" in pg.inner_text("#iList"))
    pg.select_option("#iStatus", "Fechado"); pg.click('[data-a="iedit"]'); pg.select_option("#iStatus", "Fechado"); pg.click("#iForm [type=submit]")
    pg.wait_for_function("document.querySelector('#iList').textContent.includes('Fechado')")
    check("status do indicado atualizado e contador “Fechados” = 1", pg.inner_text("#fHead .fstats div:nth-child(5) b") == "1")
    pg.screenshot(path=f"{SHOTS}/05-ficha.png", full_page=True)
    tab_ate(pg, '[data-a="voltar"]'); pg.keyboard.press("Enter")
    check("Voltar mantém o foco na página", pg.locator("#view-gerentes").is_visible() and pg.evaluate("document.activeElement.id") == "conteudo")
    pg.screenshot(path=f"{SHOTS}/04-gerentes.png", full_page=True)

    pg.focus("#tab-visitas"); pg.keyboard.press("Enter"); tab_ate(pg, "#segCal"); pg.keyboard.press("Enter")
    check("alternar para o calendário pelo teclado", pg.locator("#vCal").is_visible() and pg.get_attribute("#segCal", "aria-pressed") == "true")
    tab_ate(pg, "button.dn"); pg.keyboard.press("Enter")
    check("dia do calendário preenche a data pelo teclado", re.match(r"\d{4}-\d{2}-01", pg.input_value("#vData")) is not None, pg.input_value("#vData"))
    antes = pg.inner_text(".calnav b"); pg.focus('[data-n="1"]'); pg.keyboard.press("Enter")
    check("próximo mês mantém o foco no botão", pg.inner_text(".calnav b") != antes and pg.evaluate("document.activeElement.dataset.n") == "1")
    pg.focus('[data-n="0"]'); pg.keyboard.press("Enter"); pg.screenshot(path=f"{SHOTS}/06-calendario.png", full_page=True)
    check("calendário mostra as visitas do mês", pg.locator("#vCal .chip").count() >= 2)

    pg.click("#tab-dashboard"); pg.click('#dLemb [data-a="done"] >> nth=0'); fala(pg, "realizada")
    pg.wait_for_function("document.querySelector('#navBadge').textContent === '1'")
    check("marcar realizada pelo Dashboard atualiza lembretes e selo", pg.locator("#dLemb .item").count() == 1)

    # ---------- 5. Erros em português, ciclo do Tab e acessibilidade estática ----------
    pg.click("#tab-gerentes"); pg.fill("#gNome", "Falha"); pg.fill("#gTel", "11999998888"); pg.select_option("#gBanco", "Itaú")
    pg.evaluate("window.__falha = true"); pg.click("#gForm [type=submit]")
    check("falha de rede mostra mensagem clara em português", fala(pg, "Sem conexão com o Supabase")); pg.evaluate("window.__falha = false")
    pg.reload(); pg.wait_for_selector("#view-dashboard .stat b")
    pg.evaluate("document.body.focus()"); vistos = set(); preso = True
    for i in range(120):
        pg.keyboard.press("Tab"); k = pg.evaluate("(document.activeElement.id || document.activeElement.className || document.activeElement.tagName) + '|' + document.activeElement.textContent.trim().slice(0,20)")
        if k in vistos: preso = False; break
        vistos.add(k)
    check("o Tab percorre a página e volta ao início (sem armadilha de foco)", not preso, len(vistos))
    falta = pg.evaluate("""[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label')).map(e => e.id || e.name)""")
    check("todo campo de formulário tem rótulo", not falta, falta)
    semnome = pg.evaluate("""[...document.querySelectorAll('button')].filter(b => !b.textContent.trim() && !b.getAttribute('aria-label')).map(b => b.id)""")
    check("todo botão tem nome acessível", not semnome, semnome)
    ids = pg.evaluate("(() => { const a = [...document.querySelectorAll('[id]')].map(e => e.id); return a.filter((x, i) => a.indexOf(x) !== i); })()")
    check("ids únicos", not ids, ids)
    check("imagens têm texto alternativo", pg.evaluate("[...document.querySelectorAll('img')].every(i => i.hasAttribute('alt'))"))
    check("idioma da página é pt-BR", pg.evaluate("document.documentElement.lang") == "pt-BR")
    check("sem erros no console do navegador", not erros_console, erros_console[:3])
    pg.click("#logoutBtn"); pg.wait_for_selector("#authForm:visible"); pg.screenshot(path=f"{SHOTS}/01b-login-claro.png")
    ctx.close()

    # ---------- 6. Celular ----------
    ctx = novo_contexto(b, viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True); m = ctx.new_page()
    m.goto(URL); m.wait_for_selector("#authForm:visible"); m.fill("#aUser", "teste@hktc.com.br"); m.fill("#aPass", "123456"); m.click("#authBtn")
    m.wait_for_selector("#view-dashboard .stat b"); m.wait_for_function("!document.querySelector('.skel')")
    folga = m.evaluate("Math.max(...[...document.querySelectorAll('.side,.stat,#view-dashboard .card')].map(e => e.getBoundingClientRect().right))")
    check("celular: menu, indicadores e cartões respeitam a margem direita", folga <= 390 - 12, folga)
    check("celular: sem rolagem lateral", m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), m.evaluate("document.documentElement.scrollWidth"))
    m.screenshot(path=f"{SHOTS}/07-celular-dashboard.png"); m.click("#tab-visitas"); m.click("#segCal"); m.screenshot(path=f"{SHOTS}/08-celular-calendario.png")
    check("celular: calendário sem rolagem lateral", m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    ctx.close(); b.close()
finally:
    srv.terminate()
print(f"\n{sum(res)}/{len(res)} verificações passaram"); sys.exit(0 if all(res) else 1)
