#!/usr/bin/env node
/* Teste dos idiomas no navegador (Playwright + Chromium), no mesmo caminho-base da publicação (/simulafacil/).
   Uso: node tools/i18n/testar.js [pasta-das-capturas]
   Para cada idioma (pt-BR, es-ES, zh-CN, en-US):
     1. abre a página interna simulador.html direto, sem preferência salva, e clica na bandeira (tela de boas-vindas);
     2. confere lang do <html>, aria-pressed das bandeiras, localStorage e o título da página;
     3. abre o exemplo "Destilação etanol/água — McCabe-Thiele" pelo painel de exemplos e simula;
     4. provoca um erro de validação (vazão de destilado D = 200 kmol/h, maior que a alimentação), lê a mensagem,
        corrige (D = 12,4) e simula de novo;
     5. guarda os números dos resultados e troca de idioma no meio da simulação: confere números, campo digitado e lang;
     6. navega para index.html e recarrega: confere que o idioma continua;
     7. exporta o relatório HTML e confere o lang e o texto do arquivo;
     8. registra erros do console, requisições com falha, textos exibidos sem tradução e chaves cobertas pelo fallback.
   Saída: tools/i18n/relatorio-testes.json (e capturas de tela, se a pasta for informada). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.error('Instale o Playwright (npm i playwright) ou rode num ambiente que já o tenha.'); process.exit(2); }
const RAIZ = path.resolve(__dirname, '..', '..'), PORTA = 8799, BASE = 'http://localhost:' + PORTA + '/simulafacil/';
const CAPT = process.argv[2] || null;
const IDIOMAS = ['pt-BR', 'es-ES', 'zh-CN', 'en-US'];
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf' };

const servidor = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (!u.startsWith('/simulafacil/')) { res.writeHead(404); return res.end('fora do caminho-base'); }
  let f = path.join(RAIZ, u.slice('/simulafacil/'.length) || 'index.html');
  if (!f.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('não encontrado'); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

/* números exibidos, lidos conforme o idioma (pt/es: 1.234,5 · en/zh: 1,234.5) */
function numeros(texto, lg) {
  texto = texto.replace(/\d+\s*ms\b/g, ' ');                           // tempo de cálculo muda a cada execução
  const virgulaDecimal = lg === 'pt-BR' || lg === 'es-ES';
  // cada número vira o conjunto das leituras possíveis: "1.013" escrito por toFixed é decimal mesmo em pt-BR
  return (texto.match(/-?\d[\d.,]*(?:e[-+]?\d+)?/gi) || []).map(t => {
    t = t.replace(/[.,]$/, '');
    if (/e/i.test(t)) return [+t.replace(',', '.')];
    const c = new Set();
    if (virgulaDecimal) { if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) c.add(+t.replace(/\./g, '').replace(',', '.')); if (/^-?\d+(,\d+)?$/.test(t)) c.add(+t.replace(',', '.')); if (/^-?\d+\.\d+$/.test(t)) c.add(+t); }
    else { if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) c.add(+t.replace(/,/g, '')); if (/^-?\d+(\.\d+)?$/.test(t)) c.add(+t); }
    if (!c.size) c.add(NaN);
    return [...c];
  });
}
const mesmo = (a, b) => a.some(x => b.some(y => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x))));
const listasIguais = (A, B) => A.length > 5 && A.length === B.length && A.every((a, i) => mesmo(a, B[i]));
const espera = ms => new Promise(r => setTimeout(r, ms));

async function cenario(browser, lg, proximo) {
  const r = { idioma: lg, passos: [], erros: [], falhas: [], ok: true };
  const passo = (nome, ok, detalhe) => { r.passos.push({ nome, ok: !!ok, detalhe }); if (!ok) r.ok = false; };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => r.erros.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) r.erros.push('console: ' + m.text()); });
  p.on('response', resp => { const u = resp.url(); if (u.startsWith(BASE) && resp.status() >= 400) r.falhas.push(resp.status() + ' ' + u.replace(BASE, '')); });
  await p.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());          // sem internet: fontes e CDN ficam de fora
  const carregou = [];
  p.on('requestfinished', rq => { const u = rq.url(); if (/locales\/|bandeiras\//.test(u)) carregou.push(u.replace(BASE, '')); });

  // 1-2. página interna direto, escolhe o idioma na bandeira da tela de boas-vindas
  await p.goto(BASE + 'simulador.html');
  await p.waitForFunction(() => window.sfI18n && document.querySelector('.wcard-idiomas .sf-id'));
  await p.click('.wcard-idiomas .sf-id[data-idioma="' + lg + '"]');
  await p.waitForFunction(l => document.documentElement.lang === l && !document.documentElement.classList.contains('i18n-carregando'), lg);
  await espera(400);
  const est = await p.evaluate(() => ({ lang: document.documentElement.lang, salvo: localStorage.getItem('sf-idioma'), titulo: document.title,
    pressionados: [...document.querySelectorAll('.sf-id[aria-pressed="true"]')].map(b => b.dataset.idioma).filter((v, i, a) => a.indexOf(v) === i),
    nomes: [...document.querySelectorAll('#idiomas .sf-id')].map(b => b.textContent.trim()), wTitle: document.getElementById('wTitle').textContent.trim() }));
  passo('lang do <html> = idioma escolhido', est.lang === lg, est.lang);
  passo('bandeira ativa com aria-pressed', est.pressionados.length === 1 && est.pressionados[0] === lg, est.pressionados.join(','));
  passo('preferência salva (localStorage sf-idioma)', est.salvo === lg, est.salvo);
  r.titulo = est.titulo; r.boasVindas = est.wTitle; r.nomesDosBotoes = est.nomes;
  // nome acessível calculado pelo navegador (o código curto visível tem aria-hidden e fica de fora)
  const NOMES = { 'pt-BR': 'Brasil — Português (Brasil)', 'es-ES': 'España — Español', 'zh-CN': '中国 — 简体中文', 'en-US': 'United States — English (US)' };
  const achados = []; for (const l of IDIOMAS) achados.push((await p.locator('#idiomas').getByRole('button', { name: NOMES[l], exact: true }).count()) === 1 ? NOMES[l] : '(faltou) ' + NOMES[l]);
  r.nomesAcessiveis = achados;
  passo('nome acessível de cada bandeira', achados.every(x => !x.startsWith('(faltou)')), achados.join(' | '));
  if (CAPT) await p.screenshot({ path: path.join(CAPT, lg + '-1440-boas-vindas.png') });

  // 3. exemplo pelo painel de exemplos, e simulação
  await p.click('#wClose');
  await p.click('#exampleSel');
  await p.fill('#exPSearch', 'mccabe');
  await p.click('.exp-item[data-k="etoh-mccabe"]');
  await espera(1200);
  // o exemplo abre com o vídeo da história do diagrama: Esc pula (como faria o aluno)
  for (let k = 0; k < 3; k++) { await p.keyboard.press('Escape'); await espera(300); }
  await p.click('#btnRun');
  await p.waitForFunction(() => /\b(ok|warn)\b/.test(document.getElementById('simStatus').className), null, { timeout: 30000 });
  r.status1 = await p.textContent('#simStatus');
  await p.click('#tabbtn-results');
  await espera(300);

  // 4. erro de validação no campo D da coluna, mensagem, correção
  await p.click('#pfd g[data-block="T101"]', { force: true });
  await p.click('#tabbtn-props');
  await p.waitForSelector('#f_D');
  await p.fill('#f_D', '200'); await p.press('#f_D', 'Tab');
  await p.click('#btnRun'); await espera(2000);   // o painel se redesenha depois do erro; digitar antes disso perde o valor
  const erro = await p.evaluate(() => ({ chip: document.getElementById('simStatus').textContent, cls: document.getElementById('simStatus').className, res: (document.querySelector('#resultsBody') || {}).innerText || '' }));
  passo('erro de validação exibido', /err/.test(erro.cls), erro.chip);
  r.mensagemDeErro = erro.chip;
  r.erroEmPortugues = lg !== 'pt-BR' && /Vazão de fundo|reduza D/.test(erro.chip + erro.res);
  passo('mensagem de erro no idioma escolhido', lg === 'pt-BR' || !r.erroEmPortugues, erro.chip);
  if (CAPT) await p.screenshot({ path: path.join(CAPT, lg + '-1440-erro.png') });
  await p.fill('#f_D', '12.4'); await p.press('#f_D', 'Tab');
  await p.click('#btnRun');
  await p.waitForFunction(() => /\b(ok|warn)\b/.test(document.getElementById('simStatus').className), null, { timeout: 30000 });
  await p.click('#tabbtn-results'); await espera(400);
  const res1 = await p.evaluate(() => document.getElementById('resultsBody').innerText);
  r.numeros = numeros(res1, lg).slice(0, 80);
  r.status2 = await p.textContent('#simStatus');
  if (CAPT) await p.screenshot({ path: path.join(CAPT, lg + '-1440-resultados.png') });

  // 5. troca de idioma depois do cálculo (bandeira do cabeçalho)
  await p.click('#idiomas .sf-id[data-idioma="' + proximo + '"]');
  await p.waitForFunction(l => document.documentElement.lang === l, proximo);
  await espera(1500);
  await p.click('#tabbtn-results'); await espera(300);
  const res2 = await p.evaluate(() => document.getElementById('resultsBody').innerText);
  r.numerosDepoisDaTroca = numeros(res2, proximo).slice(0, 80);
  const iguais = listasIguais(r.numeros, r.numerosDepoisDaTroca);
  passo('troca de idioma preserva os resultados (mesmos números)', iguais, r.numeros.length + ' números');
  await p.click('#tabbtn-props'); await espera(200);
  const campo = await p.evaluate(() => (document.getElementById('f_D') || {}).value);
  passo('troca de idioma preserva o campo digitado (D = 12.4)', campo === '12.4', campo);
  r.relatorioSimulador = await p.evaluate(() => sfI18n.relatorio());
  // gráficos (Plotly) depois da troca: títulos, eixos, legendas e dicas no novo idioma; separador decimal do idioma
  await p.click('#tabbtn-results'); await espera(300);
  const gr = await p.evaluate(() => {
    const textos = [], seps = [];
    const pega = (v) => { if (typeof v === 'string' && /[A-Za-zÀ-ÿ\u4e00-\u9fff]/.test(v)) textos.push(v); else if (v && typeof v === 'object' && typeof v.text === 'string') pega(v.text); };
    document.querySelectorAll('.js-plotly-plot').forEach(gd => {
      if (!gd.layout) return; seps.push(gd.layout.separators || '(padrão)');
      pega(gd.layout.title); Object.keys(gd.layout).filter(k => /^[xy]axis/.test(k)).forEach(k => pega(gd.layout[k].title));
      (gd.data || []).forEach(t => { pega(t.name); pega(t.hovertemplate); });
    });
    return { graficos: document.querySelectorAll('.js-plotly-plot').length, textos: textos.slice(0, 60), seps: [...new Set(seps)] };
  });
  // marcas do português; Temperatura e Destilado também são espanhol, então só contam em zh-CN e en-US
  const PT = proximo === 'es-ES' ? /[ãõç]|ção\b|ções\b|\b(?:Fundo|Pratos?|Estágios?)\b/ : /[ãõç]|ção\b|ções\b|\b(?:Temperatura|Destilado|Fundo|Pratos?|Estágios?)\b/;
  const emPt = proximo === 'pt-BR' ? [] : gr.textos.filter(t => PT.test(t.replace(/<[^>]+>|%\{[^}]*\}/g, ' ')));
  r.graficos = { quantidade: gr.graficos, separadores: gr.seps, textos: gr.textos.slice(0, 12), emPortugues: emPt };
  passo('gráficos no novo idioma (títulos, eixos, legendas, dicas)', gr.graficos > 0 && emPt.length === 0, gr.graficos + ' gráficos' + (emPt.length ? '; em português: ' + emPt.slice(0, 3).join(' | ') : ''));
  const sepEsperado = proximo === 'pt-BR' || proximo === 'es-ES' ? ',.' : '.,';
  passo('separador decimal dos gráficos (' + sepEsperado + ')', gr.seps.length > 0 && gr.seps.every(x => x === sepEsperado || x === '(padrão)' && sepEsperado === '.,'), gr.seps.join(' '));

  // 7a. exportação: tabela de correntes em CSV no idioma escolhido (números iguais aos da tela)
  await p.click('#tabbtn-results'); await espera(200);
  const [dlc] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), p.click('#csvSave').catch(() => null)]);
  if (dlc) {
    const csv = fs.readFileSync(await dlc.path(), 'utf8'); r.csv = { nome: dlc.suggestedFilename(), linhas: csv.split('\n').slice(0, 4) };
    const ROT = { 'pt-BR': /Vazão|Corrente/, 'es-ES': /Caudal|Corriente/, 'zh-CN': /流量|物流/, 'en-US': /Flow|Stream/ };
    passo('CSV exportado no idioma', ROT[proximo].test(csv) && (proximo === 'pt-BR' || !/Vazão/.test(csv)), r.csv.linhas[0] + ' / ' + (r.csv.linhas[3] || '').slice(0, 60));
  } else passo('CSV exportado no idioma', false, 'sem download');

  // 7. exportação: relatório HTML no idioma escolhido
  await p.click('#btnReport'); await espera(800);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), p.click('#modalActions button:nth-child(3)').catch(() => null)]);
  if (dl) { const f = await dl.path(); const htmlRel = fs.readFileSync(f, 'utf8'); r.relatorioHTML = { lang: (/<html lang="([^"]+)"/.exec(htmlRel) || [])[1], nome: dl.suggestedFilename(), trecho: htmlRel.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300) }; passo('relatório HTML exportado no idioma', r.relatorioHTML.lang === proximo, r.relatorioHTML.lang); }
  else passo('relatório HTML exportado no idioma', false, 'sem download');
  await p.keyboard.press('Escape');

  // 6. navegação para a página inicial e recarga
  await p.goto(BASE + 'index.html');
  await p.waitForFunction(() => window.sfI18n && !document.documentElement.classList.contains('i18n-carregando'));
  await espera(500);
  const idx = await p.evaluate(() => ({ lang: document.documentElement.lang, titulo: document.title, ativo: (document.querySelector('.sf-id[aria-pressed="true"]') || {}).dataset }));
  passo('idioma continua ao navegar para index.html', idx.lang === proximo, idx.lang);
  await p.reload(); await p.waitForFunction(() => window.sfI18n && !document.documentElement.classList.contains('i18n-carregando')); await espera(500);
  const rec = await p.evaluate(() => document.documentElement.lang);
  passo('idioma continua depois de recarregar', rec === proximo, rec);
  r.tituloInicio = idx.titulo;
  r.relatorioInicio = await p.evaluate(() => sfI18n.relatorio());
  if (CAPT) await p.screenshot({ path: path.join(CAPT, proximo + '-1440-inicio.png') });
  r.arquivosDeIdioma = [...new Set(carregou)];
  passo('sem erros de JavaScript', r.erros.length === 0, r.erros.slice(0, 3).join(' | '));
  passo('sem requisições com falha no site', r.falhas.length === 0, r.falhas.slice(0, 3).join(' | '));
  await ctx.close();
  return r;
}

async function celular(browser, lg, largura) {
  // 390 px no tema claro e 320 px no escuro (o site segue prefers-color-scheme)
  const ctx = await browser.newContext({ viewport: { width: largura, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, colorScheme: largura === 320 ? 'dark' : 'light' });
  const p = await ctx.newPage(); const erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
  await p.addInitScript(l => { try { localStorage.setItem('sf-idioma', l); } catch (e) {} }, lg);
  await p.goto(BASE + 'simulador.html');
  await p.waitForFunction(() => window.sfI18n && !document.documentElement.classList.contains('i18n-carregando'));
  await espera(800);
  const m = await p.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right <= innerWidth + 1 && r.left >= -1; };
    const bts = [...document.querySelectorAll('.sf-id')].filter(b => b.offsetParent);
    return { lang: document.documentElement.lang, rolagemHorizontal: document.documentElement.scrollWidth > innerWidth + 1,
      botoes: bts.map(b => ({ i: b.dataset.idioma, h: Math.round(b.getBoundingClientRect().height), w: Math.round(b.getBoundingClientRect().width), visivel: vis(b), nome: b.textContent.trim() })) };
  });
  if (CAPT) await p.screenshot({ path: path.join(CAPT, lg + '-' + largura + '-celular.png') });
  // fecha os avisos e mostra o app
  await p.evaluate(() => { const w = document.getElementById('welcome'); if (w) w.hidden = true; const mw = document.getElementById('mobWarn'); if (mw) mw.hidden = true; });
  await espera(300);
  const top = await p.evaluate(() => ({ rolagem: document.documentElement.scrollWidth > innerWidth + 1, botoes: [...document.querySelectorAll('#idiomas .sf-id')].map(b => { const r = b.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), dentro: r.right <= innerWidth + 1 }; }) }));
  if (CAPT) await p.screenshot({ path: path.join(CAPT, lg + '-' + largura + '-celular-app.png') });
  // a página inicial no celular
  await p.goto(BASE + 'index.html'); await p.waitForFunction(() => window.sfI18n && !document.documentElement.classList.contains('i18n-carregando')); await espera(500);
  const ini = await p.evaluate(() => ({ rolagem: document.documentElement.scrollWidth > innerWidth + 1, botoes: [...document.querySelectorAll('.sf-id')].map(b => { const r = b.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), dentro: r.right <= innerWidth + 1 }; }) }));
  if (CAPT) await p.screenshot({ path: path.join(CAPT, lg + '-' + largura + '-inicio.png') });
  await ctx.close();
  const tap = arr => arr.every(b => b.h >= 44 && b.dentro !== false && b.visivel !== false);
  return { idioma: lg, largura, tema: largura === 320 ? 'escuro' : 'claro', lang: m.lang, boasVindas: m.botoes, app: top.botoes, inicio: ini.botoes,
    toque44: tap(m.botoes) && tap(top.botoes) && tap(ini.botoes), semRolagemHorizontal: !m.rolagemHorizontal && !top.rolagem && !ini.rolagem, erros };
}

async function teclado(browser) {
  // só teclado: Tab até a bandeira do chinês na página inicial, Enter troca o idioma; o foco fica visível
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
  await p.goto(BASE + 'index.html');
  await p.waitForFunction(() => window.sfI18n && document.querySelector('.sf-id') && !document.documentElement.classList.contains('i18n-carregando'));
  let tabs = 0, alvo = null;
  for (; tabs < 40; tabs++) { await p.keyboard.press('Tab'); alvo = await p.evaluate(() => document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.idioma || null : null); if (alvo === 'zh-CN') break; }
  const foco = await p.evaluate(() => { const c = getComputedStyle(document.activeElement); return { outline: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0, sombra: c.boxShadow !== 'none' }; });
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.documentElement.lang === 'zh-CN', null, { timeout: 8000 }).catch(() => {});
  const r = await p.evaluate(() => ({ lang: document.documentElement.lang, pressionado: (document.querySelector('.sf-id[aria-pressed="true"]') || {}).dataset?.idioma, focoContinua: document.activeElement && document.activeElement.dataset && document.activeElement.dataset.idioma }));
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Space');
  await p.waitForFunction(() => document.documentElement.lang === 'es-ES', null, { timeout: 8000 }).catch(() => {});
  const r2 = await p.evaluate(() => document.documentElement.lang);
  await ctx.close();
  return { cenario: 'Tab até a bandeira 中国, Enter; Shift+Tab até España, Espaço', tabs: tabs + 1, focoVisivel: foco.outline || foco.sombra, ...r, depoisDoEspaco: r2, erros,
    ok: alvo === 'zh-CN' && (foco.outline || foco.sombra) && r.lang === 'zh-CN' && r.pressionado === 'zh-CN' && r.focoContinua === 'zh-CN' && r2 === 'es-ES' && !erros.length };
}

async function fallback(browser) {
  // catálogo do idioma indisponível (404): a página fica em português, sem quebrar
  const ctx = await browser.newContext(); const p = await ctx.newPage(); const erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.route(/locales\/en-US\.json/, rt => rt.fulfill({ status: 404, body: 'x' }));
  await p.route(/^https?:\/\/(?!localhost)/, rt => rt.abort());
  await p.goto(BASE + 'simulador.html?lang=en-US');
  await p.waitForFunction(() => window.sfI18n && !document.documentElement.classList.contains('i18n-carregando'), null, { timeout: 8000 });
  await espera(500);
  const r = await p.evaluate(() => ({ lang: document.documentElement.lang, botaoSimular: document.getElementById('btnRun').textContent.trim() }));
  await ctx.close();
  return { cenario: 'catálogo en-US com HTTP 404', ...r, erros, ok: r.lang === 'pt-BR' && /Simular/.test(r.botaoSimular) && !erros.length };
}

(async () => {
  await new Promise(r => servidor.listen(PORTA, r));
  if (CAPT) fs.mkdirSync(CAPT, { recursive: true });
  const browser = await chromium.launch();
  const saida = { data: new Date().toISOString(), base: BASE, cenarios: [], celular: [], fallback: null };
  for (let i = 0; i < IDIOMAS.length; i++) {
    const lg = IDIOMAS[i], prox = IDIOMAS[(i + 1) % IDIOMAS.length];
    process.stdout.write('· ' + lg + ' → ' + prox + ' … ');
    try { const r = await cenario(browser, lg, prox); saida.cenarios.push(r); console.log(r.ok ? 'ok' : 'FALHOU: ' + r.passos.filter(x => !x.ok).map(x => x.nome + ' (' + x.detalhe + ')').join('; ')); }
    catch (e) { saida.cenarios.push({ idioma: lg, ok: false, excecao: e.message }); console.log('EXCEÇÃO ' + e.message.split('\n').slice(0, 4).join(' / ')); }
  }
  for (const lg of IDIOMAS) for (const w of [390, 320]) { try { const c = await celular(browser, lg, w); saida.celular.push(c); console.log('· celular', lg, w, c.toque44 && c.semRolagemHorizontal ? 'ok' : 'FALHOU', c.erros.length ? c.erros[0] : ''); } catch (e) { console.log('· celular', lg, w, 'EXCEÇÃO', e.message.split('\n')[0]); } }
  saida.teclado = await teclado(browser); console.log('· teclado:', saida.teclado.ok ? 'ok' : 'FALHOU', JSON.stringify(saida.teclado));
  saida.fallback = await fallback(browser); console.log('· fallback com catálogo ausente:', saida.fallback.ok ? 'ok' : 'FALHOU', JSON.stringify(saida.fallback));
  // números iguais nos quatro idiomas (mesma simulação, mesmos dados)
  const base = (saida.cenarios[0] || {}).numeros || [];
  saida.mesmosNumerosNosQuatroIdiomas = saida.cenarios.every(c => c.numeros && listasIguais(c.numeros, base));
  console.log('· mesmos números nos quatro idiomas:', saida.mesmosNumerosNosQuatroIdiomas, '(' + base.length + ' números)');
  fs.writeFileSync(path.join(__dirname, 'relatorio-testes.json'), JSON.stringify(saida, null, 1) + '\n');
  await browser.close(); servidor.close();
  const falhas = saida.cenarios.filter(c => !c.ok).length + saida.celular.filter(c => !(c.toque44 && c.semRolagemHorizontal)).length + (saida.fallback.ok ? 0 : 1) + (saida.teclado.ok ? 0 : 1) + (saida.mesmosNumerosNosQuatroIdiomas ? 0 : 1);
  console.log(falhas ? falhas + ' falha(s): veja tools/i18n/relatorio-testes.json' : 'Todos os cenários passaram.');
  process.exit(falhas ? 1 : 0);
})();
