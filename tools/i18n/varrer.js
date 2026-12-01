#!/usr/bin/env node
/* Varredura dos exemplos num idioma: acha os textos que ainda caem no português (fallback).
   Uso: node tools/i18n/varrer.js <saida.json> [passo] [deslocamento] [idioma] [base]
     passo/deslocamento: varre só os exemplos j com j % passo === deslocamento (para rodar em paralelo)
     idioma: en-US (padrão), es-ES ou zh-CN · base: http://localhost:8000/simulafacil/ (padrão)
   Antes, sirva o site com: (cd .. && python3 -m http.server 8000)
   Cada exemplo abre numa página nova (a abertura animada de um exemplo não atrapalha o seguinte): abre pelo painel
   de exemplos, simula, abre Resultados e clica em cada equipamento; no fim junta sfI18n.relatorio().
   Saída: { ok, falhas, chaves (no fallback), textos (exibidos sem tradução) }. Para traduzir as chaves achadas:
   node tools/i18n/lotes.js listar '^(chave1|chave2|...)$' 300 lote.txt */
'use strict';
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [saida, passo, desl] = [process.argv[2] || 'varredura.json', +(process.argv[3] || 1), +(process.argv[4] || 0)];
  const lg = process.argv[5] || 'en-US', BASE = process.argv[6] || 'http://localhost:8000/simulafacil/';
  const b = await chromium.launch();
  const nova = async () => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.addInitScript(l => { localStorage.setItem('sf-idioma', l); localStorage.setItem('simulafacil.noWelcome', '1'); }, lg);
    await p.goto(BASE + 'simulador.html');
    await p.waitForFunction(() => window.sfI18n && window.SF && SF.examples && !document.documentElement.classList.contains('i18n-carregando'));
    await p.waitForTimeout(800);
    return { c, p };
  };
  let { c, p } = await nova();
  const keys = (await p.evaluate(() => SF.examples.map(e => e.key))).filter((_, j) => j % passo === desl);
  await c.close();
  const chaves = new Set(), textos = new Set(), falhas = [], ok = [];
  for (const k of keys) {
    ({ c, p } = await nova());
    try {
      await p.evaluate(() => { for (const id of ['welcome', 'mobWarn']) { const w = document.getElementById(id); if (w) w.hidden = true; } });
      await p.click('#exampleSel', { timeout: 10000 }); await p.fill('#exPSearch', '');
      const it = await p.$('.exp-item[data-k="' + k + '"]'); if (!it) throw new Error('exemplo não está no painel');
      await it.click(); await p.waitForTimeout(1500);
      for (let j = 0; j < 4; j++) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }   // fecha aberturas e vídeos
      await p.click('#btnRun', { timeout: 8000, force: true }).catch(() => {});
      await p.waitForFunction(() => /\b(ok|warn|err)\b/.test(document.getElementById('simStatus').className), null, { timeout: 60000 }).catch(() => {});
      await p.click('#tabbtn-results', { force: true }).catch(() => {}); await p.waitForTimeout(500);
      const ids = await p.evaluate(() => [...document.querySelectorAll('#pfd g[data-block]')].map(g => g.getAttribute('data-block')).slice(0, 60));
      for (const id of ids) { await p.click('#pfd g[data-block="' + id + '"]', { force: true, timeout: 2000 }).catch(() => {}); await p.waitForTimeout(80); }
      await p.click('#tabbtn-props', { force: true }).catch(() => {}); await p.waitForTimeout(200);
      const r = await p.evaluate(() => sfI18n.relatorio());
      r.chavesNoFallback.forEach(x => chaves.add(x)); r.textosSemTraducao.forEach(x => textos.add(x));
      ok.push(k); process.stdout.write('.');
    } catch (e) { falhas.push(k + ': ' + e.message.split('\n')[0]); process.stdout.write('x'); }
    await c.close();
    fs.writeFileSync(saida, JSON.stringify({ idioma: lg, ok, falhas, chaves: [...chaves].sort(), textos: [...textos].sort() }, null, 1) + '\n');
  }
  console.log('\nexemplos ok:', ok.length, '· falhas:', falhas.length, '· chaves no fallback:', chaves.size);
  await b.close();
})();
