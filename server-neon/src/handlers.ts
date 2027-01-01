// 時空ZONE — 公開用サーバーのアクション実装。
// 本体（Muse 環境の server/src/actions.ts）の4アクション
// （getSave / createSave / saveGame / deleteSave）を、保存先を
// Neon (Postgres) に替えてそのまま移植したもの。
// 検証・エラー文言・「読み込み失敗時に黙って初期化しない」方針は本体と同一。
//
// プレイヤーの分け方（公開版）:
//   端末ごとに発行するランダムなID（クライアントが localStorage に
//   持ち、リクエストの x-player-token ヘッダで送る）から player_key
//   を作る。ブラウザごとに記録が分かれるため、家族にはホーム画面
//   アイコンから開くよう案内すること（手順書・家族向け案内参照）。

import type { Request } from "express";
import { pool } from "./db.js";
import { playerStateSchema, type PlayerState } from "./schema.js";

export function playerKeyOf(req: Request): string {
  const token = (req.header("x-player-token") ?? "").trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(token)) {
    throw new Error("端末の識別情報がありません。ページを開き直してください。");
  }
  return `device:${token}`;
}

function requirePool() {
  if (!pool) {
    throw new Error("サーバーのデータベース設定（DATABASE_URL）が未設定です。");
  }
  return pool;
}

async function loadRow(playerKey: string): Promise<string | null> {
  const db = requirePool();
  const res = await db.query<{ state_json: string }>(
    "SELECT state_json FROM player_state WHERE player_key = $1 LIMIT 1",
    [playerKey],
  );
  return res.rows[0]?.state_json ?? null;
}

async function storeRow(playerKey: string, state: PlayerState): Promise<void> {
  const db = requirePool();
  await db.query(
    `INSERT INTO player_state (player_key, state_json, updated_at)
     VALUES ($1, $2, now())
     ON CONFLICT (player_key) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = now()`,
    [playerKey, JSON.stringify(state)],
  );
}

// 保存JSONに埋め込まれた更新時刻（端末が保存のたびに付ける updatedAt）を取り出す。
// 無い・壊れている場合は 0（本体 server/src/actions.ts と同じ扱い）。
function embeddedUpdatedAt(raw: string): number {
  try {
    const v = (JSON.parse(raw) as { updatedAt?: unknown }).updatedAt;
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

function parseStateArg(args: unknown): PlayerState {
  const state = (args as { state?: unknown } | null)?.state;
  const parsed = playerStateSchema.safeParse(state);
  if (!parsed.success) {
    throw new Error("保存データの形式が正しくありません。");
  }
  return parsed.data;
}

export const handlers: Record<string, (playerKey: string, args: unknown) => Promise<unknown>> = {
  // 保存データがあるかと、その内容を返す。なければ exists=false（初回）。
  async getSave(playerKey) {
    const raw = await loadRow(playerKey);
    if (raw === null) return { exists: false, state: null };
    let parsed: PlayerState;
    try {
      parsed = playerStateSchema.parse(JSON.parse(raw));
    } catch {
      throw new Error("保存データの読み込みに失敗しました（データの形が壊れています）");
    }
    return { exists: true, state: parsed };
  },

  // 初回の保存データを作成する。すでに保存データがある場合はエラー
  // （ただし送られてきた記録の方が明確に新しい場合は、オフライン作成分の
  // 復帰として上書きを許可する。本体と同じ方針）。
  async createSave(playerKey, args) {
    const state = parseStateArg(args);
    const existing = await loadRow(playerKey);
    if (existing !== null) {
      const incoming = state.updatedAt ?? 0;
      if (incoming > 0 && incoming > embeddedUpdatedAt(existing)) {
        await storeRow(playerKey, state);
        return { ok: true as const };
      }
      throw new Error("すでに保存データがあります");
    }
    await storeRow(playerKey, state);
    return { ok: true as const };
  },

  // 保存データを丸ごと上書き保存する（対戦結果・購入・編成の反映）。
  // サーバー側にもっと新しい記録がある場合は上書きせず stale=true を返す（本体と同じ）。
  async saveGame(playerKey, args) {
    const state = parseStateArg(args);
    const existing = await loadRow(playerKey);
    if (existing === null) throw new Error("保存データがまだ作られていません");
    const incoming = state.updatedAt ?? 0;
    const current = embeddedUpdatedAt(existing);
    if (incoming > 0 && current > 0 && incoming < current) {
      return { ok: true as const, stale: true };
    }
    await storeRow(playerKey, state);
    return { ok: true as const };
  },

  // 保存データを消して最初からやり直せるようにする。
  async deleteSave(playerKey) {
    const db = requirePool();
    await db.query("DELETE FROM player_state WHERE player_key = $1", [playerKey]);
    return { ok: true as const };
  },
};
