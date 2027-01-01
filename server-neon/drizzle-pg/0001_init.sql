-- 時空ZONE — 公開用サーバー（Neon）の初期テーブル。
-- サーバー起動時に src/index.ts がこの内容と同じ SQL を自動実行する
-- （IF NOT EXISTS なので再実行しても安全）。手動で流す必要はない。
-- プレイヤーごとに1行（player_key = 端末トークン由来）で、保存データ
-- 全体を JSON 文字列として保持する（本体の player_state と同じ形）。
CREATE TABLE IF NOT EXISTS player_state (
  player_key text PRIMARY KEY,
  state_json text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
