/* Paginação das listas (gerentes, visitas e histórico da ficha). A conta da página fica em logic.js (fatiar). */
const paginas = {}; // estado de cada lista: { pagina, tamanho }
const TAMANHOS = [10, 25, 50];
function paginar(chave, itens){
  const st = paginas[chave] = paginas[chave] || { pagina: 1, tamanho: TAMANHOS[0] };
  const r = fatiar(itens, st.pagina, st.tamanho); st.pagina = r.pagina; return r;
}
function voltarPagina1(chave){ if(paginas[chave]) paginas[chave].pagina = 1; }
function htmlPaginador(chave, r, rotulo){
  if(!r.total) return "";
  const st = paginas[chave];
  const controles = r.total > TAMANHOS[0] ? `<span class="pctl">
      <button type="button" class="btn sm" data-pg="${chave}" data-d="-1"${r.pagina <= 1 ? " disabled" : ""}>‹ Anterior</button>
      <span>Página ${r.pagina} de ${r.totalPaginas}</span>
      <button type="button" class="btn sm" data-pg="${chave}" data-d="1"${r.pagina >= r.totalPaginas ? " disabled" : ""}>Próxima ›</button>
      <select data-pgsize="${chave}" aria-label="Itens por página">${TAMANHOS.map(n => `<option value="${n}"${n === st.tamanho ? " selected" : ""}>${n} por página</option>`).join("")}</select>
    </span>` : "";
  return `<nav class="pager" aria-label="Paginação: ${esc(rotulo)}"><span class="pinfo" aria-live="polite">Mostrando ${r.de}–${r.ate} de ${r.total}</span>${controles}</nav>`;
}
const REDESENHAR = { gerentes: () => renderG(), visitas: () => renderV(), historico: () => renderF() };
document.addEventListener("click", e => {
  const b = e.target.closest("[data-pg]"); if(!b || b.disabled) return;
  paginas[b.dataset.pg].pagina += +b.dataset.d; REDESENHAR[b.dataset.pg]();
  // o paginador é redesenhado: devolve o foco ao mesmo botão (ou ao outro, se este chegou ao limite)
  const alvo = document.querySelector(`[data-pg="${b.dataset.pg}"][data-d="${b.dataset.d}"]:not([disabled])`) || document.querySelector(`[data-pg="${b.dataset.pg}"]:not([disabled])`);
  if(alvo) alvo.focus();
});
document.addEventListener("change", e => {
  const s = e.target.closest("[data-pgsize]"); if(!s) return;
  const st = paginas[s.dataset.pgsize]; st.tamanho = +s.value; st.pagina = 1; REDESENHAR[s.dataset.pgsize]();
  const novo = document.querySelector(`[data-pgsize="${s.dataset.pgsize}"]`); if(novo) novo.focus();
});
