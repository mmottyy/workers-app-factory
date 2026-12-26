---
name: app-make
description: 小さな Web アプリやゲームを、ネタの一言から遊べる試作まで作る。「〇〇を作って」「〇〇のアプリ」「次のネタ」と言われたときに使う。既存のアプリの手直しには使わない。
---

リポジトリの一番上にある `playbook/1-make.md` を読み、その手順どおりに最後まで進める。合格条件は `playbook/checklist.md`。

## Claude での進め方

- **進み具合**：手順が多いので、タスクリストを作って進める。
- **確認**：ブラウザ（Playwright や Claude in Chrome）で 360px の画面を開き、スクリーンショットを撮って Read で見る。
- **試作の渡し方**：artifact を作れるなら、`dist/trial.html` を artifact にして渡す。作れなければ `dist/trial.html` をファイルとして送る。
