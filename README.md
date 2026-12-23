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
js/utils.js             funções de apoio (aviso, confirmação, carregamento)
js/data.js              comunicação com o Supabase
js/dashboard.js         indicadores, lembretes, gráficos, exportar Excel
js/gerentes.js          cadastro e lista de gerentes
js/visitas.js           visitas e calendário
js/ficha.js             ficha do gerente (observações, indicados, histórico)
js/app.js               menu, tema, carregamento, instalação do app
js/auth.js              login, recuperar senha, inicialização
assets/                 logotipo (SVG), ícones do aplicativo e do navegador
tests/                  testes automáticos (opcionais)
```

## Publicar (GitHub Pages)

1. Envie o conteúdo desta pasta para a raiz do repositório (Add file > Upload files, arrastando os arquivos e as pastas).
2. Em Settings > Pages, deixe `main` e `/ (root)`.
3. Para trocar o Supabase, edite só `js/config.js`. Use sempre a chave `sb_publishable_...`.
4. Se mudar o banco, rode o `supabase.sql` de novo no SQL Editor (ele pode ser repetido).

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
