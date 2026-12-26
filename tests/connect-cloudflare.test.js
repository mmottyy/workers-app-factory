// Cloudflare への接続（scripts/connect-cloudflare.mjs）のテスト。API は偽物に差し替えます。
import { describe, expect, it } from "vitest";
import { connect, resolveRepository } from "../scripts/connect-cloudflare.mjs";

const REPO = { id: 42, name: "My_App", default_branch: "main", owner: { id: 7, login: "me" } };

/** 応答の表（"METHOD パス" → 結果）から偽の fetch を作る。表にないものは 404 */
function fakeApi(routes) {
  const calls = [];
  const fetchImpl = async (url, { method = "GET", body } = {}) => {
    const path = url.replace(/^https:\/\/[^/]+(\/client\/v4)?/, "");
    calls.push({ key: `${method} ${path}`, body: body && JSON.parse(body) });
    const result = routes[`${method} ${path}`];
    if (result instanceof Error) {
      return Response.json({ success: false, errors: [{ code: 10000, message: result.message }] }, { status: 403 });
    }
    if (result === undefined) return Response.json({ success: false, errors: [] }, { status: 404 });
    return Response.json(url.includes("api.github.com") ? result : { success: true, result });
  };
  return { calls, posts: () => calls.filter((c) => c.key.startsWith("POST")), fetchImpl };
}

const ready = {
  "GET /repos/me/My_App": REPO,
  "GET /accounts": [{ id: "acc" }],
  "GET /accounts/acc/builds/tokens": [{ build_token_uuid: "uuid-1", build_token_name: "first" }, { build_token_uuid: "uuid-2", build_token_name: "second" }],
  "POST /accounts/acc/workers/workers": { id: "tag-1" },
  "POST /accounts/acc/builds/workers": {},
};
const run = (routes, options = {}) => {
  const api = fakeApi(routes);
  return { api, result: connect({ repository: "me/My_App", cloudflareToken: "t", fetchImpl: api.fetchImpl, ...options }) };
};

describe("resolveRepository", () => {
  it("空なら今のリポジトリ、名前だけなら同じ持ち主のもの", () => {
    expect(resolveRepository("", "me/here")).toBe("me/here");
    expect(resolveRepository(" app ", "me/here")).toBe("me/app");
    expect(resolveRepository("you/app", "me/here")).toBe("you/app");
  });
  it("おかしな形はエラー", () => {
    for (const bad of ["a/b/c", "../x", "a b", "app?x=1"]) expect(() => resolveRepository(bad, "me/here")).toThrow();
  });
});

describe("connect", () => {
  it("Worker を作り、テンプレートどおりの設定でつなぐ", async () => {
    const { api, result } = run(ready);
    expect(await result).toEqual({ status: "connected", name: "my-app", created: false });
    const [created, connected] = api.posts();
    expect(created.body).toEqual({ name: "my-app", subdomain: { enabled: true, previews_enabled: true } });
    expect(connected.body).toMatchObject({
      script_tag: "tag-1",
      git_repository: { provider_account_id: "7", repo_id: "42", repo_name: "My_App", branch: "main" },
      production_settings: { deploy_command: "npm run deploy", build_token_uuid: "uuid-1" },
      previews_enabled: true,
      previews_base_config: { deploy_command: "npx wrangler preview" },
    });
  });

  it("Worker があれば作らず、ビルド用トークンは名前で選べる", async () => {
    const { api, result } = run({ ...ready, "GET /accounts/acc/workers/workers/my-app": { id: "old" } }, { buildTokenName: "second" });
    await result;
    expect(api.posts()).toHaveLength(1);
    expect(api.posts()[0].body).toMatchObject({ script_tag: "old", production_settings: { build_token_uuid: "uuid-2" } });
  });

  it("もうつながっていれば何も変えず、別のリポジトリならエラーにする", async () => {
    const linked = (id) => ({
      ...ready,
      "GET /accounts/acc/workers/workers/my-app": { id: "old" },
      "GET /accounts/acc/builds/workers/old": { git_repository: { repo_id: id } },
    });
    const same = run(linked("42"));
    expect(await same.result).toEqual({ status: "already", name: "my-app", created: false });
    expect(same.api.posts()).toEqual([]);
    const other = run(linked("99"));
    await expect(other.result).rejects.toThrow("別のリポジトリ");
    expect(other.api.posts()).toEqual([]);
  });

  it("足りないものがあれば、Worker を作る前に止まる", async () => {
    const cases = [
      [{ ...ready, "GET /repos/me/My_App": undefined }, "リポジトリが見つかりません"],
      [{ ...ready, "GET /accounts": [{ id: "a" }, { id: "b" }] }, "複数あります"],
      [{ ...ready, "GET /accounts/acc/builds/tokens": [] }, "ビルド用トークン"],
    ];
    for (const [routes, message] of cases) {
      const { api, result } = run(routes);
      await expect(result).rejects.toThrow(message);
      expect(api.posts()).toEqual([]);
    }
    await expect(run(ready, { cloudflareToken: "" }).result).rejects.toThrow("CLOUDFLARE_API_TOKEN");
  });

  describe("リポジトリがないとき", () => {
    const at = (sec) => new Date(Date.UTC(2026, 0, 1, 0, 0, sec)).toISOString();
    /** 作る前は 404、作ったあとは初期化の push が済むまで古い時刻を返す */
    const github = ({ initialized = true, status = 201 } = {}) => {
      const api = fakeApi(ready);
      let polls = -1;
      const fetchImpl = async (url, init) => {
        if (url.endsWith("/generate")) {
          polls = 0;
          api.calls.push({ key: "GENERATE", url, token: init.headers.Authorization, body: JSON.parse(init.body) });
          return Response.json(status === 201 ? {} : { message: "denied" }, { status });
        }
        if (url.includes("api.github.com")) {
          if (polls < 0) return Response.json({}, { status: 404 });
          polls += 1;
          return Response.json({ ...REPO, created_at: at(0), pushed_at: at(initialized && polls > 2 ? 40 : 1) });
        }
        return api.fetchImpl(url, init);
      };
      return { api, fetchImpl };
    };
    const go = ({ fetchImpl }, options) =>
      connect({ repository: "me/My_App", cloudflareToken: "t", template: "me/workers-app-factory", fetchImpl, wait: async () => {}, now: () => Date.parse(at(0)), ...options });

    it("create なら、テンプレートから private で作り、初期化が済んでからつなぐ", async () => {
      const g = github();
      expect(await go(g, { create: true, createToken: "make" })).toEqual({ status: "connected", name: "my-app", created: true });
      const made = g.api.calls[0];
      expect(made).toMatchObject({ key: "GENERATE", token: "Bearer make", body: { owner: "me", name: "My_App", private: true } });
      expect(made.url).toContain("/repos/me/workers-app-factory/generate");
    });

    it("create を付けなければ、名前の打ち間違いで作らずに止まる", async () => {
      const g = github();
      await expect(go(g, { createToken: "make" })).rejects.toThrow("見つかりません");
      expect(g.api.calls).toEqual([]);
    });

    it("トークンがない・権限がないときは、Cloudflare に触らず止まる", async () => {
      await expect(go(github(), { create: true })).rejects.toThrow("REPO_CREATE_TOKEN");
      await expect(go(github({ status: 403 }), { create: true, createToken: "x" })).rejects.toThrow("403 denied");
    });

    it("初期化の push を見分けられないときは5分待ってからつなぎ、やり直しても作り直さない", async () => {
      const g = github({ initialized: false });
      let clock = Date.parse(at(0));
      const timing = { now: () => clock, wait: async (ms) => void (clock += ms) };
      expect(await go(g, { create: true, createToken: "x", ...timing })).toMatchObject({ status: "connected", created: true });
      expect(clock - Date.parse(at(0))).toBeGreaterThan(5 * 60_000);
      expect(await go(g, { create: true, createToken: "x", ...timing })).toMatchObject({ created: false });
      expect(g.api.calls.filter((c) => c.key === "GENERATE")).toHaveLength(1);
    });
  });

  it("API のエラーに、理由は出してトークンとアカウント ID は出さない", async () => {
    const { result } = run({ ...ready, "GET /accounts/acc/builds/tokens": new Error("Invalid token") }, { cloudflareToken: "secret-value" });
    const error = await result.catch((e) => e);
    expect(error.message).toContain("Invalid token");
    expect(error.message).not.toMatch(/secret-value|\/acc\//);
  });
});
