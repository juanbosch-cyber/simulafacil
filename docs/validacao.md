# Página de validação (`validacao.html`)

Desde a 5.44.0, `validacao.html` compara o SIMULA FÁCIL IA com referências independentes. A página é gerada:
não edite o HTML à mão.

## Arquivos (`tools/validacao/`)

| Arquivo | O que faz |
|---|---|
| `casos.js` | Os casos: fluxograma (ou a chave de um exemplo), medidas, de onde ler cada valor no simulador e a tolerância. Um texto `analise` explica um desvio conhecido. |
| `referencias.py` | Calcula as referências sem usar o código do simulador: CoolProp (IAPWS-95) para água e vapor, biblioteca `thermo`/`chemicals` para pressões de vapor, soluções analíticas para os reatores e os métodos de livro-texto (Fenske–Underwood–Gilliland, McCabe–Thiele) programados de novo. Grava `saida/referencias.json`. |
| `rodar.js` | Abre `simulador.html` num navegador sem tela (Playwright), roda cada caso e lê os resultados como o aluno os vê. Grava `saida/simulador.json`. Com `--despejo`, grava também todos os resultados dos blocos, para achar o rótulo certo de uma medida nova. |
| `gerar.js` | Junta tudo e escreve `validacao.html` (arquivo único, temas claro e escuro, fontes do site). |
| `validar.sh` | Roda os três passos na ordem, com um servidor local. |

## Como refazer (a cada versão nova)

```bash
python3 -m venv /tmp/venv-validacao && /tmp/venv-validacao/bin/pip install CoolProp chemicals thermo scipy
PYTHON=/tmp/venv-validacao/bin/python bash tools/validacao/validar.sh
```

Depois, confira a página em 320, 390 e 1440 px e faça o commit de `validacao.html` e de `tools/validacao/saida/`.

## Regras

- Um caso novo entra em `casos.js` e a referência dele em `referencias.py`, com o mesmo `id`.
- A referência nunca usa o código do simulador. Quando o método é o mesmo (por exemplo, Fenske–Underwood–Gilliland),
  ele é programado de novo, com propriedades de outra fonte.
- Um desvio acima da tolerância fica na página como está, com a explicação em `analise`. O cálculo do simulador só é
  corrigido depois de o autor ser avisado.
- Os links "Abrir no simulador" usam `simulador.html?exemplo=<chave>` ou `simulador.html#fluxograma=<JSON em base64url>`
  (o simulador abre o fluxograma do link; o projeto anterior fica no Desfazer).
