/* Casos de validação do SIMULA FÁCIL IA (desde a versão 5.44.0)
   Cada caso é um fluxograma pequeno (alimentação → equipamento → produtos) e uma lista de medidas.
   Uma medida diz de onde tirar o valor no simulador (sim) e com que tolerância comparar com a referência
   independente calculada em referencias.py (CoolProp, chemicals/thermo ou solução analítica).

   sim: { bloco, rotulo (regex do nome do resultado), parte (índice em "a / b") }
        { corrente, campo: 'T' (°C) | 'beta' | 'frac' (comp) | 'razao' (comp / comp2) }
        { expr } — conta com outras medidas do mesmo caso (pelo id)
   tol: { abs } na unidade da medida, ou { rel } (fração: 0,005 = 0,5 %)
   analise (opcional): texto que explica um desvio conhecido; aparece na página quando o caso fica fora da tolerância

   Para rodar tudo: tools/validacao/validar.sh (veja docs/validacao.md). */
'use strict';

const S = (id, from, fromPort, to, toPort, name) => ({ id, name: name || id, from, fromPort, to, toPort });
const feedMolar = (T, P, flow, comp, extra) => Object.assign({ T, P, vf: '', flow, flowUnit: 'kmol/h', basis: 'molar', solvent: '', composition: comp }, extra || {});
const feedMassa = (T, P, kgs, comp, extra) => Object.assign({ T, P, vf: '', flow: kgs, flowUnit: 'kg/s', basis: 'molar', solvent: '', composition: comp }, extra || {});
// alimentação de reator: solução aquosa com concentração do reagente em mol/L, 2 L/s (como os exemplos de CSTR e PFR)
const feedConc = comp => ({ T: 25, P: 1.5, vf: '', flow: 2, flowUnit: 'L/s', basis: 'concentração (mol/L)', solvent: 'water', composition: comp });
const RX = (stoich, orders, k) => ({ stoich, orders, k, Tref: 25, Ea: 0, dH: 0 });

// reator ligado entre alimentação e produto
const reator = (tipo, params, C0, rxs, comps) => ({
  name: 'Validação', components: comps || ['water', 'comp-A', 'comp-B'], model: 'NRTL',
  blocks: [{ id: 'F', type: 'feed', name: 'Alimentação', params: feedConc(C0) },
    { id: 'R', type: tipo, name: 'Reator', params: Object.assign(params, { reactions: rxs }) },
    { id: 'P', type: 'product', name: 'Produto', params: {} }],
  streams: [S('S1', 'F', 'out', 'R', 'in', '1'), S('S2', 'R', 'out', 'P', 'in', '2')] });

// embalagem com CFD: a corrente só completa o fluxograma; nos casos de filme, ela não entra na conta
const embalagem = pk => ({
  name: 'Validação', components: ['nitrogen', 'oxygen'], model: 'IDEAL',
  blocks: [{ id: 'F', type: 'feed', name: 'Ar', params: feedMolar(25, 1.01325, 1, { nitrogen: 0.79, oxygen: 0.21 }) },
    { id: 'E', type: 'cfd_pack', name: 'Embalagem', params: { pk } }, { id: 'P', type: 'product', name: 'Saída', params: {} }],
  streams: [S('S1', 'F', 'out', 'E', 'in', '1'), S('S2', 'E', 'out', 'P', 'in', '2')] });

// vaso flash benzeno–tolueno (ideal: Raoult), 100 kmol/h, 50/50
const flashBT = (mode, extra) => ({
  name: 'Validação', components: ['benzene', 'toluene'], model: 'IDEAL',
  blocks: [{ id: 'F', type: 'feed', name: 'Alimentação', params: feedMolar(25, 1.01325, 100, { benzene: 0.5, toluene: 0.5 }) },
    { id: 'V', type: 'flash', name: 'Flash', params: Object.assign({ mode, P: 1.01325 }, extra) },
    { id: 'PV', type: 'product', name: 'Vapor', params: {} }, { id: 'PL', type: 'product', name: 'Líquido', params: {} }],
  streams: [S('S1', 'F', 'out', 'V', 'in', '1'), S('S2', 'V', 'vapor', 'PV', 'in', '2'), S('S3', 'V', 'liquid', 'PL', 'in', '3')] });

const CSTR = { V: 1, mode: 'contínuo', start: 'regime permanente', thermal: 'isotérmico', T: 25 };
const PFR = { V: 0.1, D: 0.2, mode: 'permanente', start: 'regime permanente', phase: 'líquida', thermal: 'isotérmico', T: 25, cells: 60 };
const CONV = '^Conversão de Componente genérico A';

module.exports = [
  /* ------------------------------------------------------------------ termodinâmica */
  { id: 'T1', area: 'Termodinâmica', titulo: 'Ponto de bolha: benzeno–tolueno (50/50) a 1 atm',
    descricao: 'Vaso flash com fração vaporizada 0 (líquido saturado), modelo ideal (lei de Raoult).',
    ref: 'Lei de Raoult com pressões de vapor da biblioteca chemicals (correlação de Wagner/DIPPR, independentes das do simulador).',
    fs: flashBT('Fração vaporizada', { vf: 0 }),
    medidas: [{ id: 'T', nome: 'Temperatura de bolha', unid: '°C', tol: { abs: 0.3 }, sim: { bloco: 'V', rotulo: '^Temperatura$' } }] },
  { id: 'T2', area: 'Termodinâmica', titulo: 'Ponto de orvalho: benzeno–tolueno (50/50) a 1 atm',
    descricao: 'Vaso flash com fração vaporizada 1 (vapor saturado), modelo ideal.',
    ref: 'Lei de Raoult com pressões de vapor da biblioteca chemicals.',
    fs: flashBT('Fração vaporizada', { vf: 1 }),
    medidas: [{ id: 'T', nome: 'Temperatura de orvalho', unid: '°C', tol: { abs: 0.3 }, sim: { bloco: 'V', rotulo: '^Temperatura$' } }] },
  { id: 'T3', area: 'Termodinâmica', titulo: 'Flash isotérmico: benzeno–tolueno a 95 °C e 1 atm',
    descricao: 'Vaso flash com T e P informadas; equação de Rachford–Rice.',
    ref: 'Rachford–Rice com K = Psat/P (pressões de vapor da biblioteca chemicals).',
    fs: flashBT('T e P', { T: 95 }),
    medidas: [{ id: 'beta', nome: 'Fração vaporizada', unid: '', tol: { abs: 0.01 }, sim: { bloco: 'V', rotulo: '^Fração vaporizada$' } },
      { id: 'y', nome: 'Fração molar de benzeno no vapor', unid: '', tol: { abs: 0.005 }, sim: { corrente: 'S2', campo: 'frac', comp: 'benzene' } },
      { id: 'x', nome: 'Fração molar de benzeno no líquido', unid: '', tol: { abs: 0.005 }, sim: { corrente: 'S3', campo: 'frac', comp: 'benzene' } }] },
  { id: 'T4', area: 'Termodinâmica', titulo: 'Água: de 25 °C (líquida) a vapor a 150 °C, a 1 atm',
    descricao: 'Aquecedor com 1 kg/s de água pura; inclui o calor sensível do líquido, a vaporização e o superaquecimento.',
    ref: 'Entalpias da água pela formulação IAPWS-95 (biblioteca CoolProp).',
    fs: { name: 'Validação', components: ['water'], model: 'IDEAL',
      blocks: [{ id: 'F', type: 'feed', name: 'Água', params: feedMassa(25, 1.01325, 1, { water: 1 }) },
        { id: 'H', type: 'heater', name: 'Aquecedor', params: { mode: 'Temperatura de saída', T: 150, dP: 0 } },
        { id: 'P', type: 'product', name: 'Vapor', params: {} }],
      streams: [S('S1', 'F', 'out', 'H', 'in', '1'), S('S2', 'H', 'out', 'P', 'in', '2')] },
    medidas: [{ id: 'Q', nome: 'Carga térmica', unid: 'kW', tol: { rel: 0.005 }, sim: { bloco: 'H', rotulo: '^Carga térmica$' } }] },
  { id: 'T5', area: 'Termodinâmica', titulo: 'Azeótropo etanol–água a 1 atm (NRTL)',
    descricao: 'Ponto de bolha da mistura com 89,4 % molar de etanol (composição do azeótropo), modelo NRTL do simulador.',
    ref: 'Dado experimental clássico: azeótropo de mínimo a 78,15 °C e 89,4 % molar de etanol (95,6 % em massa), a 101,325 kPa.',
    fs: { name: 'Validação', components: ['ethanol', 'water'], model: 'NRTL',
      blocks: [{ id: 'F', type: 'feed', name: 'Alimentação', params: feedMolar(25, 1.01325, 100, { ethanol: 0.894, water: 0.106 }) },
        { id: 'V', type: 'flash', name: 'Flash', params: { mode: 'Fração vaporizada', vf: 0, P: 1.01325 } },
        { id: 'PV', type: 'product', name: 'Vapor', params: {} }, { id: 'PL', type: 'product', name: 'Líquido', params: {} }],
      streams: [S('S1', 'F', 'out', 'V', 'in', '1'), S('S2', 'V', 'vapor', 'PV', 'in', '2'), S('S3', 'V', 'liquid', 'PL', 'in', '3')] },
    medidas: [{ id: 'T', nome: 'Temperatura de bolha no azeótropo', unid: '°C', tol: { abs: 0.5 }, sim: { bloco: 'V', rotulo: '^Temperatura$' } }] },
  { id: 'T6', area: 'Termodinâmica', titulo: 'Calorímetro de estrangulamento: vapor úmido de 20 bar (título 0,97) até 1 bar',
    descricao: 'Válvula com vapor úmido saturado; a entalpia se conserva e o vapor sai superaquecido.',
    ref: 'IAPWS-95 (CoolProp): h(20 bar, x = 0,97) e o estado de saída a 1 bar com a mesma entalpia.',
    exemplo: 'calorimetro-estrangulamento',
    medidas: [{ id: 'h', nome: 'Entalpia (constante)', unid: 'kJ/kg', tol: { rel: 0.002 }, sim: { bloco: 'VL', rotulo: '^Entalpia' } },
      { id: 'T2', nome: 'Temperatura de saída', unid: '°C', tol: { abs: 0.5 }, sim: { bloco: 'VL', rotulo: '^Temperatura de entrada / saída', parte: 1 } },
      { id: 's2', nome: 'Entropia de saída', unid: 'kJ/(kg·K)', tol: { abs: 0.005 }, sim: { bloco: 'VL', rotulo: '^Entropia na entrada / saída', parte: 1 } }] },
  { id: 'T7', area: 'Termodinâmica', titulo: 'Azeótropo etanol–água a 1 atm (UNIQUAC)',
    descricao: 'O mesmo ponto de bolha com o modelo UNIQUAC. No azeótropo, o vapor tem a composição do líquido.',
    ref: 'Dado experimental clássico: azeótropo a 78,15 °C e 89,4 % molar de etanol, a 101,325 kPa.',
    fs: { name: 'Validação', components: ['ethanol', 'water'], model: 'UNIQUAC',
      blocks: [{ id: 'F', type: 'feed', name: 'Alimentação', params: feedMolar(25, 1.01325, 100, { ethanol: 0.894, water: 0.106 }) },
        { id: 'V', type: 'flash', name: 'Flash', params: { mode: 'Fração vaporizada', vf: 0.001, P: 1.01325 } },
        { id: 'PV', type: 'product', name: 'Vapor', params: {} }, { id: 'PL', type: 'product', name: 'Líquido', params: {} }],
      streams: [S('S1', 'F', 'out', 'V', 'in', '1'), S('S2', 'V', 'vapor', 'PV', 'in', '2'), S('S3', 'V', 'liquid', 'PL', 'in', '3')] },
    medidas: [{ id: 'T', nome: 'Temperatura de bolha no azeótropo', unid: '°C', tol: { abs: 0.3 }, sim: { bloco: 'V', rotulo: '^Temperatura$' } },
      { id: 'y', nome: 'Fração molar de etanol no vapor', unid: '', tol: { abs: 0.01 }, sim: { corrente: 'S2', campo: 'frac', comp: 'ethanol' } }] },
  { id: 'T8', area: 'Termodinâmica', titulo: 'Aquecimento de etanol líquido de 25 a 70 °C',
    descricao: 'Aquecedor com 1000 kg/h de etanol puro, sem mudança de fase.',
    ref: 'Entalpias do etanol a 1 atm pela equação de estado de referência do CoolProp.',
    fs: { name: 'Validação', components: ['ethanol'], model: 'NRTL',
      blocks: [{ id: 'F', type: 'feed', name: 'Etanol', params: { T: 25, P: 1.01325, vf: '', flow: 1000, flowUnit: 'kg/h', basis: 'mássica', composition: { ethanol: 1 } } },
        { id: 'H', type: 'heater', name: 'Aquecedor', params: { mode: 'Temperatura de saída', T: 70, dP: 0 } }, { id: 'P', type: 'product', name: 'Saída', params: {} }],
      streams: [S('S1', 'F', 'out', 'H', 'in', '1'), S('S2', 'H', 'out', 'P', 'in', '2')] },
    medidas: [{ id: 'Q', nome: 'Carga térmica', unid: 'kW', tol: { rel: 0.03 }, sim: { bloco: 'H', rotulo: '^Carga térmica' } }] },

  /* ------------------------------------------------------------------ transferência de massa (CFD) */
  { id: 'M1', area: 'Transferência de massa', titulo: 'Gás que atravessa um filme de PET (CFD, transiente)',
    descricao: 'O₂ puro a 1 atm e 25 °C de um lado e nada do outro; L = 100 µm, D = 4,5·10⁻¹³ m²/s, P = 0,0366 barrer.',
    ref: 'Solução exata da 2ª lei de Fick: tempo de atraso L²/(6D); no permanente, 1ª lei de Fick: J = P·Δp/L.',
    fs: embalagem({ geo: 'filme', mat: 'pet', e: 100, T: 25, yo: 100, yc: 0, gas: 0, tf: 5 }),
    medidas: [{ id: 't', nome: 'Tempo de atraso', unid: 'min', tol: { rel: 0.01 }, sim: { bloco: 'E', rotulo: '^Tempo de atraso medido' } },
      { id: 'J', nome: 'Taxa de permeação', unid: 'cm³/(m²·dia)', tol: { rel: 0.01 }, sim: { bloco: 'E', rotulo: '^Taxa de permeação' } }] },
  { id: 'M2', area: 'Transferência de massa', titulo: 'Difusão com reação de 1ª ordem num filme (CFD)',
    descricao: 'Ar a 25 °C numa face, e a outra encostada no produto; L = 1 mm, D = 1,5·10⁻¹¹ m²/s, k = 2·10⁻⁵ s⁻¹, depois de 96 h.',
    ref: 'Solução exata do permanente: C(L) = C₀/cosh φ e média = C₀·tgh(φ)/φ, com φ = L·√(k/D).',
    fs: embalagem({ geo: 'reage', mat: 'outro', e: 1000, D: 1.5e-11, P: 18.1, T: 25, yo: 20.95, tf: 96, rx: 'k1', kr: 2e-5, C0: 8.6 }),
    medidas: [{ id: 'CL', nome: 'O₂ na face de dentro', unid: 'mol/m³', tol: { rel: 0.01 }, sim: { bloco: 'E', rotulo: '^O₂ na face de dentro, no fim' } },
      { id: 'Cm', nome: 'O₂ médio no filme', unid: 'mol/m³', tol: { rel: 0.01 }, sim: { bloco: 'E', rotulo: '^O₂ médio no material' } }] },

  /* ------------------------------------------------------------------ reatores */
  { id: 'R1', area: 'Reatores', titulo: 'CSTR isotérmico, 1ª ordem: A → B',
    descricao: 'V = 1 m³, Q = 2 L/s (τ = 500 s), k = 0,005 s⁻¹, C_A0 = 2 mol/L, regime permanente.',
    ref: 'Solução analítica: X = kτ / (1 + kτ).',
    fs: reator('cstr', Object.assign({}, CSTR), { 'comp-A': 2 }, [RX({ 'comp-A': -1, 'comp-B': 1 }, { 'comp-A': 1 }, 0.005)]),
    medidas: [{ id: 'X', nome: 'Conversão de A', unid: '', tol: { abs: 0.002 }, sim: { bloco: 'R', rotulo: CONV } }] },
  { id: 'R2', area: 'Reatores', titulo: 'CSTR isotérmico, 2ª ordem: 2A → B',
    descricao: 'τ = 500 s, C_A0 = 2 mol/L; velocidade da reação r = k·C_A² com k = 0,001 L/(mol·s), logo −r_A = 2r = 0,002·C_A².',
    ref: 'Solução analítica: k_A·τ·C_A0·(1 − X)² = X, com k_A = 0,002 L/(mol·s).',
    fs: reator('cstr', Object.assign({}, CSTR), { 'comp-A': 2 }, [RX({ 'comp-A': -2, 'comp-B': 1 }, { 'comp-A': 2 }, 0.001)]),
    medidas: [{ id: 'X', nome: 'Conversão de A', unid: '', tol: { abs: 0.002 }, sim: { bloco: 'R', rotulo: CONV } }] },
  { id: 'R3', area: 'Reatores', titulo: 'PFR isotérmico, 1ª ordem: A → B',
    descricao: 'V = 0,1 m³, Q = 2 L/s (τ = 50 s), k = 0,035 s⁻¹, regime permanente, fase líquida.',
    ref: 'Solução analítica: X = 1 − e^(−kτ).',
    fs: reator('pfr', Object.assign({}, PFR), { 'comp-A': 5 }, [RX({ 'comp-A': -1, 'comp-B': 1 }, { 'comp-A': 1 }, 0.035)]),
    medidas: [{ id: 'X', nome: 'Conversão de A', unid: '', tol: { abs: 0.002 }, sim: { bloco: 'R', rotulo: CONV } }] },
  { id: 'R4', area: 'Reatores', titulo: 'PFR isotérmico, 2ª ordem: 2A → B',
    descricao: 'τ = 50 s, C_A0 = 2 mol/L; r = k·C_A² com k = 0,0025 L/(mol·s), logo −r_A = 2r = 0,005·C_A².',
    ref: 'Solução analítica: X = k_A·τ·C_A0 / (1 + k_A·τ·C_A0), com k_A = 0,005 L/(mol·s).',
    fs: reator('pfr', Object.assign({}, PFR), { 'comp-A': 2 }, [RX({ 'comp-A': -2, 'comp-B': 1 }, { 'comp-A': 2 }, 0.0025)]),
    medidas: [{ id: 'X', nome: 'Conversão de A', unid: '', tol: { abs: 0.002 }, sim: { bloco: 'R', rotulo: CONV } }] },
  { id: 'R5', area: 'Reatores', titulo: 'CSTR com reações em série: A → B → C',
    descricao: 'τ = 500 s, k₁ = 0,005 s⁻¹, k₂ = 0,002 s⁻¹, C_A0 = 2 mol/L.',
    ref: 'Solução analítica: C_A = C_A0/(1 + k₁τ); C_B/C_A = k₁τ/(1 + k₂τ).',
    fs: reator('cstr', Object.assign({}, CSTR), { 'comp-A': 2 }, [RX({ 'comp-A': -1, 'comp-B': 1 }, { 'comp-A': 1 }, 0.005), RX({ 'comp-B': -1, 'comp-C': 1 }, { 'comp-B': 1 }, 0.002)], ['water', 'comp-A', 'comp-B', 'comp-C']),
    medidas: [{ id: 'X', nome: 'Conversão de A', unid: '', tol: { abs: 0.002 }, sim: { bloco: 'R', rotulo: CONV } },
      { id: 'BA', nome: 'Razão molar C_B / C_A na saída', unid: '', tol: { rel: 0.005 }, sim: { corrente: 'S2', campo: 'razao', comp: 'comp-B', comp2: 'comp-A' } }] },
  { id: 'R6', area: 'Reatores', titulo: 'PFR com reações em série: A → B → C',
    descricao: 'τ = 50 s, k₁ = 0,035 s⁻¹, k₂ = 0,01 s⁻¹, C_A0 = 2 mol/L.',
    ref: 'Solução analítica: C_A = C_A0·e^(−k₁τ); C_B = C_A0·k₁/(k₂ − k₁)·(e^(−k₁τ) − e^(−k₂τ)).',
    fs: reator('pfr', Object.assign({}, PFR), { 'comp-A': 2 }, [RX({ 'comp-A': -1, 'comp-B': 1 }, { 'comp-A': 1 }, 0.035), RX({ 'comp-B': -1, 'comp-C': 1 }, { 'comp-B': 1 }, 0.01)], ['water', 'comp-A', 'comp-B', 'comp-C']),
    medidas: [{ id: 'X', nome: 'Conversão de A', unid: '', tol: { abs: 0.002 }, sim: { bloco: 'R', rotulo: CONV } },
      { id: 'BA', nome: 'Razão molar C_B / C_A na saída', unid: '', tol: { rel: 0.01 }, sim: { corrente: 'S2', campo: 'razao', comp: 'comp-B', comp2: 'comp-A' } }] },

  /* ------------------------------------------------------------------ calor e energia */
  { id: 'E1', area: 'Calor e energia', titulo: 'Bomba de água: 10 kg/s de 1 atm a 10 bar, eficiência 75 %',
    descricao: 'Água a 25 °C; potência = ṁ·ΔP/(ρ·η).',
    ref: 'Massa específica da água pela IAPWS-95 (CoolProp) e W = ṁ·ΔP/(ρ·η).',
    fs: { name: 'Validação', components: ['water'], model: 'IDEAL',
      blocks: [{ id: 'F', type: 'feed', name: 'Água', params: feedMassa(25, 1.01325, 10, { water: 1 }) },
        { id: 'B', type: 'pump', name: 'Bomba', params: { P: 10, eff: 0.75 } },
        { id: 'P', type: 'product', name: 'Saída', params: {} }],
      streams: [S('S1', 'F', 'out', 'B', 'in', '1'), S('S2', 'B', 'out', 'P', 'in', '2')] },
    medidas: [{ id: 'W', nome: 'Potência da bomba', unid: 'kW', tol: { rel: 0.005 }, sim: { bloco: 'B', rotulo: '^Potência$' } }] },
  { id: 'E2', area: 'Calor e energia', titulo: 'Ciclo Rankine simples: 80 bar e 550 °C, condensação a 0,1 bar',
    descricao: 'Turbina com eficiência isentrópica 0,87, bomba com 0,85, 1 kg/s de vapor (exemplo do simulador).',
    ref: 'IAPWS-95 (CoolProp), estado a estado: turbina, condensador (líquido saturado), bomba e caldeira.',
    exemplo: 'ciclo-rankine-simples',
    medidas: [{ id: 'Wt', nome: 'Trabalho da turbina', unid: 'kW', tol: { rel: 0.005 }, sim: { bloco: 'TB', rotulo: '^Potência produzida' } },
      { id: 'x2', nome: 'Título na saída da turbina', unid: '', tol: { abs: 0.003 }, sim: { bloco: 'TB', rotulo: '^Saída real \\(2\\): título' } },
      { id: 'Wp', nome: 'Potência da bomba', unid: 'kW', tol: { rel: 0.01 }, sim: { bloco: 'B', rotulo: '^Potência$' } },
      { id: 'Qin', nome: 'Calor na caldeira', unid: 'kW', tol: { rel: 0.005 }, sim: { bloco: 'CA', rotulo: '^Carga térmica$' } },
      { id: 'eta', nome: 'Eficiência térmica do ciclo', unid: '', tol: { abs: 0.002 }, sim: { expr: '(Wt - Wp) / Qin' } }] },
  { id: 'E3', area: 'Calor e energia', titulo: 'Trocador casco e tubo (1 passe no casco, 2 nos tubos): água–água',
    descricao: 'Quente: 2 kg/s de 90 °C a 50 °C. Fria: 3 kg/s entrando a 20 °C. U = 800 W/(m²·K).',
    ref: 'Balanço de energia com entalpias IAPWS-95 (CoolProp), média logarítmica em contracorrente e fator F do trocador 1–2 (Bowman, Mueller e Nagle).',
    fs: { name: 'Validação', components: ['water'], model: 'IDEAL',
      blocks: [{ id: 'FQ', type: 'feed', name: 'Água quente', params: feedMassa(90, 2, 2, { water: 1 }) },
        { id: 'FF', type: 'feed', name: 'Água fria', params: feedMassa(20, 2, 3, { water: 1 }) },
        { id: 'X', type: 'hx_shell', name: 'Trocador', params: { spec: 'T saída quente', value: 50, U: 800, shellPasses: '1', tubePasses: '2' } },
        { id: 'PQ', type: 'product', name: 'Quente (saída)', params: {} }, { id: 'PF', type: 'product', name: 'Fria (saída)', params: {} }],
      streams: [S('S1', 'FQ', 'out', 'X', 'hot_in', '1'), S('S2', 'FF', 'out', 'X', 'cold_in', '2'), S('S3', 'X', 'hot_out', 'PQ', 'in', '3'), S('S4', 'X', 'cold_out', 'PF', 'in', '4')] },
    medidas: [{ id: 'Q', nome: 'Carga térmica', unid: 'kW', tol: { rel: 0.005 }, sim: { bloco: 'X', rotulo: '^Carga térmica' } },
      { id: 'Tc', nome: 'Temperatura de saída da água fria', unid: '°C', tol: { abs: 0.2 }, sim: { corrente: 'S4', campo: 'T' } },
      { id: 'LMTD', nome: 'Média logarítmica (contracorrente)', unid: '°C', tol: { rel: 0.01 }, sim: { bloco: 'X', rotulo: '^(MLDT|LMTD)' } },
      { id: 'F', nome: 'Fator de correção F', unid: '', tol: { abs: 0.01 }, sim: { bloco: 'X', rotulo: '^(Fator|F )' } },
      { id: 'A', nome: 'Área de troca', unid: 'm²', tol: { rel: 0.02 }, sim: { bloco: 'X', rotulo: '^Área' } }] },

  /* ------------------------------------------------------------------ destilação */
  { id: 'D1', area: 'Destilação', titulo: 'Coluna shortcut (FUG): benzeno / tolueno / p-xileno',
    descricao: 'Alimentação de 100 kmol/h (40/40/20 %) como líquido saturado, recuperações de 99 %, R = 1,3·Rmín, 1 atm (exemplo do simulador).',
    ref: 'Implementação independente de Fenske, Underwood, Gilliland (correlação de Molokanov) e Kirkbride, com volatilidades pela lei de Raoult e pressões de vapor da biblioteca chemicals.',
    exemplo: 'fug',
    medidas: [{ id: 'Nmin', nome: 'Estágios mínimos (Fenske)', unid: '', tol: { rel: 0.03 }, sim: { bloco: 'C', rotulo: '^Nº mínimo de estágios' } },
      { id: 'Rmin', nome: 'Refluxo mínimo (Underwood)', unid: '', tol: { rel: 0.03 }, sim: { bloco: 'C', rotulo: '^Refluxo mínimo' } },
      { id: 'N', nome: 'Estágios teóricos (Gilliland)', unid: '', tol: { rel: 0.03 }, sim: { bloco: 'C', rotulo: '^Nº de estágios teóricos' } },
      { id: 'Ttop', nome: 'Temperatura do topo', unid: '°C', tol: { abs: 0.5 }, sim: { bloco: 'C', rotulo: '^T topo' } },
      { id: 'Tbot', nome: 'Temperatura do fundo', unid: '°C', tol: { abs: 0.5 }, sim: { bloco: 'C', rotulo: '^T fundo' } }] },
  { id: 'D2', area: 'Destilação', titulo: 'McCabe–Thiele: etanol–água (xF = 0,10; xD = 0,80; xB = 0,01; R = 2,5)',
    descricao: 'Alimentação de 100 kmol/h como líquido saturado (q = 1), sem pré-aquecedor; equilíbrio por Margules e Antoine com as constantes do bloco.',
    ref: 'Construção de McCabe–Thiele refeita à parte, resolvendo o equilíbrio em cada degrau (sem tabela interpolada) com as mesmas constantes de Margules e Antoine.',
    fs: { name: 'Validação', components: ['ethanol', 'water'], model: 'NRTL',
      blocks: [{ id: 'F', type: 'feed', name: 'Alimentação', params: Object.assign(feedMolar('', 1.01325, 100, { ethanol: 0.1, water: 0.9 }), { vf: 0 }) },
        { id: 'T1', type: 'column_reflux', name: 'Coluna', params: { R: 2.5, Qpre: 0, lk: 'ethanol', hk: 'water', xD: 0.8, xB: 0.01, q: 1, N: 20, Nf: 10,
          vle: 'Margules + Antoine (como no código original)', A12: 1.6022, A21: 0.7947, ant1: '8.04494 1554.3 222.65', ant2: '8.07131 1730.63 233.426', P: 1.01325 } },
        { id: 'D', type: 'product', name: 'Destilado', params: {} }, { id: 'W', type: 'product', name: 'Fundo', params: {} }],
      streams: [S('S1', 'F', 'out', 'T1', 'feed', '1'), S('S2', 'T1', 'distillate', 'D', 'in', '2'), S('S3', 'T1', 'bottoms', 'W', 'in', '3')] },
    medidas: [{ id: 'Rmin', nome: 'Refluxo mínimo', unid: '', tol: { rel: 0.01 }, sim: { bloco: 'T1', rotulo: '^Refluxo mínimo', parte: 0 } },
      { id: 'Nmin', nome: 'Estágios mínimos (refluxo total)', unid: '', tol: { abs: 0.1 }, sim: { bloco: 'T1', rotulo: '^Estágios mínimos' } },
      { id: 'N', nome: 'Estágios necessários com R = 2,5', unid: '', tol: { abs: 0.15 }, sim: { bloco: 'T1', rotulo: '^Estágios necessários', parte: 0 } },
      { id: 'Ttop', nome: 'Temperatura do topo (bolha de xD)', unid: '°C', tol: { abs: 0.1 }, sim: { bloco: 'T1', rotulo: '^T do topo / T do fundo', parte: 0 } },
      { id: 'Tbot', nome: 'Temperatura do fundo (bolha de xB)', unid: '°C', tol: { abs: 0.1 }, sim: { bloco: 'T1', rotulo: '^T do topo / T do fundo', parte: 1 } }] }
];
