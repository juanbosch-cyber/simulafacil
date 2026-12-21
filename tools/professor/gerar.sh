#!/usr/bin/env bash
# Refaz os valores do gabarito no simulador (navegador sem tela) e gera professor.html.
# Uso, na raiz do repositório:  bash tools/professor/gerar.sh   (requer Node com Playwright e o Chromium)
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
PY="${PYTHON:-python3}"
cd "$RAIZ"
PORTA="${PORTA:-8765}"
( cd "$RAIZ/.." && exec "$PY" -m http.server "$PORTA" >/dev/null 2>&1 ) &
SERV=$!
trap 'kill $SERV 2>/dev/null || true' EXIT
sleep 1
SF_URL="http://localhost:$PORTA/$(basename "$RAIZ")/simulador.html" node tools/professor/rodar.js
node tools/professor/gerar.js
