# Gestão de Visitas

Sistema web para gerir visitas a gerentes bancários. Funciona no GitHub Pages, usa o Supabase (banco de dados e login) e pode ser instalado no celular como aplicativo.

## Estrutura

```
index.html              páginas (telas) do sistema
manifest.webmanifest    dados do aplicativo instalável (nome, cores, ícones)
sw.js                   service worker (instalação e abertura sem internet)
favicon.ico             ícone da aba (navegadores antigos)
supabase.sql            tabelas e regras de segurança do banco
css/styles.css          todo o visual (claro e escuro)
js/config.js            URL e chave do Supabase  <- único arquivo para editar
js/logic.js             regras e cálculos (CNPJ, gráficos, mensagens de erro)
js/utils.js             funções de apoio (aviso, confirmação, carregamento, aviso de duplicado)
js/paginacao.js         paginação das listas (10, 25 ou 50 por página)
js/data.js              comunicação com o Supabase (lê tudo em lotes; busca duplicados)
js/dashboard.js         indicadores, lembretes, gráficos, exportar Excel
js/gerentes.js          cadastro e lista de gerentes
js/visitas.js           visitas e calendário
js/ficha.js             ficha do gerente (observações, indicados, histórico)
js/relatorios.js        relatórios mensais e ficha para impressão / PDF
js/app.js               menu, tema, carregamento, instalação do app
js/auth.js              login, recuperar senha, inicialização
assets/                 logotipo (SVG), ícones do aplicativo e do navegador
tests/                  testes automáticos (opcionais)
```

## Recursos

- **Aviso de duplicados:** ao sair do campo (telefone e e-mail do gerente, CNPJ do cliente indicado) e ao salvar, o sistema avisa quem já usa o mesmo dado e pergunta se quer salvar mesmo assim. É só um aviso, não bloqueia. E-mails são guardados em minúsculas.
- **Muitos dados:** o sistema lê as tabelas em lotes de 1.000 linhas (o Supabase corta em ~1.000 por pedido) até 50.000 por tabela; acima disso aparece um aviso no topo. As listas têm paginação.
- **Relatórios em PDF:** menu Relatórios (mensal por banco ou por gerente) e botão "Imprimir ficha" na ficha do gerente. O PDF é gerado pelo navegador: em "Destino", escolha "Salvar como PDF".

## Publicar (GitHub Pages)

1. Envie o conteúdo desta pasta para a raiz do repositório (Add file > Upload files, arrastando os arquivos e as pastas).
2. Em Settings > Pages, deixe `main` e `/ (root)`.
3. Para trocar o Supabase, edite só `js/config.js`. Use sempre a chave `sb_publishable_...`.
4. Se mudar o banco, rode o `supabase.sql` de novo no SQL Editor (ele pode ser repetido e não apaga dados).

## Instalar no celular

- Android (Chrome): botão "Instalar app" no topo do sistema, ou menu ⋮ > Instalar aplicativo.
- iPhone (Safari): Compartilhar > Adicionar à Tela de Início.

## Testes (opcionais)

```
node tests/logica.test.js                  # regras: CNPJ, taxa, meses, mensagens de erro
pip install playwright && playwright install chromium
python tests/e2e.py                        # navegador real, teclado, PWA, gráficos, celular
```
O teste no navegador usa um Supabase simulado (`tests/fake-supabase.js`); não toca nos dados reais.

## Roteiro rápido de teclado (teste manual)

1. Tab na tela de login: e-mail > senha > Entrar > Esqueci minha senha > Aviso de privacidade.
2. Depois de entrar, o primeiro Tab mostra "Pular para o conteúdo". Enter leva ao conteúdo.
3. Tab percorre: botões do topo > menu (Dashboard, Gerentes, Visitas) > conteúdo. Enter abre cada tela.
4. Janelas de confirmação: o foco começa em "Voltar"; Esc cancela e devolve o foco ao botão.
5. Calendário: o número de cada dia é um botão (Enter preenche a data); as setas ‹ › mantêm o foco.
