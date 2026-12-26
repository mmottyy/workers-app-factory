---
name: app-ship
description: できたアプリを公開できる状態にする。PR、gitleaks、レビュー、Cloudflare 接続、公開の確認まで行う。「公開して」「出して」「リポジトリ作った」「マージした」と言われたときに使う。
---

リポジトリの一番上にある `playbook/3-ship.md` を読み、その手順どおりに最後まで進める。合格条件は `playbook/checklist.md`。

## Claude での進め方

- **リポジトリへのアクセス**：クラウドのセッションで `add_repo` が使えるなら、push の権限で追加してから clone する。
- **レビュー**：書いたのは Claude なので、PR に `@codex review` とコメントして Codex に頼む。直したあとも、もう一度 `@codex review` とコメントする。
- **待ち時間**：CI、レビュー、プレビューは続けて待ち、全部そろってから1回で報告する。
