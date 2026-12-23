/* Regras e cálculos sem acesso à tela (podem ser testados no Node: node tests/logica.test.js) */
const BANK_COLOR = {
  "Caixa Econômica": "#0070af", "Banco do Brasil": "#f9d400", "Itaú": "#ec7000",
  "Santander": "#ec0000", "Bradesco": "#cc092f", "Casa de Câmbio": "#1d9a5b"
};
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function cnpjValido(c){
  c = c.replace(/\D/g, ""); if(c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = n => { let s = 0, p = n - 7; for(let i = 0; i < n; i++){ s += +c[i] * p--; if(p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +c[12] && dv(13) === +c[13];
}
const maskCnpj = v => v.replace(/\D/g, "").slice(0, 14).replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
const maskCep = v => v.replace(/\D/g, "").slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");

// Traduz mensagens de erro do Supabase e do navegador para português
function ptErro(m){
  m = String(m || "");
  const tabela = [
    [/invalid login credentials/i, "E-mail ou senha incorretos."],
    [/email not confirmed/i, "Usuário ainda não confirmado. Peça ao administrador para confirmá-lo no Supabase."],
    [/rate limit|too many requests|over_email_send_rate_limit/i, "Muitas tentativas. Aguarde alguns minutos e tente de novo."],
    [/password should be at least|weak password/i, "A senha precisa ter pelo menos 6 caracteres."],
    [/different from the old/i, "Escolha uma senha diferente da atual."],
    [/session missing/i, "Link expirado. Peça um novo em “Esqueci minha senha”."],
    [/unable to validate email|invalid email/i, "E-mail inválido."],
    [/signups? (not allowed|disabled)|signup is disabled/i, "O cadastro público está desativado. Peça acesso ao administrador."],
    [/failed to fetch|networkerror|load failed/i, "Sem conexão com o Supabase. Verifique a internet, VPN, antivírus ou bloqueador de anúncios, e se o projeto está ativo no painel do Supabase."],
    [/timeout|timed out/i, "A conexão demorou demais. Tente novamente."],
    [/does not exist|schema cache|could not find the table/i, "Banco desatualizado: execute novamente o arquivo supabase.sql no SQL Editor do Supabase."],
    [/duplicate key|already exists/i, "Esse registro já existe."],
    [/violates check constraint/i, "Algum campo está em formato inválido."],
    [/violates foreign key/i, "O registro relacionado não foi encontrado."],
    [/row-level security|permission denied|not authorized|42501/i, "Você não tem permissão para esta operação."]
  ];
  for(const [re, txt] of tabela) if(re.test(m)) return txt;
  return "Erro inesperado: " + m;
}

// Visitas já vencidas = realizadas + atrasadas + canceladas. Visitas futuras não entram na taxa.
function taxaRealizacao(visitas, hoje){
  let realizadas = 0, atrasadas = 0, canceladas = 0, futuras = 0;
  visitas.forEach(v => {
    if(v.status === "Realizada") realizadas++;
    else if(v.status === "Cancelada") canceladas++;
    else if(v.data < hoje) atrasadas++;
    else futuras++;
  });
  const base = realizadas + atrasadas + canceladas;
  return { realizadas, atrasadas, canceladas, futuras, base, pct: base ? Math.round(realizadas / base * 100) : null };
}
function visitasPorMes(visitas, hoje, n){
  const [a, m] = hoje.split("-").map(Number), out = [];
  for(let i = n - 1; i >= 0; i--){
    const d = new Date(a, m - 1 - i, 1), chave = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    const vs = visitas.filter(v => v.data.slice(0, 7) === chave), cont = s => vs.filter(v => v.status === s).length;
    out.push({ chave, rotulo: MESES_CURTOS[d.getMonth()] + "/" + String(d.getFullYear()).slice(2),
      realizadas: cont("Realizada"), agendadas: cont("Agendada"), canceladas: cont("Cancelada"), total: vs.length });
  }
  return out;
}
function visitasPorBanco(visitas, gerentes){
  return Object.keys(BANK_COLOR).map(banco => {
    const ids = new Set(gerentes.filter(g => g.banco === banco).map(g => g.id)), vs = visitas.filter(v => ids.has(v.gerenteId));
    return { banco, total: vs.length, realizadas: vs.filter(v => v.status === "Realizada").length };
  });
}
if(typeof module !== "undefined") module.exports = { BANK_COLOR, cnpjValido, maskCnpj, maskCep, ptErro, taxaRealizacao, visitasPorMes, visitasPorBanco };
