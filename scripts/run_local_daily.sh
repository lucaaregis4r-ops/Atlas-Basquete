#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="/home/lucasregis/Área de trabalho/Projetos/Backup/atlas basquete"
PYTHON_BIN="$PROJECT_DIR/.venv/bin/python"

cd "$PROJECT_DIR"
mkdir -p logs

echo "=== [$(date -Is)] Atlas Basquete: início da rotina diária ==="

# 1. Sincroniza dados da CBB (não aborta a previsão local se houver falha de rede)
if ! "$PYTHON_BIN" -m cbb sync; then
  echo "[AVISO] cbb sync falhou; prosseguindo com os dados locais do DuckDB."
fi

# 2. Executa Chronos-2 localmente e recompila index.html + docs/exports/
"$PYTHON_BIN" -m cbb forecast --seed-if-empty --horizon 5 --export

# 3. Envio automático para GitHub Pages
git add index.html docs/
if ! git diff --cached --quiet; then
  git commit -m "Auto forecast: Chronos-2 $(date -u +'%Y-%m-%d %H:%M UTC')"
  git pull --rebase --autostash -X theirs origin main || true
  git push origin main
else
  echo "[INFO] Nenhuma alteração em index.html ou docs/ para enviar."
fi

echo "=== [$(date -Is)] Atlas Basquete: rotina concluída ==="
