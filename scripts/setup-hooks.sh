#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
HOOKS_DIR="$PROJECT_ROOT/.githooks"

echo "=========================================="
echo " Git Hooks 安装"
echo "=========================================="
echo ""

if [ ! -d "$HOOKS_DIR" ]; then
  echo "[错误] 未找到 .githooks 目录: $HOOKS_DIR"
  exit 1
fi

cd "$PROJECT_ROOT"
git config core.hooksPath .githooks
echo "[完成] core.hooksPath 已设置为 .githooks"

chmod +x "$HOOKS_DIR/commit-msg" 2>/dev/null || true
chmod +x "$HOOKS_DIR/pre-commit" 2>/dev/null || true
echo "[完成] hook 文件已设置执行权限"

echo ""
echo "已安装的 hooks:"
for hook in "$HOOKS_DIR"/*; do
  if [ -f "$hook" ]; then
    echo "  - $(basename "$hook")"
  fi
done

echo ""
echo "=========================================="
echo " 安装完成！Git hooks 已激活。"
echo "=========================================="
