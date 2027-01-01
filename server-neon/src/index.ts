// 時空ZONE — 公開用サーバー（Render + Neon）の入口。
//
// 役割は2つです:
//   1. 画面（server-neon/public に置いたビルド済みゲーム一式＋PWA
//      ファイル）を静的配信する
//   2. ゲームの保存 API（POST /actions）を受けて Neon に読み書きする
//      （実装は ./handlers.js、本体の全アクションを移植）
//
// レスポンスの形はクライアント（@hatch/space-sdk の
// createActionClient）が期待する形に合わせています:
//   成功: 200 { data: … } / 失敗: 400 { error: "日本語の理由" }
//
// テーブルは起動時に自動で作ります（drizzle-pg/0001_init.sql と同じ
// 内容。IF NOT EXISTS なので再実行しても安全）。Render の無料プラン
// には Shell が無いため、手動の初期化コマンドは不要です
// （npm run db:init も同じ処理で、残してあります）。

import express from "express";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hasDatabase, initDb } from "./db.js";
import { handlers, playerKeyOf } from "./handlers.js";

const here = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(here, "..", "public");

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "8mb" }));

app.get("/healthz", (_req, res) => {
  res.json({ ok: true, db: hasDatabase });
});

app.post("/actions", async (req, res) => {
  try {
    const body = req.body as { action?: unknown; args?: unknown };
    const action = typeof body?.action === "string" ? body.action : "";
    const handler = handlers[action];
    if (!handler) {
      res.status(400).json({ error: `不明なアクションです: ${action}` });
      return;
    }
    const playerKey = playerKeyOf(req);
    const data = await handler(playerKey, body?.args ?? {});
    res.json({ data });
  } catch (e) {
    const message = e instanceof Error ? e.message : "サーバーで問題が起きました。";
    console.error("[jiku-zone] /actions error:", message);
    res.status(400).json({ error: message });
  }
});

// 静的配信のキャッシュ方針（2027-01-01 修正：更新が端末に反映されない問題への対策）。
// 以前は全ファイル一律 maxAge 1h で、画面の土台である index.html まで
// スマホ側に最大1時間キャッシュされ、サービスワーカーの「まず通信して
// 新しい画面を取る」処理でも古い index.html が返ることがあった。そのため
// デプロイ後も古いゲーム画面（古いルール表示など）が残り続けた。
// 土台ファイル（index.html / sw.js / マニフェスト）は no-cache（毎回再検証）
// にし、内容ハッシュ付きのアセット（JS・CSS・画像・動画）だけ従来どおり
// キャッシュする。アセットは版ごとにファイル名が変わるため古くなることはない。
const NO_CACHE_FILES = /(?:^|\/)(?:index\.html|sw\.js|manifest\.webmanifest)$/;
app.use(
  express.static(PUBLIC_DIR, {
    maxAge: "1h",
    setHeaders: (res, filePath) => {
      if (NO_CACHE_FILES.test(filePath)) {
        res.setHeader("Cache-Control", "no-cache");
      }
    },
  }),
);
// Single-page app: any other GET returns the game page.
app.get("*", (_req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(join(PUBLIC_DIR, "index.html"));
});

const port = Number(process.env.PORT ?? 3000);

initDb()
  .then(() => {
    console.log("[jiku-zone] database ready");
  })
  .catch((e) => {
    // 起動は止めない（画面は配信できる）。保存は DB 復旧まで失敗する。
    console.error("[jiku-zone] database init failed:", e instanceof Error ? e.message : e);
  })
  .finally(() => {
    app.listen(port, "0.0.0.0", () => {
      console.log(`[jiku-zone] listening on ${port} (db: ${hasDatabase ? "configured" : "NOT configured"})`);
    });
  });
