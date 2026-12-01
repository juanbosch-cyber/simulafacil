#!/usr/bin/env node
/* Lotes de tradução: separa textos do pt-BR ainda sem tradução e grava traduções revisadas nos catálogos.
   node tools/i18n/lotes.js listar <regex-da-chave> [máx] [arquivo-saída]
       → escreve "n<TAB>texto em português" (só chaves ainda vazias em algum idioma) e guarda n → chave ao lado (.json)
   node tools/i18n/lotes.js gravar <arquivo-traduzido>
       → lê "n<TAB>es-ES<TAB>zh-CN<TAB>en-US" e grava nos catálogos, conferindo variáveis {{v0}}, {{count}} e marcas <0>…</0>, <1/>.
   Linhas com problema não são gravadas e aparecem no relatório. */
'use strict';
const fs = require('fs'), path = require('path');
const LOC = path.resolve(__dirname, '..', '..', 'locales');
const ALVOS = ['es-ES', 'zh-CN', 'en-US'];
const ler = l => JSON.parse(fs.readFileSync(path.join(LOC, l + '.json'), 'utf8'));
function achata(o, pre, out) { out = out || {}; for (const k of Object.keys(o)) { const c = pre ? pre + '.' + k : k; if (o[k] && typeof o[k] === 'object') achata(o[k], c, out); else out[c] = o[k]; } return out; }
function poe(o, k, v) { const p = k.split('.'); let c = o; for (let i = 0; i < p.length - 1; i++) c = c[p[i]] = c[p[i]] || {}; c[p[p.length - 1]] = v; }
const marcas = s => (s.match(/\{\{\s*\w+\s*\}\}|<\/?\d+\/?>/g) || []).map(x => x.replace(/\s/g, '')).sort().join(' ');
const [cmd, a1, a2, a3] = process.argv.slice(2);
if (cmd === 'listar') {
  const pt = achata(ler('pt-BR')), alvos = ALVOS.map(l => achata(ler(l))), re = new RegExp(a1);
  const max = +a2 || 200, saida = a3 || 'lote.txt';
  const ks = Object.keys(pt).filter(k => re.test(k) && !/_one$/.test(k) && alvos.some(c => !c[k] && !(k.replace(/_other$/, '_one') in c && 0)));
  const sel = ks.slice(0, max), mapa = {};
  const linhas = sel.map((k, i) => { mapa[i + 1] = k; return (i + 1) + '\t' + pt[k].replace(/\t/g, ' ').replace(/\n/g, '\\n'); });
  fs.writeFileSync(saida, linhas.join('\n') + '\n'); fs.writeFileSync(saida + '.json', JSON.stringify(mapa));
  console.log('pendentes com esse filtro:', ks.length, '· no lote:', sel.length, '→', saida);
} else if (cmd === 'gravar') {
  const mapa = JSON.parse(fs.readFileSync(a1.replace(/\.trad$/, '') + '.json', 'utf8'));
  const pt = achata(ler('pt-BR')), cats = {}; ALVOS.forEach(l => { cats[l] = ler(l); });
  const probs = []; let ok = 0;
  for (const linha of fs.readFileSync(a1, 'utf8').split('\n')) {
    if (!linha.trim()) continue;
    const c = (linha.includes('\t') ? linha.split('\t') : linha.split(' ¦ ')).map(x => x.trim()); const k = mapa[c[0]];
    if (!k) { probs.push('sem chave: ' + linha.slice(0, 60)); continue; }
    if (c.length !== 4) { probs.push(c[0] + ' (' + k + '): esperava 4 colunas, veio ' + c.length); continue; }
    const m = marcas(pt[k]); let bom = true;
    ALVOS.forEach((l, i) => { const v = c[i + 1].replace(/\\n/g, '\n').trim(); if (!v) { bom = false; probs.push(c[0] + ' ' + l + ': vazio'); } else if (marcas(v) !== m) { bom = false; probs.push(c[0] + ' ' + l + ': marcas ' + marcas(v) + ' ≠ ' + m + ' · ' + k); } });
    if (!bom) continue;
    ALVOS.forEach((l, i) => {
      let v = c[i + 1].replace(/\\n/g, '\n').trim();
      const k2 = (l === 'zh-CN' && /_one$/.test(k)) ? null : k;
      if (k2) poe(cats[l], k2, v);
    });
    ok++;
  }
  ALVOS.forEach(l => fs.writeFileSync(path.join(LOC, l + '.json'), JSON.stringify(cats[l], null, 1) + '\n'));
  console.log('gravadas:', ok, '· problemas:', probs.length); probs.forEach(p => console.log('  ' + p));
} else if (cmd === 'faltam') {
  const pt = achata(ler('pt-BR')); const g = {};
  ALVOS.forEach(l => { const c = achata(ler(l)); Object.keys(pt).forEach(k => { if (l === 'zh-CN' && /_one$/.test(k)) return; const gr = k.split('.')[0]; g[gr] = g[gr] || {}; g[gr][l] = g[gr][l] || [0, 0]; g[gr][l][1]++; if (c[k]) g[gr][l][0]++; }); });
  Object.keys(g).sort().forEach(gr => console.log(gr.padEnd(12), ALVOS.map(l => l + ' ' + g[gr][l][0] + '/' + g[gr][l][1]).join('  ')));
} else console.log('uso: listar <regex> [máx] [saída] | gravar <arquivo.trad> | faltam');
