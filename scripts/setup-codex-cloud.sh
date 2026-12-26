#!/usr/bin/env bash
# Codex の Cloud 環境の「インストールスクリプト」から実行します。
#   bash /workspace/workers-app-factory/scripts/setup-codex-cloud.sh
#
# Cloud の会話は、リポジトリの中ではなく1つ上のフォルダ（/workspace）で始まるので、AGENTS.md が自動で読まれません。
# 始まる場所と Codex の共通の設定の両方に、「先に型を読む」という案内を置きます。何度実行しても、案内は1つだけです。
set -euo pipefail

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
start="# --- workers-app-factory ここから ---"
end="# --- workers-app-factory ここまで ---"

write_guide() {
  local file="$1" rest=""
  mkdir -p "$(dirname "$file")"
  # 前に置いた案内だけを取り除き、ほかの内容は残す
  if [ -f "$file" ]; then
    rest="$(awk -v s="$start" -v e="$end" '$0 == s {skip = 1} !skip {print} $0 == e {skip = 0}' "$file")"
  fi
  {
    [ -z "$rest" ] || printf '%s\n\n' "$rest"
    cat <<GUIDE
$start
「〇〇を作って」「直して」「公開して」「マージした」と頼まれたら、ファイルを作る前に、必ず次の順で進める。

1. \`cd $repo\`
2. \`AGENTS.md\` を読む。続けて、頼まれたことに合う手順書とスキルを読む。
   - 作って: \`playbook/1-make.md\` と \`.agents/skills/app-make/SKILL.md\`
   - 直して: \`playbook/2-fix.md\` と \`.agents/skills/app-fix/SKILL.md\`
   - 公開して・マージした: \`playbook/3-ship.md\` と \`.agents/skills/app-ship/SKILL.md\`
3. 手順書のとおりに最後まで進める。新しいアプリは \`npm run new-app\` で作った \`work/<名前>/\` の中に作り、このフォルダには直接置かない。
$end
GUIDE
  } > "$file.tmp"
  mv "$file.tmp" "$file"
  echo "案内を置きました: $file"
}

write_guide "$(dirname "$repo")/AGENTS.md"
write_guide "${CODEX_HOME:-$HOME/.codex}/AGENTS.md"
cd "$repo" && npm ci
