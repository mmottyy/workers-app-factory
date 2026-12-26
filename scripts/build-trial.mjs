#!/usr/bin/env node
// public/ を、1つのファイルで動く試作（dist/trial.html）にまとめます。公開には使いません。
// CSS、JavaScript、HTML と CSS が使う画像・フォントを HTML に埋め込みます。埋め込めないものは名前を警告します。
// JavaScript の中で読み込むファイル（fetch など）は見つけられないので、試作を開いて確かめてください。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const MIME = {
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf", ".mp3": "audio/mpeg", ".wav": "audio/wav",
};
const escapeClosing = (code, tag) => code.replaceAll(`</${tag}`, `<\\/${tag}`);

export async function buildTrial(publicDir) {
  let html = readFileSync(join(publicDir, "index.html"), "utf8");
  const missing = new Set();
  /** 参照先の実ファイル。/ で始まれば public から、そうでなければ書いてあるファイルの場所から探す */
  const local = (path, from = publicDir) => {
    const clean = path.split(/[?#]/)[0];
    return clean.startsWith("/") ? join(publicDir, clean) : join(from, clean);
  };
  const isLocal = (path) => !/^([a-z]+:|\/\/|#)/i.test(path);

  /** 埋め込める形（data URI）にする。できなければ元のまま返し、名前を控える */
  const embed = (path, from) => {
    if (!isLocal(path)) return path;
    const file = local(path, from);
    const type = MIME[extname(file).toLowerCase()];
    if (type && existsSync(file)) {
      const fragment = path.match(/#.*$/)?.[0] ?? ""; // filters.svg#blur のような、中の要素への参照を残す
      return `data:${type};base64,${readFileSync(file).toString("base64")}${fragment}`;
    }
    missing.add(path);
    return path;
  };
  const embedCss = (file) =>
    readFileSync(file, "utf8").replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (_all, _quote, path) => `url("${embed(path.trim(), dirname(file))}")`);

  // アイコンと共有用の画像は、試作には要らない
  html = html.replace(/[ \t]*<link[^>]+rel="icon"[^>]*>\n?/g, "").replace(/[ \t]*<meta[^>]+property="og:[^>]*>\n?/g, "");
  html = html.replace(/<link[^>]+rel="stylesheet"[^>]*>/g, (tag) => {
    const href = tag.match(/href="([^"]+)"/)?.[1];
    return href && isLocal(href) ? `<style>\n${escapeClosing(embedCss(local(href)), "style")}</style>` : tag;
  });

  // 読み込みの順番を変えないよう、スクリプトは body の最後へ移す（module はもともと最後に動く）
  const scripts = [];
  html = html.replace(/[ \t]*<script[^>]+src="([^"]+)"[^>]*><\/script>\n?/g, (tag, src) => {
    if (!isLocal(src)) return tag;
    scripts.push(local(src));
    return "";
  });
  // 残った src は、画像や音声
  html = html.replace(/(\ssrc=")([^"]+)(")/g, (_all, before, src, after) => before + embed(src) + after);
  let code = "";
  for (const entry of scripts) {
    const result = await build({ entryPoints: [entry], bundle: true, write: false, format: "iife", charset: "utf8", logLevel: "silent" });
    code += `<script>\n${escapeClosing(result.outputFiles[0].text, "script")}</script>\n`;
  }
  html = html.replace("</body>", () => `${code}</body>`);

  return { html, missing: [...missing] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const { html, missing } = await buildTrial(join(root, "public"));
  mkdirSync(join(root, "dist"), { recursive: true });
  writeFileSync(join(root, "dist", "trial.html"), html);
  console.log("作りました: dist/trial.html");
  if (missing.length) console.warn(`試作では表示されないファイルがあります: ${missing.join(", ")}`);
}
