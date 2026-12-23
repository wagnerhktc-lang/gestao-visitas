// Testes das regras do sistema (sem navegador). Execute com:  node tests/logica.test.js
const assert = require("node:assert/strict");
const L = require("../js/logic.js");
let ok = 0;
const t = (nome, fn) => { try{ fn(); ok++; console.log("OK   " + nome); }catch(e){ console.log("FALHA " + nome + "\n     " + e.message); process.exitCode = 1; } };

t("CNPJ válido é aceito", () => assert.equal(L.cnpjValido("11.222.333/0001-81"), true));
t("CNPJ com dígito errado é recusado", () => assert.equal(L.cnpjValido("11.222.333/0001-82"), false));
t("CNPJ com dígitos repetidos é recusado", () => assert.equal(L.cnpjValido("11111111111111"), false));
t("CNPJ incompleto é recusado", () => assert.equal(L.cnpjValido("11.222.333"), false));
t("máscara de CNPJ", () => { assert.equal(L.maskCnpj("11222333000181"), "11.222.333/0001-81"); assert.equal(L.maskCnpj("112223330"), "11.222.333/0"); });
t("máscara de CEP", () => { assert.equal(L.maskCep("01310100"), "01310-100"); assert.equal(L.maskCep("0131"), "0131"); });

t("mensagens de erro em português", () => {
  assert.equal(L.ptErro("Invalid login credentials"), "E-mail ou senha incorretos.");
  assert.match(L.ptErro("TypeError: Failed to fetch"), /Sem conexão com o Supabase/);
  assert.match(L.ptErro('relation "public.indicados" does not exist'), /supabase\.sql/);
  assert.match(L.ptErro("new row violates row-level security policy"), /permissão/);
  assert.match(L.ptErro("duplicate key value violates unique constraint"), /já existe/);
  assert.match(L.ptErro("Password should be at least 6 characters"), /6 caracteres/);
  assert.match(L.ptErro("algo estranho"), /^Erro inesperado: algo estranho/);
});

const V = (data, status, gerenteId = "g1") => ({ data, status, gerenteId });
const hoje = "2026-12-21";
const visitas = [V("2026-12-01", "Realizada"), V("2026-12-10", "Realizada"), V("2026-12-18", "Agendada"), V("2026-12-05", "Cancelada"),
                 V("2026-12-21", "Agendada"), V("2026-12-28", "Agendada"), V("2026-10-03", "Realizada", "g2")];
t("taxa de realização: realizadas ÷ (realizadas + atrasadas + canceladas)", () => {
  const x = L.taxaRealizacao(visitas, hoje);
  assert.deepEqual([x.realizadas, x.atrasadas, x.canceladas, x.futuras, x.base, x.pct], [3, 1, 1, 2, 5, 60]);
});
t("taxa sem visitas vencidas é nula", () => assert.equal(L.taxaRealizacao([V("2027-01-01", "Agendada")], hoje).pct, null));
t("visitas por mês cobrem os últimos N meses em ordem", () => {
  const m = L.visitasPorMes(visitas, hoje, 6);
  assert.equal(m.length, 6); assert.equal(m[0].rotulo, "jul/26"); assert.equal(m[5].rotulo, "dez/26");
  assert.deepEqual([m[5].total, m[5].realizadas, m[5].agendadas, m[5].canceladas], [6, 2, 3, 1]);
  assert.equal(m[3].total, 1); assert.equal(m[1].total, 0);
});
t("visitas por mês atravessam a virada do ano", () => {
  const m = L.visitasPorMes([], "2027-02-10", 4); assert.deepEqual(m.map(x => x.rotulo), ["nov/26", "dez/26", "jan/27", "fev/27"]);
});
t("visitas por banco", () => {
  const g = [{ id: "g1", banco: "Itaú" }, { id: "g2", banco: "Caixa Econômica" }];
  const r = L.visitasPorBanco(visitas, g);
  assert.equal(r.length, 6); assert.deepEqual(r.find(x => x.banco === "Itaú"), { banco: "Itaú", total: 6, realizadas: 2 });
  assert.deepEqual(r.find(x => x.banco === "Caixa Econômica"), { banco: "Caixa Econômica", total: 1, realizadas: 1 });
});
console.log("\n" + ok + " verificações concluídas" + (process.exitCode ? " (com falhas)" : " sem falhas"));
