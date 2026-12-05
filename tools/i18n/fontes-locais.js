#!/usr/bin/env node
/* Fontes servidas pelo próprio site (pasta fontes/), no lugar do Google Fonts.
   Motivo: fonts.googleapis.com é bloqueado na China; como a folha de estilos do Google ficava no <head>, o navegador
   esperava por ela antes de mostrar a página. Com as fontes aqui, a página abre igual no mundo todo.
   Uso: cd tools/i18n && npm install && node fontes-locais.js
   Copia os .woff2 (subconjuntos latin e latin-ext: português, espanhol e inglês; o chinês usa a fonte do sistema)
   de @fontsource para fontes/ e escreve as regras @font-face entre <!-- fontes:inicio --> e <!-- fontes:fim -->
   em index.html, simulador.html e zh/index.html (este com ../fontes/). */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '../..'), FS = path.join(__dirname, 'node_modules/@fontsource');
const SUBS = ['latin-ext', 'latin'];
// família (nome do pacote) → pesos usados em cada página
const PAGINAS = {
  'index.html': { 'ibm-plex-sans': [400, 500, 600], nunito: [800, 900] },
  'simulador.html': { 'ibm-plex-sans': [400, 500, 600], 'ibm-plex-sans-condensed': [500, 600], 'ibm-plex-mono': [400, 500], nunito: [700, 800, 900] },
  'zh/index.html': { nunito: [800, 900] },
  'professors/index.html': { nunito: [800, 900] }
};
fs.mkdirSync(path.join(RAIZ, 'fontes'), { recursive: true });
const usados = new Set();
for (const [pag, fams] of Object.entries(PAGINAS)) {
  const arq = path.join(RAIZ, pag); if (!fs.existsSync(arq)) { console.log('sem', pag); continue; }
  const pre = pag.includes('/') ? '../fontes/' : 'fontes/';
  const regras = [];
  for (const [fam, pesos] of Object.entries(fams)) for (const p of pesos) {
    const css = fs.readFileSync(path.join(FS, fam, p + '.css'), 'utf8');
    for (const sub of SUBS) {
      const nome = fam + '-' + sub + '-' + p + '-normal';
      const m = css.match(new RegExp('/\\* ' + nome + ' \\*/\\s*@font-face \\{([^}]*)\\}'));
      if (!m) throw new Error('sem ' + nome);
      const familia = m[1].match(/font-family: '([^']+)'/)[1], faixa = m[1].match(/unicode-range: ([^;]+);/)[1];
      fs.copyFileSync(path.join(FS, fam, 'files', nome + '.woff2'), path.join(RAIZ, 'fontes', nome + '.woff2')); usados.add(nome + '.woff2');
      regras.push("@font-face{font-family:'" + familia + "';font-style:normal;font-display:swap;font-weight:" + p +
        ";src:url(" + pre + nome + ".woff2) format('woff2');unicode-range:" + faixa + '}');
    }
  }
  const bloco = '<!-- fontes:inicio (gerado por tools/i18n/fontes-locais.js; não editar à mão) -->\n<style>\n' + regras.join('\n') + '\n</style>\n<!-- fontes:fim -->';
  let s = fs.readFileSync(arq, 'utf8');
  if (/<!-- fontes:inicio[\s\S]*?<!-- fontes:fim -->/.test(s)) s = s.replace(/<!-- fontes:inicio[\s\S]*?<!-- fontes:fim -->/, bloco);
  else {   // primeira vez: troca as três linhas do Google Fonts
    const g = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\n<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/;
    if (!g.test(s)) throw new Error(pag + ': não achei o bloco do Google Fonts nem os marcadores');
    s = s.replace(g, bloco);
  }
  fs.writeFileSync(arq, s); console.log('ok', pag, regras.length, 'regras');
}
for (const f of fs.readdirSync(path.join(RAIZ, 'fontes'))) if (f.endsWith('.woff2') && !usados.has(f)) fs.unlinkSync(path.join(RAIZ, 'fontes', f));
