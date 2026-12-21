/* Roteiros de aula do SIMULA FÁCIL IA (desde a versão 5.46.0), para professor.html.
   Cada roteiro tem um ou mais cenários (fluxograma base + mudanças de parâmetros), as leituras que alimentam o gabarito
   e o texto (objetivos, passos, perguntas, respostas). Nas respostas, {id} vira o valor lido no simulador.
   Para gerar a página: bash tools/professor/gerar.sh (veja docs/professor.md).

   cenario: { base: <chave de exemplo> ou fs: <fluxograma>, mods: { <bloco>: { <parâmetro>: valor } } }
   leitura: { id, cen, bloco, rotulo (regex), parte } ou { id, cen, corrente, campo: 'T' | 'frac' | 'rend', comp, comps }
            ou { id, expr } (conta com outras leituras); casas: casas decimais no texto
   Material didático sob CC BY 4.0 (veja README.md). */
'use strict';

const S = (id, from, fromPort, to, toPort, name) => ({ id, name: name || id, from, fromPort, to, toPort });
const feedMolar = (T, P, flow, comp) => ({ T, P, vf: '', flow, flowUnit: 'kmol/h', basis: 'molar', solvent: '', composition: comp });
const feedMassa = (T, P, kgs, comp) => ({ T, P, vf: '', flow: kgs, flowUnit: 'kg/s', basis: 'molar', solvent: '', composition: comp });
const feedConc = comp => ({ T: 25, P: 1.5, vf: '', flow: 2, flowUnit: 'L/s', basis: 'concentração (mol/L)', solvent: 'water', composition: comp });
const RX = (stoich, orders, k) => ({ stoich, orders, k, Tref: 25, Ea: 0, dH: 0 });
const reator = (nome, tipo, params, comps, rxs) => ({
  name: nome, components: comps, model: 'NRTL',
  blocks: [{ id: 'F', type: 'feed', name: 'Alimentação (2 L/s, C_A0 = 2 mol/L)', params: feedConc({ 'comp-A': 2 }) },
    { id: 'R', type: tipo, name: tipo === 'cstr' ? 'CSTR R-101' : 'PFR R-102', params: Object.assign(params, { reactions: rxs }) },
    { id: 'P', type: 'product', name: 'Produto', params: {} }],
  streams: [S('S1', 'F', 'out', 'R', 'in', '1'), S('S2', 'R', 'out', 'P', 'in', '2')] });
const CSTR = V => ({ V, mode: 'contínuo', start: 'regime permanente', thermal: 'isotérmico', T: 25 });
const PFR = V => ({ V, D: 0.2, mode: 'permanente', start: 'regime permanente', phase: 'líquida', thermal: 'isotérmico', T: 25, cells: 60 });
const CONV = '^Conversão de Componente genérico A';

const FLASH = {
  name: 'Flash benzeno–tolueno', components: ['benzene', 'toluene'], model: 'IDEAL',
  blocks: [{ id: 'F', type: 'feed', name: 'Benzeno–tolueno 50/50', params: feedMolar(25, 1.01325, 100, { benzene: 0.5, toluene: 0.5 }) },
    { id: 'V', type: 'flash', name: 'Vaso flash V-101', params: { mode: 'T e P', T: 95, P: 1.01325, vf: 0.5 } },
    { id: 'PV', type: 'product', name: 'Vapor', params: {} }, { id: 'PL', type: 'product', name: 'Líquido', params: {} }],
  streams: [S('S1', 'F', 'out', 'V', 'in', '1'), S('S2', 'V', 'vapor', 'PV', 'in', 'Vapor'), S('S3', 'V', 'liquid', 'PL', 'in', 'Líquido')] };

const TROCADOR = {
  name: 'Trocador casco e tubo água–água', components: ['water'], model: 'IDEAL',
  blocks: [{ id: 'FQ', type: 'feed', name: 'Água quente (2 kg/s, 90 °C)', params: feedMassa(90, 2, 2, { water: 1 }) },
    { id: 'FF', type: 'feed', name: 'Água fria (3 kg/s, 20 °C)', params: feedMassa(20, 2, 3, { water: 1 }) },
    { id: 'X', type: 'hx_shell', name: 'Trocador E-101', params: { spec: 'T saída quente', value: 50, U: 800, shellPasses: '1', tubePasses: '2' } },
    { id: 'PQ', type: 'product', name: 'Quente (saída)', params: {} }, { id: 'PF', type: 'product', name: 'Fria (saída)', params: {} }],
  streams: [S('S1', 'FQ', 'out', 'X', 'hot_in', '1'), S('S2', 'FF', 'out', 'X', 'cold_in', '2'), S('S3', 'X', 'hot_out', 'PQ', 'in', '3'), S('S4', 'X', 'cold_out', 'PF', 'in', '4')] };

const MCCABE = {
  name: 'McCabe–Thiele etanol–água', components: ['ethanol', 'water'], model: 'NRTL',
  blocks: [{ id: 'F', type: 'feed', name: 'Alimentação (10 % de etanol)', params: Object.assign(feedMolar('', 1.01325, 100, { ethanol: 0.1, water: 0.9 }), { vf: 0 }) },
    { id: 'T1', type: 'column_reflux', name: 'Coluna T-101', params: { R: 2.5, Qpre: 0, lk: 'ethanol', hk: 'water', xD: 0.8, xB: 0.01, q: 1, N: 20, Nf: 10,
      vle: 'Margules + Antoine (como no código original)', A12: 1.6022, A21: 0.7947, ant1: '8.04494 1554.3 222.65', ant2: '8.07131 1730.63 233.426', P: 1.01325 } },
    { id: 'D', type: 'product', name: 'Destilado', params: {} }, { id: 'W', type: 'product', name: 'Fundo', params: {} }],
  streams: [S('S1', 'F', 'out', 'T1', 'feed', '1'), S('S2', 'T1', 'distillate', 'D', 'in', 'D'), S('S3', 'T1', 'bottoms', 'W', 'in', 'W')] };

const RX1 = [RX({ 'comp-A': -1, 'comp-B': 1 }, { 'comp-A': 1 }, 0.01)];
const RXS = [RX({ 'comp-A': -1, 'comp-B': 1 }, { 'comp-A': 1 }, 0.035), RX({ 'comp-B': -1, 'comp-C': 1 }, { 'comp-B': 1 }, 0.01)];
const ABC = ['water', 'comp-A', 'comp-B', 'comp-C'];
const rendB = cen => ({ cen, corrente: 'S2', campo: 'rend', comp: 'comp-B', comps: ['comp-A', 'comp-B', 'comp-C'], casas: 3 });

module.exports = [
  /* ================================================================ termodinâmica */
  { id: 'T1', tema: 'Termodinâmica', titulo: 'Equilíbrio líquido–vapor: ponto de bolha, ponto de orvalho e flash',
    duracao: '50 min', disciplina: 'Termodinâmica II, Operações Unitárias',
    objetivos: ['Localizar os pontos de bolha e de orvalho de uma mistura binária ideal.', 'Resolver um flash isotérmico e conferir a regra da alavanca.', 'Ver o efeito da pressão sobre o equilíbrio.'],
    conceitos: 'Mistura ideal de benzeno e tolueno (lei de Raoult: y·P = x·Psat). Entre a temperatura de bolha e a de orvalho, a mistura se separa em vapor, mais rico no componente mais volátil (o benzeno), e líquido.',
    abrir: [{ rotulo: 'Abrir o flash no simulador', fs: FLASH }],
    cenarios: { base: { fs: FLASH }, bolha: { fs: FLASH, mods: { V: { mode: 'Fração vaporizada', vf: 0 } } }, orvalho: { fs: FLASH, mods: { V: { mode: 'Fração vaporizada', vf: 1 } } },
      bolha2: { fs: FLASH, mods: { V: { mode: 'Fração vaporizada', vf: 0, P: 2.0265 } } } },
    leituras: [{ id: 'Tb', cen: 'bolha', bloco: 'V', rotulo: '^Temperatura$', casas: 1 }, { id: 'To', cen: 'orvalho', bloco: 'V', rotulo: '^Temperatura$', casas: 1 },
      { id: 'beta', cen: 'base', bloco: 'V', rotulo: '^Fração vaporizada$', casas: 3 }, { id: 'y', cen: 'base', corrente: 'S2', campo: 'frac', comp: 'benzene', casas: 3 },
      { id: 'x', cen: 'base', corrente: 'S3', campo: 'frac', comp: 'benzene', casas: 3 }, { id: 'alav', expr: '(0.5 - x) / (y - x)', casas: 3 },
      { id: 'Tb2', cen: 'bolha2', bloco: 'V', rotulo: '^Temperatura$', casas: 1 }],
    passos: ['Abra o flash no simulador. A alimentação tem 100 kmol/h de benzeno–tolueno 50/50 e o vaso V-101 está a 95 °C e 1 atm. Clique em Simular.',
      'Clique no vaso V-101 e veja nos resultados a fração vaporizada; clique nas correntes Vapor e Líquido para ver as composições.',
      'No V-101, troque a especificação para "Fração vaporizada" e use 0 (líquido saturado): a temperatura calculada é a de bolha. Depois use 1 (vapor saturado): é a de orvalho.',
      'Volte para fração vaporizada 0 e mude a pressão do vaso para 2,0265 bar (2 atm).'],
    perguntas: [
      { p: 'Quais são as temperaturas de bolha e de orvalho da mistura 50/50 a 1 atm? Entre elas, o que acontece com a mistura?',
        r: 'Bolha: {Tb} °C. Orvalho: {To} °C. Entre as duas, há vapor e líquido em equilíbrio, e a temperatura sobe à medida que a mistura vaporiza.' },
      { p: 'A 95 °C e 1 atm, que fração da alimentação vaporiza? Quais as frações de benzeno no vapor e no líquido? Por que são diferentes?',
        r: 'β = {beta}; y(benzeno) = {y}; x(benzeno) = {x}. O benzeno é mais volátil (tem maior pressão de vapor), por isso se concentra no vapor.' },
      { p: 'Confira à mão a regra da alavanca: β = (z − x)/(y − x), com z = 0,5.',
        r: '(0,5 − {x})/({y} − {x}) = {alav}, igual à fração vaporizada do simulador.' },
      { p: 'Com o vaso a 2 atm, qual é a nova temperatura de bolha? Explique o sentido da mudança.',
        r: '{Tb2} °C. Com P maior, é preciso temperatura maior para que a soma x·Psat alcance P (as pressões de vapor crescem com T).' }] },

  { id: 'T2', tema: 'Termodinâmica', titulo: 'Ciclo de Rankine: eficiência térmica e efeito da turbina e do condensador',
    duracao: '100 min', disciplina: 'Termodinâmica I e II',
    objetivos: ['Calcular trabalho, calor e eficiência de um ciclo de Rankine simples.', 'Ver o efeito da eficiência isentrópica da turbina.', 'Ver o efeito da pressão de condensação.'],
    conceitos: 'Vapor a 80 bar e 550 °C expande numa turbina até 0,1 bar, condensa até líquido saturado, é bombeado a 80 bar e volta a ser aquecido na caldeira. Eficiência térmica: η = (Ẇ_turbina − Ẇ_bomba)/Q̇_caldeira. Propriedades da água pelas tabelas de vapor (IAPWS-IF97).',
    abrir: [{ rotulo: 'Abrir o ciclo de Rankine no simulador', exemplo: 'ciclo-rankine-simples' }],
    cenarios: { base: { base: 'ciclo-rankine-simples' }, ideal: { base: 'ciclo-rankine-simples', mods: { TB: { eff: 1 } } },
      cond02: { base: 'ciclo-rankine-simples', mods: { TB: { P: 0.2 } } } },
    leituras: [{ id: 'Wt', cen: 'base', bloco: 'TB', rotulo: '^Potência da turbina', casas: 1 }, { id: 'Wb', cen: 'base', bloco: 'TB', rotulo: '^Potência da bomba', casas: 2 },
      { id: 'Qe', cen: 'base', bloco: 'TB', rotulo: '^Calor fornecido na caldeira', casas: 1 }, { id: 'eta', cen: 'base', bloco: 'TB', rotulo: '^Eficiência térmica', casas: 1 },
      { id: 'x2', cen: 'base', bloco: 'TB', rotulo: '^Saída real \\(2\\): título', casas: 3 }, { id: 'bwr', expr: 'Wb / Wt', casas: 4 },
      { id: 'etaI', cen: 'ideal', bloco: 'TB', rotulo: '^Eficiência térmica', casas: 1 }, { id: 'x2I', cen: 'ideal', bloco: 'TB', rotulo: '^Saída real \\(2\\): título', casas: 3 },
      { id: 'eta02', cen: 'cond02', bloco: 'TB', rotulo: '^Eficiência térmica', casas: 1 }],
    passos: ['Abra o ciclo de Rankine no simulador e clique em Simular. A vazão de vapor é 1 kg/s.',
      'Clique na turbina TB-101: os resultados trazem a tabela do ciclo (potências, calores e eficiência) e o diagrama T–s.',
      'Mude a eficiência isentrópica da turbina de 0,87 para 1 e simule de novo. Anote e volte para 0,87.',
      'Mude a pressão de saída da turbina (pressão do condensador) de 0,1 para 0,2 bar e simule de novo.'],
    perguntas: [
      { p: 'Quais são a potência da turbina, a potência da bomba e o calor fornecido na caldeira? Calcule a eficiência térmica e compare com o simulador.',
        r: 'Ẇ_t = {Wt} kW; Ẇ_b = {Wb} kW; Q̇ = {Qe} kW. η = ({Wt} − {Wb})/{Qe} = {eta} %.' },
      { p: 'Qual a razão de trabalho reverso Ẇ_b/Ẇ_t? Por que ela é tão pequena num ciclo a vapor?',
        r: '{bwr}. A bomba comprime líquido, de volume específico cerca de mil vezes menor que o do vapor, e o trabalho de compressão é ∫v·dP.' },
      { p: 'Qual o título do vapor na saída da turbina real? E com a turbina ideal (eficiência 1), qual o título e a eficiência do ciclo?',
        r: 'Real: título {x2}. Ideal: título {x2I} e η = {etaI} %. As perdas da turbina reduzem o trabalho e deixam o vapor de saída mais seco (o atrito aquece o vapor).' },
      { p: 'Com o condensador a 0,2 bar, qual a eficiência? Por que ela cai?',
        r: 'η = {eta02} % (era {eta} %). A temperatura de condensação sobe (rejeita-se calor a temperatura mais alta), e a turbina tem menos queda de entalpia para aproveitar.' }] },

  /* ================================================================ reatores */
  { id: 'R1', tema: 'Reatores', titulo: 'CSTR × PFR: conversão e volume para uma reação de 1ª ordem',
    duracao: '50 min', disciplina: 'Cálculo de Reatores I',
    objetivos: ['Comparar CSTR e PFR com o mesmo tempo espacial.', 'Conferir as equações de projeto de 1ª ordem.', 'Dimensionar o volume para 90 % de conversão.'],
    conceitos: 'Reação A → B em fase líquida, −r_A = k·C_A com k = 0,01 s⁻¹, vazão de 2 L/s e C_A0 = 2 mol/L. Tempo espacial τ = V/Q. CSTR: X = kτ/(1 + kτ). PFR: X = 1 − e^(−kτ).',
    abrir: [{ rotulo: 'Abrir o CSTR', fs: reator('CSTR, 1ª ordem', 'cstr', CSTR(0.2), ['water', 'comp-A', 'comp-B'], RX1) },
      { rotulo: 'Abrir o PFR', fs: reator('PFR, 1ª ordem', 'pfr', PFR(0.2), ['water', 'comp-A', 'comp-B'], RX1) }],
    cenarios: { c: { fs: reator('CSTR', 'cstr', CSTR(0.2), ['water', 'comp-A', 'comp-B'], RX1) }, p: { fs: reator('PFR', 'pfr', PFR(0.2), ['water', 'comp-A', 'comp-B'], RX1) },
      c9: { fs: reator('CSTR', 'cstr', CSTR(1.8), ['water', 'comp-A', 'comp-B'], RX1) }, p9: { fs: reator('PFR', 'pfr', PFR(0.4605), ['water', 'comp-A', 'comp-B'], RX1) } },
    leituras: [{ id: 'Xc', cen: 'c', bloco: 'R', rotulo: CONV, casas: 3 }, { id: 'Xp', cen: 'p', bloco: 'R', rotulo: CONV, casas: 3 },
      { id: 'Xc9', cen: 'c9', bloco: 'R', rotulo: CONV, casas: 3 }, { id: 'Xp9', cen: 'p9', bloco: 'R', rotulo: CONV, casas: 3 }],
    passos: ['Abra o CSTR (V = 0,2 m³) e clique em Simular. Leia a conversão de A nos resultados do reator.',
      'Abra o PFR (também V = 0,2 m³) e faça o mesmo.',
      'No CSTR, mude o volume para 1,8 m³; no PFR, para 0,4605 m³. Simule os dois.'],
    perguntas: [
      { p: 'Qual o tempo espacial dos dois reatores? Quais as conversões no CSTR e no PFR?',
        r: 'τ = 0,2 m³ / 0,002 m³/s = 100 s nos dois. CSTR: X = {Xc}; PFR: X = {Xp}.' },
      { p: 'Confira as duas conversões com as equações de projeto.',
        r: 'CSTR: 1·100·0,01/(1 + 1) = 0,500. PFR: 1 − e^(−1) = 0,632. Os valores do simulador batem.' },
      { p: 'Calcule à mão o volume de cada reator para 90 % de conversão e confira no simulador.',
        r: 'CSTR: τ = X/[k(1 − X)] = 900 s, V = 1,8 m³ (simulador: X = {Xc9}). PFR: τ = −ln(1 − X)/k = 230,3 s, V = 0,4605 m³ (simulador: X = {Xp9}). O CSTR precisa de quase 4 vezes o volume.' },
      { p: 'Por que o PFR converte mais com o mesmo volume, para esta reação?',
        r: 'No CSTR todo o volume opera na concentração de saída, a mais baixa; no PFR a concentração cai aos poucos, e a velocidade média (k·C_A) é maior. Para ordem positiva, o PFR sempre ganha.' }] },

  { id: 'R2', tema: 'Reatores', titulo: 'Reações em série no PFR: o tamanho certo para o produto intermediário',
    duracao: '100 min', disciplina: 'Cálculo de Reatores I e II',
    objetivos: ['Ver o rendimento do intermediário B passar por um máximo.', 'Calcular o tempo espacial ótimo de reações em série.', 'Discutir seletividade × conversão.'],
    conceitos: 'Reações A → B → C, de 1ª ordem, com k₁ = 0,035 s⁻¹ e k₂ = 0,01 s⁻¹, em PFR isotérmico com 2 L/s. Rendimento de B: C_B/C_A0 = k₁/(k₂ − k₁)·(e^(−k₁τ) − e^(−k₂τ)). O máximo fica em τ_ótimo = ln(k₂/k₁)/(k₂ − k₁).',
    abrir: [{ rotulo: 'Abrir o PFR com reações em série', fs: reator('PFR, A → B → C', 'pfr', PFR(0.1), ABC, RXS) }],
    cenarios: { v025: { fs: reator('', 'pfr', PFR(0.025), ABC, RXS) }, v05: { fs: reator('', 'pfr', PFR(0.05), ABC, RXS) }, v1: { fs: reator('', 'pfr', PFR(0.1), ABC, RXS) },
      v2: { fs: reator('', 'pfr', PFR(0.2), ABC, RXS) }, v4: { fs: reator('', 'pfr', PFR(0.4), ABC, RXS) } },
    leituras: [rendB('v025'), rendB('v05'), rendB('v1'), rendB('v2'), rendB('v4')].map((l, i) => Object.assign(l, { id: 'B' + i })).concat(
      [{ id: 'X1', cen: 'v1', bloco: 'R', rotulo: CONV, casas: 3 }, { id: 'X4', cen: 'v4', bloco: 'R', rotulo: CONV, casas: 3 }]),
    passos: ['Abra o PFR com reações em série (V = 0,1 m³) e clique em Simular.',
      'Clique na corrente de saída: o rendimento de B é a fração de B dividida pela soma das frações de A, B e C (a água fica de fora).',
      'Repita com V = 0,025; 0,05; 0,2 e 0,4 m³ e monte a tabela τ × rendimento de B.'],
    perguntas: [
      { p: 'Monte a tabela de rendimento de B (C_B/C_A0) para τ = 12,5; 25; 50; 100 e 200 s.',
        r: 'τ = 12,5 s: {B0}; 25 s: {B1}; 50 s: {B2}; 100 s: {B3}; 200 s: {B4}.' },
      { p: 'Calcule à mão o tempo espacial ótimo e o rendimento máximo de B. Qual volume de reator isso dá?',
        r: 'τ_ótimo = ln(0,01/0,035)/(0,01 − 0,035) = 50,1 s, V = 0,1 m³. Rendimento máximo = (k₁/k₂)^(k₂/(k₂ − k₁)) = 3,5^(−0,4) = 0,606, que confere com {B2} no simulador.' },
      { p: 'Com V = 0,4 m³, a conversão de A é maior ou menor que com 0,1 m³? E o rendimento de B? O que isso ensina sobre o objetivo do reator?',
        r: 'Conversão: {X4} contra {X1}; rendimento de B: {B4} contra {B2}. Reator grande demais converte mais A, mas transforma o produto B em C: quando B é o produto, o critério é o rendimento, não a conversão.' }] },

  /* ================================================================ calor e energia */
  { id: 'E1', tema: 'Trocadores e energia', titulo: 'Trocador casco e tubo: balanço, MLDT, fator F e área',
    duracao: '100 min', disciplina: 'Transferência de Calor, Operações Unitárias',
    objetivos: ['Fazer o balanço de energia de um trocador água–água.', 'Calcular a média logarítmica e o fator de correção F.', 'Ver como cascos em série e o coeficiente U mudam a área.'],
    conceitos: 'Água quente (2 kg/s) esfria de 90 para 50 °C aquecendo água fria (3 kg/s, 20 °C) num trocador 1–2 (1 passe no casco, 2 nos tubos), com U = 800 W/(m²·K). Q = U·A·F·ΔT_ml, com ΔT_ml calculada em contracorrente e F < 1 corrigindo o escoamento misto.',
    abrir: [{ rotulo: 'Abrir o trocador no simulador', fs: TROCADOR }],
    cenarios: { base: { fs: TROCADOR }, cascos2: { fs: TROCADOR, mods: { X: { shellPasses: '2' } } }, u2: { fs: TROCADOR, mods: { X: { U: 1600 } } } },
    leituras: [{ id: 'Q', cen: 'base', bloco: 'X', rotulo: '^Carga térmica', casas: 1 }, { id: 'Tc', cen: 'base', bloco: 'X', rotulo: '^T saída fria', casas: 1 },
      { id: 'ml', cen: 'base', bloco: 'X', rotulo: '^MLDT', casas: 1 }, { id: 'F', cen: 'base', bloco: 'X', rotulo: '^Fator de correção F', casas: 3 },
      { id: 'A', cen: 'base', bloco: 'X', rotulo: '^Área de troca', casas: 1 }, { id: 'F2', cen: 'cascos2', bloco: 'X', rotulo: '^Fator de correção F', casas: 3 },
      { id: 'A2', cen: 'cascos2', bloco: 'X', rotulo: '^Área de troca', casas: 1 }, { id: 'AU', cen: 'u2', bloco: 'X', rotulo: '^Área de troca', casas: 1 }],
    passos: ['Abra o trocador no simulador e clique em Simular. Clique no trocador E-101 para ver os resultados e o gráfico T × Q.',
      'Mude "Passes no casco" de 1 para 2 (dois cascos em série) e simule. Volte para 1.',
      'Mude o coeficiente global U de 800 para 1600 W/(m²·K) e simule.'],
    perguntas: [
      { p: 'Qual a carga térmica e a temperatura de saída da água fria? Confira com Q = ṁ·c_p·ΔT nos dois lados (c_p ≈ 4,18 kJ/(kg·K)).',
        r: 'Q = {Q} kW; água fria sai a {Tc} °C. Lado quente: 2·4,18·40 ≈ 334 kW; lado frio: 3·4,18·({Tc} − 20) ≈ {Q} kW.' },
      { p: 'Calcule a média logarítmica em contracorrente e compare com o simulador. Qual o fator F e por que ele é menor que 1?',
        r: 'ΔT₁ = 90 − {Tc}, ΔT₂ = 50 − 20 = 30 °C; ΔT_ml = {ml} °C. F = {F}: no trocador 1–2, um dos passes nos tubos anda no mesmo sentido do casco, e a força motriz média fica menor que em contracorrente pura.' },
      { p: 'Qual a área de troca? Confira com A = Q/(U·F·ΔT_ml).',
        r: 'A = {A} m² = {Q}·1000/(800·{F}·{ml}).' },
      { p: 'Com dois cascos em série, o que acontece com F e com a área? E com U dobrado?',
        r: 'Dois cascos: F = {F2} e A = {A2} m² (o arranjo se aproxima da contracorrente). U = 1600: A = {AU} m², a metade, porque A é inversamente proporcional a U.' }] },

  { id: 'E2', tema: 'Trocadores e energia', titulo: 'Pré-aquecimento da carga de uma coluna com corrente de energia',
    duracao: '50 min', disciplina: 'Operações Unitárias, Integração Energética',
    objetivos: ['Usar uma corrente de energia para levar calor a um aquecedor.', 'Ver para onde vai o calor do pré-aquecimento numa coluna.', 'Discutir por que pré-aquecer compensa.'],
    conceitos: 'A carga de uma coluna etanol–água (100 kmol/h, 10 % de etanol, 25 °C) recebe 100 kW num pré-aquecedor ligado a uma corrente de energia E1. A coluna tem 20 estágios, R = 3,15 e D = 12,4 kmol/h. O ponto de bolha da carga é 86,3 °C.',
    abrir: [{ rotulo: 'Abrir o exemplo no simulador', exemplo: 'energia-coluna' }],
    cenarios: { base: { base: 'energia-coluna' }, zero: { base: 'energia-coluna', mods: { E1: { Q: 0 } } }, q50: { base: 'energia-coluna', mods: { E1: { Q: 50 } } } },
    leituras: [{ id: 'T', cen: 'base', bloco: 'H', rotulo: '^Temperatura de saída', casas: 1 }, { id: 'Qr', cen: 'base', bloco: 'T101', rotulo: '^Carga do refervedor', casas: 0 },
      { id: 'Qr0', cen: 'zero', bloco: 'T101', rotulo: '^Carga do refervedor', casas: 0 }, { id: 'Qr50', cen: 'q50', bloco: 'T101', rotulo: '^Carga do refervedor', casas: 0 },
      { id: 'tot', expr: 'Qr + 100', casas: 0 }, { id: 'tot50', expr: 'Qr50 + 50', casas: 0 }],
    passos: ['Abra o exemplo e clique em Simular. Clique no aquecedor HT-1 e na coluna DC-01 para ver os resultados.',
      'Clique na corrente de energia E1 e mude Q para 50 kW; simule. Depois use 0 kW e simule de novo.'],
    perguntas: [
      { p: 'Com 100 kW, a que temperatura a carga entra na coluna? Ela entra como líquido saturado?',
        r: '{T} °C, abaixo do ponto de bolha (86,3 °C): entra como líquido sub-resfriado (q > 1).' },
      { p: 'Anote a carga do refervedor com 0, 50 e 100 kW de pré-aquecimento. Some ao calor do pré-aquecedor. O que você observa?',
        r: '0 kW: Q_r = {Qr0} kW. 50 kW: {Qr50} kW (total {tot50} kW). 100 kW: {Qr} kW (total {tot} kW). A soma fica constante: o calor do pré-aquecedor só substitui o do refervedor, porque o destilado e o fundo não mudam.' },
      { p: 'Se o total não muda, por que pré-aquecer a carga?',
        r: 'Porque o pré-aquecedor trabalha abaixo de 86 °C e pode usar uma fonte de calor mais barata (vapor de baixa pressão, condensado quente ou calor recuperado de outra corrente), enquanto o refervedor, a 100 °C, precisa de vapor mais quente.' }] },

  /* ================================================================ destilação */
  { id: 'D1', tema: 'Destilação', titulo: 'McCabe–Thiele: refluxo mínimo e número de estágios na coluna etanol–água',
    duracao: '100 min', disciplina: 'Operações Unitárias III (Transferência de Massa)',
    objetivos: ['Ler na construção de McCabe–Thiele o refluxo mínimo e os estágios mínimos.', 'Ver como o número de estágios cai com o refluxo.', 'Entender o ponto de pinça tangente do etanol–água.'],
    conceitos: 'Coluna binária com alimentação de 100 kmol/h a 10 % de etanol, como líquido saturado (q = 1), destilado com 80 % e fundo com 1 % de etanol. O equilíbrio vem de Margules + Antoine. Refluxo total dá os estágios mínimos; refluxo mínimo dá infinitos estágios.',
    abrir: [{ rotulo: 'Abrir a coluna no simulador', fs: MCCABE }],
    cenarios: { base: { fs: MCCABE }, r15: { fs: MCCABE, mods: { T1: { R: 1.5 } } }, r4: { fs: MCCABE, mods: { T1: { R: 4 } } } },
    leituras: [{ id: 'Rmin', cen: 'base', bloco: 'T1', rotulo: '^Refluxo mínimo', parte: 0, casas: 3 }, { id: 'Nmin', cen: 'base', bloco: 'T1', rotulo: '^Estágios mínimos', casas: 2 },
      { id: 'N', cen: 'base', bloco: 'T1', rotulo: '^Estágios necessários', parte: 0, casas: 2 }, { id: 'N15', cen: 'r15', bloco: 'T1', rotulo: '^Estágios necessários', parte: 0, casas: 2 },
      { id: 'N4', cen: 'r4', bloco: 'T1', rotulo: '^Estágios necessários', parte: 0, casas: 2 }, { id: 'RR', expr: '2.5 / Rmin', casas: 2 },
      { id: 'Tt', cen: 'base', bloco: 'T1', rotulo: '^T do topo / T do fundo', parte: 0, casas: 1 }, { id: 'Tf', cen: 'base', bloco: 'T1', rotulo: '^T do topo / T do fundo', parte: 1, casas: 1 }],
    passos: ['Abra a coluna no simulador e clique em Simular. Clique na coluna T-101: os resultados trazem o diagrama de McCabe–Thiele.',
      'Leia o refluxo mínimo, os estágios mínimos e os estágios necessários com R = 2,5.',
      'Mude a razão de refluxo para 1,5 e depois para 4, simulando a cada vez.'],
    perguntas: [
      { p: 'Quais o refluxo mínimo e os estágios mínimos? Quanto vale R/Rmín no projeto com R = 2,5?',
        r: 'Rmín = {Rmin}; estágios mínimos (refluxo total) = {Nmin}; R/Rmín = {RR}.' },
      { p: 'No diagrama, onde a reta de operação toca a curva de equilíbrio no refluxo mínimo? Por que não é na alimentação?',
        r: 'A curva do etanol–água é côncava para cima perto do azeótropo: a reta de retificação encosta na curva entre a alimentação e o destilado (pinça tangente), antes de chegar à linha q.' },
      { p: 'Monte a tabela R × estágios necessários (R = 1,5; 2,5; 4). Que compromisso de custo ela mostra?',
        r: 'R = 1,5: {N15}; R = 2,5: {N}; R = 4: {N4} estágios. Mais refluxo exige menos estágios (coluna mais baixa) e mais vapor no refervedor (energia). O ótimo costuma ficar em R = 1,2 a 1,5·Rmín.' },
      { p: 'Quais as temperaturas do topo e do fundo? O fundo tem 99 % de água: por que ele não ferve a 100 °C?',
        r: 'Topo: {Tt} °C; fundo: {Tf} °C. O etanol é muito mais volátil que a água e, na mistura, ainda tem atividade alta (coeficiente de atividade grande a diluição infinita): 1 % dele já baixa o ponto de bolha em cerca de 2,5 °C.' }] },

  { id: 'D2', tema: 'Destilação', titulo: 'Coluna multicomponente pelo método shortcut (Fenske–Underwood–Gilliland)',
    duracao: '50 min', disciplina: 'Operações Unitárias III, Projeto',
    objetivos: ['Usar o método shortcut para pré-dimensionar uma coluna BTX.', 'Ver o efeito da especificação de recuperação.', 'Relacionar R/Rmín e o número de estágios (Gilliland).'],
    conceitos: 'Alimentação de 100 kmol/h de benzeno, tolueno e p-xileno (40/40/20) como líquido saturado, a 1 atm. Chave leve: benzeno; chave pesada: tolueno; recuperações de 99 %. Fenske dá Nmín, Underwood dá Rmín, Gilliland dá N para R = 1,3·Rmín e Kirkbride dá o estágio de alimentação.',
    abrir: [{ rotulo: 'Abrir a coluna BTX no simulador', exemplo: 'fug' }],
    cenarios: { base: { base: 'fug' }, rec: { base: 'fug', mods: { C: { lkRec: 0.999, hkRec: 0.999 } } }, rr15: { base: 'fug', mods: { C: { RRmin: 1.5 } } } },
    leituras: [{ id: 'Nmin', cen: 'base', bloco: 'C', rotulo: '^Nº mínimo de estágios', casas: 2 }, { id: 'Rmin', cen: 'base', bloco: 'C', rotulo: '^Refluxo mínimo', casas: 3 },
      { id: 'N', cen: 'base', bloco: 'C', rotulo: '^Nº de estágios teóricos', casas: 1 }, { id: 'Nf', cen: 'base', bloco: 'C', rotulo: '^Estágio ótimo de alimentação', casas: 0 },
      { id: 'al', cen: 'base', bloco: 'C', rotulo: '^α chave leve', casas: 3 }, { id: 'NminF', expr: 'Math.log(99 * 99) / Math.log(al)', casas: 2 },
      { id: 'NminR', cen: 'rec', bloco: 'C', rotulo: '^Nº mínimo de estágios', casas: 2 }, { id: 'NR', cen: 'rec', bloco: 'C', rotulo: '^Nº de estágios teóricos', casas: 1 },
      { id: 'N15', cen: 'rr15', bloco: 'C', rotulo: '^Nº de estágios teóricos', casas: 1 }],
    passos: ['Abra a coluna BTX e clique em Simular. Clique na coluna T-101 para ver os resultados.',
      'Mude as duas recuperações (chave leve e chave pesada) de 0,99 para 0,999 e simule. Volte para 0,99.',
      'Mude R/Rmín de 1,3 para 1,5 e simule.'],
    perguntas: [
      { p: 'Quais os valores de Nmín, Rmín, N e do estágio de alimentação? Qual a volatilidade relativa benzeno/tolueno usada?',
        r: 'Nmín = {Nmin}; Rmín = {Rmin}; N = {N}; alimentação no estágio {Nf} (contado do topo); α = {al}.' },
      { p: 'Confira a equação de Fenske: Nmín = ln[(d/b)_LK·(b/d)_HK]/ln α.',
        r: 'Com 99 % de recuperação, (d/b)_LK = (b/d)_HK = 99: Nmín = ln(99·99)/ln({al}) = {NminF}.' },
      { p: 'Com recuperações de 99,9 %, quanto aumentam Nmín e N? Comente o custo de especificações apertadas.',
        r: 'Nmín = {NminR} (era {Nmin}) e N = {NR} (era {N}). Cada "9" a mais na recuperação acrescenta estágios, quase na mesma proporção de Fenske.' },
      { p: 'Com R = 1,5·Rmín, quantos estágios? Por que a curva de Gilliland mostra ganhos cada vez menores?',
        r: 'N = {N15} (era {N} com 1,3·Rmín). Perto de Rmín, um pouco mais de refluxo derruba muito o número de estágios; longe dele, o ganho é pequeno e o custo de energia continua subindo.' }] }
];
