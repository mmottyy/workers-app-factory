# 初回の設定

新しいアプリを1本作るたびにやること（1）と、最初に一度だけやること（2〜4）があります。

## 1. 新しいアプリのリポジトリを作る（毎回）

### 方法A：Deploy to Cloudflare ボタン（いちばん早い）

1. [README](../README.md) の「Deploy to Cloudflare」ボタンを押します。
2. Cloudflare にログインし、リポジトリを作る GitHub アカウントを選びます。
3. リポジトリ名と Worker 名を入力します。Worker 名は公開 URL（`https://<Worker名>.<サブドメイン>.workers.dev`）になります。**両方を同じ名前（英小文字・数字・ハイフン）**にしておくと迷いません。
4. デプロイを実行します。数分でサンプルのページが公開されます。

これで、自分の GitHub にリポジトリができ、Cloudflare との連携（`main` への push で自動デプロイ、PR ごとのプレビュー URL）まで設定されます。デプロイコマンドは `package.json` の `deploy`（`npm test && wrangler deploy`）が自動で使われるので、テストに通らない変更は公開されません。

### 方法B：GitHub の「Use this template」

1. このリポジトリの「Use this template」→「Create a new repository」で、新しいリポジトリを作ります。
2. 1分ほどで GitHub Actions（「テンプレートから初期化」）が動き、Worker 名・表示名・README をリポジトリ名に合わせたコミットを入れます。
3. Cloudflare につなぎます。次のどちらかです。
   - **ボタンでつなぐ**：[4](#4-cloudflare-への接続を自動にする一度だけ) を済ませてあれば、このテンプレートのリポジトリの Actions →「Cloudflare につなぐ」→ Run workflow で、新しいリポジトリの名前を入れて実行します。「リポジトリがまだなければ作る」にチェックを付ければ、1 と 2 もいりません。
   - **画面でつなぐ**：Cloudflare の「Workers & Pages」→ 作成 → Git リポジトリをインポート（Import a repository）で選びます。Worker 名は `wrangler.jsonc` の `name` と同じ、ビルドコマンドは空欄、デプロイコマンドは `npm run deploy` にします。

ボタンでつないだ場合、最初の公開は次に `main` へマージしたときです。

> 「Use this template」ボタンは、テンプレート側のリポジトリで Settings →「Template repository」にチェックが入っているときに表示されます。

## 2. Claude Code をつなぐ（一度だけ）

Claude Code（web またはスマホアプリ）から、新しいリポジトリを選べるようにします。GitHub 側で、Claude の GitHub アプリにそのリポジトリへのアクセスを許可してください。

量産するなら、アプリのアクセス範囲を「All repositories」にしておくと、作るたびに設定しなくて済みます。範囲を必要なリポジトリだけに絞るほうが安全なので、使い方に合わせて選んでください。

## 3. Codex をつなぐ（一度だけ）

### 画面（Web・スマホ・デスクトップアプリの Cloud）から頼めるようにする

1. Codex で新しいタスクを開き、Work in →「Cloud」→ Select environment →「Create environment」を選びます。
2. リポジトリに `workers-app-factory` を選びます。GitHub の連携を求められたら、アクセス範囲を **All repositories** にします（あとで作る新しいリポジトリにも push するため）。
3. インターネットアクセスを許可します。範囲を絞る場合は、パッケージ管理のドメインに加えて `github.com`、`api.github.com`、`workers.dev` を足します。サブドメインは別に数えられるので、プレビューを開けないときは、その URL のドメインも足します。
4. HTTP Previews に **8787** を足します。試作を、自分だけが開けるリンクで見るために使います。
5. インストールスクリプトに、次の1行を入れます。**これがないと、Codex は型を読まずに自己流で作ります**（会話がリポジトリの1つ上のフォルダで始まるためです）。

   ```sh
   bash /workspace/workers-app-factory/scripts/setup-codex-cloud.sh
   ```

6. 「今後のチャット用に保存」（Publish）を押すと、選べるようになります。公開といっても、自分の環境の一覧に出るだけです。
7. 新しいチャットで「今いるフォルダと、AGENTS.md に何が書いてあるかを教えて」と送り、`playbook/` の話が返ってくれば準備完了です。

パソコンの中で動かす場合（デスクトップアプリの Local、エディタ、コマンドライン）は、この設定はいりません。

### レビューをつなぐ

1. Codex の設定（Code review）で、リポジトリのコードレビューをオンにします。
2. 「自動レビュー」をオンにすると、PR ができるたびにレビューが付きます。オフのままなら、PR に `@codex review` とコメントすると依頼できます。

レビューの観点は [AGENTS.md](../AGENTS.md) の「Code Review Rules」に書いてあります。よく指摘したいことが出てきたら、ここに足していきます。

## 4. Cloudflare への接続を自動にする（一度だけ）

登録先は、アプリごとのリポジトリではなく、テンプレート（`workers-app-factory`）のリポジトリです。ここに一度登録すれば、すべてのアプリで使えます。

Cloudflare の画面での設定を、GitHub の「Run workflow」ボタン1つに置き換えます。トークンは GitHub に登録し、チャットやコードには書きません。

1. **Cloudflare のトークンを作る**　[API Tokens](https://dash.cloudflare.com/profile/api-tokens) → Create Token → Create Custom Token。アカウント所有ではなく、ユーザーのトークンで作ります（アカウント所有のトークンは、この API では使えません）。権限は次の3つ（すべて Account）です。
   - Workers Builds Configuration：Edit
   - Workers Scripts：Edit
   - Account Settings：Read
2. **GitHub の読み取りトークンを作る**（private リポジトリもつなぐ場合だけ）　[Fine-grained tokens](https://github.com/settings/personal-access-tokens/new) で、Repository access を All repositories にします。権限は Add permissions から Metadata（Read-only）を足します。これだけで足ります。権限が0件のままだと、All repositories を選んでも保存されません。
3. **リポジトリを作るトークンを作る**（作成も自動にする場合だけ）　2 とは別のトークンを、同じ画面で作ります。
   - Repository access：Only select repositories で `workers-app-factory` だけ
   - 権限：Repository creation を Read and write、Contents を Read-only。**Administration は付けないでください**（既存のリポジトリを消せてしまいます）。
4. **テンプレートとして使えるようにする**（作成も自動にする場合だけ）　自分の `workers-app-factory` の Settings → General で、「Template repository」にチェックを入れます。「Use this template」でコピーしたリポジトリは、このチェックが外れています。外れたままだと、新しいリポジトリの作成が失敗します。
5. **登録する**　テンプレート（`workers-app-factory`）のリポジトリの Settings → Environments → New environment で `cloudflare` を作ります。
   - Deployment branches and tags を Selected branches and tags にし、`main` だけを足します（ほかのブランチからトークンを使えなくするため）。
   - Environment secrets に、1 を `CLOUDFLARE_API_TOKEN`、2 を `REPO_READ_TOKEN`、3 を `REPO_CREATE_TOKEN` という名前で足します。

前提として、Cloudflare の GitHub アプリが新しいリポジトリを読める必要があります（アクセス範囲が All repositories なら、毎回の設定は不要です）。また、画面から1つ以上の Worker を Git につないだことが必要です（そのときに作られるビルド用トークンを使います）。

Cloudflare のアカウントが複数あるときは `CLOUDFLARE_ACCOUNT_ID`（secret）、ビルド用トークンを選びたいときは `CLOUDFLARE_BUILD_TOKEN_NAME`（variable）も足します。

## 困ったとき

- **概要に「有効な URL がありません」と出る／workers.dev が「無効」**：Worker の「ドメイン」タブにある Worker URL で、「プロダクション」と「プレビュー」のスイッチをオンにします。`wrangler.jsonc` の `"workers_dev": true` と `"preview_urls": true` が入っていれば、次のデプロイからは自動で有効になります。
- **「リポジトリを作れませんでした」と出る**：自分の `workers-app-factory` の Settings → General で、「Template repository」にチェックが入っているか確認します。入っていれば、`REPO_CREATE_TOKEN` の対象のリポジトリと権限（[4](#4-cloudflare-への接続を自動にする一度だけ) の 3）を確認します。
- **PR のコメントが「No Preview URL」**：上と同じく、プレビュー URL が有効になっているか確認します。
- **PR の Cloudflare のチェック（Workers Builds）だけが失敗する**：`wrangler.jsonc` に `"previews": {}` があるか確認します。PR のプレビューは `wrangler preview` で作られ、この設定がないと失敗します（本番の `npm run deploy` は影響を受けません）。

## あると安心（任意）

- **main の保護**：GitHub の Settings → Rules（または Branches）で、`main` へのマージに CI の成功を必須にします。テストが落ちた PR を誤ってマージしなくなります（private リポジトリでは、GitHub のプランによって使えない場合があります）。
- **独自ドメイン**：ドメインを Cloudflare で管理している場合は、Worker の Settings → Domains & Routes から追加できます。
