#!/usr/bin/env node
/* Prepara um avião da paleta do Laboratório de CFD a partir de um .stl.
   node tools/aeronaves/gerar.js <arquivo.stl> <nome> [triângulos=20000] [frente=-x] [cima=z]
       → escreve aviao-<nome>.bin na raiz do site: nariz em −x, cima em +z, comprimento 1.
   Usa o leitor e o simplificador do próprio simulador (lcDem), para o modelo ficar igual ao de quem importa o .stl.
   Formato: Uint32 vértices, Uint32 triângulos, Float32 × 6 (mínimos e máximos), Uint16 × 3 por vértice, Uint16 × 3 por triângulo. */
'use strict';
const fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '..', '..');
const [arq, nome, alvo = '20000', frente = '-x', cima = 'z'] = process.argv.slice(2); if (!arq || !/^[a-z0-9-]+$/.test(nome || '')) { console.error('uso: node tools/aeronaves/gerar.js <arquivo.stl> <nome> [triângulos] [frente] [cima]'); process.exit(1); }
const h = fs.readFileSync(path.join(R, 'simulador.html'), 'utf8'), a = h.indexOf('  function lcDem()'), b = h.indexOf('\n  }\n', a), D = new Function(h.slice(a, b + 4) + '\nreturn lcDem();')();
const buf = fs.readFileSync(arq), V = D.lerSTL(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), c = D.corrige(V, () => false, +alvo), W = c.V.slice();
const ex = { x: 0, y: 1, z: 2 }, f = [0, 0, 0], u = [0, 0, 0]; f[ex[frente.slice(-1)]] = frente[0] === '-' ? 1 : -1; u[ex[cima.slice(-1)]] = cima[0] === '-' ? -1 : 1; const l = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
for (let i = 0; i < W.length; i += 3) { const p = [c.V[i], c.V[i + 1], c.V[i + 2]]; [f, l, u].forEach((e, k) => { W[i + k] = e[0] * p[0] + e[1] * p[1] + e[2] * p[2]; }); }
const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30]; for (let i = 0; i < W.length; i++) { lo[i % 3] = Math.min(lo[i % 3], W[i]); hi[i % 3] = Math.max(hi[i % 3], W[i]); } const L = hi[0] - lo[0], md = [lo[0], (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
const q = new Map(), P = [], T = [], tam = [0, 1, 2].map(k => (hi[k] - lo[k]) || 1); for (let i = 0; i < W.length; i += 9) { const t = [0, 1, 2].map(k => { const p = [0, 1, 2].map(e => Math.round((W[i + 3 * k + e] - lo[e]) / tam[e] * 65535)), s = p.join(); if (!q.has(s)) { q.set(s, P.length / 3); P.push(...p); } return q.get(s); }); if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) T.push(...t); }
const nv = P.length / 3; if (nv > 65535) throw new Error('vértices demais: ' + nv); const o = Buffer.alloc(32 + 2 * P.length + 2 * T.length); o.writeUInt32LE(nv, 0); o.writeUInt32LE(T.length / 3, 4); [0, 1, 2].forEach(k => { o.writeFloatLE((lo[k] - md[k]) / L, 8 + 4 * k); o.writeFloatLE((hi[k] - md[k]) / L, 20 + 4 * k); }); P.forEach((v, i) => o.writeUInt16LE(v, 32 + 2 * i)); T.forEach((v, i) => o.writeUInt16LE(v, 32 + 2 * P.length + 2 * i));
fs.writeFileSync(path.join(R, 'aviao-' + nome + '.bin'), o); console.log('aviao-' + nome + '.bin:', nv, 'vértices,', T.length / 3, 'triângulos,', (o.length / 1024).toFixed(0), 'kB; do arquivo:', JSON.stringify(c.rel), '; envergadura ÷ comprimento', ((hi[1] - lo[1]) / L).toFixed(3), '; altura ÷ comprimento', ((hi[2] - lo[2]) / L).toFixed(3));
