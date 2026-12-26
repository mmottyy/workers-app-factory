#!/usr/bin/env node
// 新しいリポジトリを作る画面の URL を出します。テンプレートと名前が入った状態で開くので、ボタンを押すだけです。
// リポジトリを作れる強いトークンを、どこにも置かずに済ませるための仕組みです。
//   npm run repo-link -- <アプリ名> [持ち主]
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TEMPLATE_NAME, toWorkerName } from "./init-app.mjs";

export const TEMPLATE_OWNER = "mmottyy";

export function repoLink(name, owner = TEMPLATE_OWNER) {
  const params = new URLSearchParams({
    template_owner: owner,
    template_name: TEMPLATE_NAME,
    owner,
    name: toWorkerName(name),
    visibility: "private",
  });
  return `https://github.com/new?${params}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(repoLink(process.argv[2], process.argv[3]));
}
