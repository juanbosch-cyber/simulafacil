#!/usr/bin/env node
/* Extrai os textos exibidos de index.html e simulador.html para locales/pt-BR.json e prepara os outros
   três catálogos (es-ES, zh-CN, en-US) com as mesmas chaves. Traduções já feitas são mantidas; chave nova
   entra vazia ("") e fica coberta pelo fallback em português até ser traduzida.

   De onde vêm os textos
   - HTML estático: o mesmo cálculo do tradutor do navegador (bloco js/i18n.js), rodado no jsdom.
   - JavaScript: cadeias e concatenações ('Fração para saída ' + n → "Fração para saída {{v0}}") dos módulos
     da lista MODULOS. Trechos com HTML são analisados como HTML, igual ao navegador.
   - Chaves estáveis por função: equip.<tipo>.nome, equip.<tipo>.param.<k>.rotulo, componente.<id>.nome,
     exemplo.<id>.titulo, simulador.<id do elemento>.<atributo|texto>, <módulo>.<função>.<resumo do texto>.
     O mesmo texto em dois lugares tem uma só chave (a de maior prioridade), porque a tradução é a mesma.

   Saídas: locales/*.json e tools/i18n/inventario.json (origem de cada chave, para a auditoria).
   Uso: node tools/i18n/extrair.js */
'use strict';
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');
const { JSDOM } = require('jsdom');
const RAIZ = path.resolve(__dirname, '..', '..');
const LOC = path.join(RAIZ, 'locales');
const IDIOMAS = ['pt-BR', 'es-ES', 'zh-CN', 'en-US'];

/* módulos traduzidos nesta etapa; os de fora ficam em português e estão listados em docs/i18n.md */
const MODULOS = {
  'site-config.js': 'config', 'visitas.js': 'visitas', 'credits.js': 'creditos', 'numeric.js': 'numerico', 'transport.js': 'transporte',
  'gibbs.js': 'gibbs', 'ternary.js': 'ternario', 'pcsaft.js': 'pcsaft', 'softsaft.js': 'softsaft', 'thermo.js': 'termo', 'ilsaft.js': 'ilsaft',
  'refrig.js': 'refrig', 'dbx.js': 'banco', 'units.js': 'unid', 'flowsheet.js': 'fluxo', 'icons.js': 'icones', 'pfd.js': 'pfd',
  'charts.js': 'graficos', 'examples.js': 'exemplos', 'gemini.js': 'gemini', 'agent.js': 'agente', 'tutoriais.js': 'tutoriais',
  'chocolate.js': 'chocolate', 'agua.js': 'agua', 'cortes.js': 'cortes', 'app.js': 'app', 'pagina.js': 'inicio', 'inline': 'pagina'
};
const FORA = ['theory.js', 'models.js', 'matlab.js', 'python.js', 'chemsep.js', 'i18n.js', 'i18next.min.js'];
/* textos que não se traduzem: marcas, siglas e nomes próprios (ficam iguais em todos os idiomas) */
const MARCAS = new Set(['SIMULA FÁCIL IA', 'SIMULA FÁCIL', 'UFSJ', 'PPGEQ-DEQUI-CAP-UFSJ & CLAUDE', 'Claude', 'Gemini', 'MATLAB', 'Octave', 'MATLAB/Octave', 'Python',
  'NumPy', 'SciPy', 'Matplotlib', 'Plotly', 'ChemSep', 'GitHub', 'YouTube', 'Google', 'NRTL', 'UNIQUAC', 'UNIFAC', 'Wilson', 'PC-SAFT', 'soft-SAFT', 'Peng-Robinson', 'SRK',
  'Juan Canellas Bosch Neto', 'Prof. Juan Canellas Bosch Neto', 'CSTR', 'PFR', 'PNG', 'SVG', 'CSV', 'JSON', 'PDF', 'HTML', 'Wegstein']);

const html = { simulador: fs.readFileSync(path.join(RAIZ, 'simulador.html'), 'utf8'), inicio: fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8') };
const fonteI18n = fs.readFileSync(path.join(__dirname, 'fonte', 'i18n.js'), 'utf8');

/* ---------------------------------------------------------------- registro dos textos */
const ocorr = new Map();   // texto → { cands: [{ chave, prio, origem, tipo }] }
function fold(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function resumo(s) {
  const p = fold(s).replace(/\{\{v\d+\}\}|<\/?\d+\/?>/g, ' ').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).slice(0, 5);
  let r = p.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('').slice(0, 36);
  if (!r) r = 'texto';
  if (/^\d/.test(r)) r = 't' + r;
  return r;
}
function seg(s) { s = fold(s).replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, ''); if (!s) s = 'x'; if (/^\d/.test(s)) s = 'n' + s; return s; }
function temLetras(s) { return /[A-Za-zÀ-ÿ]{2}/.test(String(s).replace(/\{\{v\d+\}\}|<\/?\d+\/?>/g, '')); }
function pareceCodigo(s) {
  const t = s.trim();
  if (/^[a-z_$][\w$-]*$/.test(t)) return true;                        // identificador ou id
  if (/^[#.][\w-]/.test(t) || /^\[[\w-]+/.test(t)) return true;          // seletor CSS
  if (/^(?:repeating-)?(?:linear|radial|conic)-gradient\(|^(?:rgba?|hsla?)\(/i.test(t)) return true;   // valor de cor CSS
  if (/^(https?:|mailto:|data:|\.\/|\/)/.test(t) || /\.(html|js|json|png|jpg|svg|mp4|pdf|zip|m|py|csv|txt)$/i.test(t)) return true;
  // CSS: só declarações "propriedade: valor" (propriedade sem espaço) separadas por ";" — descrições com ":" e ";" são texto
  if (/[:;{}]/.test(t) && !/[À-ÿ]|\.\s/.test(t) && t.replace(/[{}]/g, ';').split(';').map(x => x.trim()).filter(Boolean).every(x => /^-?[a-z][\w-]*\s*:\s*\S/i.test(x) && !/^[^:]*\s[^:]*:/.test(x))) return true;
  if (/^[\w-]+(\s+[\w-]+)*$/.test(t) && /[-_]/.test(t) && !/\s/.test(t)) return true;
  return false;
}
function registra(texto, chave, prio, origem, tipo) {
  texto = String(texto).replace(/[\s ]+/g, ' ').trim();
  if (!texto || !temLetras(texto) || MARCAS.has(texto)) return;
  if (texto.length > 2000) return;
  if (!ocorr.has(texto)) ocorr.set(texto, { cands: [] });
  ocorr.get(texto).cands.push({ chave, prio, origem, tipo });
}

/* ---------------------------------------------------------------- HTML (estático e fragmentos do JS) */
const PH = n => '' + n + '';
function criaJanela(markup) {
  const dom = new JSDOM(markup, { url: 'https://juanbosch-cyber.github.io/simulafacil/', runScripts: 'outside-only', pretendToBeVisual: false });
  const w = dom.window;
  w.fetch = () => Promise.reject(new Error('sem rede no extrator'));
  w.eval(fonteI18n);
  return w;
}
const janelaFrag = criaJanela('<!DOCTYPE html><html><head></head><body></body></html>');
const API = janelaFrag.sfI18n;
function renumera(p) {             // marcadores → {{v0}}, {{v1}}… na ordem em que aparecem
  let i = 0; const mapa = {};
  return p.replace(/(\d+)/g, (m, n) => '{{v' + (n in mapa ? mapa[n] : (mapa[n] = i++)) + '}}');
}
function soMarcadores(p) { return !temLetras(p.replace(/\d+/g, '')); }
function coleta(el, w, cb) {
  const api = w.sfI18n;
  if (el.nodeType !== 1 || api._pulado(el)) return;
  for (const a of api._ATRS) if (el.hasAttribute(a)) cb(el.getAttribute(a), 'atributo', el, a);
  const nome = el.nodeName.toUpperCase();
  if (nome === 'META') { const n = el.getAttribute('name') || el.getAttribute('property') || ''; if (/^(description|og:title|og:description|og:image:alt)$/.test(n)) cb(el.getAttribute('content'), 'meta', el, 'content'); }
  if (api._soEmLinha(el) && el.firstChild) {
    const pd = api._padraoDe(el, true);
    if (pd.temTag && temLetras(pd.p.replace(/<\/?\d+\/?>/g, ''))) {
      cb(pd.p, 'frase', el);
      pd.els.forEach(x => { if (x.nodeType === 1) { for (const a of api._ATRS) if (x.hasAttribute(a)) cb(x.getAttribute(a), 'atributo', x, a); if (api._ATOMO.test(x.nodeName.toUpperCase()) || !/[A-Za-zÀ-ÿ]/.test(x.textContent)) coleta(x, w, cb); } });
      return;
    }
  }
  for (let c = el.firstChild; c; c = c.nextSibling) {
    if (c.nodeType === 3) { if (!api._pulado(el)) cb(c.data, 'texto', el); }
    else coleta(c, w, cb);
  }
}
function idProximo(el) { for (let p = el; p && p.nodeType === 1; p = p.parentNode) if (p.id) return p.id; return null; }

function extraiHTMLEstatico(pagina) {
  let markup = html[pagina].replace(/<script\b[\s\S]*?<\/script>/gi, m => (/application\/ld\+json/.test(m) ? '' : '<script></script>'));
  const w = criaJanela(markup), d = w.document;
  const titulo = d.querySelector('title'); if (titulo) registra(titulo.textContent, pagina + '.pagina.titulo', 9, pagina + '.html <title>', 'título');
  d.querySelectorAll('meta').forEach(m => coleta(m, w, (t) => registra(t, pagina + '.pagina.' + seg(m.getAttribute('name') || m.getAttribute('property')), 9, pagina + '.html <meta>', 'meta')));
  const usados = {};
  coleta(d.body, w, (t, tipo, el, atr) => {
    const id = idProximo(el), base = pagina + '.' + seg(id || 'geral');
    let chave;
    if (atr) chave = base + '.' + seg(atr === 'aria-label' ? 'ariaLabel' : atr);
    else if (el.id && tipo !== 'texto') chave = base + '.texto';
    else chave = base + '.' + resumo(t);
    if (usados[chave] && usados[chave] !== norm(t)) { let i = 2; while (usados[chave + i] && usados[chave + i] !== norm(t)) i++; chave += i; }
    usados[chave] = norm(t);
    registra(t, chave, 8, pagina + '.html #' + (id || '—'), tipo);
  });
}
function norm(s) { return String(s).replace(/[\s ]+/g, ' ').trim(); }

/* ---------------------------------------------------------------- JavaScript */
function blocos(pagina) {
  const re = /<script>(\/\* js\/([\w.-]+)[^\n]*)?([\s\S]*?)<\/script>/g, out = []; let m;
  const h = html[pagina];
  while ((m = re.exec(h))) {
    const nome = m[2] || 'inline';
    const ini = h.slice(0, m.index).split('\n').length;
    out.push({ nome, codigo: (m[1] || '') + m[3], linha: ini });
  }
  return out;
}
const IGNORA_CHAMADAS = /^(querySelector|querySelectorAll|getElementById|getElementsByClassName|addEventListener|removeEventListener|setAttribute|getAttribute|hasAttribute|removeAttribute|toggleAttribute|closest|matches|createElement|createElementNS|getPropertyValue|setProperty|add|remove|toggle|contains|log|warn|error|debug|info|getItem|setItem|removeItem|dispatchEvent|postMessage|fetch|require|indexOf|startsWith|endsWith|split|includes|test|exec|replace|match|use|toImage|downloadImage|setTimeout|open|has|get|set|delete|attr|lastIndexOf|search|scrollIntoView|focus)$/;
function contexto(anc, modulo, bloco) {
  // procura, de dentro para fora: tipo de equipamento (TYPES/IMPL), parâmetro (objeto com k:), função nomeada
  let tipo = null, param = null, func = null, decl = null, prop = null, compId = null, exKey = null, propDireta = null;
  { const p = anc[anc.length - 2]; if (p && p.type === 'Property' && !p.computed && p.value === anc[anc.length - 1]) propDireta = p.key.name || p.key.value; }
  for (let i = anc.length - 1; i >= 0; i--) {
    const n = anc[i], pai = anc[i - 1];
    if (!prop && n.type === 'Property' && !n.computed) prop = n.key.name || n.key.value;
    if (n.type === 'ObjectExpression') {
      const pk = n.properties.find(p => p.type === 'Property' && (p.key.name === 'k') && p.value.type === 'Literal');
      if (pk && param == null) param = pk.value.value;
      const pid = n.properties.find(p => p.type === 'Property' && (p.key.name === 'id') && p.value.type === 'Literal');
      if (pid && compId == null) compId = pid.value.value;
      const pkey = n.properties.find(p => p.type === 'Property' && (p.key.name === 'key') && p.value.type === 'Literal');
      if (pkey && exKey == null) exKey = pkey.value.value;
    }
    if (n.type === 'Property' && pai && pai.type === 'ObjectExpression' && anc[i - 2] && anc[i - 2].type === 'VariableDeclarator' && anc[i - 2].id.name === 'TYPES' && tipo == null) tipo = n.key.name || n.key.value;
    if (!func) {
      if ((n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression') && n.id) func = n.id.name;
      else if ((n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression') && pai) {
        if (pai.type === 'VariableDeclarator' && pai.id.name) func = pai.id.name;
        else if (pai.type === 'Property' && !pai.computed) func = pai.key.name || pai.key.value;
        else if (pai.type === 'AssignmentExpression' && pai.left.type === 'MemberExpression') func = pai.left.property.name || pai.left.property.value;
      }
    }
    if (!decl && n.type === 'VariableDeclarator' && n.id && n.id.name) decl = n.id.name;
  }
  return { tipo, param, func, decl, prop, compId, exKey, propDireta };
}
function chaveJS(ctx, modulo, texto) {
  const r = resumo(texto);
  if (ctx.tipo) {
    if (ctx.param != null && ctx.prop === 'label') return { chave: 'equip.' + seg(ctx.tipo) + '.param.' + seg(ctx.param) + '.rotulo', prio: 10 };
    if (ctx.param != null && ctx.prop === 'u') return { chave: 'equip.' + seg(ctx.tipo) + '.param.' + seg(ctx.param) + '.unidade', prio: 10 };
    if (ctx.param == null && ctx.prop === 'label') return { chave: 'equip.' + seg(ctx.tipo) + '.nome', prio: 10 };
    if (ctx.prop === 'cat') return { chave: 'categoria.' + r, prio: 10 };
    if (ctx.prop === 'options' || ctx.prop == null) return { chave: 'opcao.' + r, prio: 7 };
  }
  if (ctx.decl === 'COMPONENTS' && ctx.compId && ctx.prop === 'name') return { chave: 'componente.' + seg(ctx.compId) + '.nome', prio: 10 };
  if (ctx.decl === 'EX' && ctx.exKey && ctx.prop === 'title') return { chave: 'exemplo.' + seg(ctx.exKey) + '.titulo', prio: 10, partes: true };
  if (ctx.decl === 'EX' && ctx.exKey && ctx.prop === 'name') return { chave: 'exemplo.' + seg(ctx.exKey) + '.item.' + r, prio: 6 };
  if (ctx.decl === 'MODELS') return { chave: 'termo.modelo.' + r, prio: 9 };
  if (ctx.prop === 'options' || ctx.decl === 'P_T' || ctx.decl === 'P_P') return { chave: 'opcao.' + r, prio: 7 };
  return { chave: modulo + '.' + seg(ctx.func || ctx.decl || 'geral') + '.' + r, prio: 5 };
}
function extraiJS(pagina) {
  for (const b of blocos(pagina)) {
    if (FORA.includes(b.nome)) continue;
    const modulo = MODULOS[b.nome]; if (!modulo) { console.warn('módulo sem nome (fora da extração):', b.nome); continue; }
    let ast; try { ast = acorn.parse(b.codigo, { ecmaVersion: 2022, locations: true }); } catch (e) { console.warn('não analisou', b.nome, e.message); continue; }
    const partes = new Set();
    const pega = (node, anc) => {
      // monta o modelo com marcadores
      let n = 0; const ops = [];
      const achata = x => {
        if (x.type === 'BinaryExpression' && x.operator === '+') { achata(x.left); achata(x.right); }
        else ops.push(x);
      };
      achata(node);
      let s = '', temTexto = false;
      for (const o of ops) {
        if (o.type === 'Literal' && typeof o.value === 'string') { s += o.value; partes.add(o); if (/[A-Za-zÀ-ÿ]{2}/.test(o.value)) temTexto = true; }
        else if (o.type === 'TemplateLiteral') { o.quasis.forEach((q, i) => { s += q.value.cooked; partes.add(q); if (/[A-Za-zÀ-ÿ]{2}/.test(q.value.cooked)) temTexto = true; if (i < o.expressions.length) s += PH(n++); }); }
        else if (o.type === 'Literal') s += String(o.value);
        else s += PH(n++);
      }
      if (!temTexto) return;
      const linha = b.linha + node.loc.start.line - 1;
      const ctx = contexto(anc, modulo, b.nome);
      if (ctx.propDireta && /^(tags|formula|id|key|theme|icon|className|color|kind|symbol|dash|fill|stroke|mode)$/.test(ctx.propDireta)) return;
      if (ctx.propDireta === 'k' && node.type === 'Literal' && /^[A-Za-z][A-Za-z0-9_]*$/.test(node.value)) return;   // chave de parâmetro (Ab, ACmax); rótulos de resultado também usam k, mas com texto   // palavras-chave de busca, fórmulas e códigos: não são exibidos como texto
      // chamadas que usam a cadeia como código (seletor, evento, atributo…)
      const pai = anc[anc.length - 2];
      if (pai && pai.type === 'CallExpression' && pai.arguments[0] === node) {
        const cal = pai.callee, nomeF = cal.type === 'MemberExpression' ? (cal.property.name || cal.property.value) : cal.name;
        if (nomeF && IGNORA_CHAMADAS.test(nomeF)) return;
      }
      if (pai && pai.type === 'Property' && pai.key === node) return;
      if (pai && pai.type === 'MemberExpression' && pai.property === node) return;
      if (pai && pai.type === 'NewExpression' && /RegExp/.test(pai.callee.name || '')) return;
      const origem = pagina + '.html:' + linha + ' (' + b.nome + ')';
      const add = (t, tipo, el, atr) => {
        if (soMarcadores(t)) return;
        // trecho de atributo solto ('aria-label="…"'): o texto é o valor; outros atributos são código
        const at = /^\s*([\w-]+)="([^"]*)"\s*$/.exec(t);
        if (at) { if (/^(aria-label|title|placeholder|alt)$/.test(at[1])) t = at[2]; else return; }
        if (/^\s*([\w-]+="[^"]*"\s*)+$/.test(t)) return;
        const tt = renumera(t);
        const semVar = tt.replace(/\{\{v\d+\}\}/g, 'x').trim();
        if (pareceCodigo(semVar) || pareceCodigo(tt)) return;
        if (/^[A-Z0-9]{1,5}$/.test(semVar) || /^[A-Z][a-z]+[A-Z]\w*$/.test(semVar) || /^[a-z][\w-]*(\.[\w-]+)+$/.test(semVar)) return;
        if (/^[#.\[]/.test(semVar) || /\.(png|svg|json|zip|txt|py|m|csv|html|jpg|mp4|pdf)$/i.test(semVar) || /^(class|data-|aria-|style|min|max|id)=/.test(semVar)) return;
        if (/^(translate|rotate|scale|rgba?|url|var|calc)\(/.test(semVar) || /^[\w-]+\/[\w.+-]+$/.test(semVar) && !/\s/.test(semVar) && /^(application|image|text|video|audio)\//.test(semVar)) return;
        if (/^[a-z]+(-[a-z]+)*( [a-z]+(-[a-z]+)*)*$/.test(semVar) && /-/.test(semVar) && !/[à-ÿ]/.test(semVar)) return;   // listas de chaves ("cstr pfr pid-cstr …") e classes CSS
        const k = chaveJS(ctx, modulo, tt);
        // título de exemplo "Nome — descrição": a lista mostra as duas partes separadas; o título inteiro é traduzido por partes
        if (k.partes && tt.indexOf(' — ') > 0) {
          const i = tt.indexOf(' — ');
          registra(tt.slice(0, i), k.chave.replace(/\.titulo$/, '.nome'), k.prio, origem, tipo);
          registra(tt.slice(i + 3), k.chave.replace(/\.titulo$/, '.descricao'), k.prio, origem, tipo);
          return;
        }
        registra(tt, k.chave, k.prio, origem, tipo);
      };
      if (/<\/?[a-z][a-z0-9]*[\s>\/]/i.test(s) && !/^\s*<\?xml/.test(s)) {
        const tpl = janelaFrag.document.createElement('template');
        try { tpl.innerHTML = s; } catch (e) { return; }
        const div = janelaFrag.document.createElement('div'); div.appendChild(tpl.content.cloneNode(true));
        coleta(div, janelaFrag, (t, tipo, el, atr) => add(t, tipo, el, atr));
      } else add(s, 'js');
    };
    walk.fullAncestor(ast, (node, st, anc) => {
      if (partes.has(node)) return;
      if (node.type === 'BinaryExpression' && node.operator === '+') {
        const pai = anc[anc.length - 2];
        if (pai && pai.type === 'BinaryExpression' && pai.operator === '+') return;   // só a raiz da concatenação
        pega(node, anc);
      } else if (node.type === 'TemplateLiteral') {
        const pai = anc[anc.length - 2];
        if (pai && (pai.type === 'TaggedTemplateExpression' || (pai.type === 'BinaryExpression' && pai.operator === '+'))) return;
        pega(node, anc);
      } else if (node.type === 'Literal' && typeof node.value === 'string') {
        const pai = anc[anc.length - 2];
        if (pai && pai.type === 'BinaryExpression' && pai.operator === '+') return;
        if (pai && (pai.type === 'ImportDeclaration' || pai.type === 'ExportNamedDeclaration')) return;
        pega(node, anc);
      }
    });
  }
}

/* ---------------------------------------------------------------- monta os catálogos */
extraiHTMLEstatico('simulador'); extraiHTMLEstatico('inicio');
extraiJS('simulador'); extraiJS('inicio');

// chaves explícitas usadas pelo código (t('…')) e pelos botões de idioma
const EXPLICITAS = {
  'idioma.grupo': 'Idioma',
  'idioma.trocado': 'Idioma: {{v0}}',
  'simulador.exemplos.contagem_one': '{{count}} exemplo',
  'simulador.exemplos.contagem_other': '{{count}} exemplos',
  'simulador.componentes.contagem_one': '{{count}} componente',
  'simulador.componentes.contagem_other': '{{count}} componentes',
  'unid.tempo.dias': 'dias',
  'unid.tempo.semanas': 'semanas',
  'visitas.contagem_one': '{{count}} visita ao SIMULA FÁCIL IA',
  'visitas.contagem_other': '{{count}} visitas ao SIMULA FÁCIL IA'
};
const final = {}, inventario = {}, usadas = new Map();
for (const [k, v] of Object.entries(EXPLICITAS)) { final[k] = v; inventario[k] = { origem: 'tools/i18n/extrair.js (chave explícita)', tipo: 'explícita' }; usadas.set(k, v); }
const textos = Array.from(ocorr.keys()).sort((a, b) => a.localeCompare(b));
for (const t of textos) {
  const c = ocorr.get(t).cands.slice().sort((a, b) => b.prio - a.prio)[0];
  let chave = c.chave;
  // evita conflito: mesma chave para textos diferentes, ou chave que seria "pai" de outra
  const livre = k => !usadas.has(k) && !Array.from(usadas.keys()).some(u => u.startsWith(k + '.') || k.startsWith(u + '.'));
  if (!livre(chave)) { let i = 2; while (!livre(chave + i)) i++; chave += i; }
  usadas.set(chave, t);
  final[chave] = t;
  inventario[chave] = { origem: c.origem, tipo: c.tipo, ocorrencias: ocorr.get(t).cands.length, outras: ocorr.get(t).cands.slice(0, 6).map(x => x.origem).filter((x, i, a) => a.indexOf(x) === i) };
}
function aninha(plano) {
  const o = {};
  Object.keys(plano).sort().forEach(k => { const p = k.split('.'); let cur = o; p.slice(0, -1).forEach(s => { cur = cur[s] = cur[s] || {}; }); cur[p[p.length - 1]] = plano[k]; });
  return o;
}
function achata(o, pre, out) { out = out || {}; for (const k of Object.keys(o)) { const c = pre ? pre + '.' + k : k; if (o[k] && typeof o[k] === 'object') achata(o[k], c, out); else out[c] = o[k]; } return out; }
// --conferir: só compara o código com o catálogo pt-BR (usado por auditar.js), sem gravar nada
if (process.argv.includes('--conferir')) {
  const atual = fs.existsSync(path.join(LOC, 'pt-BR.json')) ? achata(JSON.parse(fs.readFileSync(path.join(LOC, 'pt-BR.json'), 'utf8'))) : {};
  const noCat = new Set(Object.values(atual)), noCod = new Set(Object.values(final));
  const novos = Object.keys(final).filter(k => !noCat.has(final[k])).map(k => ({ chave: k, texto: final[k], origem: (inventario[k] || {}).origem }));
  const semUso = Object.keys(atual).filter(k => !noCod.has(atual[k]));
  console.log(JSON.stringify({ textosNoCodigo: Object.keys(final).length, foraDoCatalogo: novos, chavesSemUso: semUso }));
  process.exit(0);
}
if (!fs.existsSync(LOC)) fs.mkdirSync(LOC);
// as traduções antigas seguem o texto em português (se a chave mudou de nome, a tradução vem junto)
const ptAntigo = fs.existsSync(path.join(LOC, 'pt-BR.json')) ? achata(JSON.parse(fs.readFileSync(path.join(LOC, 'pt-BR.json'), 'utf8'))) : {};
for (const lg of IDIOMAS) {
  const arq = path.join(LOC, lg + '.json');
  let out;
  if (lg === 'pt-BR') out = final;
  else {
    const antigo = fs.existsSync(arq) ? achata(JSON.parse(fs.readFileSync(arq, 'utf8'))) : {};
    const porTexto = new Map(); Object.keys(antigo).forEach(k => { if (ptAntigo[k] != null && antigo[k]) porTexto.set(ptAntigo[k], antigo[k]); });
    out = {};
    for (const k of Object.keys(final)) {
      if (/_(one|other)$/.test(k) && lg === 'zh-CN' && /_one$/.test(k)) continue;            // chinês: só a forma "other"
      out[k] = antigo[k] && ptAntigo[k] === final[k] ? antigo[k] : (porTexto.get(final[k]) || '');   // texto em português mudou: tradução antiga fica de fora
    }
  }
  fs.writeFileSync(arq, JSON.stringify(aninha(out), null, 1) + '\n');
}
fs.writeFileSync(path.join(__dirname, 'inventario.json'), JSON.stringify(inventario, null, 1) + '\n');
const porGrupo = {}; Object.keys(final).forEach(k => { const g = k.split('.')[0]; porGrupo[g] = (porGrupo[g] || 0) + 1; });
console.log('textos únicos:', Object.keys(final).length, 'caracteres:', Object.values(final).join('').length);
console.log(porGrupo);
