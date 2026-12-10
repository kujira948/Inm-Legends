// ===============================================================
// 📲 サービスワーカー（2026-11-21）
//   - 1度開いた画面とファイルをこの端末に覚えておく
//   - ふだんはサーバーから新しいものを取る。4秒たっても返事がない（サーバーが眠っている）
//     ・オフラインのときは、覚えておいたものをすぐ出す → CPU対戦・練習場はすぐ遊べる
//   - __VERSION__ はサーバー（server.js）が、ファイルの中身から作った番号に置きかえて配る
// ===============================================================
const VERSION = '__VERSION__';
const CACHE = 'inamu-' + VERSION;
const ASSETS = ['styles.css', 'gfx.js', 'sfx.js', 'main.js', 'progress.js', 'lobby.js', 'boardgames-engine.js', 'boardgames.js', 'mahjong-engine.js', 'mahjong.js', 'reversi-engine.js', 'reversi.js', 'block.js', 'td.js', 'idle.js', 'colony.js', 'deep-art.js', 'deep-lore.js', 'deep.js', 'wasure-data.js', 'wasure-gen.js', 'wasure-pal.js', 'wasure-art.js', 'wasure-art3.js', 'wasure.js', 'wasure-foes.js', 'wasure-town.js', 'wasure-deep.js', 'wasure-life.js', 'study-core.js', 'study-data.js', 'study.js', 'study-battle.js', 'rhythm.js', 'rhythm-edit.js', 'hub.js', 'dm.js', 'coach.js', 'guide.js', 'music-scores.js', 'music.js', 'account.js', 'meta.js', 'home.js', 'icons.js', 'skins.js', 'debug.js', 'survey.js', 'afk.js'];
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']
    .concat(ASSETS.map(f => '/' + f + '?v=' + VERSION));
const TIMEOUT_MS = 4000;

self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
    e.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k.startsWith('inamu-') && k !== CACHE).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;              // フォントなど、ほかのサイトのものはさわらない
    if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return; // レートなどは毎回サーバーへ
    if (url.searchParams.get('v') === VERSION) { e.respondWith(cacheFirst(req)); return; } // 📦 版の番号つきは中身が変わらない: 覚えていればサーバーへ行かない（2026-12-11 通信量を減らす）
    e.respondWith(networkFirst(req));
});

async function cacheFirst(req) {
    const cache = await caches.open(CACHE), hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
    return res;
}

async function networkFirst(req) {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then(res => {
        if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
        return res;
    });
    try {
        const res = await Promise.race([net, new Promise(r => setTimeout(r, TIMEOUT_MS, null))]);
        if (res) return res;
    } catch (e) { /* オフライン */ }
    const cached = (await cache.match(req)) || (req.mode === 'navigate' ? await cache.match('/') : null);
    if (cached) return cached;
    return net; // 覚えたものもないときは、サーバーの返事を待つ
}
