#!/usr/bin/env node
// public/ を、1つのファイルで動く試作（dist/trial.html）にまとめます。公開には使いません。
// CSS と JavaScript を HTML に埋め込みます。画像など、ほかのファイルを読むアプリでは、その名前を警告します。
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const escapeClosing = (code, tag) => code.replaceAll(`</${tag}`, `<\\/${tag}`);

export async function buildTrial(publicDir) {
  let html = readFileSync(join(publicDir, "index.html"), "utf8");
  const local = (path) => join(publicDir, path.replace(/^\.?\//, ""));
  const isLocal = (path) => !/^([a-z]+:|\/\/|#)/i.test(path);

  // アイコンと共有用の画像は、試作には要らない
  html = html.replace(/[ \t]*<link[^>]+rel="icon"[^>]*>\n?/g, "").replace(/[ \t]*<meta[^>]+property="og:[^>]*>\n?/g, "");
  html = html.replace(/<link[^>]+rel="stylesheet"[^>]*>/g, (tag) => {
    const href = tag.match(/href="([^"]+)"/)?.[1];
    return href && isLocal(href) ? `<style>\n${escapeClosing(readFileSync(local(href), "utf8"), "style")}</style>` : tag;
  });

  // 読み込みの順番を変えないよう、スクリプトは body の最後へ移す（module はもともと最後に動く）
  const scripts = [];
  html = html.replace(/[ \t]*<script[^>]+src="([^"]+)"[^>]*><\/script>\n?/g, (tag, src) => {
    if (!isLocal(src)) return tag;
    scripts.push(local(src));
    return "";
  });
  let code = "";
  for (const entry of scripts) {
    const result = await build({ entryPoints: [entry], bundle: true, write: false, format: "iife", charset: "utf8", logLevel: "silent" });
    code += `<script>\n${escapeClosing(result.outputFiles[0].text, "script")}</script>\n`;
  }
  html = html.replace("</body>", () => `${code}</body>`);

  const missing = [...html.replace(/<script>[\s\S]*?<\/script>/g, "").matchAll(/\ssrc="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((src) => isLocal(src) && !src.startsWith("data:"));
  return { html, missing };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const { html, missing } = await buildTrial(join(root, "public"));
  mkdirSync(join(root, "dist"), { recursive: true });
  writeFileSync(join(root, "dist", "trial.html"), html);
  console.log("作りました: dist/trial.html");
  if (missing.length) console.warn(`試作では表示されないファイルがあります: ${missing.join(", ")}`);
}
