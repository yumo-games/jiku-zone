// 時空ZONE — service worker for external (PWA) hosting.
//
// Strategy:
//  - Page navigations: network first, falling back to the cached page
//    when offline, so a fresh deploy is picked up immediately.
//  - Static assets (icons, card art, JS/CSS): cache first — they are
//    content-hashed by the build, so a cached copy can never go stale
//    under the same URL.
//  - The game's server API (./actions, POST) is NEVER intercepted:
//    it passes straight through to the network. Since the offline
//    update, the client also keeps an on-device copy of the save in
//    localStorage: when the API is unreachable the game continues
//    from that copy and re-sends saves when the network returns.
//    The server stays the source of truth (newer updatedAt wins).
//
// Bump CACHE_VERSION whenever this file's strategy changes.
// v3 (2027-01-02): オフライン対応（保存の端末コピー＋復帰時再送）に合わせた
// 版上げ。戦略自体は不変だが、旧キャッシュを破棄して新しいゲーム本体を
// 確実に行き渡らせるために上げる。
// v2 (2027-01-01): ナビゲーション取得で HTTP キャッシュを再検証させるよう
// 変更し、旧キャッシュ（v1）を破棄させる。v1 の間はサーバー側が index.html
// にも max-age=1h を付けていたため、更新後も古い画面が残る端末があった。
const CACHE_VERSION = "jiku-zone-v3";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // actions API etc. pass through
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      // cache: "no-cache" で HTTP キャッシュを必ずサーバーへ再検証させる。
      // これがないと、土台ファイルに付いた max-age の間はデプロイ後も
      // 古い index.html（＝古いゲーム本体）が返り続ける。ナビゲーション
      // リクエストそのものではなく URL から組み直すのは、ブラウザごとに
      // 異なる navigate モードの制約を避けるため（サーバーはどの GET にも
      // 同じ index.html を返すので結果は同じ）。
      fetch(request.url, { cache: "no-cache", credentials: "same-origin" })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html")),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ??
        fetch(request).then((res) => {
          if (res.ok && url.pathname.includes("/assets/")) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return res;
        }),
    ),
  );
});
