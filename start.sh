#!/bin/bash
# ATS ローカル起動スクリプト
# 使い方: bash start.sh

set -e

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  🚀  ATS 採用管理システム  ローカル起動"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ディレクトリを確認
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "📁 プロジェクトディレクトリ: $SCRIPT_DIR"

# .env.local が存在するか確認
if [ ! -f "$SCRIPT_DIR/.env.local" ]; then
  echo ""
  echo "⚠️  .env.local が見つかりません。テスト用のファイルを作成します..."
  cat > "$SCRIPT_DIR/.env.local" << 'EOF'
# GAS ウェブアプリの URL を設定してください
# デプロイ後に取得できます
NEXT_PUBLIC_GAS_API_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
EOF
  echo "✅ .env.local を作成しました"
fi

echo ""

# node_modules が存在するか確認
if [ ! -d "$SCRIPT_DIR/node_modules" ]; then
  echo "📦 依存パッケージをインストールします..."
  cd "$SCRIPT_DIR" && npm install
  echo "✅ インストール完了"
fi

echo ""
echo "🌐 Next.js 開発サーバーを起動します..."
echo "   → http://localhost:3000 でアクセスできます"
echo ""
echo "   (停止するには Ctrl+C を押してください)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

cd "$SCRIPT_DIR" && npm run dev
