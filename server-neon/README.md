# 時空ZONE — 公開用サーバー（Render + Neon）

画面の静的配信と、ゲームの保存 API（`POST /actions`）を担う
完成版サーバーです。本体（Muse 環境）の全アクション
（getSave / createSave / saveGame / deleteSave）を移植してあり、
保存先は Neon の Postgres（環境変数 `DATABASE_URL`）です。

## 動かし方（Render）

`render.yaml`（リポジトリのルート）の Blueprint から作るのが前提です。

- rootDir: `server-neon`
- buildCommand: `npm install --include=dev && npm run build`
- startCommand: `npm run start`
- 環境変数: `DATABASE_URL`（Neon の接続文字列。Render の画面で入力）
- テーブルは起動時に自動作成されます（`drizzle-pg/0001_init.sql` と同じ内容）

## プレイヤーの分け方

公開版には Muse のアカウントが無いため、端末ごとに発行される
ランダムなID（クライアントが localStorage に持ち、`x-player-token`
ヘッダで送信）をキーにプレイヤーを分けます。ブラウザごとに記録が
分かれるので、家族には「ホーム画面に追加したアイコンから開く」よう
案内してください（`家族向け-はじめ方.md` 参照）。

公開版の保存先はこのサーバー専用の Neon データベースなので、
調整版（Muse 環境）の記録は引き継がれません。全員、物語の最初
（オープニング・基本召喚師5人・初期カード）から始まります。

## ローカルでの動作確認

```sh
npm install
DATABASE_URL=<Neonの接続文字列> npm run build && npm run start
# または DB なしでも起動だけは確認できます（保存 API は理由を返して失敗）:
npm run build && npm run start
```

`DATABASE_URL` が無い場合もサーバーは起動し、画面配信と
`GET /healthz` は応答します（保存の API だけが理由を返して失敗します）。
