#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "[start.sh] 安装 / 校验后端依赖..."
python3 -m pip install --break-system-packages -r backend/requirements.txt >/dev/null

echo "[start.sh] 安装 / 校验前端依赖..."
cd "$ROOT_DIR/frontend"
npm install >/dev/null

echo "[start.sh] 启动后端 (FastAPI + Uvicorn)..."
cd "$ROOT_DIR"
python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3000 &
BACKEND_PID=$!

echo "[start.sh] 启动前端 (Vite Dev Server)..."
cd "$ROOT_DIR/frontend"
npm run dev -- --host 0.0.0.0 --port 5173 &
FRONTEND_PID=$!

echo ""
echo "后端已启动:  http://localhost:3000"
echo "前端已启动:  http://localhost:5173"
echo "默认 API Base: http://localhost:3000/api"
echo ""
echo "按 Ctrl+C 结束本脚本（不会自动杀死子进程，请根据需要自行 pkill uvicorn / npm）。"

wait $BACKEND_PID $FRONTEND_PID

