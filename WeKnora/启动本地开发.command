#!/bin/bash
# 启用作业控制，将每个后台任务放在单独的进程组，退出时可连同编译器和开发服务器一起收尾。
set -em
cd "$(dirname "$0")"
export PATH="$HOME/.local/share/knowly/go1.26.11/bin:/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

api=http://127.0.0.1:18082
web=http://127.0.0.1:5173
backend_pid=
frontend_pid=

get() { curl --noproxy '*' --fail --silent --max-time 3 "$1"; }
backend_ready() { [[ "$(get "$api/health")" == '{"status":"ok"}' ]]; }
frontend_matches() {
    # Vite 会把本次启动的公开环境写入引用 import.meta.env 的前端模块。
    local module
    module=$(get "$web/src/utils/api-base.ts") &&
        [[ "$module" == *'"VITE_DEV_PROXY_TARGET"'* && "$module" == *"$api"* ]]
}
frontend_ready() { frontend_matches && [[ "$(get "$web/api/v1/auth/config")" == *'"registration_mode"'* ]]; }
open_page() {
    echo "本机 WeKnora 开发页已就绪 $web"
    if [[ "${KNOWLY_NO_OPEN:-}" != 1 ]]; then open "$web"; fi
}
port_busy() { lsof -nP -t -iTCP:"$1" -sTCP:LISTEN >/dev/null; }
fail() { echo "$*" >&2; exit 1; }

if backend_ready && frontend_ready; then open_page; exit 0; fi
if ! frontend_matches && port_busy 5173; then
    fail "5173 已被其他服务占用。请先关闭占用该端口的开发服务。"
fi
if ! backend_ready && port_busy 18082; then
    fail "18082 已被其他服务占用。请先关闭占用该端口的服务。"
fi

if ! docker --context colima-knowly-weknora info >/dev/null 2>&1; then
    colima start --profile knowly-weknora --activate=false
fi
docker --context colima-knowly-weknora start knowly-dev-docreader >/dev/null

cleanup() {
    for child in $frontend_pid $backend_pid; do
        kill -TERM -- "-$child" 2>/dev/null || true
    done
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

await_ready() {
    local child=$1 check=$2
    until "$check"; do
        kill -0 "$child" 2>/dev/null || fail "启动失败，请查看上方的进程输出。"
        sleep 1
    done
}
if ! backend_ready; then
    echo "正在编译并启动本地 Go 后端……"
    SKIP_FRONTEND=1 make run-lite &
    backend_pid=$!
    await_ready "$backend_pid" backend_ready
fi
if ! frontend_matches; then
    echo "正在启动本地 Vue 界面……"
    VITE_DEV_PROXY_TARGET="$api" npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort &
    frontend_pid=$!
    await_ready "$frontend_pid" frontend_ready
fi
frontend_ready || fail "开发页尚未连上本地后端。"
open_page
if [[ -z "$frontend_pid$backend_pid" ]]; then exit 0; fi
echo "此窗口会保持开发服务运行，按 Ctrl+C 可停止本次启动的服务。"
while true; do
    for child in $frontend_pid $backend_pid; do
        kill -0 "$child" 2>/dev/null || fail "开发服务已退出，请查看上方的进程输出。"
    done
    sleep 2
done
