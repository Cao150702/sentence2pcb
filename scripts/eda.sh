#!/bin/bash
# 统一入口：所有对 LCEDA-Pro CLI 的调用都走这里。
#
# 背景（2026-12-09 实测）：EDA 的本地桥 socket 路径是 $TMPDIR/JLCEDAPro279b5217.sock。
# macOS 的 AF_UNIX 路径上限是 104 字节；自动化环境（Linger 等）常把 TMPDIR 设成
# 超长目录（如 .../operation-tmp/linger-operation-882561552），socket 绑不上，
# 于是每次 spawn owner 都超时（SPAWN_OWNER_TIMEOUT），doctor 永远 connected:false。
# 这里强制把 TMPDIR 指回系统给本用户的短临时目录，CLI 和随后的 GUI 都保持一致。
#
# 用法：
#   scripts/eda.sh doctor
#   scripts/eda.sh open [--path <工程.eprj3>]
#   scripts/eda.sh invoke --session <id> --code-file <x.js>
#   scripts/eda.sh stop
set -euo pipefail
export TMPDIR="$(getconf DARWIN_USER_TEMP_DIR)"
B="${LCEDA_CLI:-/Applications/嘉立创EDA(专业版).app/Contents/MacOS/LCEDA-Pro}"
exec "$B" "$@"
