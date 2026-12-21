/* Gera validacao.html (arquivo único, CSS e JS embutidos) a partir de:
   casos.js (definições), saida/simulador.json (rodar.js) e saida/referencias.json (referencias.py).
   As fontes, o script do tema e o botão de tema são copiados de index.html, para a página seguir o site. */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..', '..');
const CASOS = require('./casos.js');
const SIM = JSON.parse(fs.readFileSync(path.join(__dirname, 'saida', 'simulador.json'), 'utf8'));
const REF = JSON.parse(fs.readFileSync(path.join(__dirname, 'saida', 'referencias.json'), 'utf8'));
const INDEX = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const pega = (re, nome) => { const m = INDEX.match(re); if (!m) throw new Error('index.html: não achei ' + nome); return m[0]; };
const FONTES = pega(/<!-- fontes:inicio[\s\S]*?<!-- fontes:fim -->/, 'o bloco das fontes');
const TEMA = pega(/<script>\/\* tema claro\/escuro[\s\S]*?<\/script>/, 'o script do tema');
const BOTAO_TEMA = pega(/<button type="button" class="theme-btn"[\s\S]*?<\/button>/, 'o botão de tema').replace(' id="themeBtn"', '');
const REPO = 'https://github.com/juanbosch-cyber/simulafacil/tree/main/tools/validacao';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// número no formato brasileiro, com casas conforme o tamanho
function br(v, casas) {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v), c = casas != null ? casas : a >= 1000 ? 1 : a >= 100 ? 2 : a >= 1 ? 3 : 4;
  return v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }).replace('-', '−');
}
const unid = u => (u ? '\u00a0' + u : '');
const b64url = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let nMed = 0, nOk = 0, nCasosOk = 0;
const AREAS = [];
const cartoes = {};
for (const c of CASOS) {
  const s = SIM.casos[c.id] || {}, r = (REF.casos || {})[c.id] || {};
  let okCaso = !s.erro;
  const linhas = c.medidas.map(m => {
    const vs = s.valores && s.valores[m.id] ? s.valores[m.id].v : NaN, vr = r[m.id];
    const dif = vs - vr, rel = vr !== 0 ? dif / Math.abs(vr) : NaN;
    const ok = isFinite(vs) && isFinite(vr) && (m.tol.abs != null ? Math.abs(dif) <= m.tol.abs : Math.abs(rel) <= m.tol.rel);
    nMed++; if (ok) nOk++; else okCaso = false;
    const desvio = !isFinite(dif) ? '—' : m.tol.abs != null ? (dif >= 0 ? '+' : '') + br(dif, Math.abs(dif) < 0.01 ? 4 : 3) + unid(m.unid) : (rel >= 0 ? '+' : '') + br(rel * 100, 2) + '\u00a0%';
    const tol = m.tol.abs != null ? '±\u00a0' + br(m.tol.abs, m.tol.abs < 0.01 ? 3 : m.tol.abs < 1 ? 2 : 1) + unid(m.unid) : '±\u00a0' + br(m.tol.rel * 100, m.tol.rel < 0.01 ? 1 : 0) + '\u00a0%';
    return '<tr class="' + (ok ? 'ok' : 'fora') + '"><th scope="row">' + esc(m.nome) + (m.unid ? ' <span class="u">(' + esc(m.unid) + ')</span>' : '') + '</th>' +
      '<td data-l="Referência">' + br(vr) + '</td><td data-l="Simulador">' + br(vs) + '</td><td data-l="Desvio">' + desvio + '</td><td data-l="Tolerância">' + tol + '</td>' +
      '<td data-l="Situação" class="sit">' + (ok ? '<span class="selo ok">✓ dentro</span>' : '<span class="selo fora">✗ fora</span>') + '</td></tr>';
  }).join('\n');
  if (okCaso) nCasosOk++;
  const link = c.exemplo ? 'simulador.html?exemplo=' + encodeURIComponent(c.exemplo) : 'simulador.html#fluxograma=' + b64url(Object.assign({}, c.fs, { name: c.id + ' — ' + c.titulo }));
  const h = '<article class="caso ' + (okCaso ? 'c-ok' : 'c-fora') + '" id="' + c.id + '">\n' +
    '<header><span class="cid">' + c.id + '</span><h3>' + esc(c.titulo) + '</h3>' + (okCaso ? '<span class="selo ok">concorda</span>' : '<span class="selo fora">desvio acima da tolerância</span>') + '</header>\n' +
    '<p>' + esc(c.descricao) + '</p>\n<p class="ref"><b>Referência:</b> ' + esc(c.ref) + '</p>\n' +
    (s.erro ? '<p class="erro">O simulador não terminou este caso: ' + esc(s.erro) + '</p>\n' : '') +
    '<div class="tab"><table><thead><tr><th scope="col">Medida</th><th scope="col">Referência</th><th scope="col">Simulador</th><th scope="col">Desvio</th><th scope="col">Tolerância</th><th scope="col">Situação</th></tr></thead><tbody>\n' + linhas + '\n</tbody></table></div>\n' +
    (c.analise && !okCaso ? '<div class="analise"><b>Por que difere:</b> ' + esc(c.analise) + '</div>\n' : '') +
    '<a class="abrir" href="' + link + '" target="_blank" rel="noopener">Abrir no simulador ↗</a>\n</article>';
  if (!cartoes[c.area]) { cartoes[c.area] = []; AREAS.push(c.area); }
  cartoes[c.area].push(h);
}
const nFora = nMed - nOk;
const dataBr = SIM.data.split('-').reverse().join('/');
const ancora = a => a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');
const libs = REF.bibliotecas || {};

const html = `<!DOCTYPE html>
<!-- SPDX-License-Identifier: GPL-3.0-only -->
<!-- Página gerada por tools/validacao/gerar.js (não editar à mão; veja docs/validacao.md) -->
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#073b4c">
${TEMA}
<title>Validação do SIMULA FÁCIL IA — comparação com referências independentes</title>
<meta name="description" content="${CASOS.length} casos de termodinâmica, reatores, calor e destilação comparados com CoolProp (IAPWS-95), chemicals/thermo e soluções analíticas: valor de referência, valor do simulador, desvio e tolerância.">
<link rel="canonical" href="https://juanbosch-cyber.github.io/simulafacil/validacao.html">
<link rel="icon" href="icon-192.png">
${FONTES}
<style>
:root { --ink: #11262d; --muted: #4d6168; --line: #d6e1e4; --bg: #f3f8f8; --panel: #fff; --deep: #073b4c; --teal: #0a8f8c; --ok: #157a46; --ok-bg: #e3f5ea; --bad: #b3261e; --bad-bg: #fde8e6; --warn-bg: #fff6dc; --warn-line: #e8c55a;
  --tap: 44px; --fun: "Nunito", "Segoe UI", sans-serif; --body: "IBM Plex Sans", "Segoe UI", Roboto, Arial, sans-serif; color-scheme: light; }
:root[data-theme="dark"] { --ink: #e3ecef; --muted: #9db0b7; --line: #2a3a41; --bg: #0f1619; --panel: #162126; --teal: #2fd1c5; --ok: #5fd394; --ok-bg: #12301f; --bad: #ff8a80; --bad-bg: #3a1a18; --warn-bg: #2e2712; --warn-line: #8a7426; color-scheme: dark; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 var(--body); }
a { color: var(--teal); }
.topo { background: linear-gradient(105deg, #073b4c 0%, #0a6f86 55%, #0a8f8c 100%); color: #fff; }
.topo .barra { max-width: 1080px; margin: 0 auto; padding: 10px 16px; display: flex; align-items: center; gap: 12px; }
.topo .volta { color: #fff; text-decoration: none; font: 800 17px var(--fun); min-height: var(--tap); display: inline-flex; align-items: center; margin-right: auto; }
.theme-btn { display: inline-grid; place-items: center; flex: none; width: var(--tap); height: var(--tap); padding: 0; border: 1px solid rgba(255,255,255,.4); border-radius: 99px; background: rgba(255,255,255,.15); color: #fff; cursor: pointer; }
.theme-btn:hover { background: rgba(255,255,255,.27); }
.theme-btn svg { width: 22px; height: 22px; }
:root[data-theme="dark"] .theme-btn .i-moon, :root:not([data-theme="dark"]) .theme-btn .i-sun { display: none; }
.topo .capa { max-width: 1080px; margin: 0 auto; padding: 18px 16px 30px; }
h1 { font: 900 clamp(28px, 5vw, 42px)/1.12 var(--fun); margin: 0 0 10px; letter-spacing: -.01em; }
.capa p { margin: 0; max-width: 68ch; color: #dff1f2; }
.placar { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
.placar div { background: rgba(255,255,255,.13); border: 1px solid rgba(255,255,255,.25); border-radius: 14px; padding: 10px 14px; min-width: 128px; }
.placar b { display: block; font: 900 26px/1.1 var(--fun); }
.placar span { font-size: 14px; color: #dff1f2; }
main { max-width: 1080px; margin: 0 auto; padding: 24px 16px 48px; }
.metodo { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 18px 20px; margin-bottom: 26px; }
.metodo h2, .area h2 { font: 900 22px/1.2 var(--fun); margin: 0 0 10px; }
.metodo ul { margin: 8px 0 0; padding-left: 20px; } .metodo li { margin: 4px 0; }
.indice { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 22px; padding: 0; list-style: none; }
.indice a { display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 16px; border-radius: 99px; background: var(--panel); border: 1px solid var(--line); text-decoration: none; color: var(--ink); font-weight: 600; }
.area { margin: 0 0 30px; scroll-margin-top: 12px; }
.caso { background: var(--panel); border: 1px solid var(--line); border-left: 5px solid var(--ok); border-radius: 14px; padding: 16px 18px; margin: 0 0 14px; scroll-margin-top: 12px; }
.caso.c-fora { border-left-color: var(--bad); }
.caso header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin-bottom: 6px; }
.caso h3 { font: 800 18px/1.3 var(--fun); margin: 0; flex: 1 1 260px; }
.cid { font: 800 14px var(--fun); background: var(--deep); color: #fff; border-radius: 8px; padding: 2px 8px; }
:root[data-theme="dark"] .cid { background: #0a6f86; }
.caso p { margin: 6px 0; } .ref { color: var(--muted); font-size: 15px; }
.selo { display: inline-block; border-radius: 99px; padding: 2px 10px; font-size: 14px; font-weight: 600; white-space: nowrap; }
.selo.ok { background: var(--ok-bg); color: var(--ok); } .selo.fora { background: var(--bad-bg); color: var(--bad); }
.tab { overflow-x: auto; margin: 10px 0; }
table { border-collapse: collapse; width: 100%; font-size: 15px; font-variant-numeric: tabular-nums; }
th, td { text-align: right; padding: 8px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
thead th { font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); font-weight: 600; }
tbody th, thead th:first-child { text-align: left; font-weight: 500; }
tbody tr.fora td, tbody tr.fora th { background: var(--bad-bg); }
.u { color: var(--muted); font-weight: 400; }
.analise { background: var(--warn-bg); border: 1px solid var(--warn-line); border-radius: 10px; padding: 10px 14px; margin: 10px 0; font-size: 15px; }
.erro { color: var(--bad); font-weight: 600; }
.abrir { display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 18px; margin-top: 4px; border-radius: 99px; background: var(--teal); color: #fff; text-decoration: none; font-weight: 600; }
:root[data-theme="dark"] .abrir { color: #062326; }
.abrir:hover { filter: brightness(1.08); }
footer { max-width: 1080px; margin: 0 auto; padding: 0 16px 40px; color: var(--muted); font-size: 14px; }
@media (max-width: 700px) {
  thead { display: none; }
  table, tbody, tr, th, td { display: block; width: 100%; }
  tbody tr { border: 1px solid var(--line); border-radius: 10px; margin: 0 0 8px; overflow: hidden; }
  tbody th { background: var(--bg); border-bottom: 1px solid var(--line); }
  tbody td { display: flex; justify-content: space-between; gap: 12px; text-align: right; border-bottom: 1px dashed var(--line); }
  tbody td:last-child { border-bottom: 0; }
  tbody td::before { content: attr(data-l); color: var(--muted); text-align: left; }
  .placar div { flex: 1 1 128px; }
}
</style>
</head>
<body>
<div class="topo">
  <div class="barra"><a class="volta" href="index.html">← SIMULA FÁCIL IA</a>${BOTAO_TEMA}</div>
  <div class="capa">
    <h1>Validação do simulador</h1>
    <p>Cada caso é um fluxograma pequeno, simulado no SIMULA FÁCIL IA e comparado com um cálculo feito à parte, com bibliotecas científicas abertas ou com a solução analítica. Os desvios acima da tolerância ficam à mostra, com a explicação.</p>
    <div class="placar">
      <div><b>${CASOS.length}</b><span>casos</span></div>
      <div><b>${nOk} de ${nMed}</b><span>medidas dentro da tolerância</span></div>
      <div><b>${nCasosOk} de ${CASOS.length}</b><span>casos que concordam em tudo</span></div>
      <div><b>${esc(SIM.versao)}</b><span>versão testada, ${dataBr}</span></div>
    </div>
  </div>
</div>
<main>
<section class="metodo" aria-labelledby="metodo">
  <h2 id="metodo">Como foi feito</h2>
  <ul>
    <li><b>Simulador:</b> cada fluxograma roda na própria página do simulador, num navegador sem tela, e os valores são lidos dos resultados, como o aluno os vê.</li>
    <li><b>Referências:</b> água e vapor pela formulação IAPWS-95 (CoolProp ${esc(libs.CoolProp || '')}); pressões de vapor pelas correlações da biblioteca thermo ${esc(libs.thermo || '')} (chemicals ${esc(libs.chemicals || '')}); reatores pelas soluções analíticas; colunas pelos métodos de livro-texto, programados de novo, sem usar o código do simulador.</li>
    <li><b>Tolerância:</b> diz quanto um valor pode diferir sem indicar problema. Ela é absoluta (por exemplo ±&nbsp;0,3&nbsp;°C) ou relativa (por exemplo ±&nbsp;0,5&nbsp;%) e considera que as correlações de propriedades do simulador não são as mesmas da referência.</li>
    <li><b>Reproduzir:</b> os scripts e as instruções estão em <a href="${REPO}">tools/validacao</a>. A comparação é refeita a cada versão nova.</li>
  </ul>
  ${nFora ? '<p><b>Resultado desta versão:</b> ' + nFora + ' medida' + (nFora > 1 ? 's ficaram' : ' ficou') + ' fora da tolerância. A explicação está no próprio caso.</p>' : '<p><b>Resultado desta versão:</b> todas as medidas ficaram dentro da tolerância.</p>'}
</section>
<ul class="indice">${AREAS.map(a => '<li><a href="#' + ancora(a) + '">' + esc(a) + '</a></li>').join('')}</ul>
${AREAS.map(a => '<section class="area" id="' + ancora(a) + '" aria-label="' + esc(a) + '"><h2>' + esc(a) + '</h2>\n' + cartoes[a].join('\n') + '\n</section>').join('\n')}
</main>
<footer><p>Como citar o simulador: DOI <a href="https://doi.org/10.5281/zenodo.25498399">10.5281/zenodo.25498399</a> (Zenodo). SIMULA FÁCIL IA é uma ferramenta de ensino, sem fins lucrativos. A validação mostra que os métodos estão programados como nos livros; não substitui a verificação de um simulador profissional em projeto industrial. Página gerada em ${dataBr}.</p></footer>
</body>
</html>
`;
fs.writeFileSync(path.join(RAIZ, 'validacao.html'), html);
console.log('validacao.html:', CASOS.length, 'casos,', nOk + '/' + nMed, 'medidas dentro da tolerância');
