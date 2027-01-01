"""Referências independentes para os casos de validação do SIMULA FÁCIL IA.

Nada aqui usa código do simulador: as propriedades vêm de bibliotecas científicas abertas
(CoolProp, formulação IAPWS-95 da água; chemicals/thermo, pressões de vapor) e as contas
são as soluções analíticas ou os métodos de livro-texto refeitos do zero.
Grava tools/validacao/saida/referencias.json.

Requisitos: pip install CoolProp chemicals thermo scipy  (veja docs/validacao.md)
"""
import json, math, os, sys
from scipy.optimize import brentq
import CoolProp
from CoolProp.CoolProp import PropsSI
import chemicals, thermo
from thermo import VaporPressure

ATM = 101325.0
CAS = {'benzene': '71-43-2', 'toluene': '108-88-3', 'p-xylene': '106-42-3'}
_psat = {}
def psat(comp, T):
    """Pressão de vapor (Pa) pela melhor correlação disponível na biblioteca thermo."""
    if comp not in _psat:
        _psat[comp] = VaporPressure(CASRN=CAS[comp])
    return _psat[comp](T)

def bolha(z, P, comps):
    """Ponto de bolha pela lei de Raoult: soma z·Psat = P."""
    T = brentq(lambda T: sum(zi * psat(c, T) for zi, c in zip(z, comps)) - P, 250, 600, xtol=1e-10)
    return T, [zi * psat(c, T) / P for zi, c in zip(z, comps)]

def orvalho(y, P, comps):
    return brentq(lambda T: sum(yi * P / psat(c, T) for yi, c in zip(y, comps)) - 1, 250, 600, xtol=1e-10)

def water(prop, **kw):
    (a, va), (b, vb) = kw.items()
    return PropsSI(prop, a, va, b, vb, 'Water')

R = {}
C = lambda T: T - 273.15
BT = ['benzene', 'toluene']

# ---------------------------------------------------------------- termodinâmica
R['T1'] = {'T': C(bolha([0.5, 0.5], ATM, BT)[0])}
R['T2'] = {'T': C(orvalho([0.5, 0.5], ATM, BT))}
T = 95 + 273.15; z = [0.5, 0.5]; K = [psat(c, T) / ATM for c in BT]
beta = brentq(lambda b: sum(zi * (k - 1) / (1 + b * (k - 1)) for zi, k in zip(z, K)), 1e-9, 1 - 1e-9)
x = z[0] / (1 + beta * (K[0] - 1))
R['T3'] = {'beta': beta, 'x': x, 'y': K[0] * x}
R['T4'] = {'Q': (water('H', T=150 + 273.15, P=ATM) - water('H', T=25 + 273.15, P=ATM)) / 1000}   # 1 kg/s → kW
R['T5'] = {'T': 78.15}   # azeótropo etanol–água a 101,325 kPa (dado experimental)
R['T7'] = {'T': 78.15, 'y': 0.894}   # o mesmo azeótropo, com o UNIQUAC
R['T8'] = {'Q': 1000 / 3600 * (PropsSI('H', 'T', 343.15, 'P', ATM, 'Ethanol') - PropsSI('H', 'T', 298.15, 'P', ATM, 'Ethanol')) / 1000}   # kW
h = water('H', P=20e5, Q=0.97)
R['T6'] = {'h': h / 1000, 'T2': C(water('T', P=1e5, H=h)), 's2': water('S', P=1e5, H=h) / 1000}

# ---------------------------------------------------------------- reatores (τ = V/Q)
tau_c, tau_p = 1.0 / 2e-3, 0.1 / 2e-3
k = 0.005; R['R1'] = {'X': k * tau_c / (1 + k * tau_c)}
k, C0 = 0.002, 2.0                                     # −r_A = k·C_A² (k de A)
R['R2'] = {'X': brentq(lambda X: k * tau_c * C0 * (1 - X) ** 2 - X, 0, 1)}
k = 0.035; R['R3'] = {'X': 1 - math.exp(-k * tau_p)}
k = 0.005; R['R4'] = {'X': k * tau_p * C0 / (1 + k * tau_p * C0)}
k1, k2 = 0.005, 0.002
R['R5'] = {'X': k1 * tau_c / (1 + k1 * tau_c), 'BA': k1 * tau_c / (1 + k2 * tau_c)}
k1, k2 = 0.035, 0.01
CA = math.exp(-k1 * tau_p); CB = k1 / (k2 - k1) * (math.exp(-k1 * tau_p) - math.exp(-k2 * tau_p))
R['R6'] = {'X': 1 - CA, 'BA': CB / CA}

# ---------------------------------------------------------------- transferência de massa (2ª lei de Fick)
L, D, Pg = 100e-6, 4.5e-13, 0.0366 * 3.348e-16                    # 1 barrer = 3,348e-16 mol·m/(m²·s·Pa)
R['M1'] = {'t': L * L / (6 * D) / 60, 'J': Pg * 101325 / L * 86400 * 22414}
Cf = 0.2095 * 101325 / (8.314462 * 298.15); phi = 1e-3 * math.sqrt(2e-5 / 1.5e-11)
R['M2'] = {'CL': Cf / math.cosh(phi), 'Cm': Cf * math.tanh(phi) / phi}

# ---------------------------------------------------------------- calor e energia
rho = water('D', T=25 + 273.15, P=ATM)
R['E1'] = {'W': 10 * (10e5 - ATM) / (rho * 0.75) / 1000}
# Rankine: 1 kg/s, 80 bar / 550 °C, turbina até 0,1 bar (η 0,87), líquido saturado, bomba até 80 bar (η 0,85)
h1 = water('H', P=80e5, T=550 + 273.15); s1 = water('S', P=80e5, T=550 + 273.15)
h2 = h1 - 0.87 * (h1 - water('H', P=0.1e5, S=s1))
h3 = water('H', P=0.1e5, Q=0); s3 = water('S', P=0.1e5, Q=0)
h4 = h3 + (water('H', P=80e5, S=s3) - h3) / 0.85
Wt, Wp, Qin = (h1 - h2) / 1000, (h4 - h3) / 1000, (h1 - h4) / 1000
R['E2'] = {'Wt': Wt, 'x2': water('Q', P=0.1e5, H=h2), 'Wp': Wp, 'Qin': Qin, 'eta': (Wt - Wp) / Qin}
# casco e tubo 1–2: quente 2 kg/s 90 → 50 °C; fria 3 kg/s a 20 °C; U = 800 W/(m²·K); 2 bar nos dois lados
Q = 2 * (water('H', T=363.15, P=2e5) - water('H', T=323.15, P=2e5))
Tc2 = C(water('T', P=2e5, H=water('H', T=293.15, P=2e5) + Q / 3))
d1, d2 = 90 - Tc2, 50 - 20
lmtd = (d1 - d2) / math.log(d1 / d2)
Rr, Pp = (90 - 50) / (Tc2 - 20), (Tc2 - 20) / (90 - 20)
s = math.sqrt(Rr * Rr + 1)
F = s / (Rr - 1) * math.log((1 - Pp) / (1 - Rr * Pp)) / math.log((2 - Pp * (Rr + 1 - s)) / (2 - Pp * (Rr + 1 + s)))
R['E3'] = {'Q': Q / 1000, 'Tc': Tc2, 'LMTD': lmtd, 'F': F, 'A': Q / (800 * F * lmtd)}

# ---------------------------------------------------------------- destilação
# D1 — FUG: benzeno/tolueno/p-xileno 40/40/20, 100 kmol/h, líquido saturado (q = 1), 1 atm, recuperações 0,99, R = 1,3·Rmín
cs = ['benzene', 'toluene', 'p-xylene']; zf = [0.4, 0.4, 0.2]; f = [100 * v for v in zf]; lk, hk = 0, 1
d = [f[0] * 0.99, f[1] * 0.01, 0.0]; b = [f[0] * 0.01, f[1] * 0.99, f[2]]
for _ in range(30):                                   # repete até as volatilidades e o p-xileno no destilado pararem de mudar
    Tt = bolha([v / sum(d) for v in d], ATM, cs)[0]; Tb = bolha([v / sum(b) for v in b], ATM, cs)[0]
    al = [math.sqrt(psat(c, Tt) / psat(cs[hk], Tt) * psat(c, Tb) / psat(cs[hk], Tb)) for c in cs]
    Nmin = math.log(d[lk] / b[lk] * b[hk] / d[hk]) / math.log(al[lk])
    r = d[hk] / b[hk] * al[2] ** Nmin; d[2] = f[2] * r / (1 + r); b[2] = f[2] - d[2]
xd = [v / sum(d) for v in d]
th = brentq(lambda t: sum(a * z / (a - t) for a, z in zip(al, zf)), al[hk] + 1e-9, al[lk] - 1e-9)   # q = 1
Rmin = sum(a * x / (a - th) for a, x in zip(al, xd)) - 1
Rr = 1.3 * Rmin; X = (Rr - Rmin) / (Rr + 1)
Y = 1 - math.exp((1 + 54.4 * X) / (11 + 117.2 * X) * (X - 1) / math.sqrt(X))      # Gilliland (Molokanov)
R['D1'] = {'Nmin': Nmin, 'Rmin': Rmin, 'N': (Y + Nmin) / (1 - Y), 'Ttop': C(Tt), 'Tbot': C(Tb)}

# D2 — McCabe–Thiele etanol–água, Margules + Antoine (mmHg, °C), equilíbrio resolvido em cada degrau
A12, A21 = 1.6022, 0.7947; a1 = (8.04494, 1554.3, 222.65); a2 = (8.07131, 1730.63, 233.426)
Pmm = ATM / 133.322368; xF, xD, xB, Rr = 0.1, 0.8, 0.01, 2.5
ps = lambda a, T: 10 ** (a[0] - a[1] / (T + a[2]))
def eq(x1):
    x2 = 1 - x1
    g1 = math.exp(x2 * x2 * (A12 + 2 * (A21 - A12) * x1)); g2 = math.exp(x1 * x1 * (A21 + 2 * (A12 - A21) * x2))
    T = brentq(lambda T: x1 * g1 * ps(a1, T) + x2 * g2 * ps(a2, T) - Pmm, 40, 140, xtol=1e-12)
    return T, x1 * g1 * ps(a1, T) / Pmm
ye = lambda x: eq(x)[1]
xe = lambda y: brentq(lambda x: ye(x) - y, 1e-12, 0.85, xtol=1e-13)   # abaixo do azeótropo
# refluxo mínimo: a reta de retificação mais inclinada que ainda toca a curva entre xF e xD (pinça tangente ou na alimentação)
from scipy.optimize import minimize_scalar
rmin_x = lambda x: (xD - ye(x)) / (ye(x) - x)
cands = [rmin_x(xF)] + [rmin_x(xF + (xD - xF) * i / 2000) for i in range(1, 2000)]
i = max(range(len(cands)), key=lambda i: cands[i]); xi = xF + (xD - xF) * i / 2000
if i > 0:
    m = minimize_scalar(lambda x: -rmin_x(x), bounds=(max(xF, xi - 1e-3), min(xD - 1e-9, xi + 1e-3)), method='bounded', options={'xatol': 1e-12})
    Rmin = max(cands[i], -m.fun)
else:
    Rmin = cands[0]
def degraus(reta):
    """Degraus do topo (y = xD) até xB; o último é fracionário: (x_anterior − xB)/(x_anterior − x)."""
    y, xp, k = xD, xD, 0
    while k < 300:
        x = xe(y); k += 1
        if x <= xB: return k - 1 + (xp - xB) / (xp - x)
        y, xp = reta(x), x
a, c = Rr / (Rr + 1), xD / (Rr + 1); yi = a * xF + c; asl = (yi - xB) / (xF - xB)
N = degraus(lambda x: a * x + c if x >= xF else asl * (x - xB) + xB)
R['D2'] = {'Rmin': Rmin, 'Nmin': degraus(lambda x: x), 'N': N, 'Ttop': eq(xD)[0], 'Tbot': eq(xB)[0]}

out = {'bibliotecas': {'CoolProp': CoolProp.__version__, 'chemicals': chemicals.__version__, 'thermo': thermo.__version__,
                       'python': sys.version.split()[0]}, 'casos': R}
os.makedirs(os.path.join(os.path.dirname(__file__), 'saida'), exist_ok=True)
with open(os.path.join(os.path.dirname(__file__), 'saida', 'referencias.json'), 'w', encoding='utf-8') as fh:
    json.dump(out, fh, indent=1, ensure_ascii=False)
for k, v in R.items(): print(k, {m: round(x, 5) for m, x in v.items()})
