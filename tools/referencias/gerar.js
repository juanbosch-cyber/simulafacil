/* Referências bibliográficas dos exemplos. Lê obras.txt e exemplos.txt (edite estes dois) e escreve:
   1) o bloco de dados <!-- refs:inicio --> do simulador.html;  2) a página referencias.html.
   Uso: node tools/referencias/gerar.js   (sai com código 1 se faltar exemplo ou obra) */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..', '..'), SIM = path.join(RAIZ, 'simulador.html');
const le = f => fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').filter(l => l.trim() && l[0] !== '#');
const obras = {}, exemplos = {};
le('obras.txt').forEach(l => { const [id, t, u] = l.split(' | ').map(x => x.trim()); obras[id] = u ? [t, /^http/.test(u) ? u : 'https://doi.org/' + u] : [t]; });
le('exemplos.txt').forEach(l => { const i = l.indexOf(':'); exemplos[l.slice(0, i).trim()] = l.slice(i + 1).trim().split(/\s+/); });

let sim = fs.readFileSync(SIM, 'utf8');
const ini = sim.indexOf('\n  const EX = ['), bloco = sim.slice(ini, sim.indexOf('\n  ];', ini));
const lista = [...bloco.matchAll(/\n    \{ ?key: '([^']+)', title: '((?:[^'\\]|\\.)*)'/g)].map(m => ({ key: m[1], t: m[2].replace(/\\'/g, "'") }));
const areas = [...sim.matchAll(/\n    \{ id: '\w+', chip: '[^']*', name: '([^']*)', keys: '([^']*)' \}/g)].map(m => ({ nome: m[1], keys: m[2].split(/\s+/).filter(Boolean) }));
const erros = [];
lista.forEach(e => { if (!exemplos[e.key]) erros.push('exemplo sem referência: ' + e.key); });
Object.entries(exemplos).forEach(([k, v]) => { if (!lista.some(e => e.key === k)) erros.push('exemplo que não existe: ' + k); v.forEach(o => { if (!obras[o]) erros.push(k + ': obra que não existe: ' + o); }); });
const usadas = new Set(Object.values(exemplos).flat());
Object.keys(obras).forEach(o => { if (!usadas.has(o)) erros.push('obra sem uso: ' + o); });
if (erros.length || !lista.length || !areas.length) { console.error(erros.join('\n') || 'não achei os exemplos ou as áreas'); process.exit(1); }

const dados = '<!-- refs:inicio (gerado por tools/referencias/gerar.js; não editar à mão) -->\n<script type="application/json" id="refsDados">' + JSON.stringify({ obras, exemplos }).replace(/</g, '\\u003c') + '</script>\n<!-- refs:fim -->';
const M = /<!-- refs:inicio[\s\S]*?<!-- refs:fim -->/;
if (!M.test(sim)) { console.error('simulador.html: faltam as marcas refs:inicio e refs:fim'); process.exit(1); }
fs.writeFileSync(SIM, sim = sim.replace(M, () => dados));

// ---- página
const INDEX = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const pega = (re, nome) => { const m = INDEX.match(re); if (!m) throw new Error('index.html: não achei ' + nome); return m[0]; };
const FONTES = pega(/<!-- fontes:inicio[\s\S]*?<!-- fontes:fim -->/, 'o bloco das fontes'), TEMA = pega(/<script>\/\* tema claro\/escuro[\s\S]*?<\/script>/, 'o script do tema');
const BOTAO = pega(/<button type="button" class="theme-btn"[\s\S]*?<\/button>/, 'o botão de tema').replace(' id="themeBtn"', '');
const versao = (sim.match(/VERSÃO (\d+\.\d+\.\d+)/) || [])[1];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// chamada curta: Autor (ano), Autor e Autor (ano) ou Autor et al. (ano)
function curta(t) {
  const partes = t.split('; '), nomes = []; for (const p of partes) { const m = p.match(/^([^,.]+?)(,| et al\.|\.)/); if (!m || (m[1] !== m[1].toUpperCase() && !/^Mc/.test(m[1]))) break; nomes.push(m[1]); if (/\. [A-ZÀ-Ý0-9][^.]{6,}/.test(p.replace(/^[^,]+, (?:[A-Z][A-Za-zÀ-ÿ]*\.[- ]?)+/, '. '))) break; }
  const cap = n => n.replace(/[A-ZÀ-Ý]+/g, w => (/^(II|IPCC|ASHRAE)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).replace(/ (De|Van) /g, x => x.toLowerCase());
  const ano = (t.replace(/p\. [\d-]+/g, '').match(/\b(?:19|20)\d\d\b/g) || ['']).pop(), n = nomes.map(cap);
  return (n.length > 2 || / et al\./.test(t.split('. ').slice(0, 4).join('. ')) ? n[0] + ' et al.' : n.join(' e ')) + ' (' + ano + ')';
}
const ordem = Object.keys(obras).sort((a, b) => obras[a][0].localeCompare(obras[b][0], 'pt-BR'));
const item = e => { const i = e.t.indexOf(' — '); return '<li><a class="ex" href="simulador.html?exemplo=' + e.key + '">' + esc(i > 0 ? e.t.slice(0, i) : e.t) + '</a><span class="base">' + exemplos[e.key].map(o => '<a href="#' + o + '">' + esc(curta(obras[o][0])) + '</a>').join(' · ') + '</span></li>'; };
const vistos = new Set();
const grupos = areas.map((a, i) => { const l = lista.filter(e => !vistos.has(e.key) && (a.keys.includes(e.key) || i === areas.length - 1)); l.forEach(e => vistos.add(e.key)); return { nome: a.nome, l }; }).filter(g => g.l.length);
const desc = 'Base teórica dos ' + lista.length + ' exemplos do SIMULA FÁCIL IA: ' + ordem.length + ' livros, artigos e teses de engenharia química, com DOI quando existe.';
const html = `<!DOCTYPE html>
<!-- SPDX-License-Identifier: GPL-3.0-only -->
<!-- Página gerada por tools/referencias/gerar.js (não editar à mão) -->
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#073b4c">
${TEMA}
<title>Referências bibliográficas do SIMULA FÁCIL IA: a base teórica dos exemplos</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="https://juanbosch-cyber.github.io/simulafacil/referencias.html">
<link rel="icon" href="icon-192.png">
${FONTES}
<style>
:root { --ink: #11262d; --muted: #4d6168; --line: #d6e1e4; --bg: #f3f8f8; --panel: #fff; --teal: #08706e; --tap: 44px; --fun: "Nunito", "Segoe UI", sans-serif; --body: "IBM Plex Sans", "Segoe UI", Roboto, Arial, sans-serif; color-scheme: light; }
:root[data-theme="dark"] { --ink: #e3ecef; --muted: #9db0b7; --line: #2a3a41; --bg: #0f1619; --panel: #162126; --teal: #2fd1c5; color-scheme: dark; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 var(--body); }
a { color: var(--teal); }
.topo { background: linear-gradient(105deg, #073b4c 0%, #0a6f86 55%, #0a8f8c 100%); color: #fff; }
.barra { max-width: 1080px; margin: 0 auto; padding: 10px 16px; display: flex; align-items: center; }
.volta { color: #fff; text-decoration: none; font: 800 17px var(--fun); min-height: var(--tap); display: inline-flex; align-items: center; margin-right: auto; }
.theme-btn { display: inline-grid; place-items: center; width: var(--tap); height: var(--tap); padding: 0; border: 1px solid rgba(255,255,255,.4); border-radius: 99px; background: rgba(255,255,255,.15); color: #fff; cursor: pointer; }
.theme-btn svg { width: 22px; height: 22px; }
:root[data-theme="dark"] .theme-btn .i-moon, :root:not([data-theme="dark"]) .theme-btn .i-sun { display: none; }
.capa { max-width: 1080px; margin: 0 auto; padding: 18px 16px 30px; }
h1 { font: 900 clamp(28px, 5vw, 42px)/1.12 var(--fun); margin: 0 0 10px; }
.capa p { margin: 0; max-width: 68ch; color: #dff1f2; }
main { max-width: 1080px; margin: 0 auto; padding: 24px 16px 48px; }
h2 { font: 900 24px/1.2 var(--fun); margin: 32px 0 10px; scroll-margin-top: 12px; }
h3 { font: 800 18px/1.3 var(--fun); margin: 24px 0 6px; }
.indice { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.indice a { display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 16px; border-radius: 99px; background: var(--panel); border: 1px solid var(--line); text-decoration: none; color: var(--ink); font-weight: 600; }
.exs { list-style: none; margin: 0; padding: 0 16px; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; }
.exs li { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 0 24px; align-items: center; border-bottom: 1px solid var(--line); padding: 4px 0; }
.exs li:last-child { border-bottom: 0; }
.exs .ex { display: flex; align-items: center; min-height: var(--tap); font-weight: 500; }
.base { color: var(--muted); } .base a { display: inline-flex; align-items: center; min-height: var(--tap); }
.obras { list-style: none; margin: 0; padding: 0; }
.obras li { padding: 10px 14px; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; scroll-margin-top: 12px; max-width: 92ch; }
.obras li:target { background: var(--panel); outline: 2px solid var(--teal); border-radius: 10px; }
.obras a { display: inline-block; padding: 10px 0; margin: -10px 0; }
footer { max-width: 1080px; margin: 0 auto; padding: 0 16px 40px; color: var(--muted); font-size: 14px; }
@media (max-width: 700px) { .exs li { grid-template-columns: minmax(0, 1fr); padding: 8px 0; } }
</style>
</head>
<body>
<div class="topo">
  <div class="barra"><a class="volta" href="index.html">← SIMULA FÁCIL IA</a>${BOTAO}</div>
  <div class="capa">
    <h1>Referências bibliográficas</h1>
    <p>De onde vem a base teórica de cada um dos ${lista.length} exemplos do simulador: uma ou duas obras por exemplo.</p>
  </div>
</div>
<main>
<ul class="indice"><li><a href="#exemplos">Por exemplo</a></li><li><a href="#lista">Lista das ${ordem.length} obras</a></li></ul>
<p>As obras dão as equações e os métodos. Os dados de entrada dos exemplos são, em geral, valores típicos escolhidos para o ensino; quando um dado vem de um trabalho específico, o texto do exemplo diz qual.</p>
<h2 id="exemplos">Base teórica por exemplo</h2>
${grupos.map(g => '<h3>' + esc(g.nome) + '</h3>\n<ul class="exs">\n' + g.l.map(item).join('\n') + '\n</ul>').join('\n')}
<h2 id="lista">Lista das obras</h2>
<ul class="obras">
${ordem.map(o => '<li id="' + o + '">' + esc(obras[o][0]) + (obras[o][1] ? ' <a href="' + esc(obras[o][1]) + '" target="_blank" rel="noopener">' + (/doi\.org/.test(obras[o][1]) ? 'DOI ' + esc(obras[o][1].slice(16)) : 'Abrir a página') + '</a>' : '') + '</li>').join('\n')}
</ul>
</main>
<footer><p>Como citar o simulador: DOI <a href="https://doi.org/10.5281/zenodo.25498399">10.5281/zenodo.25498399</a> (Zenodo). Encontrou uma referência errada? <a href="https://github.com/juanbosch-cyber/simulafacil/issues" target="_blank" rel="noopener">Relate no GitHub</a>. Versão ${versao}.</p></footer>
</body>
</html>
`;
fs.writeFileSync(path.join(RAIZ, 'referencias.html'), html);
if (process.argv.includes('--curtas')) ordem.forEach(o => console.log(o + ': ' + curta(obras[o][0])));
console.log(lista.length + ' exemplos, ' + ordem.length + ' obras, ' + grupos.length + ' áreas');
