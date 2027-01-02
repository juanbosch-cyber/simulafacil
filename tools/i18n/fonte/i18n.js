/* js/i18n.js — idiomas do SIMULA FÁCIL IA: português do Brasil (base), espanhol da Espanha,
   chinês simplificado (mandarim padrão da China continental) e inglês dos Estados Unidos.
   Fonte: tools/i18n/fonte/i18n.js. Para mudar, edite a fonte e rode `node tools/i18n/embutir.js`,
   que copia este bloco para index.html e simulador.html (as duas páginas ficam com o mesmo código).

   Como funciona
   - Os textos ficam em locales/<idioma>.json (exatamente quatro catálogos). O i18next (embutido logo acima)
     carrega o catálogo escolhido e usa o pt-BR como reserva (fallback).
   - O HTML das páginas e o JavaScript continuam escritos em português. Esta camada procura cada texto exibido
     (nós de texto, frases com <b>/<a>, atributos title/aria-label/placeholder/alt, opções de listas, título da
     página, alert/confirm e gráficos do Plotly) no catálogo pt-BR, acha a chave e mostra o valor no idioma
     escolhido. Frases montadas com valores (ex.: "Fração para saída 2") são achadas por modelos com {{v0}}.
   - O texto original em português de cada nó fica guardado: trocar de idioma de novo, ou voltar ao português,
     refaz a tradução a partir do original. Os valores dos campos (input, select, textarea) não são tocados;
     numa <option> sem value, o texto original vira o value antes da tradução, para o programa ler o mesmo valor.
   - A escolha fica em localStorage ('sf-idioma') e vale para todas as páginas; ?lang=en-US na URL também escolhe.
   - Diagnóstico: sfI18n.relatorio() lista as chaves cobertas pelo fallback e os textos exibidos sem tradução. */
(function (root) {
  'use strict';
  var IDIOMAS = [
    { cod: 'pt-BR', nome: 'Português (Brasil)', curto: 'PT', pais: 'Brasil', band: 'br', intl: 'pt-BR' },
    { cod: 'es-ES', nome: 'Español', curto: 'ES', pais: 'España', band: 'es', intl: 'es-ES' },
    { cod: 'zh-CN', nome: '简体中文', curto: '中文', pais: '中国', band: 'cn', intl: 'zh-CN' },
    { cod: 'en-US', nome: 'English (US)', curto: 'EN', pais: 'United States', band: 'us', intl: 'en-US' }
  ];
  var BASE = 'pt-BR', CHAVE = 'sf-idioma', VERSAO_CAT = '5.87.0';
  var doc = document, html = doc.documentElement;
  var ATRS = ['title', 'aria-label', 'placeholder', 'alt', 'aria-description', 'aria-roledescription', 'label'];
  var INLINE = /^(A|ABBR|B|BDI|BDO|CITE|DFN|EM|I|MARK|Q|S|SMALL|SPAN|STRONG|SUB|SUP|U|VAR|TIME|TSPAN|LABEL|CODE)$/;
  var ATOMO = /^(BR|WBR|IMG|SVG|INPUT|SELECT|TEXTAREA|BUTTON|CANVAS|VIDEO|AUDIO|IFRAME|OBJECT|PICTURE|METER|PROGRESS|KBD|USE|PATH|CIRCLE|RECT)$/;
  var PULA = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|PRE|TEMPLATE|IFRAME|OBJECT|HEAD)$/;

  function achaIdioma(c) {
    if (!c) return null;
    c = String(c).toLowerCase();
    for (var i = 0; i < IDIOMAS.length; i++) if (IDIOMAS[i].cod.toLowerCase() === c || IDIOMAS[i].cod.slice(0, 2).toLowerCase() === c) return IDIOMAS[i].cod;
    return null;
  }
  function guarda(c) { try { localStorage.setItem(CHAVE, c); } catch (e) { /* navegação privada: vale só nesta página */ } }
  function inicial() {
    try { var q = achaIdioma(new URLSearchParams(location.search).get('lang')); if (q) { guarda(q); return q; } } catch (e) {}
    try { var s = achaIdioma(localStorage.getItem(CHAVE)); if (s) return s; } catch (e) {}
    return BASE;
  }
  var lng = inicial();
  html.setAttribute('lang', lng);
  // enquanto a tradução não termina, a página fica escondida atrás da tela "Carregando... 40%" (função avisa, abaixo)
  var estilo = doc.createElement('style');
  // estilo dos botões de idioma (as páginas ajustam a posição com .top-idiomas / .nav-idiomas)
  estilo.textContent = 'html.i18n-carregando body{visibility:hidden}' +
    '.sf-idiomas{display:inline-flex;gap:4px;align-items:center;flex:none;min-height:34px}' +
    '.sf-id{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;margin:0;padding:3px 10px 3px 7px;border-radius:99px;' +
    'border:1px solid var(--sf-id-borda,rgba(255,255,255,.34));background:var(--sf-id-fundo,rgba(255,255,255,.1));color:inherit;' +
    'font-family:inherit;font-size:13px;font-weight:600;line-height:1.1;cursor:pointer;white-space:nowrap;box-shadow:none}' +
    '.sf-id img{width:22px;height:15px;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.28);flex:none;object-fit:cover;display:block}' +
    '.sf-id:hover{background:var(--sf-id-fundo-hover,rgba(255,255,255,.24));border-color:currentColor}' +
    '.sf-id:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}' +
    '.sf-id.on{background:#fff;color:#073b4c;border-color:#fff;box-shadow:0 0 0 2px #ffd23f;font-weight:800}' +
    '.sf-id-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}' +
    '.sf-id-curto{display:none}' +
    '.sf-idiomas.compacto .sf-id-nome{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '.sf-idiomas.compacto .sf-id-curto{display:inline}' +
    '@media (max-width:1180px){.sf-id-nome{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}.sf-id-curto{display:inline}}' +
    '@media (max-width:720px),(pointer:coarse){.sf-id{min-height:44px;min-width:44px;font-size:14px}.sf-idiomas{min-height:44px}}' +
    '#sf-carregando{position:fixed;left:0;top:0;width:100vw;height:100vh;height:100dvh;z-index:2147483647;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;box-sizing:border-box;' +
    'background:#073b4c;color:#fff;text-align:center;font-family:Nunito,system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}' +
    '#sf-carregando .cg-nome{font-size:16px;font-weight:800;color:#ffc93c}' +
    '#sf-carregando .cg-txt{font-size:26px;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums}' +
    '#sf-carregando .cg-barra{width:min(300px,calc(100vw - 48px));height:12px;border-radius:99px;background:rgba(255,255,255,.2);overflow:hidden}' +
    '#sf-carregando .cg-barra i{display:block;width:0;height:100%;border-radius:99px;background:#ffc93c}' +
    '#sf-carregando button{min-height:44px;margin-top:10px;padding:0 20px;border:1px solid #fff;border-radius:99px;background:transparent;color:#fff;font-family:inherit;font-size:16px;font-weight:700;cursor:pointer}' +
    '#sf-carregando button[hidden]{display:block;visibility:hidden}' +
    '#sf-carregando button:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}';
  (doc.head || html).appendChild(estilo);
  if (lng !== BASE) html.classList.add('i18n-carregando');

  /* ------------------------------------------------------------ catálogos */
  var cat = {};          // cod → mapa plano chave → texto
  var exato = null;      // texto pt normalizado → chave
  var modelos = [];      // { k, re, vars }
  var porPalavra = null; // palavra → índices dos modelos que só casam com textos que a contêm ('' = modelos sem palavra inteira)
  var cache = {};        // cod → Map(texto pt → tradução | null)
  var faltaChave = new Set(), semTraducao = new Set(), carregando = {};
  function norm(s) { return String(s).replace(/[\s ]+/g, ' ').trim(); }
  function achata(o, pre, out) {
    out = out || {};
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) {
      var c = pre ? pre + '.' + k : k;
      if (o[k] && typeof o[k] === 'object') achata(o[k], c, out); else out[c] = o[k];
    }
    return out;
  }
  function urlCatalogo(c) { return new URL('locales/' + c + '.json?v=' + VERSAO_CAT, doc.baseURI).href; }
  /* lê o catálogo aos pedaços, para a tela de carregamento mostrar quanto já chegou. TAM: tamanho aproximado em bytes
     (o Content-Length do GitHub Pages é o do arquivo comprimido e não serve) */
  var TAM = { 'pt-BR': 1.54e6, 'es-ES': 1.42e6, 'zh-CN': 1.26e6, 'en-US': 1.34e6 }, baixado = {};
  function leJson(r, c) {
    if (!r.body || !r.body.getReader || !root.TextDecoder) return r.json();
    var leitor = r.body.getReader(), dec = new TextDecoder(), txt = '', n = 0;
    return leitor.read().then(function passo(x) {
      if (x.done) return JSON.parse(txt + dec.decode());
      n += x.value.length; txt += dec.decode(x.value, { stream: true });
      baixado[c] = Math.min(1, n / TAM[c]); mostraPct();
      return leitor.read().then(passo);
    });
  }
  function carrega(c) {
    if (cat[c]) return Promise.resolve(cat[c]);
    if (carregando[c]) return carregando[c];
    carregando[c] = fetch(urlCatalogo(c)).then(function (r) {
      if (!r.ok) throw new Error('catálogo ' + c + ': HTTP ' + r.status);
      return leJson(r, c);
    }).then(function (j) {
      cat[c] = achata(j);
      if (root.i18next) {
        if (root.i18next.isInitialized) root.i18next.addResourceBundle(c, 'translation', j, true, true);
        else root.i18next.init({ lng: lng, fallbackLng: BASE, supportedLngs: IDIOMAS.map(function (x) { return x.cod; }), load: 'currentOnly',
          resources: (function () { var r = {}; r[c] = { translation: j }; return r; })(), returnEmptyString: false, returnNull: false,
          interpolation: { escapeValue: false }, initImmediate: false });
      }
      return cat[c];
    }).catch(function (e) { delete carregando[c]; throw e; });
    return carregando[c];
  }
  var reEsc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  function indexa() {
    var pt = cat[BASE]; exato = new Map(); modelos = [];
    Object.keys(pt).forEach(function (k) {
      var v = pt[k]; if (typeof v !== 'string' || !v) return;
      if (/_(one|other|many|few|zero|two)$/.test(k)) return;       // plurais: só pelo t() com count
      if (/\{\{\s*v\d+\s*\}\}/.test(v)) {
        var partes = v.split(/\{\{\s*(v\d+)\s*\}\}/), src = '^', vars = [];
        for (var i = 0; i < partes.length; i++) {
          // lacunas coladas ({{v0}}{{v1}}): a 1ª sempre casa vazia; '()' dá o mesmo resultado sem travar a página em textos longos
          if (i % 2) { vars.push(partes[i]); src += partes[i + 1] === '' && i + 2 < partes.length ? '()' : '(.*?)'; } else src += reEsc(norm(partes[i]) === '' ? partes[i].replace(/\s+/g, ' ') : partes[i].replace(/[\s ]+/g, ' '));
        }
        var lit = v.replace(/\{\{\s*v\d+\s*\}\}/g, '').replace(/[^A-Za-zÀ-ÿ]/g, '');
        if (lit.length < 3) return;                                   // modelo sem texto fixo pegaria qualquer coisa
        try { modelos.push({ k: k, re: new RegExp(src.replace(/^\^ /, '^').replace(/ \$$/, '$') + '$'), vars: vars, n: lit.length, pal: palavraDe(partes) }); } catch (e) {}
      } else {
        var n = norm(v); if (!exato.has(n)) exato.set(n, k);
      }
    });
    modelos.sort(function (a, b) { return b.n - a.n; });             // o modelo mais específico ganha
    porPalavra = new Map();
    modelos.forEach(function (m, i) { var l = porPalavra.get(m.pal); if (l) l.push(i); else porPalavra.set(m.pal, [i]); });
  }
  /* a maior palavra inteira do texto fixo de um modelo (uma palavra encostada numa lacuna não serve: "parâmetro{{v0}}"
     também casa com "parâmetros") */
  function palavraDe(partes) {
    var pal = '';
    partes.forEach(function (p, i) {
      if (i % 2) return;
      var re = /[A-Za-zÀ-ÿ]+/g, m;
      while ((m = re.exec(p))) if (m[0].length > pal.length && (m.index > 0 || i === 0) && (re.lastIndex < p.length || i === partes.length - 1)) pal = m[0];
    });
    return pal;
  }
  /* modelos que podem casar com o texto, na ordem de preferência: em vez de tentar os cerca de 3 mil modelos em cada
     texto (segundos no celular), só os que têm uma palavra dele */
  function candidatos(s) {
    var r = (porPalavra.get('') || []).slice();
    new Set(s.match(/[A-Za-zÀ-ÿ]+/g)).forEach(function (w) { var l = porPalavra.get(w); if (l) r = r.concat(l); });
    return r.sort(function (a, b) { return a - b; }).map(function (i) { return modelos[i]; });
  }
  function valor(k, l) {
    var c = cat[l || lng], v = c && c[k];
    if (typeof v === 'string' && v !== '') return v;
    if ((l || lng) !== BASE) faltaChave.add(k);
    return null;
  }
  function interpola(s, vars) { return s.replace(/\{\{\s*(v\d+)\s*\}\}/g, function (m, n) { return vars[n] != null ? vars[n] : m; }); }
  /* tradução de um texto em português (já normalizado); null = sem tradução (fica o português) */
  function trNorm(s, semPartes) {
    if (lng === BASE || !exato || !s) return null;
    var C = cache[lng] || (cache[lng] = new Map());
    if (C.has(s)) return C.get(s);
    if (semPartes && !exato.has(s) && !candidatos(s).some(function (m) { return m.re.test(s); })) return null;
    var r = null, k = exato.get(s);
    if (k) r = valor(k);
    else if (/[A-Za-zÀ-ÿ]{2}/.test(s)) {
      for (var i = 0, cs = candidatos(s); i < cs.length; i++) {
        var m = cs[i].re.exec(s);
        if (!m) continue;
        if (/<[a-z\/]/i.test(m.slice(1).join(''))) continue;   // variável não engole marcação HTML (títulos do Plotly com <br><span>)
        var alvo = valor(cs[i].k); if (alvo == null) { r = null; break; }
        var vars = {};
        for (var j = 0; j < cs[i].vars.length; j++) { var p = m[j + 1], t = trNorm(norm(p)); vars[cs[i].vars[j]] = t != null ? p.replace(norm(p), t) : p; }
        r = interpola(alvo, vars); break;
      }
      if (r == null && !semPartes && SEP.test(s)) r = porPartes(s);
      if (r == null && !semPartes) r = porPalavras(s);
      if (semPartes && r == null) return null;
      if (r == null && /[A-Za-zÀ-ÿ]{3}/.test(s) && !jaTraduzido(s) && semTraducao.size < 5000) semTraducao.add(s);
    }
    C.set(s, r); return r;
  }
  /* frase composta por partes ("Título — subtítulo", "a · b"): traduz cada parte conhecida */
  var SEP = / — | · | – |; |: | \| /;
  function porPartes(s) {
    var p = s.split(/( — | · | – |; |: | \| )/), out = '', mudou = false, i = 0;
    if (p.length < 3) return null;
    while (i < p.length) {                       // o maior trecho que o catálogo conhece, a partir de cada parte
      var achou = false;
      for (var j = p.length - 1; j >= i; j -= 2) {
        if (i === 0 && j === p.length - 1) continue;   // a frase inteira já foi tentada
        var trecho = p.slice(i, j + 1).join(''), t = trNorm(norm(trecho), true);
        if (t != null) { out += t; mudou = true; i = j + 1; achou = true; break; }
      }
      if (!achou) { out += p[i]; i++; }
      if (i < p.length && i % 2 === 1) { out += p[i]; i++; }   // separador
    }
    return mudou ? out : null;
  }
  /* "x Etanol", "Etanol (fase líquida)": termo conhecido com uma ou duas palavras curtas em volta */
  function porPalavras(s) {
    var w = s.split(' ');
    if (w.length < 2 || w.length > 12) return null;
    for (var k = 1; k <= 2 && k < w.length; k++) {
      var pre = w.slice(0, k).join(' '), resto = w.slice(k).join(' ');
      if (pre.length <= 6 && exato.has(resto)) { var t = valor(exato.get(resto)); if (t != null) return pre + ' ' + t; }
      var fim = w.slice(w.length - k).join(' '), ini = w.slice(0, w.length - k).join(' ');
      if (fim.length <= 6 && exato.has(ini)) { var t2 = valor(exato.get(ini)); if (t2 != null) return t2 + ' ' + fim; }
    }
    return null;
  }
  /* texto que já está no idioma escolhido (escrito pelo próprio programa a partir de sfI18n.tx): não é falta */
  var alvos = {};
  function jaTraduzido(s) {
    if (!alvos[lng]) { alvos[lng] = new Set(); var c = cat[lng] || {}; for (var k in c) if (typeof c[k] === 'string' && c[k]) alvos[lng].add(norm(c[k])); }
    return alvos[lng].has(s);
  }
  function tx(s) { if (s == null) return s; var t = trNorm(norm(s)); return t == null ? s : t; }

  /* ------------------------------------------------------------ tradução do DOM */
  var ptTexto = new WeakMap();   // nó de texto → texto original
  var ptAtr = new WeakMap();     // elemento → { atributo: original }
  var unidades = new WeakMap();  // elemento → { pt, els }
  var nossos = new WeakMap();    // nó de texto → último texto que nós escrevemos
  function pulado(el) {
    if (PULA.test(el.nodeName.toUpperCase())) return true;
    if (el.isContentEditable || (el.hasAttribute && (el.hasAttribute('data-i18n-ignorar') || el.hasAttribute('translate') && el.getAttribute('translate') === 'no'))) return true;
    if (el.classList && (el.classList.contains('js-plotly-plot') || el.classList.contains('sf-idiomas'))) return true;
    return false;
  }
  /* elemento em linha "com texto": modo 1 = qualquer texto (é o modo do extrator, em que  marca um valor
     calculado); modo 2 = só com letras (números que o programa preenche depois, como contadores, viram <n/>) */
  var modoTxt = 1;
  function eTextual(el) {
    var t = el.textContent || '';
    return modoTxt === 2 ? /[A-Za-zÀ-ÿ一-鿿]/.test(t) : /[^\s ]/.test(t);
  }
  function soEmLinha(el) {             // todos os descendentes são texto ou elementos em linha
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 || c.nodeType === 8) continue;
      if (c.nodeType !== 1) return false;
      var n = c.nodeName.toUpperCase();
      if (ATOMO.test(n)) continue;
      if (!INLINE.test(n) || pulado(c) || !soEmLinha(c)) return false;
    }
    return true;
  }
  function textoOriginal(n) { return ptTexto.has(n) ? ptTexto.get(n) : n.data; }
  function escP(s) { return s.replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function desescP(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>'); }
  /* fichas de um contêiner: texto, átomo (<n/>) ou elemento com texto (<n>…</n>) */
  function fichas(el) {
    var out = [];
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) out.push({ t: 'x', n: c });
      else if (c.nodeType === 1) {
        var n = c.nodeName.toUpperCase();
        if (ATOMO.test(n) || !eTextual(c)) out.push({ t: 'a', n: c });
        else out.push({ t: 'e', n: c, f: fichas(c) });
      }
    }
    return out;
  }
  function vazio(f) { return f.t === 'a' || (f.t === 'x' && !/\S/.test(f.n.data)); }
  function meio(fs) {
    var i = 0, j = fs.length;
    while (i < j && vazio(fs[i])) i++;
    while (j > i && vazio(fs[j - 1])) j--;
    return { ini: i, fim: j };
  }
  function padrao(fs, els, original) {
    var s = '';
    fs.forEach(function (f) {
      if (f.t === 'x') s += escP(original ? textoOriginal(f.n) : f.n.data);
      else if (f.t === 'a') { s += '<' + els.length + '/>'; els.push(f.n); }
      else { var k = els.length; els.push(f.n); s += '<' + k + '>' + padrao(f.f, els, original) + '</' + k + '>'; }
    });
    return s;
  }
  /* padrão de um contêiner (o mesmo cálculo é usado pelo extrator de textos) */
  function padraoDe(el, original, modo) {
    modoTxt = modo || 1;
    var fs = fichas(el), m = meio(fs), els = [];
    modoTxt = 1;
    var meioFs = fs.slice(m.ini, m.fim), p = padrao(meioFs, els, original);
    // só é "frase" se tiver texto com letras no próprio nível (não só dentro dos filhos): evita juntar barras inteiras
    var direto = meioFs.some(function (f) { return f.t === 'x' && /[A-Za-zÀ-ÿ\u4e00-\u9fff]/.test(original ? textoOriginal(f.n) : f.n.data); });
    return { p: norm(p), els: els, temTag: els.length > 0 && direto };
  }
  function analisa(s) {                // "a <0>b</0> <1/>" → árvore
    var re = /<(\d+)\/>|<(\d+)>|<\/(\d+)>/g, pilha = [{ filhos: [] }], i = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > i) pilha[pilha.length - 1].filhos.push(desescP(s.slice(i, m.index)));
      if (m[1] != null) pilha[pilha.length - 1].filhos.push({ k: +m[1], filhos: null });
      else if (m[2] != null) { var no = { k: +m[2], filhos: [] }; pilha[pilha.length - 1].filhos.push(no); pilha.push(no); }
      else { var fe = pilha.pop(); if (!fe || fe.k !== +m[3]) return null; }
      i = re.lastIndex;
    }
    if (i < s.length) pilha[pilha.length - 1].filhos.push(desescP(s.slice(i)));
    return pilha.length === 1 ? pilha[0].filhos : null;
  }
  function usados(arv, set) { arv.forEach(function (x) { if (typeof x !== 'string') { if (set.has(x.k)) set.dup = true; set.add(x.k); if (x.filhos) usados(x.filhos, set); } }); return set; }
  function monta(arv, els) {
    var nos = [];
    arv.forEach(function (x) {
      if (typeof x === 'string') { var t = doc.createTextNode(x); nossos.set(t, x); nos.push(t); }
      else {
        var el = els[x.k];
        if (x.filhos) { while (el.firstChild) el.removeChild(el.firstChild); monta(x.filhos, els).forEach(function (n) { el.appendChild(n); }); }
        nos.push(el);
      }
    });
    return nos;
  }
  function aplicaUnidade(el, alvo, els, modo) {
    var arv = analisa(alvo); if (!arv) return false;
    var u = usados(arv, new Set()); if (u.dup || u.size !== els.length) return false;
    modoTxt = modo || 1; var fs = fichas(el); modoTxt = 1;
    var m = meio(fs), ref = m.fim < fs.length ? fs[m.fim].n : null;
    for (var i = m.ini; i < m.fim; i++) el.removeChild(fs[i].n);
    var nos = monta(arv, els);
    // espaços nas pontas ficam como estavam no original (ex.: "📘 Manual")
    nos.forEach(function (n) { el.insertBefore(n, ref); });
    return true;
  }
  function trTextoNo(n, novo) {
    if (nossos.get(n) === n.data && !novo) { /* já é nosso */ }
    var pt = novo != null ? novo : textoOriginal(n);
    if (!ptTexto.has(n) || novo != null) ptTexto.set(n, pt);
    var s = norm(pt); if (!s) return;
    var t = lng === BASE ? null : trNorm(s);
    var alvo = t == null ? pt : pt.replace(/^([\s ]*)[\s\S]*?([\s ]*)$/, function (m, a, b) { return a + t + b; });
    if (n.data !== alvo) { n.data = alvo; nossos.set(n, alvo); }
  }
  function trAtributos(el) {
    if (!el.getAttribute) return;
    var o = ptAtr.get(el);
    for (var i = 0; i < ATRS.length; i++) {
      var a = ATRS[i]; if (!el.hasAttribute(a)) continue;
      if (a === 'label' && el.nodeName.toUpperCase() !== 'OPTGROUP' && el.nodeName.toUpperCase() !== 'OPTION' && el.nodeName.toUpperCase() !== 'TRACK') continue;
      var cur = el.getAttribute(a);
      if (!o) { o = {}; ptAtr.set(el, o); }
      if (!(a in o) || (o['$' + a] !== cur)) o[a] = cur;        // mudou por fora: o novo valor é o original
      var t = lng === BASE ? null : trNorm(norm(o[a]));
      var alvo = t == null ? o[a] : t;
      if (cur !== alvo) el.setAttribute(a, alvo);
      o['$' + a] = alvo;
    }
    if (el.nodeName.toUpperCase() === 'META' && /^(description|og:title|og:description|twitter:title|twitter:description|og:image:alt)$/.test(el.getAttribute('name') || el.getAttribute('property') || '')) {
      if (!o) { o = {}; ptAtr.set(el, o); }
      if (!('content' in o)) o.content = el.getAttribute('content');
      var tc = lng === BASE ? null : trNorm(norm(o.content));
      el.setAttribute('content', tc == null ? o.content : tc);
    }
  }
  function opcaoComValor(el) {        // <option>Texto</option>: o texto é o valor; guarda-o antes de traduzir
    if (el.nodeName.toUpperCase() === 'OPTION' && !el.hasAttribute('value')) el.setAttribute('value', textoOriginalDe(el));
  }
  function textoOriginalDe(el) { var s = ''; for (var c = el.firstChild; c; c = c.nextSibling) s += c.nodeType === 3 ? textoOriginal(c) : (c.textContent || ''); return s.replace(/[\s ]+/g, ' ').trim(); }
  function processa(el) {
    if (el.nodeType === 3) { if (el.parentNode && !pulado(el.parentNode)) trTextoNo(el); return; }
    if (el.nodeType !== 1 || pulado(el)) return;
    trAtributos(el);
    if (el.hasAttribute('data-i18n')) { trChave(el); return; }
    opcaoComValor(el);
    var reg = unidades.get(el);
    if (reg) {
      var alvo = lng === BASE ? reg.pt : (trNorm(reg.pt) || reg.pt);
      if (!aplicaUnidade(el, alvo, reg.els, reg.modo)) aplicaUnidade(el, reg.pt, reg.els, reg.modo);
      subUnidade(reg.els);
      return;
    }
    if (lng !== BASE && soEmLinha(el) && el.firstChild) {
      for (var modo = 1; modo <= 2; modo++) {
        var pd = padraoDe(el, true, modo);
        if (!pd.temTag || !/[A-Za-zÀ-ÿ]/.test(pd.p.replace(/<\/?\d+\/?>/g, ''))) break;
        var tr = lng === BASE ? null : trNorm(pd.p);
        if (tr != null || conhecido(pd.p)) {
          unidades.set(el, { pt: pd.p, els: pd.els, modo: modo });
          if (tr != null && !aplicaUnidade(el, tr, pd.els, modo)) unidades.delete(el);
          if (unidades.has(el)) { subUnidade(pd.els); return; }
        }
      }
    }
    for (var c = el.firstChild; c; c = c.nextSibling) processa(c);
  }
  var conhecidos = new Map();
  function conhecido(p) {             // o padrão está no catálogo (texto exato ou modelo com {{v0}})
    if (!exato) return false;
    if (exato.has(p)) return true;
    if (conhecidos.has(p)) return conhecidos.get(p);
    var r = candidatos(p).some(function (m) { return m.re.test(p); });
    conhecidos.set(p, r); return r;
  }
  function subUnidade(els) {          // dentro da frase: atributos de todos e o conteúdo dos átomos (botões, ícones)
    els.forEach(function (x) { if (x.nodeType === 1) { trAtributos(x); if (ATOMO.test(x.nodeName.toUpperCase())) processa(x); } });
  }
  function trChave(el) {             // elementos com data-i18n="chave": o texto vem direto do catálogo
    var k = el.getAttribute('data-i18n'), v = lng === BASE ? null : valor(k);
    if (!ptTexto.has(el)) ptTexto.set(el, el.textContent);
    var pt = ptTexto.get(el);
    el.textContent = v == null ? (valor(k, BASE) || pt) : v;
  }

  /* ------------------------------------------------------------ observador: textos criados depois pelo JavaScript */
  var obs = null, adiadas = [];
  function emPulado(n) { for (var p = n.nodeType === 1 ? n : n.parentNode; p && p !== doc; p = p.parentNode) if (p.nodeType === 1 && pulado(p)) return true; return false; }
  function soltaUnidade(n) {          // o programa mudou algo dentro de uma frase traduzida: a frase deixa de ser refeita pelo original
    for (var p = n, i = 0; p && p.nodeType === 1 && i < 6; p = p.parentNode, i++) if (unidades.has(p)) { unidades.delete(p); return; }
  }
  function trataRegistros(rs) {
    var feitos = new Set();
    rs.forEach(function (r) {
      if (r.type === 'characterData') {
        var n = r.target; if (nossos.get(n) === n.data || emPulado(n)) return;
        soltaUnidade(n.parentNode);
        trTextoNo(n, n.data);
      } else if (r.type === 'attributes') {
        var el = r.target; if (emPulado(el)) return;
        var o = ptAtr.get(el); if (o && o['$' + r.attributeName] === el.getAttribute(r.attributeName)) return;
        trAtributos(el);
      } else {
        var alvo = r.target;
        if (!unidades.has(alvo)) soltaUnidade(alvo);
        if (unidades.has(alvo)) {               // o programa mexeu numa frase já traduzida: refaz pelo novo conteúdo
          var proprios = true;
          r.addedNodes.forEach(function (x) { if (!(x.nodeType === 3 && nossos.get(x) === x.data) && !(x.nodeType === 1 && unidades.get(alvo).els.indexOf(x) >= 0)) proprios = false; });
          if (proprios) return;
          unidades.delete(alvo);
        }
        r.addedNodes.forEach(function (x) {
          if (feitos.has(x) || emPulado(x)) return;
          if (x.nodeType === 3 && nossos.get(x) === x.data) return;
          feitos.add(x);
          if (x.nodeType === 1 && x.parentNode && soEmLinha(x.parentNode) && INLINE.test(x.nodeName.toUpperCase()) && !feitos.has(x.parentNode)) { feitos.add(x.parentNode); processa(x.parentNode); }
          else processa(x);
        });
      }
    });
  }
  function semObservar(fn) {
    if (obs) trataRegistros(obs.takeRecords());
    try { fn(); } finally { if (obs) obs.takeRecords(); }
  }
  function liga() {
    if (obs || !root.MutationObserver) return;
    obs = new MutationObserver(function (rs) { semObservar(function () { trataRegistros(rs); }); });
    obs.observe(html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRS.concat(['content']) });
  }
  function traduzTudo() {
    semObservar(function () {
      var t = doc.querySelector('title'); if (t) { if (!ptTexto.has(t)) ptTexto.set(t, t.textContent); var s = lng === BASE ? null : trNorm(norm(ptTexto.get(t))); t.textContent = s == null ? ptTexto.get(t) : s; }
      doc.querySelectorAll('meta[name="description"],meta[property^="og:"]').forEach(trAtributos);
      if (doc.body) processa(doc.body);
    });
    plotlyTodos();
  }

  /* ------------------------------------------------------------ gráficos do Plotly (traduz antes de desenhar) */
  var ptFig = new WeakMap();
  var CAMPOS = { text: 1, name: 1, title: 1, hovertemplate: 1, ticktext: 1, legendgrouptitle: 1 };
  function trObj(o, prof) {
    if (!o || typeof o !== 'object' || prof > 6) return;
    if (Array.isArray(o)) { for (var i = 0; i < o.length && i < 400; i++) if (o[i] && typeof o[i] === 'object') trObj(o[i], prof + 1); return; }
    var orig = ptFig.get(o); if (!orig) { orig = {}; ptFig.set(o, orig); }
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (typeof v === 'string' && CAMPOS[k]) {
        if (!(k in orig) || orig['$' + k] !== v) orig[k] = v;
        var t = lng === BASE ? null : trHtmlCurto(orig[k]);
        o[k] = t == null ? orig[k] : t; orig['$' + k] = o[k];
      } else if (k === 'ticktext' && Array.isArray(v)) {
        if (!orig.ticktext) orig.ticktext = v.slice();
        o[k] = orig.ticktext.map(function (s) { return typeof s === 'string' ? tx(s) : s; });
      } else if (k === 'separators' && typeof v === 'string') {
        if (!('separators' in orig)) orig.separators = v;
        o[k] = orig.separators === ',.' ? separadores() : orig.separators;
      } else if (v && typeof v === 'object' && !(v instanceof Float64Array) && !(v instanceof Float32Array)) trObj(v, prof + 1);
    });
  }
  function trHtmlCurto(s) {           // título com <br><span>…</span>: traduz cada parte
    var t = trNorm(norm(s)); if (t != null) return t;
    if (!/<[a-z/][^>]*>|%\{/i.test(s)) return null;
    // partes entre tags e entre marcadores do Plotly (%{y:.4f}); a pontuação das pontas fica como está
    var mudou = false, r = s.split(/(<[^>]+>|%\{[^}]*\})/).map(function (p) {
      if (!p || p[0] === '<' || /^%\{/.test(p) || !/[A-Za-zÀ-ÿ]/.test(p)) return p;
      var q = trNorm(norm(p));
      if (q != null) { mudou = true; return p.replace(norm(p), q); }
      var m = p.match(/^([\s:;,·=()]*)([\s\S]*?)([\s:;,·=()]*)$/);
      if (!m || !m[2]) return p;
      q = trNorm(norm(m[2])); if (q == null) return p;
      mudou = true; return m[1] + q + (lng === 'zh-CN' ? m[3].replace(/^:\s*$/, '：') : m[3]);
    }).join('');
    return mudou ? r : null;
  }
  function separadores() { return lng === 'pt-BR' || lng === 'es-ES' ? ',.' : '.,'; }
  function plotlyTodos() {
    var P = root.Plotly; if (!P || !P.__sfOrig) return;
    doc.querySelectorAll('.js-plotly-plot').forEach(function (gd) {
      if (!gd.data || !gd.layout) return;
      try { trObj(gd.data, 0); trObj(gd.layout, 0); P.__sfOrig.react.call(P, gd, gd.data, gd.layout); } catch (e) { /* gráfico fechado */ }
    });
  }
  function plotly() {
    var P = root.Plotly; if (!P || P.__sfOrig) return;
    var o = P.__sfOrig = { newPlot: P.newPlot, react: P.react, toImage: P.toImage };
    function fig(args) {
      var a = Array.prototype.slice.call(args);
      if (a[1] && typeof a[1] === 'object' && !Array.isArray(a[1]) && a[1].data) { trObj(a[1].data, 0); trObj(a[1].layout, 0); }   // toImage({data, layout})
      else { if (Array.isArray(a[1])) trObj(a[1], 0); if (a[2] && typeof a[2] === 'object') trObj(a[2], 0); }
      return a;
    }
    P.newPlot = function () { return o.newPlot.apply(P, fig(arguments)); };
    P.react = function () { return o.react.apply(P, fig(arguments)); };
    P.toImage = function (gd, opts) { if (gd && gd.data && !gd.nodeType) fig([null, gd]); return o.toImage.apply(P, arguments); };
  }

  /* ------------------------------------------------------------ alert / confirm / prompt */
  ['alert', 'confirm', 'prompt'].forEach(function (f) {
    var orig = root[f]; if (!orig) return;
    root[f] = function (msg) {
      var a = Array.prototype.slice.call(arguments);
      if (typeof msg === 'string' && lng !== BASE) a[0] = tx(msg) !== msg ? tx(msg) : msg.split('\n').map(function (l) { return tx(l); }).join('\n');
      return orig.apply(root, a);
    };
  });

  /* ------------------------------------------------------------ botões de idioma (bandeiras) */
  function botoes() {
    var base = new URL('img/bandeiras/', doc.baseURI).href;
    doc.querySelectorAll('[data-sf-idiomas]').forEach(function (lugar) {
      if (lugar.querySelector('.sf-id')) return;
      lugar.classList.add('sf-idiomas');
      lugar.setAttribute('role', 'group');
      IDIOMAS.forEach(function (x) {
        var b = doc.createElement('button');
        b.type = 'button'; b.className = 'sf-id'; b.setAttribute('data-idioma', x.cod); b.setAttribute('lang', x.cod);
        b.title = x.pais + ' — ' + x.nome;
        b.innerHTML = '<img src="' + base + x.band + '.svg" alt="" width="24" height="16" decoding="async">' +
          '<span class="sf-id-sr">' + x.pais + ' — </span><span class="sf-id-nome">' + x.nome + '</span><span class="sf-id-curto" aria-hidden="true">' + x.curto + '</span>';
        b.addEventListener('click', function () { muda(x.cod); });
        lugar.appendChild(b);
      });
    });
    marca();
  }
  function marca() {
    doc.querySelectorAll('.sf-idiomas').forEach(function (g) {
      g.setAttribute('aria-label', tChave('idioma.grupo') || 'Idioma');
      g.querySelectorAll('.sf-id').forEach(function (b) { var on = b.getAttribute('data-idioma') === lng; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('on', on); });
    });
  }
  function tChave(k, o) { var v = valor(k) || valor(k, BASE); if (v == null) return null; return o ? interpola(v, o) : v; }

  /* ------------------------------------------------------------ tela "Carregando... 40%" (pedido do autor)
     A porcentagem é medida: metade é o que já foi baixado dos catálogos, metade é o que já foi traduzido da página
     (só a tradução, se os catálogos já estavam na memória). Não aparece em português nem nas trocas rápidas. */
  var CARREGANDO = { 'pt-BR': 'Carregando...', 'es-ES': 'Cargando...', 'zh-CN': '正在加载...', 'en-US': 'Loading...' };
  var tela = null, baixar = [], traduzido = 0, pct = 0, relogios = [];
  function avisa(c) {
    some();
    baixar = [BASE, c].filter(function (x) { return !cat[x]; }); traduzido = 0; pct = 0;
    tela = doc.createElement('div');
    tela.id = 'sf-carregando'; tela.setAttribute('translate', 'no'); tela.setAttribute('lang', c);
    tela.innerHTML = '<div class="cg-nome">SIMULA FÁCIL IA</div><div class="cg-txt"></div>' +
      '<div class="cg-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="' + CARREGANDO[c] + '"><i></i></div>' +
      '<button type="button" lang="pt-BR" hidden>Voltar ao português</button>';
    tela.querySelector('button').addEventListener('click', volta);
    mostraPct();
    relogios = [setTimeout(function () { if (tela) html.appendChild(tela); }, html.classList.contains('i18n-carregando') ? 0 : 150),
      setTimeout(function () { if (tela) tela.querySelector('button').hidden = false; }, 6000)];
  }
  function mostraPct() {
    if (!tela) return;
    var b = baixar.reduce(function (t, x) { return t + (cat[x] ? 1 : baixado[x] || 0); }, 0);
    pct = Math.max(pct, Math.floor(baixar.length ? 50 * b / baixar.length + 50 * traduzido : 100 * traduzido));
    tela.querySelector('.cg-txt').textContent = CARREGANDO[tela.lang] + ' ' + pct + '%';
    tela.querySelector('.cg-barra').setAttribute('aria-valuenow', pct);
    tela.querySelector('i').style.width = pct + '%';
  }
  function some() {
    relogios.forEach(clearTimeout); relogios = [];
    if (tela && tela.parentNode) tela.parentNode.removeChild(tela);
    tela = null;
  }
  function volta() {                  // botão "Voltar ao português": não espera o que falta baixar ou traduzir
    some(); html.classList.remove('i18n-carregando');
    if (iniciou) { muda(BASE); return; }
    guarda(BASE); lng = BASE; html.setAttribute('lang', BASE);
  }
  /* deixa o navegador desenhar a tela entre uma fatia de trabalho e outra (setTimeout fica lento em aba de fundo) */
  var canal = null, fila = [];
  function respira(f) {
    if (!root.MessageChannel) { setTimeout(f, 0); return; }
    if (!canal) { canal = new MessageChannel(); canal.port1.onmessage = function () { var g = fila.shift(); if (g) g(); }; }
    fila.push(f); canal.port2.postMessage(0);
  }
  /* traduz antes, em fatias de 30 ms e sem mexer na página, os textos que traduzTudo() vai pedir: eles ficam no cache e
     a troca de verdade sai de uma vez, sem congelar. Percorre a página como processa(). */
  function adianta(c, vale) {
    var pilha = doc.body ? [doc.body] : [], total = doc.body ? doc.body.getElementsByTagName('*').length + 1 : 1, feitos = 0;
    function visita(el) {
      if (pulado(el)) { feitos += 1 + el.getElementsByTagName('*').length; return; }
      feitos++;
      var o = ptAtr.get(el) || {};
      ATRS.forEach(function (a) { if (a !== 'label' && el.hasAttribute(a)) trNorm(norm(a in o ? o[a] : el.getAttribute(a))); });
      var reg = unidades.get(el), frase = !!reg;
      if (reg) trNorm(reg.pt);
      else if (soEmLinha(el) && el.firstChild) for (var modo = 1; modo <= 2 && !frase; modo++) {
        var pd = padraoDe(el, true, modo);
        if (!pd.temTag || !/[A-Za-zÀ-ÿ]/.test(pd.p.replace(/<\/?\d+\/?>/g, ''))) break;
        frase = trNorm(pd.p) != null || conhecido(pd.p);
      }
      if (frase) { feitos += el.getElementsByTagName('*').length; return; }
      for (var f = el.firstChild; f; f = f.nextSibling) {
        if (f.nodeType === 1) pilha.push(f); else if (f.nodeType === 3) trNorm(norm(textoOriginal(f)));
      }
    }
    return new Promise(function (fim) {
      (function fatia() {
        if (!vale() || !pilha.length) { fim(); return; }
        var antes = lng, t = Date.now(); lng = c;
        try { while (pilha.length && Date.now() - t < 30) visita(pilha.pop()); }
        catch (e) { pilha = []; }     // só um adiantamento: o que faltar, traduzTudo() faz
        finally { lng = antes; }
        traduzido = Math.min(1, feitos / total); mostraPct();
        respira(fatia);
      })();
    });
  }

  /* ------------------------------------------------------------ troca de idioma */
  var pronto = false, iniciou = false, ouvintes = [], vez = 0, ultima = null;
  function muda(c, opc) {
    c = achaIdioma(c) || BASE;
    if (!(opc && opc.semGuardar)) guarda(c);
    var eu = ++vez, vale = function () { return eu === vez; };   // um clique mais novo cancela este
    if (c === BASE) some(); else if (!tela || tela.lang !== c) avisa(c);
    var p = Promise.all([carrega(BASE), c === BASE ? null : carrega(c)]).then(function () {
      if (!exato) indexa();
      mostraPct();
      return c === BASE ? null : adianta(c, vale);
    }).then(function () {
      if (!vale()) return ultima;
      var mudou = c !== lng; lng = c;
      html.setAttribute('lang', c);
      if (root.i18next && root.i18next.isInitialized) root.i18next.changeLanguage(c);
      traduzTudo(); marca();
      if (mudou || opc && opc.forca) { try { root.dispatchEvent(new CustomEvent('sf-idioma', { detail: c })); } catch (e) {} }
      return c;
    }).catch(function (e) {
      if (!vale()) return ultima;
      if (root.console) console.warn('[i18n] ' + e.message + ' — fica o português.');
      if (c !== BASE) return muda(BASE, { semGuardar: true });
    }).then(function (r) { if (vale()) { some(); html.classList.remove('i18n-carregando'); } return r; });
    return (ultima = p);
  }
  function inicia() {
    iniciou = true;
    botoes(); liga();
    var c = lng; lng = BASE;                // começa do português do HTML
    muda(c, { semGuardar: true, forca: c !== BASE }).then(function () { pronto = true; ouvintes.splice(0).forEach(function (f) { try { f(); } catch (e) {} }); });
  }
  if (lng !== BASE) {                       // mostra a tela e pede os catálogos já, sem esperar o resto da página
    avisa(lng);
    [BASE, lng].forEach(function (x) { carrega(x).catch(function () { /* inicia() tenta de novo e avisa */ }); });
  }
  // outra aba mudou o idioma: acompanha
  root.addEventListener('storage', function (e) { if (e.key === CHAVE && achaIdioma(e.newValue) && achaIdioma(e.newValue) !== lng) muda(e.newValue, { semGuardar: true }); });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', inicia); else inicia();

  /* ------------------------------------------------------------ API */
  root.sfLocale = function () { for (var i = 0; i < IDIOMAS.length; i++) if (IDIOMAS[i].cod === lng) return IDIOMAS[i].intl; return 'pt-BR'; };
  root.sfSepDec = function () { return lng === 'pt-BR' || lng === 'es-ES' ? ',' : '.'; };
  root.sfI18n = {
    IDIOMAS: IDIOMAS, BASE: BASE,
    idioma: function () { return lng; },
    muda: muda,
    pronto: function (f) { if (pronto) f(); else ouvintes.push(f); },
    t: function (k, o) {                       // chave explícita (com plural: { count: n })
      if (root.i18next && root.i18next.isInitialized && (valor(k) != null || o && o.count != null)) return root.i18next.t(k, o);
      return tChave(k, o) || k;
    },
    tx: tx,                                    // texto em português → idioma atual
    traduzHTML: function (s, tipo) {           // para arquivos exportados (relatório HTML, SVG)
      if (lng === BASE || !s) return s;
      var d = new DOMParser().parseFromString(s, tipo || 'text/html'), raiz = d.documentElement;
      if (tipo === 'image/svg+xml') processa(raiz); else { processa(d.body); var t = d.querySelector('title'); if (t) t.textContent = tx(t.textContent); raiz.setAttribute('lang', lng); }
      return tipo === 'image/svg+xml' ? new XMLSerializer().serializeToString(raiz) : '<!DOCTYPE html>' + raiz.outerHTML;
    },
    plotly: plotly, figura: function (data, layout) { trObj(data, 0); trObj(layout, 0); },
    relatorio: function () { return { idioma: lng, chavesNoFallback: Array.from(faltaChave).sort(), textosSemTraducao: Array.from(semTraducao).sort() }; },
    _padraoDe: padraoDe, _soEmLinha: soEmLinha, _norm: norm, _pulado: pulado, _ATOMO: ATOMO, _INLINE: INLINE, _ATRS: ATRS
  };
})(window);
