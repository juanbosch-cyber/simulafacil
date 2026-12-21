/* Roda os cenários dos roteiros (roteiros.js) no simulador, num navegador sem tela (Playwright), e grava
   tools/professor/saida/valores.json com os valores do gabarito. Uso: bash tools/professor/gerar.sh */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROT = require('./roteiros.js');
const URL = process.env.SF_URL || 'http://localhost:8765/simulafacil/simulador.html';

// "1.234,56" ou "212,38 / 132,47" → número (parte escolhida)
function numero(v, parte) {
  if (typeof v === 'number') return v;
  if (v == null) return NaN;
  const s = (String(v).split(' / ')[parte || 0] || '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.').replace('−', '-');
  const m = s.match(/-?\d+(\.\d+)?(e-?\d+)?/i);
  return m ? parseFloat(m[0]) : NaN;
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { localStorage.clear(); localStorage.setItem('simulafacil.noWelcome', '1'); localStorage.setItem('simulafacil.viewMode', 'desktop'); });
  const p = await ctx.newPage(), errosJs = [];
  p.on('pageerror', e => errosJs.push(String(e)));
  await p.goto(URL); await p.waitForFunction(() => window.SF && SF.app && SF.examples, null, { timeout: 30000 });
  const versao = await p.evaluate(() => (document.documentElement.innerHTML.match(/VERSÃO (\d+\.\d+\.\d+)/) || ['', ''])[1]);
  const saida = { versao, data: new Date().toISOString().slice(0, 10), roteiros: {} }; let falhas = 0;
  for (const r of ROT) {
    const res = {};
    for (const [cid, cen] of Object.entries(r.cenarios)) {
      res[cid] = await p.evaluate(async cen => {
        let fs = cen.base ? (SF.examples.find(e => e.key === cen.base) || {}).fs : cen.fs;
        if (!fs) return { erro: 'exemplo não encontrado: ' + cen.base };
        fs = JSON.parse(JSON.stringify(fs));
        for (const [bid, mods] of Object.entries(cen.mods || {})) { const bl = fs.blocks.find(x => x.id === bid); if (!bl) return { erro: 'bloco não encontrado: ' + bid }; bl.params = Object.assign(bl.params || {}, mods); }
        SF.app.load(fs); await new Promise(r => setTimeout(r, 50)); SF.app.run();
        let out = null; for (let i = 0; i < 300 && !(out = SF.app.getResults()); i++) await new Promise(r => setTimeout(r, 100));
        if (!out) return { erro: 'a simulação não terminou' };
        const st = SF.app.getState(), o = { ok: out.ok, blocos: {}, correntes: {}, comps: st.components };
        st.blocks.forEach(bl => { const t = out.blocks[bl.id]; o.blocos[bl.id] = (t && (t.table || t.rows || t.res) || []).map(l => [l.k, l.v]); });
        st.streams.forEach(s => { const q = out.streams[s.id]; if (q) o.correntes[s.id] = { T: q.T, z: q.z }; });
        return o;
      }, cen);
    }
    const val = {};
    for (const l of r.leituras) {
      let v = NaN;
      if (l.expr) { const nomes = Object.keys(val); v = new Function('Math', ...nomes, 'return ' + l.expr)(Math, ...nomes.map(n => val[n])); }
      else {
        const c = res[l.cen];
        if (c && !c.erro) {
          if (l.bloco) { const re = new RegExp(l.rotulo), li = (c.blocos[l.bloco] || []).find(x => re.test(String(x[0]))); if (li) v = numero(li[1], l.parte); }
          else if (l.corrente) {
            const q = c.correntes[l.corrente], i = c.comps.indexOf(l.comp);
            if (q) v = l.campo === 'T' ? q.T - 273.15 : l.campo === 'frac' ? q.z[i] : q.z[i] / l.comps.reduce((s, k) => s + q.z[c.comps.indexOf(k)], 0);
          }
        }
      }
      val[l.id] = v;
    }
    const erros = Object.entries(res).filter(([, c]) => c.erro || !c.ok).map(([k, c]) => k + ': ' + (c.erro || 'não convergiu'));
    const falta = r.leituras.filter(l => !isFinite(val[l.id])).map(l => l.id);
    falhas += erros.length + falta.length;
    saida.roteiros[r.id] = val;
    console.log(r.id, erros.length || falta.length ? 'PROBLEMA ' + erros.concat(falta.length ? ['sem valor: ' + falta.join(',')] : []).join('; ') : 'ok');
  }
  saida.errosJs = errosJs;
  const dir = path.join(__dirname, 'saida'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'valores.json'), JSON.stringify(saida, null, 1));
  if (errosJs.length) console.log('ERROS DE JAVASCRIPT:', errosJs);
  await b.close();
  if (falhas || errosJs.length) process.exit(1);
})();
