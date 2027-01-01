#!/usr/bin/env node
/* Teste do tempo de abertura em cada idioma (Playwright + Chromium). Rode a cada versão nova, antes de publicar.
   Uso: node tools/i18n/tempo.js [--limite 5] [--raiz pasta-do-site]
   Abre index.html e simulador.html em pt-BR, es-ES, zh-CN e en-US, mede até a tradução terminar e falha (código 1)
   se alguma passar do limite, em segundos. Se passar, mede mais uma vez e vale o menor tempo, para a máquina
   ocupada não dar alarme falso.
   Por que existe: até a 5.82.2, modelos de tradução com lacunas coladas ({{v0}}{{v1}}) congelavam a página inicial.
   O tempo subiu aos poucos, com os textos novos (5 s na 5.38, 17 s na 5.82.2), e ninguém percebeu. Na 5.82.3: 3 s. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.error('Instale o Playwright (npm i playwright) ou rode num ambiente que já o tenha.'); process.exit(2); }
const opc = (nome, padrao) => { const i = process.argv.indexOf('--' + nome); return i < 0 ? padrao : process.argv[i + 1]; };
const LIMITE = Number(opc('limite', 5)), RAIZ = path.resolve(opc('raiz', path.join(__dirname, '..', '..'))), DESISTE = 90000;
if (!(LIMITE > 0)) { console.error('--limite precisa ser um número de segundos maior que zero.'); process.exit(2); }
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css' };

const servidor = http.createServer((req, res) => {
  const f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

async function mede(browser, base, pagina, lg) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
  p.setDefaultTimeout(DESISTE);
  await p.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());          // sem internet: só o que é do site
  try {
    const t = Date.now();
    await p.goto(base + pagina + '?lang=' + lg);
    await p.waitForFunction(l => window.sfI18n && sfI18n.idioma() === l && !document.documentElement.classList.contains('i18n-carregando'), lg);
    await p.evaluate(() => new Promise(r => sfI18n.pronto(r)));
    return (Date.now() - t) / 1000;
  } catch (e) { if (/Timeout/i.test(e.name + e.message)) return Infinity; throw e; }
  finally { await ctx.close(); }
}

(async () => {
  await new Promise(r => servidor.listen(0, 'localhost', r));
  const base = 'http://localhost:' + servidor.address().port + '/', browser = await chromium.launch(), lentas = [];
  try {
    for (const pagina of ['index.html', 'simulador.html']) for (const lg of ['pt-BR', 'es-ES', 'zh-CN', 'en-US']) {
      let s = await mede(browser, base, pagina, lg);
      if (s > LIMITE) s = Math.min(s, await mede(browser, base, pagina, lg));
      const ok = s <= LIMITE, tempo = s === Infinity ? 'não abriu em ' + DESISTE / 1000 + ' s' : s.toFixed(1) + ' s';
      console.log((ok ? 'ok     ' : 'LENTA  ') + pagina.padEnd(15) + lg + '  ' + tempo);
      if (!ok) lentas.push(pagina + ' em ' + lg + ' (' + tempo + ')');
    }
  } finally { await browser.close(); servidor.close(); }
  if (lentas.length) { console.error('\nNÃO PUBLIQUE: acima do limite de ' + LIMITE + ' s: ' + lentas.join('; ') + '.'); process.exitCode = 1; }
  else console.log('\nTodas as páginas abriram em até ' + LIMITE + ' s nos quatro idiomas.');
})().catch(e => { console.error(e); process.exit(2); });
