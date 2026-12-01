#!/usr/bin/env node
/* Gera as imagens do Passo a passo traduzidas (es-ES, zh-CN, en-US).
   Uso: node tools/i18n/passo-a-passo/gerar.js [idioma] [n]
   Cada imagem nova = cabeçalho refeito no idioma + o recorte da captura do programa da imagem original
   (passo-a-passo-N.jpg, de y = 145 até o "corte" de textos.json; a captura fica em português) +
   cartões, colinha, dica e rodapé refeitos no idioma. Saída: passo-a-passo/<idioma>/passo-a-passo-N.jpg.
   Textos em textos.json (**negrito**). Fontes: @fontsource/poppins e @fontsource/noto-sans-sc (npm install em tools/i18n). */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const RAIZ = path.resolve(__dirname, '../../..');
const T = JSON.parse(fs.readFileSync(path.join(__dirname, 'textos.json'), 'utf8'));
const FONTES = path.resolve(__dirname, '../node_modules/@fontsource');
const IDIOMAS = ['es-ES', 'zh-CN', 'en-US'];
const TOPO = 145;   // altura do cabeçalho nas imagens originais

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// em chinês, tira o espaço entre ideogramas e o negrito ("在 **视频** 按钮" → "在<b>视频</b>按钮")
const CJK = '[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]';
const neg = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(new RegExp('(' + CJK + ')\\s+(<b>' + CJK + ')', 'g'), '$1$2')
  .replace(new RegExp('(' + CJK + '</b>)\\s+(' + CJK + ')', 'g'), '$1$2')
  .replace(/(\d) (?=(?:atm|bar|kmol|kg|t\/h|°C|%|kW)\b|°C|%)/g, '$1\u00a0');   // número e unidade na mesma linha
const url = f => 'file://' + f;

function css() {
  const l = [];
  for (const p of [400, 500, 600, 700, 800]) l.push(url(path.join(FONTES, 'poppins', p + '.css')));
  for (const p of [400, 500, 700, 800]) l.push(url(path.join(FONTES, 'noto-sans-sc', p + '.css')));
  return l.map(h => '<link rel="stylesheet" href="' + h + '">').join('');
}

function pagina(tu, lg, recorte) {
  const c = T.comum, n = tu.n, N = tu.passos.length, zh = lg === 'zh-CN';
  const circ = k => '<span class="num">' + k + '</span>';
  const seta = '<span class="seta">→</span>';
  const sequencia = tu.circulos === 'todos'
    ? Array.from({ length: N }, (_, i) => circ(i + 1)).join(seta)
    : circ(1) + seta + '<span class="seta">…</span>' + seta + circ(N);
  const cartoes = tu.passos.map((p, i) => '<div class="cartao">' + circ(i + 1) +
    '<div><h3>' + neg(p[lg][0]) + '</h3><p>' + neg(p[lg][1]) + '</p></div></div>').join('');
  let tabela = '';
  if (tu.tabela) {
    const tb = tu.tabela;
    tabela = '<div class="colinha"><div class="ctit"><span class="pill">' + esc(tb.selo[lg]) + '</span><h2>' + esc(tb.titulo[lg]) + '</h2></div>' +
      tb.linhas.map(r => '<div class="linha"><span class="mod" style="background:' + r.cor + '">' +
        esc(typeof r.modelo === 'string' ? r.modelo : r.modelo[lg]) + '</span><span class="desc">' + neg(r[lg][0]) +
        '</span><span class="ex">' + neg(r[lg][1]) + '</span></div>').join('') + '</div>';
  }
  return `<!doctype html><html lang="${lg}"><head><meta charset="utf-8">${css()}<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:2000px;background:#edf6f5}
body{font-family:Poppins,'Noto Sans SC',sans-serif;color:#343b41;-webkit-font-smoothing:antialiased}
b{font-weight:700;color:#1f2a2e}
header{height:${TOPO}px;background:linear-gradient(90deg,#073a4b 0%,#0a667d 50%,#10a59f 100%);display:flex;justify-content:space-between;align-items:center;padding:0 38px;color:#fff}
.esq{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-width:0}
.pill{display:inline-block;background:#f66b42;color:#fff;font-weight:700;font-size:18px;letter-spacing:${zh ? '2px' : '3px'};padding:5px 15px;border-radius:9px;line-height:30px}
h1{font-size:${zh ? 44 : 46}px;font-weight:800;line-height:1.1;white-space:nowrap;letter-spacing:-.3px}
.dir{display:flex;flex-direction:column;align-items:flex-end;gap:12px;flex:none;padding-left:30px}
.marca{display:flex;align-items:center;gap:12px;font-weight:800;font-size:24px;color:#dcfff8}
.versao{background:#ffcb41;color:#2b2200;font-size:15px;font-weight:700;letter-spacing:2px;padding:3px 13px;border-radius:14px}
.siga{display:flex;align-items:center;gap:7px;font-weight:700;font-size:20px;color:#e9fffb}
.siga .rot{margin-right:6px}
.num{flex:none;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:#d60f00;border:3px solid #fff;color:#fff;font-weight:700;font-size:17px;box-shadow:0 2px 5px rgba(0,0,0,.25);font-family:Poppins,sans-serif}
.seta{font-weight:700;color:#fff;font-size:18px}
.captura{display:block;width:2000px}
main{padding:${tu.corte > 1100 ? 22 : 24}px 25px 0}
.grade{display:grid;grid-template-columns:repeat(${tu.colunas},1fr);gap:16px}
.cartao{background:#fff;border-radius:16px;padding:22px 20px 22px 18px;display:flex;gap:16px;align-items:flex-start;box-shadow:0 1px 3px rgba(10,50,60,.08)}
.cartao .num{width:46px;height:46px;font-size:24px;border-width:3px;margin-top:2px}
.cartao h3{font-size:${zh ? 25 : 26}px;font-weight:700;color:#03383f;line-height:1.25;margin-bottom:5px}
.cartao p{font-size:${zh ? 20 : 21}px;line-height:${zh ? 1.5 : 1.32};color:#343b41}
.colinha{background:#fff;border-radius:16px;padding:18px 20px 12px;margin-top:22px;box-shadow:0 1px 3px rgba(10,50,60,.08)}
.ctit{display:flex;align-items:center;gap:14px;margin-bottom:8px}
.ctit .pill{font-size:15px;letter-spacing:2px;padding:2px 12px;line-height:26px}
.ctit h2{font-size:28px;font-weight:700;color:#03383f}
.linha{display:grid;grid-template-columns:265px 1fr 320px;align-items:center;gap:0 10px;border-top:1px solid #e6eeee;padding:12px 10px;min-height:58px}
.mod{justify-self:start;color:#fff;font-weight:700;font-size:20px;padding:5px 12px;border-radius:7px;font-family:Poppins,'Noto Sans SC',sans-serif}
.desc{font-size:21px;line-height:1.35}
.ex{font-size:19px;color:#5a666a;line-height:1.45}
.ex b{font-weight:400;color:inherit}
.dica{margin-top:22px;background:#e2f5f3;border-left:6px solid #2a9d98;border-radius:14px;padding:16px 24px;font-size:${zh ? 22 : 23}px;color:#19414b;line-height:1.4}
.dica b{color:#03383f}
footer{display:flex;justify-content:space-between;gap:30px;padding:20px 3px 22px;font-size:19px;color:#515c5e}
footer b{color:#003536}
</style></head><body>
<header><div class="esq"><span class="pill">${esc(c.selo[lg].replace('{n}', n))}</span><h1>${esc(tu.titulo[lg])}</h1></div>
<div class="dir"><div class="marca">SIMULA FÁCIL IA <span class="versao">${esc(c.versao[lg])}</span></div>
<div class="siga"><span class="rot">${esc(c.siga[lg])}</span>${sequencia}</div></div></header>
<img class="captura" src="${url(recorte)}">
<main><div class="grade">${cartoes}</div>${tabela}
<div class="dica">${neg(tu.dica[lg])}</div>
<footer><span>${neg(c.video[lg].replace('{n}', n))}</span><span>${neg(c.autor[lg])}</span></footer></main>
</body></html>`;
}

(async () => {
  const [soLg, soN] = [process.argv[2], +process.argv[3] || 0];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pap-'));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2000, height: 1000 }, deviceScaleFactor: 1 });
  for (const tu of T.tutoriais) {
    if (soN && tu.n !== soN) continue;
    // recorte da captura do programa (y = 145 até o corte), feito no próprio navegador
    const orig = path.join(RAIZ, 'passo-a-passo-' + tu.n + '.jpg');
    const recorte = path.join(tmp, 'recorte-' + tu.n + '.png');
    await p.setContent('<body style="margin:0"><div style="width:2000px;height:' + (tu.corte - TOPO) + 'px;background:url(data:image/jpeg;base64,' +
      fs.readFileSync(orig).toString('base64') + ') 0 -' + TOPO + 'px no-repeat"></div></body>');
    await p.waitForTimeout(100);
    await p.locator('div').screenshot({ path: recorte });
    for (const lg of IDIOMAS) {
      if (soLg && lg !== soLg) continue;
      const html = path.join(tmp, lg + '-' + tu.n + '.html');
      fs.writeFileSync(html, pagina(tu, lg, recorte));
      await p.goto(url(html));
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(300);
      // títulos longos: diminui a fonte até caber
      await p.evaluate(() => {
        const h = document.querySelector('h1'), esq = document.querySelector('.esq');
        let f = parseFloat(getComputedStyle(h).fontSize);
        while (h.scrollWidth > esq.clientWidth && f > 30) { f -= 1; h.style.fontSize = f + 'px'; }
      });
      const dir = path.join(RAIZ, 'passo-a-passo', lg); fs.mkdirSync(dir, { recursive: true });
      const saida = path.join(dir, 'passo-a-passo-' + tu.n + '.jpg');
      await p.screenshot({ path: saida, fullPage: true, type: 'jpeg', quality: 88 });
      console.log(path.relative(RAIZ, saida));
    }
  }
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
})();
