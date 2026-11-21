// ===============================================================
// 🚚 引っこし用サーバー（環境変数 MOVED_TO にURLがあるときだけ動く）
//   古いURLを開いた人を、新しいURLへ自動で送る。ゲームやデータの保存はしない。
//   - ふつうの画面・ファイル → 新しいURLの同じ場所へ 301 で送る（ブラウザが1週間覚えるので、次からは古いサーバーを待たない）
//   - /sw.js → 覚えていた画面を消して、新しいURLへ移る「片づけ用」のサービスワーカー
//   - WebSocket（前に開いたままの画面）→ 「moved」を送って、新しいURLへ移ってもらう
// ===============================================================
const express = require('express');
const http = require('http');
const WebSocket = require('ws');

module.exports = function startMovedServer(rawUrl, port) {
    let target;
    try {
        const u = new URL(rawUrl);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('http か https のURLにしてください');
        target = u.origin + u.pathname.replace(/\/+$/, '');
    } catch (e) {
        console.error(`MOVED_TO のURLがおかしいです: ${rawUrl} (${e.message})`);
        process.exit(1);
    }

    const app = express();
    const server = http.createServer(app);

    app.get('/sw.js', (req, res) => {
        res.set('Content-Type', 'application/javascript; charset=utf-8');
        res.set('Cache-Control', 'no-cache');
        res.send(`// 引っこしました → ${target}
const TARGET = ${JSON.stringify(target)};
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
    e.waitUntil((async () => {
        for (const k of await caches.keys()) await caches.delete(k);
        await self.registration.unregister();
        for (const c of await self.clients.matchAll({ type: 'window' })) {
            const u = new URL(c.url);
            try { await c.navigate(TARGET + u.pathname + u.search); } catch (err) {}
        }
    })());
});
`);
    });

    app.use((req, res) => {
        res.set('Cache-Control', 'public, max-age=604800');
        res.redirect(301, target + req.originalUrl);
    });

    const wss = new WebSocket.Server({ server, maxPayload: 64 * 1024 });
    wss.on('connection', ws => {
        ws.on('error', () => {});
        ws.send(JSON.stringify({ type: 'moved', url: target }));
        // 前の版の画面は「moved」を知らないので、版の番号を変えて読みこみ直してもらう（読みこみ直すと上の 301 で移る）
        ws.send(JSON.stringify({ type: 'welcome', playerId: null, version: 'moved' }));
        setTimeout(() => { try { ws.close(); } catch (e) {} }, 500);
    });

    server.listen(port, '0.0.0.0', () => {
        console.log('==================================================');
        console.log('   いなむーレジェンズ 引っこし用サーバー');
        console.log('==================================================');
        console.log(`  🚚 来た人を ${target} へ送ります（ゲームとデータの保存はしません）`);
    });
};
