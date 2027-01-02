# SIMULA FÁCIL IA — instruções para o Claude

Site estático publicado pelo GitHub Pages a partir do branch `main`
(https://juanbosch-cyber.github.io/simulafacil/).

## Como publicar (pedido do autor, Prof. Juan, em 14/11/2026)

- Sempre que o autor pedir uma alteração, publique até o fim, sem perguntar de novo:
  faça o commit, envie ao GitHub, abra o pull request e mescle no `main`,
  para o site principal atualizar.
- Não entregue as alterações em zip: faça tudo direto no GitHub.
- Depois de mesclar, diga ao autor o que mudou e confirme que o `main` foi atualizado.

## Onde está o código

- `index.html` — página de apresentação.
- `simulador.html` — o simulador completo.
- Os dois são arquivos únicos, com o CSS e o JavaScript embutidos (os blocos trazem
  comentários como `/* css/app.css */` e `/* js/app.js */`). **Edite sempre estes dois
  arquivos.** Não há `.js` soltos na raiz (as cópias antigas foram removidas). `plotly-2.35.2.min.js` é a biblioteca de gráficos, hospedada no próprio site (com o CDN como reserva).
- `three-0.170.0.module.min.js` — biblioteca 3D (licença MIT, `LICENCA-THREEJS-MIT.txt`), hospedada no site e carregada só ao abrir o painel do motor Otto.
- `marina.jpg` — retrato da Marina (quatro quadros lado a lado), usado no botão "Marina explica" da janela da embalagem com CFD.
- Tutoriais: a narração em português fica gravada nos vídeos (`tutorial-N.mp4`, `midia/mccabe-thiele.mp4`). Ao regravar um vídeo
  ou mudar uma fala (`LIST`, em `js/tutoriais.js`, nas duas páginas), rode `tools/narracao/gerar.py` só para ele. Nos outros idiomas, a música vem de
  `tutorial-musica.m4a` ou `midia/mccabe-musica.m4a`, e a voz, do sistema no computador e das falas gravadas em
  `narracao/<idioma>/TT-FF.mp3` no celular: rode `python3 tools/narracao/gerar-idiomas.py --conferir` ao mudar uma fala ou
  uma tradução e grave o que faltar. A narração fica sempre ligada, sem botão (pedido do autor).
- `site.webmanifest`, `icon-192.png`, `icon-512.png` — instalação na tela de início do celular.
- `zh/index.html` — página inicial em chinês com o texto fixo no HTML (para o Baidu e o Bing da China); arquivo único
  com CSS embutido. Ao mudar números ou recursos na página principal, atualize também esta.
- `fontes/` — fontes do site (no lugar do Google Fonts, bloqueado na China), geradas por `tools/i18n/fontes-locais.js`,
  que também escreve o bloco `<!-- fontes:inicio -->` das páginas. Não use recursos de fora do site que bloqueiem a
  abertura (folhas de estilo e scripts síncronos de CDNs ou do Google).
- `referencias.html` — base teórica dos exemplos, gerada por `node tools/referencias/gerar.js` (que também escreve o bloco
  `<!-- refs:inicio -->` do simulador). Edite `tools/referencias/obras.txt` e `exemplos.txt`; todo exemplo novo entra em
  `exemplos.txt`, com uma ou duas obras conferidas (Crossref, Open Library). Rode de novo a cada versão.
- `LEIA-ME.txt` — notas de cada versão; acrescente a nova versão no topo.
- Idiomas (desde a 5.19.0): `locales/*.json` (pt-BR, es-ES, zh-CN, en-US) e `tools/i18n/` (veja `docs/i18n.md`).
  O bloco `js/i18n.js` das duas páginas é gerado por `tools/i18n/embutir.js` a partir de `tools/i18n/fonte/i18n.js`:
  edite a fonte, não o bloco. Depois de mudar textos no código, rode `node tools/i18n/extrair.js` e
  `node tools/i18n/auditar.js`.

## Ao alterar

- Texto e comentários em português do Brasil.
- Teste no navegador em 390 px e 320 px (celular, temas claro e escuro) e em 1440 px,
  sem erros de JavaScript e sem rolagem horizontal.
- No celular, todo controle tem pelo menos 44 px de altura (`--tap`) e os campos usam
  fonte de 16 px.
- Não altere as linhas longas de dados embutidos (imagens em base64, bancos de compostos).
- Antes de publicar uma versão nova, rode `node tools/i18n/tempo.js`: ele mede a abertura de `index.html` e
  `simulador.html` nos quatro idiomas, no computador e num celular simulado. Se ele reprovar, não publique: ache a causa, corrija e avise o autor
  (pedido do autor em 01/01/2027, depois que a página inicial travou em chinês, inglês e espanhol).
- A cada versão nova, atualize o selo e os títulos, o `softwareVersion` dos dados
  estruturados, o `lastmod` do `sitemap.xml` e o `LEIA-ME.txt`.

## Skills do Claude Code (pedido do autor em 14/11/2026)

- **ponytail** (plugin em `.claude/settings.json`): deixe ativo em todo pedido, no nível
  `full`. Não desligue com "stop ponytail" ou "normal mode", a menos que o autor peça.
- **design-taste-frontend** (taste-skill, em `.claude/skills/`): use só em pedidos que
  envolvam design ou frontend (visual, layout, CSS, componentes de tela, páginas). Não use em
  pedidos de conteúdo, dados, química, configuração ou publicação.
- Quando a taste-skill entrar em conflito com as regras deste arquivo (arquivos únicos com CSS
  e JS embutidos, 44 px de toque, 16 px nos campos, temas claro e escuro), valem as regras
  deste arquivo.
