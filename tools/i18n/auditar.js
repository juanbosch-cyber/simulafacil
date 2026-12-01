#!/usr/bin/env node
/* Auditoria automática dos catálogos de idioma (locales/*.json).
   Uso: node tools/i18n/auditar.js [--json saida.json]
   Sai com código 1 se houver ERRO; AVISO e INFO não bloqueiam.

   O que confere
   1. JSON válido nos quatro catálogos (pt-BR, es-ES, zh-CN, en-US).
   2. Mesmas chaves do pt-BR: chave a mais ou a menos nos outros idiomas é ERRO.
   3. Valor vazio: no pt-BR é ERRO; nos outros é pendência coberta pelo fallback em português (contada por grupo).
   4. Interpolação: {{v0}}, {{count}} e marcas <0>…</0>, <1/> iguais às do pt-BR (ERRO se perdidas ou trocadas).
   5. Plural: cada _one tem o seu _other; o chinês usa só _other; o pt-BR de plural traz {{count}}.
   6. Textos fixos no código: roda tools/i18n/extrair.js --conferir e acusa texto exibido que não está no
      catálogo (ERRO) e chave do catálogo que o código não usa mais (AVISO).
   7. Bloco embutido: o js/i18n.js dentro de index.html e simulador.html é igual a tools/i18n/fonte/i18n.js.
   8. Fallback disfarçado: tradução igual ao português. Separa coincidências legítimas (fórmulas, números,
      unidades, siglas, marcas, palavras iguais nas duas línguas) das suspeitas; acusa marcas do português
      (ç, ã, õ, -ção) em es-ES/en-US e texto latino sem ideogramas no zh-CN. */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..', '..');
const LOC = path.join(RAIZ, 'locales');
const BASE = 'pt-BR', ALVOS = ['es-ES', 'zh-CN', 'en-US'];
const achados = { ERRO: [], AVISO: [], INFO: [] };
const nota = (nivel, regra, msg) => achados[nivel].push(regra + ': ' + msg);
function achata(o, pre, out) { out = out || {}; for (const k of Object.keys(o)) { const c = pre ? pre + '.' + k : k; if (o[k] && typeof o[k] === 'object') achata(o[k], c, out); else out[c] = o[k]; } return out; }
const marcas = s => (String(s).match(/\{\{\s*\w+\s*\}\}|<\/?\d+\/?>/g) || []).map(x => x.replace(/\s/g, '')).sort().join(' ');
const grupo = k => k.split('.')[0];
const PT_SO = /[çãõâêôà]|nh|lh|ss|\s(?:não|em|do|da|dos|das|no|na|nos|nas|com|um|uma|ao|aos|seu|sua|também|você|é|ou|pelo|pela|mais|até|isso|este|esta|essa|esse|depois|então)[\s.,:;)]/;
// palavras que se escrevem igual em português e no idioma de destino (conferidas uma a uma; fora delas, é suspeita)
const IGUAIS = {
  'es-ES': /^(?:total|normal|ideal|real|capital|final|global|manual|central|natural|general|lateral|internacional|simular|calcular|error|color|vapor|motor|reactor|condensador|evaporador|compresor|separador|absorbedor|mezclador|divisor|intercambiador|cristalizador|secador|filtro|tanque|bomba|ciclón|horno|caldera|agua|gas|líquido|sólido|fase|presión|temperatura|entrada|salida|caudal|base|modelo|datos|ejemplo|ejemplos|pantalla|tema|claro|oscuro|idioma|ayuda|herramientas|paso|resultado|resultados|gráfico|gráficos|nota|notas|video|vídeo|sin|con|de|del|la|el|en|a|y|o|e|por|para|entre|sobre|mínimo|máximo|media|área|volumen|masa|energía|potencia|eficiencia|densidad|viscosidad|entalpía|entropía|molar|másico|mezcla|corriente|equipo|unidad|unidades|simulación|operación|kg|mol|no|sí|ok|tolueno|benceno|etanol|metanol|acetona|propano|butano|etano|metano|hidrógeno|nitrógeno|oxígeno|argón|helio|amoníaco|metal|mineral|cuarzo|calcita|pirita|galena|apatita|fluorita|grafito|plomo|cinc|cobre|hierro|estaño|litio|sal|cacao|chocolate|licor|torta|polvo|leche|grasa|azúcar|lecitina|humedad|aire|reflujo|etapa|etapas|plato|platos|torre|columna|domo|fondo|alimentación|producto|productos|ventilador|turbina|válvula|tubería|serpentín|camisa|chaqueta|sistema|proceso|tiempo|costo|coste|valor|valores|parámetro|parámetros|propiedad|propiedades|componente|componentes|método|métodos|cálculo|análisis|diagrama|curva|perfil|balance|ciclo|carga|norma|código|texto|título|tipo|nombre|archivo|versión|novedades|inicio|tutorial|tutoriales|ajustes|ejecutar|abrir|cerrar|guardar|exportar|importar|copiar|borrar|limpiar|cancelar|aceptar|editar|añadir|quitar|buscar|filtrar|ordenar|zoom|[\s\d.,:;()\/+\-−×·%°=<>≤≥→←–—_*'"«»¿?¡!]+)+$/i,
  'en-US': /^(?:compressor|volume|experimental|vapor|diesel|banana|alumina|isopropanol|nuclear|linear|menu|liquor|nibs|residual|ref|tref|abs|gases|yellowcake|ideal|raoult|cond|reg|purif|equal|normal|ideal|real|capital|final|global|manual|central|natural|general|lateral|error|motor|reactor|filter|gas|base|video|tutorial|chocolate|metal|mineral|area|ok|no|zoom|flash|flash drum|pinch|pH|[\s\d.,:;()\/+\-−×·%°=<>≤≥→←–—_*'"«»?!]+)+$/i,
  'zh-CN': /^$/
};

// 1. JSON válido
const cat = {};
for (const l of [BASE].concat(ALVOS)) {
  const arq = path.join(LOC, l + '.json');
  try { cat[l] = achata(JSON.parse(fs.readFileSync(arq, 'utf8'))); }
  catch (e) { nota('ERRO', 'json', l + '.json inválido ou ausente: ' + e.message); }
}
if (achados.ERRO.length) fim();
const pt = cat[BASE], chavesPt = Object.keys(pt);
const resumo = { chaves: chavesPt.length, idiomas: {} };

// 2–5 por idioma
for (const k of chavesPt) {
  if (typeof pt[k] !== 'string' || !pt[k].trim()) nota('ERRO', 'vazio', 'pt-BR ' + k);
  if (/_(one|other)$/.test(k)) {
    const par = k.replace(/_one$/, '_other').replace(/_other$/, '_one');
    if (/_one$/.test(k) && !(par in pt)) nota('ERRO', 'plural', 'pt-BR ' + k + ' sem a forma _other');
    if (!/\{\{\s*count\s*\}\}/.test(pt[k])) nota('AVISO', 'plural', 'pt-BR ' + k + ' sem {{count}} (a forma é escolhida pelo número, mas ele não aparece)');
  }
}
for (const l of ALVOS) {
  const c = cat[l], r = { traduzidas: 0, pendentes: 0, iguaisAoPt: 0, pendentesPorGrupo: {}, coincidencias: [] };
  for (const k of chavesPt) {
    const umZh = l === 'zh-CN' && /_one$/.test(k);
    if (umZh) { if (k in c) nota('AVISO', 'plural', l + ' ' + k + ': o chinês não usa _one (fica sem efeito)'); continue; }
    if (!(k in c)) { nota('ERRO', 'chave', l + ' sem a chave ' + k); continue; }
    const v = c[k];
    if (typeof v !== 'string') { nota('ERRO', 'tipo', l + ' ' + k + ' não é texto'); continue; }
    if (!v.trim()) { r.pendentes++; r.pendentesPorGrupo[grupo(k)] = (r.pendentesPorGrupo[grupo(k)] || 0) + 1; continue; }
    r.traduzidas++;
    if (marcas(v) !== marcas(pt[k])) nota('ERRO', 'interpolação', l + ' ' + k + ': ' + (marcas(v) || '(nenhuma)') + ' ≠ pt-BR ' + (marcas(pt[k]) || '(nenhuma)'));
    if (/\{\{(?![\s\w]+\}\})/.test(v) || /\{[^{}]*\}\}/.test(v.replace(/\{\{\s*\w+\s*\}\}/g, ''))) nota('ERRO', 'interpolação', l + ' ' + k + ': chaves {{ }} malformadas');
    if (/_one$/.test(k) && !((k.replace(/_one$/, '_other')) in c && c[k.replace(/_one$/, '_other')])) nota('ERRO', 'plural', l + ' ' + k + ' traduzido sem a forma _other');
    // 8. fallback disfarçado e marcas do português
    const tipo = coincidencia(l, pt[k], v);
    if (tipo) { r.iguaisAoPt++; r.coincidencias.push({ chave: k, texto: v, tipo }); if (tipo === 'suspeita') nota('AVISO', 'igual ao pt', l + ' ' + k + ': "' + v.slice(0, 70) + '"'); }
    if (l !== 'zh-CN' && /[çãõ]|ções\b|ção\b/i.test(v) && !/[çãõ]/i.test(semNomes(v))) { /* só nomes próprios */ }
    else if (l !== 'zh-CN' && /[çãõ]|ções\b|ção\b/i.test(semNomes(v))) nota('AVISO', 'português', l + ' ' + k + ': "' + v.slice(0, 70) + '"');
    if (l === 'zh-CN' && !/[㐀-鿿]/.test(v) && /[A-Za-zÀ-ú]{4,}/.test(semNomes(v)) && !neutro(v)) nota('AVISO', 'zh sem ideogramas', k + ': "' + v.slice(0, 70) + '"');
  }
  for (const k of Object.keys(c)) if (!(k in pt)) nota('ERRO', 'chave', l + ' tem a chave ' + k + ', que não existe no pt-BR');
  r.cobertura = (100 * r.traduzidas / (r.traduzidas + r.pendentes)).toFixed(1) + ' %';
  resumo.idiomas[l] = r;
}

// 6. textos fixos no código e chaves sem uso
try {
  const conf = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, 'extrair.js'), '--conferir'], { encoding: 'utf8', maxBuffer: 64 << 20 }).trim().split('\n').pop());
  conf.foraDoCatalogo.forEach(x => nota('ERRO', 'texto fixo', '"' + x.texto.slice(0, 70) + '" (' + x.origem + ') não está no catálogo: rode tools/i18n/extrair.js'));
  conf.chavesSemUso.forEach(k => nota('AVISO', 'sem uso', k));
  resumo.textosNoCodigo = conf.textosNoCodigo;
} catch (e) { nota('AVISO', 'texto fixo', 'não deu para rodar extrair.js --conferir (' + e.message.split('\n')[0] + '); instale as dependências com (cd tools/i18n && npm install)'); }

// 7. bloco embutido igual à fonte
const fonte = fs.readFileSync(path.join(__dirname, 'fonte', 'i18n.js'), 'utf8').trim();
for (const f of ['index.html', 'simulador.html']) {
  const h = fs.readFileSync(path.join(RAIZ, f), 'utf8');
  const m = h.match(/<!-- i18n:inicio[\s\S]*?<!-- i18n:fim -->/);
  if (!m) nota('ERRO', 'embutido', f + ' sem o bloco <!-- i18n:inicio -->');
  else if (!m[0].includes(fonte)) nota('ERRO', 'embutido', f + ' tem um js/i18n.js diferente de tools/i18n/fonte/i18n.js: rode tools/i18n/embutir.js');
  if ((h.match(/data-sf-idiomas/g) || []).length < 1) nota('ERRO', 'bandeiras', f + ' sem lugar para os botões de idioma (data-sf-idiomas)');
}

/* coincidência com o português: null (texto diferente) | 'neutro' (sem palavra a traduzir) | 'legítima' | 'suspeita' */
function semNomes(s) {
  return String(s).replace(/https?:\/\/\S+|about:blank|[\w-]+\/[\w.-]+\.(?:mp3|mp4|jpg|png|pdf|json)|BOSCH NETO[^\n]*|Modelagem e [Ss]imulação de [Pp]rocessos [Dd]inâmicos[^\n]*|Editora Appris|CLAUDE \(Anthropic\)|Anthropic|[Cc]achaça|IBM Plex Sans|Van de Vusse|Bequette|Michaelis–Menten|Way–Wigner|Landolt-Börnstein|NIST WebBook|CRC Handbook|DIPPR|Perry|PubChem|Yaws|Poling|GNU Octave|NumPy|SciPy|Matplotlib|Tosetto|Verhulst|Parshall|Langmuir|Freundlich|Monod|Margules|Arrhenius|Glauber|Blaine|Portaria \d+\/\d+|Txy|soft-SAFT|Simula Fácil|ChemSep|Juan[^,.;)]*|UFSJ|São João del-Rei|São Paulo|Conceição[\w ]*|Gonçalves|Peçanha|\{\{\s*\w+\s*\}\}/g, ' ');
}
function neutro(s) {
  const t = semNomes(s).replace(/<\/?\d+\/?>/g, ' ');
  if (!/[A-Za-zÀ-ÿ]{2,}/.test(t)) return true;                                   // números, símbolos, fórmulas curtas
  if (/^[a-z0-9-]+(?:\s+[a-z0-9-]+)*$/.test(t.trim()) && (t.match(/[a-z0-9]-[a-z0-9]/g) || []).length >= 2) return true; // identificadores (slugs de exemplos)
  if (/=\"|&\w+;|<\w+|\b(?:hsl|translateY|exp)\(|font-size|prefers-|\((?:hover|pointer):|use strict|^\s*(?:top|middle|bottom) (?:left|right|center)\s*$|^\s*(?:Jet|Esc|chip)\b/.test(t)) return true; // código, CSS, posições do Plotly
  if (/[\[\]#]|:not\(|\w\(\{\{/.test(t) || /^(?:Backspace|Delete|Tab|Enter|Escape|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End)$/.test(t.trim())) return true; // seletores, CSS, teclas
  const resto = t.replace(/\b(?:[A-Z][a-z]?\d*[₀-₉]*)+\b/g, ' ')                  // fórmulas químicas (CaCO₃, KCl)
    .replace(/\b(?:PC-SAFT|SAFT|NRTL|UNIQUAC|UNIFAC|Peng-Robinson|Soave|Redlich-Kwong|Antoine|Raoult|Henry|Wilson|Rittinger|Bond|Kick|Rosin|Rammler|Tromp|Codex|Ergun|Darcy|Weisbach|Colebrook|Moody|Reynolds|Prandtl|Nusselt|Sherwood|Schmidt|Fenske|Underwood|Gilliland|Kirkbride|McCabe|Thiele|Ponchon|Savarit|Kremser|Plotly|MATLAB|Python|Gemini|OpenAI|GitHub|CSV|PNG|SVG|PDF|HTML|JSON|PFD|HMB|LLE|VLE|VLLE|SLE|EOS|CEOS|COP|NPSH|LMTD|NTU|HETP|HTU|DMS|PCI|CSTR|PFR|pH|RPM|rpm|kW|MW|kJ|MJ|kWh|Nm³|kmol|mol|kg|mg|µm|mm|cm|m|h|min|s|bar|kPa|MPa|Pa|atm|psi|K|°C|W|ppm|eq|kcal|cal|L|mL|g|t|x|y|z|v|n|T|P|Q|V|N|Re|Pr|Nu|Sh|Sc|Kc|Ka|Kp|Kw|in|out|max|min|ln|log|exp|sin|cos|vs)\b/gi, ' ');
  return !/[A-Za-zÀ-ÿ]{3,}/.test(resto);
}
function coincidencia(l, a, b) {
  if (a !== b) return null;
  if (neutro(b)) return 'neutro';
  const palavras = semNomes(b).replace(/<\/?\d+\/?>/g, ' ').split(/\s+/).filter(Boolean);
  if (IGUAIS[l].test(palavras.join(' '))) return 'legítima';
  // espanhol: sem grafia nem palavra exclusiva do português, o texto igual é uma grafia válida em espanhol (revisão humana confirma)
  if (l === 'es-ES' && !PT_SO.test(' ' + semNomes(b).toLowerCase() + ' ')) return 'legítima';
  return 'suspeita';
}

function fim() {
  const saida = { resumo, achados };
  const i = process.argv.indexOf('--json');
  if (i > 0 && process.argv[i + 1]) fs.writeFileSync(process.argv[i + 1], JSON.stringify(saida, null, 1) + '\n');
  if (resumo.idiomas) for (const l of ALVOS) {
    const r = resumo.idiomas[l]; if (!r) continue;
    const leg = r.coincidencias.filter(x => x.tipo === 'legítima').length, neu = r.coincidencias.filter(x => x.tipo === 'neutro').length;
    console.log(l.padEnd(6), 'traduzidas', r.traduzidas, '· pendentes (fallback pt-BR)', r.pendentes, '· cobertura', r.cobertura,
      '· iguais ao pt:', r.iguaisAoPt, '(neutras', neu + ', legítimas', leg + ', suspeitas', (r.iguaisAoPt - neu - leg) + ')');
    const g = Object.entries(r.pendentesPorGrupo).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([a, b]) => a + ' ' + b).join(', ');
    if (g) console.log('       pendentes por grupo:', g);
  }
  if (resumo.textosNoCodigo) console.log('textos no código:', resumo.textosNoCodigo, '· chaves no pt-BR:', resumo.chaves);
  for (const n of ['ERRO', 'AVISO']) {
    console.log('\n' + n + ': ' + achados[n].length);
    achados[n].slice(0, n === 'ERRO' ? 200 : 40).forEach(x => console.log('  ' + x));
    if (achados[n].length > (n === 'ERRO' ? 200 : 40)) console.log('  … (lista completa com --json)');
  }
  process.exit(achados.ERRO.length ? 1 : 0);
}
fim();
