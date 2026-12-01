#!/usr/bin/env node
/* Copia o i18next (tools/i18n/node_modules) e a fonte tools/i18n/fonte/i18n.js para dentro de
   index.html e simulador.html, entre os marcadores <!-- i18n:inicio --> e <!-- i18n:fim -->.
   Uso: (cd tools/i18n && npm install) && node tools/i18n/embutir.js */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');
const DIR_I18NEXT = path.join(__dirname, 'node_modules', 'i18next');
const i18next = fs.readFileSync(path.join(DIR_I18NEXT, 'dist', 'umd', 'i18next.min.js'), 'utf8').trim();
const versao = JSON.parse(fs.readFileSync(path.join(DIR_I18NEXT, 'package.json'), 'utf8')).version;
const fonte = fs.readFileSync(path.join(__dirname, 'fonte', 'i18n.js'), 'utf8').trim();
if (/<\/script/i.test(i18next + fonte)) throw new Error('o código não pode conter </script');
const bloco = '<!-- i18n:inicio (gerado por tools/i18n/embutir.js: não edite aqui) -->\n' +
  '<script>/* js/i18next.min.js — i18next ' + versao + ', licença MIT, https://www.i18next.com */\n' + i18next + '\n</script>\n' +
  '<script>' + fonte + '\n</script>\n<!-- i18n:fim -->';
for (const f of ['index.html', 'simulador.html']) {
  const p = path.join(RAIZ, f);
  let h = fs.readFileSync(p, 'utf8');
  const re = /<!-- i18n:inicio[\s\S]*?<!-- i18n:fim -->/;
  if (re.test(h)) h = h.replace(re, () => bloco);
  else {
    // primeira vez: logo depois do script do tema (o primeiro </script> do <head>)
    const i = h.indexOf('</script>') + '</script>'.length;
    h = h.slice(0, i) + '\n' + bloco + h.slice(i);
  }
  fs.writeFileSync(p, h);
  console.log('ok', f);
}
