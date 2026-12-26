// 「3つの指示文」の型の点検。Claude 用と Codex 用の入口がずれないようにします。
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildTrial } from "../scripts/build-trial.mjs";
import { newApp } from "../scripts/new-app.mjs";
import { repoLink } from "../scripts/repo-link.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLAUDE = join(root, ".claude/skills");
const CODEX = join(root, ".agents/skills");
const NAMES = ["app-fix", "app-make", "app-ship"];
const DOCS = "check-official-docs";
const skill = (dir, name) => readFileSync(join(dir, name, "SKILL.md"), "utf8");
const field = (text, key) => text.match(new RegExp(`^${key}: (.+)$`, "m"))?.[1];

describe("スキル", () => {
  it.each([["Claude", CLAUDE], ["Codex", CODEX]])("%s に3つそろい、共通の手順書を指している", (_label, dir) => {
    expect(readdirSync(dir).filter((n) => n.startsWith("app-")).sort()).toEqual(NAMES);
    for (const name of NAMES) {
      const text = skill(dir, name);
      expect(field(text, "name")).toBe(name);
      const paths = [...text.matchAll(/`(playbook\/[^`]+)`/g)].map((m) => m[1]);
      expect(paths.length).toBeGreaterThanOrEqual(2);
      for (const path of paths) expect(existsSync(join(root, path)), path).toBe(true);
    }
  });

  it("公式ドキュメントの確かめ方に、両方のスキルと AGENTS.md からたどり着ける", () => {
    const guide = "`playbook/official-docs.md`";
    expect(existsSync(join(root, "playbook/official-docs.md"))).toBe(true);
    for (const dir of [CLAUDE, CODEX]) {
      expect(field(skill(dir, DOCS), "name")).toBe(DOCS);
      expect(skill(dir, DOCS)).toContain(guide);
    }
    // Codex はスキルの説明文を最初に読まないことがあるので、AGENTS.md からも案内する
    expect(readFileSync(join(root, "AGENTS.md"), "utf8")).toContain(guide);
  });

  it("同じ言葉で同じスキルが選ばれるよう、説明文が Claude と Codex で同じ", () => {
    for (const name of [...NAMES, DOCS]) expect(field(skill(CODEX, name), "description")).toBe(field(skill(CLAUDE, name), "description"));
  });
});

describe("Codex の Cloud 環境の準備", () => {
  it("始まるフォルダと共通の設定に案内を1つずつ置き、もとの内容は残す", () => {
    const dir = mkdtempSync(join(tmpdir(), "codex-cloud-"));
    try {
      const repo = join(dir, "workspace", "workers-app-factory");
      const home = join(dir, "codex-home");
      mkdirSync(join(repo, "scripts"), { recursive: true });
      mkdirSync(join(dir, "bin"));
      mkdirSync(home);
      writeFileSync(join(repo, "scripts", "setup-codex-cloud.sh"), readFileSync(join(root, "scripts", "setup-codex-cloud.sh")));
      writeFileSync(join(dir, "bin", "npm"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
      writeFileSync(join(home, "AGENTS.md"), "もとの設定\n");
      const env = { ...process.env, CODEX_HOME: home, PATH: `${join(dir, "bin")}:${process.env.PATH}` };
      for (let i = 0; i < 2; i += 1) execFileSync("bash", [join(repo, "scripts", "setup-codex-cloud.sh")], { env });
      for (const file of [join(dir, "workspace", "AGENTS.md"), join(home, "AGENTS.md")]) {
        const text = readFileSync(file, "utf8");
        expect(text.match(/workers-app-factory ここから/g)).toHaveLength(1);
        expect(text).toContain(`cd ${repo}`);
        for (const path of text.matchAll(/`((?:playbook|\.agents)\/[^`<]+)`/g)) expect(existsSync(join(root, path[1])), path[1]).toBe(true);
      }
      expect(readFileSync(join(home, "AGENTS.md"), "utf8")).toMatch(/^もとの設定\n/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("repoLink", () => {
  it("テンプレートと名前が入った、リポジトリ作成画面の URL になる", () => {
    const url = new URL(repoLink("My App"));
    expect(url.origin + url.pathname).toBe("https://github.com/new");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ template_name: "workers-app-factory", name: "my-app", visibility: "private" });
  });
});

describe("作業用のフォルダを使うもの", () => {
  let dir;
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), "playbook-"))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("newApp は管理中のファイルだけを写して初期化し、2回目は上書きせずに止まる", () => {
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "workers-app-factory" }));
    writeFileSync(join(dir, "wrangler.jsonc"), '{ "name": "workers-app-factory", "assets": { "directory": "./public" } }');
    writeFileSync(join(dir, "secret.txt"), "管理外");
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["add", "package.json", "wrangler.jsonc"], { cwd: dir });
    const target = newApp({ root: dir, name: "My App", title: "表示名" });
    expect(target).toBe(join(dir, "work", "my-app"));
    expect(JSON.parse(readFileSync(join(target, "package.json"), "utf8")).name).toBe("my-app");
    expect(existsSync(join(target, "secret.txt"))).toBe(false);
    expect(() => newApp({ root: dir, name: "my-app" })).toThrow("もうあります");
  });

  it("buildTrial は CSS・JavaScript・画像を1つの HTML にまとめ、足りないファイルを知らせる", async () => {
    mkdirSync(join(dir, "lib"));
    mkdirSync(join(dir, "img"));
    writeFileSync(join(dir, "img/b.svg"), "<svg/>");
    writeFileSync(join(dir, "c.png"), "png");
    writeFileSync(join(dir, "style.css"), "p { color: red; background: url(img/b.svg); filter: url(img/b.svg#blur); } @font-face { src: url('/none.woff'); }");
    writeFileSync(join(dir, "lib/a.js"), 'export const text = "</script>$&";');
    writeFileSync(join(dir, "app.js"), 'import { text } from "./lib/a.js";\ndocument.title = text;');
    writeFileSync(
      join(dir, "index.html"),
      '<html><head><link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script></head><body><p>本文</p><img src="/a.png"><img src="c.png"></body></html>',
    );
    const { html, missing } = await buildTrial(dir);
    expect(html).toContain("color: red");
    expect(html).not.toMatch(/src="\/app\.js"|href="\/style\.css"/);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).toContain("$&");
    expect(html.indexOf("<script>")).toBeGreaterThan(html.indexOf("本文"));
    expect(html).toContain(`url("data:image/svg+xml;base64,${btoa("<svg/>")}")`);
    expect(html).toContain(`${btoa("<svg/>")}#blur")`);
    expect(html).toContain(`src="data:image/png;base64,${btoa("png")}"`);
    expect(missing.sort()).toEqual(["/a.png", "/none.woff"]);
  });
});
