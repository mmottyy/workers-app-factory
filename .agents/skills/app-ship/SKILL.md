---
name: app-ship
description: できたアプリを公開できる状態にする。PR、gitleaks、レビュー、Cloudflare 接続、公開の確認まで行う。「公開して」「出して」「リポジトリ作った」「マージした」と言われたときに使う。
---

リポジトリの一番上にある `playbook/3-ship.md` を読み、その手順どおりに最後まで進める。合格条件は `playbook/checklist.md`。

## Codex での進め方

- **レビュー**：書いたのは Codex なので、できれば Claude に頼む。人に「Claude に、この PR をレビューしてと伝えてください」と PR の URL を渡す。Claude を使わない場合は、PR に `@codex review` とコメントして、別のセッションの Codex に頼む。
- **ネットワーク**：クラウドの環境で GitHub や Cloudflare に届かないときは、できなかったことと、人が押すボタンの URL を伝える。
