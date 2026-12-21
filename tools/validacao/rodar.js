/* Roda os casos de validação no simulador (navegador sem tela, Playwright) e grava
   tools/validacao/saida/simulador.json com os valores lidos de cada medida.
   Uso: node tools/validacao/rodar.js [--despejo]   (o servidor local é iniciado por validar.sh)
   --despejo grava também todos os resultados dos blocos, para conferir os rótulos. */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const CASOS = require('./casos.js');
const URL = process.env.SF_URL || 'http://localhost:8765/simulafacil/simulador.html';
const DESPEJO = process.argv.includes('--despejo');

// "1.234,56" ou "212,38 / 132,47" → número (parte escolhida)
function numero(v, parte) {
  if (typeof v === 'number') return v;
  if (v == null) return NaN;
  const pedacos = String(v).split(' / ');
  const s = (pedacos[parte || 0] || '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.').replace('−', '-');
  const m = s.match(/-?\d+(\.\d+)?(e-?\d+)?/i);
  return m ? parseFloat(m[0]) : NaN;
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { localStorage.clear(); localStorage.setItem('simulafacil.noWelcome', '1'); localStorage.setItem('simulafacil.viewMode', 'desktop'); });
  const p = await ctx.newPage();
  const errosJs = [];
  p.on('pageerror', e => errosJs.push(String(e)));
  await p.goto(URL); await p.waitForFunction(() => window.SF && SF.app && SF.examples, null, { timeout: 30000 });
  const versao = await p.evaluate(() => (document.documentElement.innerHTML.match(/VERSÃO (\d+\.\d+\.\d+)/) || ['', ''])[1]);
  const saida = { versao, data: new Date().toISOString().slice(0, 10), casos: {} };
  for (const c of CASOS) {
    const r = await p.evaluate(async c => {
      const fs = c.exemplo ? (SF.examples.find(e => e.key === c.exemplo) || {}).fs : c.fs;
      if (!fs) return { erro: 'exemplo não encontrado: ' + c.exemplo };
      SF.app.load(JSON.parse(JSON.stringify(fs))); await new Promise(r => setTimeout(r, 50));
      SF.app.run();
      let res = null;
      for (let i = 0; i < 300 && !(res = SF.app.getResults()); i++) await new Promise(r => setTimeout(r, 100));
      if (!res) return { erro: 'a simulação não terminou' };
      const tab = id => { const bl = res.blocks[id]; return bl && (bl.table || bl.rows || bl.res) || []; };
      const st = SF.app.getState(), out = { ok: res.ok, conv: res.converged, avisos: (res.warnings || res.msgs || []).slice(0, 8).map(String), blocos: {}, correntes: {} };
      st.blocks.forEach(bl => { out.blocos[bl.id] = tab(bl.id).map(l => [l.k, l.v, l.u]); if (res.blocks[bl.id] && res.blocks[bl.id].error) out.blocos[bl.id].erro = res.blocks[bl.id].error; });
      st.streams.forEach(s => { const q = res.streams[s.id]; if (q) out.correntes[s.id] = { T: q.T, P: q.P, F: q.F, beta: q.beta, z: q.z }; });
      out.comps = st.components;
      return out;
    }, c);
    const val = {};
    if (!r.erro) for (const m of c.medidas) {
      const s = m.sim; let v = NaN, fonte = '';
      if (s.bloco) {
        const re = new RegExp(s.rotulo), l = (r.blocos[s.bloco] || []).find(l => re.test(String(l[0])));
        if (l) { v = numero(l[1], s.parte); fonte = l[0] + ' = ' + l[1] + (l[2] ? ' ' + l[2] : ''); }
      } else if (s.corrente) {
        const q = r.correntes[s.corrente];
        if (q) {
          const i = r.comps.indexOf(s.comp), j = r.comps.indexOf(s.comp2);
          if (s.campo === 'T') v = q.T - 273.15;
          else if (s.campo === 'beta') v = q.beta;
          else if (s.campo === 'frac') v = q.z[i];
          else if (s.campo === 'razao') v = q.z[i] / q.z[j];
          fonte = 'corrente ' + s.corrente;
        }
      }
      val[m.id] = { v, fonte };
    }
    // medidas calculadas a partir das outras
    if (!r.erro) for (const m of c.medidas) if (m.sim.expr) {
      const nomes = Object.keys(val), f = new Function(...nomes, 'return ' + m.sim.expr);
      val[m.id] = { v: f(...nomes.map(n => val[n].v)), fonte: m.sim.expr };
    }
    saida.casos[c.id] = { ok: r.ok, conv: r.conv, erro: r.erro || '', avisos: r.avisos || [], valores: val };
    if (DESPEJO) saida.casos[c.id].despejo = { blocos: r.blocos, correntes: r.correntes };
    const falta = c.medidas.filter(m => !isFinite(val[m.id] && val[m.id].v)).map(m => m.id);
    console.log(c.id, r.erro || (r.ok ? 'ok' : 'falhou'), r.conv === false ? '(não convergiu)' : '', falta.length ? 'SEM VALOR: ' + falta.join(',') : '');
  }
  saida.errosJs = errosJs;
  const dir = path.join(__dirname, 'saida'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'simulador.json'), JSON.stringify(saida, null, 1));
  if (errosJs.length) console.log('ERROS DE JAVASCRIPT:', errosJs);
  await b.close();
})();
