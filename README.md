# workers-app-factory

スマホから、アイデアを公開アプリにするためのテンプレートです。

「〇〇を作って」「ここを直して」「公開して」。この3つを言うだけで、AI が仕様・実装・テスト・PR・レビュー・Cloudflare への接続まで進めます。人がするのは、最後のマージだけです。Claude でも Codex でも、言うことは同じです。

## 使い方

### 1. 作って

作りたいものを一言で伝えます。長く書く必要はありません。

```text
納豆のたれの「どこからでも切れます」が切れないゲームを作って
```

少し足すと、思っていたものに近づきます。足すとよいのは「どんな場面か」「何をしたら終わりか」「どこで笑う（助かる）か」の3つです。

```text
服屋で店員さんに話しかけられずに買い物を終えるゲームを作って。
服を2着取って、会計して、店を出たらクリア。
見つかったら、店員さんが笑顔で迫ってくるのがオチ。
```

ゲーム以外でも同じです。

```text
勉強会で見せる、QR つきの自己紹介ページを作って
```

```text
子どもが放課後にやることを、絵のカードから1つ選べるアプリを作って。文字はひらがなで
```

**返ってくるもの**：スマホで遊べる試作、遊び方、AI が自分で決めたこと。

### 2. 直して

試作を触って、思ったことをそのまま伝えます。どこをどう直すかは、考えなくて構いません。

| こう言うと | AI はこう動く |
|---|---|
| 「おもしろくない。何をしてるのか分からない」 | 画面の構成から見直し、場面が伝わる絵にする |
| 「2着取るって、どうやって取るの？」 | 取る場所を光らせ、次にすることを画面に出す |
| 「店員が強すぎる」 | 難しさの数値だけを変える |
| 「ボタンを押しても動かない」 | 再現するテストを書いてから直す |
| 「オチは最後でいい。先にここまで作って」 | 言われた範囲だけ進める |

**返ってくるもの**：更新された試作と、原因と変えたことの短い説明。気に入るまで何度でも繰り返せます。やめるときは「やめる」で終わりです。

### 3. 公開して

```text
公開して
```

AI が、リポジトリの作成、Cloudflare への接続、PR、検査、レビューまで進めます。最後に PR とプレビューの URL が届くので、スマホで触って良ければマージし、「マージした」と返します。

1〜2分で公開され、AI が本番のページを開いて確かめます。

リポジトリを作るのは「作って」ではなく、この段階です。気に入らなかったネタのリポジトリは残りません。

### 4. 公開したあとも「直して」

公開したあとも、感想を一言伝えるだけです。直した版の PR とプレビューが届き、マージすると同じ URL のまま新しくなります。遊んだ人の記録は消えません。

```text
店員が弱すぎる。もう少し手強くして
```

このときは、`workers-app-factory` ではなく、**そのアプリのリポジトリ**を開いて言います。

### どこで言えばいい？

**Claude Code か Codex で、リポジトリを開いて言います。** Web の画面、スマホアプリ、エディタ、コマンドラインのどれでも、言うことと進み方は同じです。

ふつうのチャット（claude.ai や ChatGPT の会話画面）で言っても、リポジトリの手順書を読めないので、この型では動きません。

| やりたいこと | 開くリポジトリ |
|---|---|
| 新しく作る（作って） | `workers-app-factory` |
| 試作を直す、公開する | 「作って」と言ったのと同じ会話の続き |
| 公開したアプリを直す（直して） | そのアプリのリポジトリ |

| 使うもの | 始め方 |
|---|---|
| Claude Code（Web・スマホアプリ） | 新しいセッションでリポジトリを選んで話しかける |
| Claude Code（コマンドライン・エディタ） | リポジトリのフォルダで `claude` を起動して話しかける |
| Codex（デスクトップアプリ） | ChatGPT のアプリで Codex を選び、このフォルダをプロジェクトに追加して話しかける |
| Codex（Web・スマホアプリ） | 場所に Cloud を選び、`workers-app-factory` の環境で話しかける。環境は最初に一度だけ作る（[docs/SETUP.md](docs/SETUP.md) の 3） |
| Codex（コマンドライン・エディタ） | リポジトリのフォルダで `codex` を起動して話しかける |

「作って」から「公開して」までは、**同じ会話の中で続けて**言ってください。試作はその会話の作業フォルダにあります。

言葉で反応しないときは、名前で呼べます。Claude は `/app-make`・`/app-fix`・`/app-ship`、Codex は `$app-make`・`$app-fix`・`$app-ship`（デスクトップアプリは `$` の代わりに `@`）です。

## はじめる前の準備（一度だけ）

1. **このテンプレートを自分の GitHub に置く**
   - 「Use this template」→「Create a new repository」で、`workers-app-factory` という名前のまま作ります。名前を変えると、リポジトリの自動作成が動きません。
   - 作ったリポジトリの Settings → General で、**「Template repository」にチェックを入れます**。コピーしただけではチェックが外れていて、そのままだと「公開して」のときに新しいリポジトリを作れません。
   - `scripts/repo-link.mjs` の `TEMPLATE_OWNER` を、自分のユーザー名に変えます。
2. **Claude か Codex に、GitHub へのアクセスを許可する**：[docs/SETUP.md](docs/SETUP.md) の 2 と 3
3. **Cloudflare と GitHub のトークンを登録する**：[docs/SETUP.md](docs/SETUP.md) の 4。これで、リポジトリ作りと Cloudflare の設定が毎回いらなくなります。

3つの言葉を使わず、まず1つ公開してみるだけなら、このボタンでもできます。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mmottyy/workers-app-factory)

## 設計

### 全体の流れ

```mermaid
flowchart LR
    A["人：作って"] --> B["AI：仕様・実装・テスト"]
    B --> C["AI：合格条件を自分で確認"]
    C --> D["試作が届く"]
    D --> E["人：直して"]
    E --> B
    D --> F["人：公開して"]
    F --> G["AI：リポジトリ作成・Cloudflare 接続・PR"]
    G --> H["テスト・gitleaks・別の AI のレビュー"]
    H --> I["人：プレビューを見てマージ"]
    I --> J["Cloudflare Workers に自動公開"]
```

### 3つの層

| 層 | 場所 | 役割 |
|---|---|---|
| 入口 | `.claude/skills/`、`.agents/skills/` | 人の言葉を受け取り、手順書へつなぐ。試作の渡し方やレビューの頼み方など、AI ごとの道具の違いもここに書く |
| 手順書 | `playbook/` | 順番、合格条件、人に聞く場面。Claude と Codex で共通 |
| 機械 | `scripts/`、`.github/workflows/`、`tests/` | 毎回同じ結果になるべきこと。初期化、検査、接続、公開 |

### 決めたことと理由

- **手順書は1つ、入口は2つ**：Claude と Codex は、スキルを読む場所も得意な道具も違います。それぞれの作法に合わせつつ、中身がずれないように手順書は1つにしました。入口の説明文が両方で同じことは、テストで確かめています。
- **確実にできることは AI に任せない**：AI がするのは、企画・実装・直しの判断です。検査や接続はスクリプトにして、AI を替えても結果が変わらないようにしています。
- **書いた AI とは別の AI がレビューする**：同じ AI は同じ見落としをしやすいためです。Codex が書いたときは、まず別のセッションの Codex が見て、大事な変更だけ Claude にも頼みます。
- **渡す前に、AI が自分で遊ぶ**：[合格条件](playbook/checklist.md)に「最初の画面だけで何か分かる」「次にすることが画面に出ている」などを入れ、外れたら直してから渡します。同じ失敗を2回したら、ここに1行足します。
- **マージは人がする**：公開する最後の判断だけは人に残しています。

### 安全のしくみ

- **リポジトリを作るトークンは、作ることしかできない**：GitHub の「Repository creation」の権限だけを使います。既存のリポジトリの削除や設定変更ができる「Administration」は渡しません。登録しなければ、作成ボタンを人が押す形で動きます。
- **トークンは `main` だけ**：GitHub の Environment に置き、ほかのブランチからは使えないようにします。
- **gitleaks**：PR と `main` への push のたびに、コミットの履歴全体から秘密情報を探します。
- **bestbefore**：PR のたびと週に1回、手順書に書いたコマンド・設定・モデル名が今も使えるかを調べます（[bestbefore](https://github.com/mmottyy/bestbefore)）。期限切れがあると失敗し、その行に印が付きます。
- **本番だけ壊れる変更を止める**：CSP に引っかかるスクリプト、参照切れ、秘密情報の混入をテストで見つけます。
- **テストに通らないと公開されない**：デプロイコマンドが `npm test && wrangler deploy` です。

### 作れるもの・向かないもの

- **向いている**：1画面から数画面の小さなアプリ、ゲーム、診断、道具。データはその端末のブラウザに保存します。
- **手順を足せばできる**：全員で共有するデータ。同じ Worker に API と D1 を足します（[docs/ADD_API.md](docs/ADD_API.md)）。
- **向かない**：ログインや決済が要るもの、大きな業務システム。

## 中身

```text
.
├── playbook/               3つの言葉の手順書と合格条件（手順を変えるならここ）
├── .claude/skills/         Claude 用の入口（app-make / app-fix / app-ship / check-official-docs）
├── .agents/skills/         Codex 用の入口（同じ4つ）
├── AGENTS.md               実装とレビューの共通ルール
├── CLAUDE.md               Claude Code 向けの補足
├── public/                 公開するファイル。サンプルが、頼んだアプリに置き換わる
├── tests/                  テストと、公開ファイルの点検
├── scripts/
│   ├── new-app.mjs         試作の場所を work/ に作る
│   ├── build-trial.mjs     1つのファイルで動く試作にまとめる
│   ├── repo-link.mjs       作成画面の URL を出す（トークンを登録しない場合）
│   ├── setup-codex-cloud.sh  Codex の画面から使うときに、型を読ませる準備
│   ├── init-app.mjs        Worker 名・表示名・README を合わせる
│   └── connect-cloudflare.mjs  リポジトリを作り、Cloudflare につなぐ
├── .github/workflows/      CI（テストと gitleaks）、手順書の期限の検査、初期化、Cloudflare への接続
├── docs/                   準備の手順、流れの説明、API と D1 の足し方
└── wrangler.jsonc          Cloudflare の設定
```

## コマンド

AI が使うものですが、手でも動かせます。

```sh
npm install
npm run dev                            # http://localhost:8787
npm test                               # HTML の検査とテスト
npm run check                          # テストと Cloudflare 設定の検証（公開はしない）
npm run new-app -- my-app "表示名"      # work/my-app/ に試作の場所を作る
npm run trial                          # dist/trial.html を作る
npm run repo-link -- my-app            # リポジトリ作成画面の URL を出す
```

## 確かめたこと

- 「公開して」の部分（Cloudflare への接続、プレビュー）は、Claude が作ったアプリと Codex が作ったアプリの両方で動きました。
- 「作って」から始める通しは、まだ試していません。試したら、ここを更新します。

## 関連

- [ai-autodeploy-loop](https://github.com/mmottyy/ai-autodeploy-loop)：常駐サーバーの上で、AI が自分でアプリを育て続けるための自動デプロイの仕組みです。こちらの workers-app-factory は、サーバーなしで「数を作る」ためのテンプレートです。
- [bestbefore](https://github.com/mmottyy/bestbefore)：AI への指示書に残った、もう使えないコマンドや設定を見つける道具です。このテンプレートの CI でも使っています。

## ライセンス

[MIT](LICENSE)

---

### English summary

A template for shipping small web apps from your phone with three short requests: "make X", "fix this", and "ship it". The same words work in Claude Code (`.claude/skills/`) and Codex (`.agents/skills/`); both follow one shared playbook in `playbook/`. The agent writes the spec, code and tests, hands you a playable trial, opens a pull request, gets a review from a different AI, scans for leaked secrets with gitleaks, creates the repository, and connects it to Cloudflare Workers through the API. All you do is merge. Docs are in Japanese.
