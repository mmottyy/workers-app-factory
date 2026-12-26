#!/usr/bin/env node
// リポジトリを Cloudflare Workers につなぎます（Workers Builds の設定を API で行う）。
// create を指定すると、リポジトリがまだないときに、テンプレートから private で作ってからつなぎます。
//
// 通常は GitHub Actions（.github/workflows/connect-cloudflare.yml）から実行します。
// 行うこと:
//   1. リポジトリ名と同じ名前の Worker を、なければ作る
//   2. GitHub リポジトリをつなぎ、main は `npm run deploy`、それ以外のブランチはプレビューにする
// すでに同じリポジトリにつながっていれば、何も変えません。
//
// 必要な環境変数:
//   CLOUDFLARE_API_TOKEN … ユーザーの API トークン（権限は docs/SETUP.md）
//   GITHUB_REPOSITORY    … 実行しているリポジトリ（Actions が自動で入れる）
// 任意:
//   REPO_READ_TOKEN      … 別の private リポジトリをつなぐときの、GitHub の読み取りトークン
//   GITHUB_TOKEN         … REPO_READ_TOKEN がないときに使う
//   REPO_CREATE_TOKEN    … create を使うときの、リポジトリを作るだけのトークン（削除はできない権限にする）
//   CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_BUILD_TOKEN_NAME … 複数あるときの指定
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TEMPLATE_NAME, toWorkerName } from "./init-app.mjs";

const CLOUDFLARE = "https://api.cloudflare.com/client/v4";
const GITHUB = "https://api.github.com";
const INIT_WAIT_MS = 5000;
const INIT_GAP_MS = 10_000;
const INIT_MAX_AGE_MS = 5 * 60_000;
const INIT_TRIES = 72; // 最長6分。INIT_MAX_AGE_MS より長くする
const REPO_PATTERN = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

/** 入力（空、リポジトリ名、owner/name）を owner/name にそろえる */
export function resolveRepository(input, current) {
  const value = String(input ?? "").trim();
  const full = !value ? current : value.includes("/") ? value : `${current.split("/")[0]}/${value}`;
  if (!REPO_PATTERN.test(full ?? "")) throw new Error("リポジトリ名の形式が正しくありません。");
  return full;
}

function cloudflareClient(token, fetchImpl) {
  return async (method, path, { body, allow404 = false } = {}) => {
    const response = await fetchImpl(`${CLOUDFLARE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    if (allow404 && response.status === 404) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      const reason = (data.errors ?? []).map((e) => `${e.message}（${e.code}）`).join(" / ") || "理由は不明";
      // アカウント ID を含むので、パスの中のそれは出さない
      const where = path.replace(/\/accounts\/[^/?]+/, "/accounts/***");
      throw new Error(`Cloudflare API が失敗しました: ${method} ${where} ${response.status} ${reason}`);
    }
    return data.result;
  };
}

const githubHeaders = (token) => ({ Accept: "application/vnd.github+json", ...(token && { Authorization: `Bearer ${token}` }) });

async function findRepository(full, token, fetchImpl, { allow404 = false } = {}) {
  const response = await fetchImpl(`${GITHUB}/repos/${full}`, { headers: githubHeaders(token) });
  if (response.status === 404) {
    if (allow404) return null;
    throw new Error("リポジトリが見つかりません。名前を確認してください。private なら REPO_READ_TOKEN が必要です。");
  }
  if (!response.ok) throw new Error(`GitHub API が失敗しました: ${response.status}`);
  return response.json();
}

/** テンプレートから private のリポジトリを作る */
async function createRepository({ repository, template, createToken, fetchImpl }) {
  if (!createToken) throw new Error("REPO_CREATE_TOKEN がありません。docs/SETUP.md の手順で登録するか、npm run repo-link の URL で作ってください。");
  const [owner, name] = repository.split("/");
  const response = await fetchImpl(`${GITHUB}/repos/${template}/generate`, {
    method: "POST",
    headers: { ...githubHeaders(createToken), "Content-Type": "application/json" },
    body: JSON.stringify({ owner, name, private: true }),
  });
  if (!response.ok) {
    const { message = "" } = await response.json().catch(() => ({}));
    throw new Error(`リポジトリを作れませんでした: ${response.status} ${message}`);
  }
}

/**
 * 「テンプレートから初期化」の push を待つ。その前につなぐと、サンプルの画面が一時的に公開されるため。
 * 中身を見て確かめるには全リポジトリのコードを読む権限が要るので、時刻だけで判断する。
 * 初期化の push を見分けられなくても、作ってから INIT_MAX_AGE_MS たてば先へ進む（つなぐだけでは公開されず、
 * アプリをマージすればサンプルは上書きされる）。
 */
async function waitForInit({ repository, githubToken, fetchImpl, wait, now }) {
  for (let i = 0; i < INIT_TRIES; i += 1) {
    if (i > 0) await wait(INIT_WAIT_MS);
    const repo = await findRepository(repository, githubToken, fetchImpl, { allow404: true });
    if (!repo?.pushed_at) continue;
    const created = Date.parse(repo.created_at);
    if (Date.parse(repo.pushed_at) - created > INIT_GAP_MS || now() - created > INIT_MAX_AGE_MS) return repo;
  }
  throw new Error("作ったリポジトリを読めません。REPO_READ_TOKEN の対象が All repositories になっているか確認して、もう一度実行してください。");
}

function onlyOne(list, what, hint) {
  if (list.length === 1) return list[0];
  throw new Error(list.length ? `${what}が複数あります。${hint}` : `${what}が見つかりません。`);
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function connect({
  repository,
  cloudflareToken,
  githubToken,
  accountId,
  buildTokenName,
  create = false,
  createToken,
  template,
  fetchImpl = fetch,
  wait = sleep,
  now = Date.now,
}) {
  if (!cloudflareToken) throw new Error("CLOUDFLARE_API_TOKEN がありません。docs/SETUP.md の手順で登録してください。");
  const api = cloudflareClient(cloudflareToken, fetchImpl);
  let repo = await findRepository(repository, githubToken, fetchImpl, { allow404: create });
  const created = !repo;
  if (created) await createRepository({ repository, template, createToken, fetchImpl });
  // やり直したときも確かめるよう、すでにあるリポジトリでも待つ
  if (create) repo = await waitForInit({ repository, githubToken, fetchImpl, wait, now });
  const name = toWorkerName(repo.name);
  const account =
    accountId || onlyOne(await api("GET", "/accounts"), "Cloudflare のアカウント", "CLOUDFLARE_ACCOUNT_ID で指定してください。").id;
  const base = `/accounts/${account}`;

  let worker = await api("GET", `${base}/workers/workers/${name}`, { allow404: true });
  const current = worker && (await api("GET", `${base}/builds/workers/${worker.id}`, { allow404: true }));
  if (current?.git_repository) {
    if (String(current.git_repository.repo_id) === String(repo.id)) return { status: "already", name, created };
    throw new Error("同じ名前の Worker が、別のリポジトリにつながっています。何も変えていません。");
  }

  // Worker を作る前に、足りないものがないかを確かめる
  const tokens = await api("GET", `${base}/builds/tokens`);
  const token = buildTokenName ? tokens.find((t) => t.build_token_name === buildTokenName) : tokens[0];
  if (!token) {
    throw new Error("ビルド用トークンが見つかりません。Cloudflare の画面で、どれか1つの Worker を Git につなぐと作られます。");
  }

  worker ??= await api("POST", `${base}/workers/workers`, {
    body: { name, subdomain: { enabled: true, previews_enabled: true } },
  });
  const settings = { build_command: "", build_token_uuid: token.build_token_uuid };
  await api("POST", `${base}/builds/workers`, {
    body: {
      script_tag: worker.id,
      git_repository: {
        provider_type: "github",
        provider_account_id: String(repo.owner.id),
        provider_account_name: repo.owner.login,
        repo_id: String(repo.id),
        repo_name: repo.name,
        branch: repo.default_branch,
      },
      production_settings: { ...settings, deploy_command: "npm run deploy" },
      previews_enabled: true,
      previews_base_config: { ...settings, deploy_command: "npx wrangler preview" },
    },
  });
  return { status: "connected", name, created };
}

async function main(env) {
  // 入力は環境変数に入れるとログに出るので、イベントのファイルから読む
  const event = env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8")) : {};
  const repository = resolveRepository(process.argv[2] ?? event.inputs?.repository, env.GITHUB_REPOSITORY);
  // public リポジトリの Actions のログは誰でも読めるので、別のリポジトリの名前は伏せる
  if (env.GITHUB_ACTIONS && repository !== env.GITHUB_REPOSITORY) {
    console.log(`::add-mask::${repository.split("/")[1]}`);
    console.log(`::add-mask::${toWorkerName(repository.split("/")[1])}`);
  }
  const { status, name, created } = await connect({
    repository,
    create: String(event.inputs?.create) === "true",
    createToken: env.REPO_CREATE_TOKEN,
    template: `${env.GITHUB_REPOSITORY?.split("/")[0]}/${TEMPLATE_NAME}`,
    cloudflareToken: env.CLOUDFLARE_API_TOKEN,
    githubToken: env.REPO_READ_TOKEN || env.GITHUB_TOKEN,
    accountId: env.CLOUDFLARE_ACCOUNT_ID,
    buildTokenName: env.CLOUDFLARE_BUILD_TOKEN_NAME,
  });
  if (created) console.log(`リポジトリ「${name}」を、テンプレートから private で作りました。`);
  console.log(
    status === "already"
      ? `Worker「${name}」は、もうつながっています。何も変えていません。`
      : `Worker「${name}」をつなぎました。次に main へマージすると公開されます。PR には、次の push からプレビューが付きます。`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.env).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
