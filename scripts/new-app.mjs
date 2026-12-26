#!/usr/bin/env node
// テンプレートを work/<名前>/ に写し、新しいアプリとして初期化します。リポジトリを作る前の試作に使います。
//   npm run new-app -- <アプリ名> "<表示名>"
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { initApp, toWorkerName } from "./init-app.mjs";

/** root の Git で管理しているファイルだけを写す。すでにあれば止まる（作ったものを上書きしない） */
export function newApp({ root, name, title }) {
  const workerName = toWorkerName(name);
  const target = join(root, "work", workerName);
  if (existsSync(target)) throw new Error(`work/${workerName} はもうあります。別の名前にするか、そこで続けてください。`);
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
  for (const file of files) {
    if (!existsSync(join(root, file))) continue;
    mkdirSync(dirname(join(target, file)), { recursive: true });
    cpSync(join(root, file), join(target, file));
  }
  initApp({ root: target, name: workerName, title });
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: target });
  return target;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
    const target = newApp({ root, name: process.argv[2], title: process.argv[3] });
    console.log(`作りました: ${target}\n次は、その中で npm install を実行してください。`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
