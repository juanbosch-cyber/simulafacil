/* Gera professor.html (arquivo único, CSS e JS embutidos) a partir de roteiros.js e saida/valores.json (rodar.js).
   As fontes, o script do tema e o botão de tema são copiados de index.html, como em validacao.html. */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..', '..');
const ROT = require('./roteiros.js');
const VAL = JSON.parse(fs.readFileSync(path.join(__dirname, 'saida', 'valores.json'), 'utf8'));
const INDEX = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const pega = (re, nome) => { const m = INDEX.match(re); if (!m) throw new Error('index.html: não achei ' + nome); return m[0]; };
const FONTES = pega(/<!-- fontes:inicio[\s\S]*?<!-- fontes:fim -->/, 'o bloco das fontes');
const TEMA = pega(/<script>\/\* tema claro\/escuro[\s\S]*?<\/script>/, 'o script do tema');
const BOTAO_TEMA = pega(/<button type="button" class="theme-btn"[\s\S]*?<\/button>/, 'o botão de tema').replace(' id="themeBtn"', '');
const SITE = 'https://juanbosch-cyber.github.io/simulafacil/';
const CREDITO = 'SIMULA FÁCIL IA – Prof. Juan Canellas Bosch Neto (UFSJ) – CC BY 4.0 – DOI 10.5281/zenodo.25498399 – ' + SITE + 'professor.html';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const br = (v, c) => (isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }).replace('-', '−') : '—');
const b64url = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ancora = a => a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');

const TEMAS = [], porTema = {};
for (const r of ROT) {
  const v = VAL.roteiros[r.id] || {}, casas = {}; r.leituras.forEach(l => { casas[l.id] = l.casas != null ? l.casas : 3; });
  const preenche = t => esc(t).replace(/\{(\w+)\}/g, (m, id) => { if (!(id in v)) throw new Error(r.id + ': sem valor para {' + id + '}'); return br(v[id], casas[id]); });
  const links = r.abrir.map(a => '<a class="abrir" href="' + (a.exemplo ? 'simulador.html?exemplo=' + encodeURIComponent(a.exemplo) : 'simulador.html#fluxograma=' + b64url(a.fs)) + '" target="_blank" rel="noopener">' + esc(a.rotulo) + ' ↗</a>').join('');
  const h = '<article class="roteiro" id="' + r.id + '">\n' +
    '<div class="so-papel cab-aluno"><span>Nome: ______________________________________</span><span>Turma: __________</span><span>Data: ___/___/____</span><small>' + esc(CREDITO) + '</small></div>\n' +
    '<header><span class="rid">' + r.id + '</span><h3>' + esc(r.titulo) + '</h3></header>\n' +
    '<p class="meta"><span>⏱ ' + esc(r.duracao) + '</span><span>📚 ' + esc(r.disciplina) + '</span></p>\n' +
    '<h4>Objetivos</h4><ul>' + r.objetivos.map(o => '<li>' + esc(o) + '</li>').join('') + '</ul>\n' +
    '<h4>Conceitos</h4><p>' + esc(r.conceitos) + '</p>\n' +
    '<div class="acoes nao-papel">' + links + '<button type="button" class="imprimir" data-imprimir="' + r.id + '">🖨 Imprimir este roteiro</button></div>\n' +
    '<h4>Passo a passo no simulador</h4><ol>' + r.passos.map(o => '<li>' + esc(o) + '</li>').join('') + '</ol>\n' +
    '<h4>Perguntas</h4><ol class="perg">' + r.perguntas.map(q => '<li>' + esc(q.p) + '<div class="so-papel linhas"></div></li>').join('') + '</ol>\n' +
    '<details class="gab nao-papel"><summary>Gabarito para o professor (valores do simulador ' + esc(VAL.versao) + ')</summary><ol>' + r.perguntas.map(q => '<li>' + preenche(q.r) + '</li>').join('') + '</ol></details>\n' +
    '<p class="so-papel credito">' + esc(CREDITO) + '</p>\n</article>';
  if (!porTema[r.tema]) { porTema[r.tema] = []; TEMAS.push(r.tema); }
  porTema[r.tema].push({ r, h });
}
const dataBr = VAL.data.split('-').reverse().join('/');

const html = `<!DOCTYPE html>
<!-- SPDX-License-Identifier: CC-BY-4.0 (texto dos roteiros; o código do site segue a GPL-3.0-only, veja README.md) -->
<!-- Página gerada por tools/professor/gerar.js (não editar à mão; veja docs/professor.md) -->
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#073b4c">
${TEMA}
<title>Para o professor — roteiros de aula do SIMULA FÁCIL IA</title>
<meta name="description" content="${ROT.length} roteiros de aula prontos para imprimir, com gabarito: termodinâmica, reatores, trocadores de calor e destilação no SIMULA FÁCIL IA. Uso livre no ensino (CC BY 4.0).">
<link rel="canonical" href="${SITE}professor.html">
<link rel="icon" href="icon-192.png">
${FONTES}
<style>
:root { --ink: #11262d; --muted: #4d6168; --line: #d6e1e4; --bg: #f3f8f8; --panel: #fff; --deep: #073b4c; --teal: #0a8f8c; --sun: #ffc93c; --gab: #fff6dc; --gab-line: #e8c55a;
  --tap: 44px; --fun: "Nunito", "Segoe UI", sans-serif; --body: "IBM Plex Sans", "Segoe UI", Roboto, Arial, sans-serif; color-scheme: light; }
:root[data-theme="dark"] { --ink: #e3ecef; --muted: #9db0b7; --line: #2a3a41; --bg: #0f1619; --panel: #162126; --teal: #2fd1c5; --gab: #2e2712; --gab-line: #8a7426; color-scheme: dark; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 var(--body); }
a { color: var(--teal); }
.topo { background: linear-gradient(105deg, #073b4c 0%, #0a6f86 55%, #0a8f8c 100%); color: #fff; }
.topo .barra { max-width: 1000px; margin: 0 auto; padding: 10px 16px; display: flex; align-items: center; gap: 12px; }
.topo .volta { color: #fff; text-decoration: none; font: 800 17px var(--fun); min-height: var(--tap); display: inline-flex; align-items: center; margin-right: auto; }
.theme-btn { display: inline-grid; place-items: center; flex: none; width: var(--tap); height: var(--tap); padding: 0; border: 1px solid rgba(255,255,255,.4); border-radius: 99px; background: rgba(255,255,255,.15); color: #fff; cursor: pointer; }
.theme-btn:hover { background: rgba(255,255,255,.27); }
.theme-btn svg { width: 22px; height: 22px; }
:root[data-theme="dark"] .theme-btn .i-moon, :root:not([data-theme="dark"]) .theme-btn .i-sun { display: none; }
.topo .capa { max-width: 1000px; margin: 0 auto; padding: 18px 16px 30px; }
h1 { font: 900 clamp(28px, 5vw, 42px)/1.12 var(--fun); margin: 0 0 10px; }
.capa p { margin: 0 0 8px; max-width: 70ch; color: #dff1f2; }
main { max-width: 1000px; margin: 0 auto; padding: 24px 16px 48px; }
.caixa { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 18px 20px; margin-bottom: 22px; }
.caixa h2, .tema h2 { font: 900 22px/1.2 var(--fun); margin: 0 0 10px; }
.caixa ul { margin: 6px 0 0; padding-left: 20px; } .caixa li { margin: 4px 0; }
.indice { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; margin: 0 0 26px; padding: 0; list-style: none; }
.indice a { display: flex; align-items: center; gap: 8px; min-height: var(--tap); padding: 8px 14px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line); text-decoration: none; color: var(--ink); font-weight: 500; line-height: 1.3; }
.indice b { font: 800 14px var(--fun); background: var(--deep); color: #fff; border-radius: 7px; padding: 1px 7px; flex: none; }
:root[data-theme="dark"] .indice b, :root[data-theme="dark"] .rid { background: #0a6f86; }
.tema { margin: 0 0 30px; scroll-margin-top: 12px; }
.roteiro { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 18px 20px; margin: 0 0 16px; scroll-margin-top: 12px; }
.roteiro header { display: flex; align-items: flex-start; gap: 10px; }
.roteiro h3 { font: 800 20px/1.3 var(--fun); margin: 0; }
.roteiro h4 { font: 800 16px var(--fun); margin: 16px 0 4px; color: var(--teal); }
.rid { font: 800 14px var(--fun); background: var(--deep); color: #fff; border-radius: 8px; padding: 3px 8px; margin-top: 2px; }
.meta { display: flex; flex-wrap: wrap; gap: 6px 16px; color: var(--muted); font-size: 15px; margin: 6px 0 0; }
.roteiro ul, .roteiro ol { margin: 4px 0; padding-left: 22px; } .roteiro li { margin: 5px 0; }
.acoes { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 4px; }
.abrir, .imprimir { display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 18px; border-radius: 99px; font: 600 16px var(--body); text-decoration: none; cursor: pointer; }
.abrir { background: var(--teal); color: #fff; border: 0; }
:root[data-theme="dark"] .abrir { color: #062326; }
.imprimir { background: transparent; color: var(--ink); border: 1px solid var(--line); }
.abrir:hover { filter: brightness(1.08); } .imprimir:hover { background: var(--bg); }
.gab { background: var(--gab); border: 1px solid var(--gab-line); border-radius: 12px; padding: 0 14px; margin-top: 14px; }
.gab summary { cursor: pointer; font-weight: 600; min-height: var(--tap); display: flex; align-items: center; }
.gab ol { padding-bottom: 10px; }
.so-papel { display: none; }
.licenca { font-size: 15px; overflow-wrap: anywhere; }
footer, .credito { overflow-wrap: anywhere; }
footer { max-width: 1000px; margin: 0 auto; padding: 0 16px 40px; color: var(--muted); font-size: 14px; }
@media print {
  @page { size: A4; margin: 15mm 14mm 16mm; }
  :root, :root[data-theme="dark"] { --ink: #000; --muted: #333; --line: #999; --bg: #fff; --panel: #fff; --teal: #000; color-scheme: light; }
  body { font-size: 11.5pt; line-height: 1.4; background: #fff; }
  .topo, .caixa, .indice, .tema > h2, .nao-papel, footer { display: none !important; }
  main { padding: 0; max-width: none; }
  .tema { margin: 0; }
  .roteiro { border: 0; border-radius: 0; padding: 0; margin: 0; break-after: page; }
  .roteiro:last-of-type { break-after: auto; }
  body[data-imprimir] .roteiro:not(.alvo), body[data-imprimir] .tema:not(.tem-alvo) { display: none; }
  .so-papel { display: block; }
  .cab-aluno { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 10.5pt; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 1px solid #999; }
  .roteiro h4 { color: #000; break-after: avoid; }
  .perg li { break-inside: avoid; }
  .linhas { height: 22mm; border-bottom: 1px dotted #999; margin-bottom: 4mm; }
  .credito { font-size: 8.5pt; color: #333; border-top: 1px solid #999; padding-top: 3px; margin: 10px 0 0; break-before: avoid; }
  .cab-aluno small { flex-basis: 100%; font-size: 8pt; color: #333; }
  body[data-imprimir] .roteiro.alvo { break-after: auto; }
  .rid { background: #000; color: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
</style>
</head>
<body>
<div class="topo">
  <div class="barra"><a class="volta" href="index.html">← SIMULA FÁCIL IA</a>${BOTAO_TEMA}</div>
  <div class="capa">
    <h1>Para o professor</h1>
    <p>${ROT.length} roteiros de aula prontos, para turmas de graduação: objetivos, passo a passo no simulador, perguntas e gabarito. Cada roteiro imprime em folhas A4 para o aluno, com espaço para as respostas; o gabarito não sai na impressão.</p>
    <p>Os números do gabarito vêm do próprio simulador (versão ${esc(VAL.versao)}, ${dataBr}) e são refeitos a cada versão nova.</p>
  </div>
</div>
<main>
<section class="caixa licenca" aria-labelledby="uso">
  <h2 id="uso">Uso livre no ensino</h2>
  <ul>
    <li><b>O simulador</b> é gratuito e de código aberto (licença GPL-3.0): use em aulas, provas, trabalhos, projetos e pesquisa, em qualquer instituição, sem pedir autorização.</li>
    <li><b>Estes roteiros</b> estão sob a licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br">CC BY 4.0</a>: copie, imprima, traduza e adapte à sua turma, citando a fonte: <i>${esc(CREDITO.replace(' – CC BY 4.0', ''))}</i>.</li>
    <li>Os resultados foram conferidos com referências independentes na <a href="validacao.html">página de validação</a>. Detalhes da licença no <a href="https://github.com/juanbosch-cyber/simulafacil/blob/main/README.md#licen%C3%A7a">README do projeto</a>.</li>
  </ul>
  <div class="acoes"><button type="button" class="imprimir" data-imprimir="">🖨 Imprimir todos os roteiros</button></div>
</section>
<ul class="indice">${ROT.map(r => '<li><a href="#' + r.id + '"><b>' + r.id + '</b>' + esc(r.titulo) + '</a></li>').join('')}</ul>
${TEMAS.map(t => '<section class="tema" id="' + ancora(t) + '" aria-label="' + esc(t) + '"><h2>' + esc(t) + '</h2>\n' + porTema[t].map(x => x.h).join('\n') + '\n</section>').join('\n')}
</main>
<footer><p>${esc(CREDITO)}. Página gerada em ${dataBr}. Sugestões de roteiros: <a href="https://github.com/juanbosch-cyber/simulafacil/issues">relate no GitHub</a>.</p></footer>
<script>
/* imprimir um roteiro só (ou todos): marca o alvo, imprime e desmarca */
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-imprimir]'); if (!b) return;
  var id = b.getAttribute('data-imprimir'), alvo = id && document.getElementById(id);
  document.querySelectorAll('.alvo, .tem-alvo').forEach(function (x) { x.classList.remove('alvo', 'tem-alvo'); });
  if (alvo) { alvo.classList.add('alvo'); alvo.parentNode.classList.add('tem-alvo'); document.body.setAttribute('data-imprimir', id); }
  else document.body.removeAttribute('data-imprimir');
  window.print();
});
window.addEventListener('afterprint', function () { document.body.removeAttribute('data-imprimir'); });
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(RAIZ, 'professor.html'), html);
console.log('professor.html:', ROT.length, 'roteiros');
