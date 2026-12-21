#!/usr/bin/env bash
# Refaz a validação: referências independentes (Python), casos no simulador (navegador sem tela) e validacao.html.
# Uso, na raiz do repositório:  bash tools/validacao/validar.sh
# Requisitos: Node com Playwright e o Chromium; Python 3 com CoolProp, chemicals, thermo e scipy (veja docs/validacao.md).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
PY="${PYTHON:-python3}"
cd "$RAIZ"
"$PY" tools/validacao/referencias.py
PORTA="${PORTA:-8765}"
( cd "$RAIZ/.." && exec "$PY" -m http.server "$PORTA" >/dev/null 2>&1 ) &
SERV=$!
trap 'kill $SERV 2>/dev/null || true' EXIT
sleep 1
SF_URL="http://localhost:$PORTA/$(basename "$RAIZ")/simulador.html" node tools/validacao/rodar.js
node tools/validacao/gerar.js
