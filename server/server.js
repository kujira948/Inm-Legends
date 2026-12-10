// 🚚 引っこし用: 環境変数 MOVED_TO にURLがあるときは、来た人をそのURLへ送るだけのサーバーになる（server/moved.js）
if (process.env.MOVED_TO) return require('./moved')(process.env.MOVED_TO, process.env.PORT || 3000);

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const BoardGamesServer = require('./boardgames-server'); // ♟ ☗ 将棋・チェス
const Lobby = require('./lobby'); // 🏠 部屋（作る・一覧から入る・開始）
const MahjongServer = require('./mahjong-server'); // 🀄 麻雀
const ExtraGamesServer = require('./extra-games-server'); // 🟦 落ちものパズル・⚫ リバーシ（オンライン）
const DeepServer = require('./deep-server'); // 🕯 灯の底 みんなで
const compression = require('compression'); // 送るファイルを圧縮（軽量化）

const app = express();
const server = http.createServer(app);
// 受け取るメッセージは1MBまで（ふつうは大きくても約30KB。大きすぎるデータでメモリを使い切られないように）
const wss = new WebSocket.Server({ server, maxPayload: 1024 * 1024 });
// 📊 どの知らせが通信量を使っているか（2026-12-11）: 送った量を type ごとに数えて、1時間ごとにログへ（Render の Logs で見られる）
const NET_OUT = {}; let NET_FROM = Date.now();
{ const send0 = WebSocket.prototype.send; WebSocket.prototype.send = function (data, ...a) { try { const s = typeof data === 'string' ? data : ''; const k = (/"type":"([^"]+)"/.exec(s.slice(0, 80)) || [])[1] || (s ? 'other' : 'binary'); const n = s ? Buffer.byteLength(s) : (data && data.length) || 0; const o = NET_OUT[k] || (NET_OUT[k] = [0, 0]); o[0]++; o[1] += n; } catch (e) {} return send0.call(this, data, ...a); }; }
setInterval(() => { const L = Object.entries(NET_OUT).sort((a, b) => b[1][1] - a[1][1]).slice(0, 10); if (L.length) console.log(`[通信量] ${Math.round((Date.now() - NET_FROM) / 60000)}分: ` + L.map(([k, [c, n]]) => `${k} ${(n / 1048576).toFixed(1)}MB/${c}回`).join('・')); for (const k in NET_OUT) delete NET_OUT[k]; NET_FROM = Date.now(); }, 60 * 60 * 1000).unref();

const port = process.env.PORT || 3000;

// JSONボディパース
app.use(express.json());

// ===============================================================
// 📂 ユーザーデータ（レート・デッキ・図鑑）。保存先は store.js（MongoDB またはファイル）
// ===============================================================
const Store = require('./store');
const StudyBoardMake = require('./study-board'); // 💬 勉強「みんなの問題」
const StudyBattle = require('./study-battle'); // ⚔ 勉強の対戦
const Towns = require('./towns'); // 🏘 いなむ～ ほかの人の 町（2026-12-07）
const START_ELO = 1000;
// レートのシーズン。数字を上げると、全員のレートが START_ELO に戻る
const RATING_SEASON = 2;

function newUser() {
    return { elo: START_ELO, deck: null, discoveredChimeras: [], name: 'ゲスト', ratedGames: 0, season: RATING_SEASON };
}
// ✏ プレイヤー名（2026-11-29）: ほかの人と同じ名前は使えない（全角・半角、大文字・小文字、空白のちがいは同じとみなす）。
//   「プレイヤー」（名前が空のときに付いていた名前）・「ゲスト」なども使えない
const normName = n => String(n || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const NAME_RESERVED = new Set(['プレイヤー', 'ゲスト', '匿名プレイヤー', 'お知らせ'].map(normName));
function nameProblem(name, token) {
    const k = normName(name);
    if (!k) return '名前を入れてください。';
    if (NAME_RESERVED.has(k)) return `「${name}」は使えません。ちがう名前にしてください。`;
    // くらべるのは、アカウントのある人だけ（前にゲストで使っていた古い記録が、自分の名前をふさがないように）
    const hasAcct = t => { const d = t && Store.getUser(t); return !!(d && d.account); };
    for (const [t, d] of Store.users) if (t !== token && d.account && normName(d.name) === k) return `「${name}」は、ほかの人が使っています。ちがう名前にしてください。`;
    for (const w of connectedPlayers.keys()) if (w.userToken !== token && w.nameOk && hasAcct(w.userToken) && normName(w.playerName) === k) return `「${name}」は、ほかの人が使っています。ちがう名前にしてください。`;
    return null;
}
// 👤 アカウントにログインした端末の、それまでのゲストの番号（token）。記録は消したので、もう作り直さない（サーバーを起動しなおすまで）
const retiredGuests = new Set();
function getOrCreateUser(token) {
    let d = Store.getUser(token);
    if (!d) { d = newUser(); if (retiredGuests.has(token)) return d; Store.setUser(token, d); }
    return d;
}
// ログインしたら、それまでのゲストの記録（アカウントのないもの）を消す。権限とタイムアウトはアカウントへ引きつぐ
function retireGuest(oldToken, newToken) {
    const g = oldToken && Store.getUser(oldToken);
    if (!g || g.account || oldToken === newToken) return false;
    const a = Store.getUser(newToken);
    if (a) {
        if (g.role && !a.role) a.role = g.role;
        if ((g.muteUntil || 0) > (a.muteUntil || 0)) a.muteUntil = g.muteUntil;
        Store.setUser(newToken, a);
    }
    Store.deleteUser(oldToken);
    retiredGuests.add(oldToken);
    // 今つながっている、その番号の接続からも外す（切れるときに記録を書き直さないように）
    for (const w of connectedPlayers.keys()) if (w.userToken === oldToken) w.userToken = null;
    console.log(`[アカウント] ログインしたので、ゲストの記録を消しました（${g.name || 'ゲスト'}）`);
    return true;
}
// 新しいシーズンになっていたら、全員のレートを最初の値に戻す
function applySeasonReset() {
    let n = 0;
    Store.users.forEach((d, t) => {
        if ((d.season || 1) < RATING_SEASON) {
            d.elo = START_ELO; d.ratedGames = 0; d.wins = 0; d.losses = 0; d.season = RATING_SEASON;
            Store.setUser(t, d); n++;
        }
    });
    if (n) console.log(`[レート] シーズン${RATING_SEASON}: ${n}人のレートを${START_ELO}に戻しました`);
}

function getUserToken(req) {
    const t = req.headers['x-user-token'];
    return typeof t === 'string' && /^[\w-]{1,64}$/.test(t) ? t : null;
}

// ユーザーデータの取得
app.get('/api/userdata', (req, res) => {
    const token = getUserToken(req);
    if (!token) return res.status(400).json({ error: 'token required' });
    const d = Store.getUser(token) || newUser();
    res.json({ elo: d.elo, deck: d.deck, discoveredChimeras: d.discoveredChimeras, name: d.name, ratedGames: d.ratedGames || 0, season: RATING_SEASON });
});

// ユーザーデータの保存（部分更新）
// ずる対策: レートはここでは変えられない（試合の結果を見てサーバーが計算する）
app.post('/api/userdata', (req, res) => {
    const token = getUserToken(req);
    if (!token) return res.status(400).json({ error: 'token required' });
    if (retiredGuests.has(token)) return res.json({ ok: true }); // ログインして消したゲストの番号には保存しない
    const d = getOrCreateUser(token);
    const { deck, discoveredChimeras, name } = req.body || {};
    if (Array.isArray(deck) && deck.length >= 1 && deck.length <= 10 && deck.every(k => typeof k === 'string' && k.length <= 40)) d.deck = deck;
    if (Array.isArray(discoveredChimeras) && discoveredChimeras.length <= 2000) d.discoveredChimeras = discoveredChimeras.filter(k => typeof k === 'string').map(k => k.slice(0, 80));
    if (name && typeof name === 'string') d.name = name.slice(0, 20);
    Store.setUser(token, d);
    res.json({ ok: true, data: { elo: d.elo, deck: d.deck, discoveredChimeras: d.discoveredChimeras, name: d.name } });
});

// 今週のイベント戦のルール
app.get('/api/event', (req, res) => res.json({ rule: currentWeeklyRule() }));

// ランキング上位20件（レート戦をしたことがある人だけ）
// 🏆 ランキング（全部のゲームの点。kind=week: 今週ふえた点 / all: これまでの点）。token があれば自分の順位も
function weekId(t = Date.now()) { const d = new Date(t + 9 * 3600 * 1000); const day = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10); }
//   kind=g:inamu / g:table / g:block / g:rhythm: ジャンル別（そのジャンルのゲームの点の合計）。点の計算を変えたら SCORE_VER を上げる（前の版の点は数えない）
//   2026-12-01: 「ほかのゲーム」をブロック・リズムに分けた（点はゲームごとに持っているので、計算は変わらない）
//   🙈 ランキングに出さない人: 権限のある人（管理者・副管理者・モデレーター）・テストアカウント。管理者が人ごとに「出す・出さない」を決められる（d.rankShow）
const SCORE_VER = 4; // 2026-12-10 3: √ をやめた / 4: 農園は遊んだ時間と実績だけ（転生の回数で点がのびすぎた）
//   版が変わったとき（2026-12-10）: 前は 0 から数え直していて、ランキングがリセットされた。
//   いまは、ブラウザが送る「今週（月曜から）世界ごとに遊んだ秒」（week）× SCORE_K / 60 を、今週ふえた点として 7日間の記録を作り直す（rebuildWeek）
const SCORE_K = 3; // meta.js の SCORE_K と同じ（もとの点1で3点・1分遊ぶと3点）
const SCORE_GENRES = { inamu: ['king', 'farm', 'colony', 'deep'], table: ['shogi', 'chess', 'mahjong', 'reversi'], block: ['block'], rhythm: ['rhythm'], study: ['study'] }; // 🕯 灯の底は いなむー系（2026-12-05） // 🥤 いなむーレジェンズは遊べなくした（2026-12-02）。前の点は dropInamu で引く
const RANK_KINDS = ['all'].concat(Object.keys(SCORE_GENRES).map(g => 'g:' + g));
function rankHidden(t, d) {
    if (!d) return true;
    if (d.rankShow === 'show') return false;
    if (d.rankShow === 'hide') return true;
    return !!(d.role || d.test || Accounts.isAdminToken(t));
}
const SCORE_GAMES = [].concat(...Object.values(SCORE_GENRES));
// 🥤 いなむーレジェンズの点をランキングから引く（1回だけ。parts.inamu を消すので2回は引かない）
function dropInamu(sc) { const p = sc && sc.parts && sc.parts.inamu; if (p) { sc.total = Math.max(0, sc.total - p); sc.base = Math.max(0, (sc.base || 0) - p); delete sc.parts.inamu; } }
// 📅 ランキングは「今日をふくめた7日間」（今日と、その前の6日間）に獲得した点の合計。計算は server/rank7.js
const Rank7 = require('./rank7');
function score7(d, kind) {
    const sc = d && d.score; if (!sc || sc.ver !== SCORE_VER || !sc.h) return { v: 0, diff: 0 };
    dropInamu(sc);
    return Rank7.week(sc, kind, SCORE_GENRES);
}
// 今日の点を記録する（はじめての人・長く来ていなかった人は、前の点を「昨日」として入れる＝これからふえた点だけを数える）
function snapToday(sc, prevT, prevP) { return Rank7.snapToday(sc, prevT, prevP); }
// 🔙 点の版が変わったとき: 今週遊んだ時間から「先週の終わり」の記録を作る（それより前の記録は版がちがうので使わない）
function rebuildWeek(sc, total, parts, week) { return Rank7.rebuild(sc, total, parts, week, SCORE_GAMES, SCORE_K, weekId()); }
function scoreOf(d, kind) {
    const sc = d && d.score; if (!sc || sc.ver !== SCORE_VER) return 0;
    dropInamu(sc);
    if (kind === 'week') return sc.wk === weekId() ? Math.max(0, sc.total - sc.base) : 0;
    if (typeof kind === 'string' && kind.startsWith('g:')) return (SCORE_GENRES[kind.slice(2)] || []).reduce((a, g) => a + ((sc.parts || {})[g] || 0), 0);
    return sc.total;
}
// 👤 プロフィール: 名前・オンラインか・ランキングの順位（全体・ジャンル別）・ゲームごとの点・遊んだ分・実績など
let rankCache = { at: 0, lists: {} };
function rankOf(token) {
    if (Date.now() - rankCache.at > 5000) {
        const lists = {};
        for (const kind of RANK_KINDS) {
            const arr = []; for (const [t, d] of Store.users) { if (rankHidden(t, d)) continue; const v = score7(d, kind).v; if (v > 0) arr.push([t, v]); }
            arr.sort((a, b) => b[1] - a[1]); lists[kind] = arr.map(x => x[0]);
        }
        rankCache = { at: Date.now(), lists };
    }
    const out = {};
    for (const kind in rankCache.lists) { const i = rankCache.lists[kind].indexOf(token); out[kind] = { rank: i >= 0 ? i + 1 : null, of: rankCache.lists[kind].length }; }
    return out;
}
function profileOf(ws, data) {
    let t = null;
    if (typeof data.id === 'string') for (const w of connectedPlayers.keys()) if (w.playerId === data.id) { t = w.userToken; break; }
    if (!t && typeof data.name === 'string') {
        const k = normName(data.name); let best = null, at = -1;
        for (const [tt, d] of Store.users) if (normName(d.name) === k) { const sc = (d.account ? 1e15 : 0) + (d.lastSeen || 0); if (sc > at) { best = tt; at = sc; } }
        t = best;
    }
    const d = t && Store.getUser(t);
    if (!d) return { type: 'profile', error: 'その人は見つかりませんでした。', name: data.name || '' };
    const on = [...connectedPlayers.keys()].find(w => w.userToken === t && w.readyState === WebSocket.OPEN);
    const sc = d.score && d.score.ver === SCORE_VER ? d.score : null;
    return { type: 'profile', p: {
        name: d.name || 'ゲスト', id: on ? on.playerId : null, pid: pidOf(t), online: !!on, role: Accounts.isAdminToken(t) ? 'owner' : (d.role || null), test: !!d.test, rankHidden: rankHidden(t, d), activity: on ? playerActivity(on) : null, lastSeen: d.lastSeen || 0,
        acct: !!d.account, since: d.account ? d.account.created || 0 : 0, elo: typeof d.elo === 'number' ? d.elo : START_ELO,
        score: sc ? sc.total : 0, parts: sc ? sc.parts || {} : {}, ranks: rankOf(t), prof: d.prof || null, me: t === ws.userToken
    } };
}
app.get('/api/score_ranking', (req, res) => {
    const q = String(req.query.kind || '');
    const kind = q === 'week' ? 'week' : q.startsWith('g:') && SCORE_GENRES[q.slice(2)] ? q : 'all';
    const all = [];
    const val = d => kind === 'week' ? { v: scoreOf(d, kind), diff: null } : score7(d, kind); // all・ジャンル別は 7日間の点
    for (const [t, d] of Store.users) { if (rankHidden(t, d)) continue; const s = val(d); if (s.v > 0) all.push({ t, name: d.name || 'ゲスト', score: s.v, diff: s.diff }); }
    all.sort((a, b) => b.score - a.score);
    const token = getUserToken(req);
    const i = token ? all.findIndex(x => x.t === token) : -1, mine = token ? val(Store.getUser(token)) : null;
    res.json({ kind, days: kind === 'week' ? null : 7, week: weekId(), list: all.slice(0, 30).map(x => ({ name: x.name, score: x.score, diff: x.diff })), me: token ? { rank: i >= 0 ? i + 1 : null, score: i >= 0 ? all[i].score : mine.v, diff: i >= 0 ? all[i].diff : mine.diff } : null });
});
// 🟦 ブロックのエンドレス: みんなの自己ベスト（2026-12-03）。権限のある人・テストアカウント・順位をかくしている人は出ない
app.get('/api/endless_ranking', (req, res) => {
    const all = [];
    for (const [t, d] of Store.users) { const e = d.endless; if (!e || !(e.score > 0) || rankHidden(t, d)) continue; all.push({ t, name: d.name || 'ゲスト', score: e.score, lines: e.lines || 0, level: e.level || 1, time: e.time || 0 }); }
    all.sort((a, b) => b.score - a.score);
    const token = getUserToken(req), i = token ? all.findIndex(x => x.t === token) : -1;
    res.json({ list: all.slice(0, 50).map(({ t, ...x }) => x), me: token ? { rank: i >= 0 ? i + 1 : null, best: i >= 0 ? all[i] && { score: all[i].score, lines: all[i].lines, level: all[i].level, time: all[i].time } : null } : null, n: all.length });
});
app.get('/api/ranking', (req, res) => {
    const ranking = Array.from(Store.users.values())
        .filter(d => (d.ratedGames || 0) > 0 && !d.role && !d.test && d.rankShow !== 'hide')
        .map(d => ({ name: d.name || 'ゲスト', elo: typeof d.elo === 'number' ? d.elo : START_ELO }))
        .sort((a, b) => b.elo - a.elo)
        .slice(0, 20);
    res.json(ranking);
});

// ===============================================================
// 静的ファイルの配信 (clientフォルダ)
// ===============================================================
app.use(compression());

// 📲 版の番号（クライアントのファイルの中身から作る）。更新するたびに変わる
//   index.html の中の main.js などに ?v=番号 を付けて配る → 古いファイルと新しいファイルがまざらない
//   sw.js（サービスワーカー）にも同じ番号を入れて配る → 更新すると、端末に覚えたファイルも入れかわる
const CLIENT_DIR = path.join(__dirname, '../client');
const VERSIONED_ASSETS = ['styles.css', 'gfx.js', 'sfx.js', 'main.js', 'progress.js', 'lobby.js', 'boardgames-engine.js', 'boardgames.js', 'mahjong-engine.js', 'mahjong.js', 'reversi-engine.js', 'reversi.js', 'block.js', 'td.js', 'idle.js', 'colony.js', 'deep-art.js', 'deep-lore.js', 'deep.js', 'wasure-data.js', 'wasure-gen.js', 'wasure-pal.js', 'wasure-art.js', 'wasure-art3.js', 'wasure.js', 'wasure-foes.js', 'wasure-town.js', 'wasure-deep.js', 'wasure-life.js', 'study-core.js', 'study-data.js', 'study.js', 'study-battle.js', 'rhythm.js', 'rhythm-edit.js', 'hub.js', 'dm.js', 'coach.js', 'guide.js', 'music-scores.js', 'music.js', 'account.js', 'meta.js', 'home.js', 'icons.js', 'skins.js', 'debug.js', 'afk.js'];
const readClient = f => { try { return fs.readFileSync(path.join(CLIENT_DIR, f), 'utf8'); } catch (e) { return ''; } };
const CLIENT_VERSION = crypto.createHash('sha1')
    .update(VERSIONED_ASSETS.concat(['index.html', 'sw.js', 'manifest.webmanifest']).map(readClient).join('\n'))
    .digest('hex').slice(0, 10);
let INDEX_HTML = readClient('index.html');
for (const f of VERSIONED_ASSETS) INDEX_HTML = INDEX_HTML.split(`"${f}"`).join(`"${f}?v=${CLIENT_VERSION}"`);
INDEX_HTML = INDEX_HTML.replace('<head>', `<head>\n    <meta name="app-version" content="${CLIENT_VERSION}">`);
const SW_JS = readClient('sw.js').split('__VERSION__').join(CLIENT_VERSION);
app.get(['/', '/index.html'], (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.type('html').send(INDEX_HTML);
});
app.get('/sw.js', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.type('application/javascript').send(SW_JS);
});
// 📦 通信量を減らす（2026-12-11 Render の通信量が上限をこえた）: ?v=今の版 のファイルは中身が変わらないので1年覚えてもらう（毎回の確かめもしない）
app.use((req, res, next) => { if (req.query && req.query.v === CLIENT_VERSION) res.set('Cache-Control', 'public, max-age=31536000, immutable'); next(); });
app.use(express.static(CLIENT_DIR));

// ===============================================================
// マッチメイキング & ルーム管理
// ===============================================================
const rooms = new Map();
const matchmakingQueues = { rated: [], unrated: [], event: [] };

// 🎉 週替わりルール（イベント戦）。client/main.js の WEEKLY_RULE_ORDER と同じ順番にしておくこと
const WEEKLY_RULE_ORDER = ['mana2', 'sudden', 'rice_half', 'big_hp', 'cola_half'];
function currentWeeklyRule(now = Date.now()) {
    const days = Math.floor((now + 9 * 3600 * 1000) / 86400000);
    return WEEKLY_RULE_ORDER[Math.floor((days + 3) / 7) % WEEKLY_RULE_ORDER.length];
}

const hostPlayerName = process.env.HOST_NAME || 'いなむーレジェンズ サーバー';
let connectedPlayers = new Map(); // ws -> { id, name }
// 👤 アカウント連携（accounts.js）
const Accounts = require('./accounts')({ Store, getOrCreateUser, sockets: () => connectedPlayers.keys(), retireGuest });
// 🛠 開発者のツール（プレイヤーの一覧・タイムアウト・キック・データ消去・アカウント消去・権限）
const AdminTools = require('./admin-tools')({
    Store, Accounts, sockets: () => connectedPlayers.keys(), scoreOf: (d, k) => scoreOf(d, k), startElo: START_ELO, onlineChanged: () => broadcastOnlinePlayers(),
    chat: { get: () => Store.getChat(), announce: text => announce(text), remove: pred => removeChat(pred) }
});

// 各プレイヤーのいまの状態（対戦中 / 対戦待ち / 待機中）
function playerStatus(ws) {
    if (ws.roomId && rooms.has(ws.roomId)) return 'playing';
    if (BoardGamesServer.isInBgRoom(ws) || MahjongServer.isInMjRoom(ws) || ExtraGamesServer.isInRoom(ws) || DeepServer.isInRoom(ws) || StudyBattle.isInRoom(ws)) return 'playing';
    if (Lobby.isInLobbyRoom(ws)) return 'waiting';
    if (matchmakingQueues.rated.includes(ws) || matchmakingQueues.unrated.includes(ws) || matchmakingQueues.event.includes(ws)) return 'waiting';
    return 'idle';
}

// いま何をしているか（一覧に出す）。サーバーが知っている対戦は先に、それ以外はブラウザから届いた presence
const GAME_JP = { chess: 'チェス', shogi: '将棋', mahjong: '麻雀', inamu: 'いなむー', reversi: 'リバーシ', block: '落ちものパズル', king: 'キング', deep: '灯の底', study: '勉強' };
const ACTIVITY_JP = {
    home: 'ホーム', cpu: 'いなむー CPU対戦', boss: 'ボスラッシュ', practice: '練習場', deck: 'デッキ編成', ency: '図鑑を見ている',
    'chess-menu': 'チェスの準備', 'chess-cpu': 'チェス（CPU）', 'chess-local': 'チェス（交代）',
    'shogi-menu': '将棋の準備', 'shogi-cpu': '将棋（CPU）', 'shogi-local': '将棋（交代）',
    'mahjong-menu': '麻雀の準備', 'mahjong-cpu': '麻雀（CPU）', 'mahjong-local': '麻雀（交代）',
    'reversi-menu': 'リバーシの準備', 'reversi-cpu': 'リバーシ（CPU）', 'reversi-local': 'リバーシ（交代）',
    'block-menu': '落ちものパズルの準備', 'block-solo': '落ちものパズル（ひとり）', 'block-cpu': '落ちものパズル（CPU）',
    td: 'キングディフェンス', idle: 'いなむー農園', rhythm: 'リズム', colony: 'いなむ～', deep: '灯の底', wasure: 'わすれ野', study: '勉強', 'study-cpu': '勉強の対戦・CPU'
};
function playerActivity(ws) {
    if (ws.roomId && rooms.has(ws.roomId)) return ws.inamuKind === 'room' ? 'いなむー 部屋の対戦' : ws.inamuKind === 'event' ? 'いなむー イベント戦' : 'いなむー レート戦';
    const bg = ws.bgRoom && BoardGamesServer._rooms.get(ws.bgRoom);
    if (bg) return `${GAME_JP[bg.game] || bg.game}（オンライン）`;
    if (MahjongServer.isInMjRoom(ws)) return '麻雀（オンライン）';
    if (ExtraGamesServer.activity(ws)) return ExtraGamesServer.activity(ws);
    if (DeepServer.activity(ws)) return DeepServer.activity(ws);
    if (StudyBattle.activity(ws)) return StudyBattle.activity(ws);
    const lr = ws.lobbyRoom && Lobby._rooms.get(ws.lobbyRoom);
    if (lr) return `部屋で待っている（${GAME_JP[lr.game] || lr.game}）`;
    if (matchmakingQueues.rated.includes(ws)) return 'レート戦の相手を探している';
    if (matchmakingQueues.event.includes(ws)) return 'イベント戦の相手を探している';
    return ACTIVITY_JP[ws.activity] || 'ホーム';
}
// 最後に来た時間と名前をアカウントに残す（オフラインの一覧に使う）
function touchUser(ws) {
    if (!ws.userToken) return;
    const d = getOrCreateUser(ws.userToken);
    d.name = ws.playerName || d.name;
    d.lastSeen = Date.now();
    Store.setUser(ws.userToken, d);
}
// オフラインの人（一度でも来たことがある全員）。新しく来た順
function offlinePlayers() {
    const online = new Set();
    for (const ws of connectedPlayers.keys()) if (ws.userToken) online.add(ws.userToken);
    const out = [];
    for (const [t, d] of Store.users) {
        if (online.has(t) || !d.account || d.test) continue; // アカウントのない人（ゲスト）・テストアカウントは出さない
        out.push({ name: d.name || 'ゲスト', role: Accounts.isAdminToken(t) ? 'owner' : (d.role || null), elo: typeof d.elo === 'number' ? d.elo : START_ELO, score: scoreOf(d, 'all'), lastSeen: d.lastSeen || 0, rated: d.ratedGames || 0 });
    }
    out.sort((a, b) => b.lastSeen - a.lastSeen);
    return out.slice(0, 2000);
}

function playerElo(ws) {
    const d = ws.userToken ? Store.getUser(ws.userToken) : null;
    return d && typeof d.elo === 'number' ? d.elo : START_ELO;
}

// オンライン一覧・対戦待ち人数を全員に送る。
// 短い間に何度も呼ばれても、まとめて1回だけ送る（0.2秒）
let onlineBroadcastTimer = null;
function broadcastOnlinePlayers() {
    if (onlineBroadcastTimer) return;
    onlineBroadcastTimer = setTimeout(() => {
        onlineBroadcastTimer = null;
        // 同じアカウントで2つつながっていても（タブを2つ開いたなど）、一覧には1人だけ出す。対戦中のほうを優先
        const rankSt = s => s === 'playing' ? 2 : s === 'waiting' ? 1 : 0;
        const byKey = new Map();
        for (const [ws, p] of connectedPlayers) {
            const key = ws.userToken || ws.playerId;
            const prev = byKey.get(key);
            if (!prev || rankSt(playerStatus(ws)) > rankSt(playerStatus(prev[0])) || (rankSt(playerStatus(ws)) === rankSt(playerStatus(prev[0])) && ws.playerId === p.id && prev[0].readyState !== WebSocket.OPEN)) byKey.set(key, [ws, p]);
        }
        const playersList = Array.from(byKey.values()).map(([ws, p]) => ({
            id: p.id,
            pid: pidOf(ws.userToken), // 💌 個人チャットの相手の番号（つなぎ直しても変わらない）
            role: AdminTools.roleOf(ws) || null, test: !!(ws.userToken && (Store.getUser(ws.userToken) || {}).test), // 🎨 名前の色（権限ごと）・テストアカウント
            name: p.name || 'ゲスト',
            elo: playerElo(ws),
            score: scoreOf(ws.userToken ? Store.getUser(ws.userToken) : null, 'all'),
            status: playerStatus(ws),
            activity: playerActivity(ws)
        }));
        const isOpen = p => p.readyState === WebSocket.OPEN;
        const updateMsg = JSON.stringify({
            type: 'online_players_update',
            hostName: hostPlayerName,
            players: playersList,
            rooms: Lobby._rooms.size, // 🏠 いま作られている部屋の数（ホームの「部屋の一覧」に赤丸で出す）
            waiting: {
                rated: matchmakingQueues.rated.filter(isOpen).length,
                unrated: matchmakingQueues.unrated.filter(isOpen).length + matchmakingQueues.event.filter(isOpen).length
            }
        });
        wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) client.send(updateMsg);
        });
    }, 200);
}

// ===============================================================
// 💬 全体チャット（ホーム画面）。履歴は store.js で保存（MongoDB があれば消えない）
// ===============================================================
const CHAT_MAX_SAVED = 500;      // 保存する件数（古いものから消える）
const CHAT_SEND_ON_JOIN = 100;   // 接続したときに送る件数
const CHAT_MAX_LENGTH = 500;     // 1回の文字数（2026-12-10 50 → 500。個人チャット・部屋のチャットも同じ）
const CHAT_INTERVAL_MS = 2000;   // 同じ人が続けて送れる間隔
// 👀 全体チャットの既読（2026-12-04）: 見た人の pid を m.sp に入れる（書いた人 m.ap はのぞく）。画面には人数（rd）だけを送る
function pubChat(m) { const o = Object.assign({}, m); delete o.ap; delete o.sp; o.rd = m.sp ? m.sp.length : 0; return o; }
function handleChatSeen(ws, data) {
    const me = pidOf(ws.userToken); if (!me || typeof data.id !== 'string') return;
    const list = Store.getChat(), i = list.findIndex(m => m.id === data.id); if (i < 0) return;
    const counts = {};
    for (let k = Math.max(0, i - 99); k <= i; k++) { const m = list[k]; if (!m.ap || m.ap === me) continue; const sp = m.sp || (m.sp = []); if (sp.includes(me)) continue; sp.push(me); counts[m.id] = sp.length; }
    if (!Object.keys(counts).length) return;
    Store.setChat(list);
    const out = JSON.stringify({ type: 'chat_seen', counts });
    wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(out); });
}
function handleLobbyChat(ws, data) {
    const now = Date.now();
    if (typeof data.text !== 'string') return;
    // 🔑 開発者用コマンド（チャットには流さない）
    if (/^\s*\/admin(\s|$)/i.test(data.text)) { Admin.handle(ws, data.text.trim().slice(0, 400)); return; }
    // ⏳ タイムアウト中は書けない
    const muted = AdminTools.muted(ws);
    if (muted) { ws.send(JSON.stringify({ type: 'lobby_chat_error', reason: muted })); return; }
    // 改行などの見えない文字は消す
    const text = data.text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, CHAT_MAX_LENGTH);
    if (!text) return;
    if (ws.lastLobbyChat && now - ws.lastLobbyChat < CHAT_INTERVAL_MS) {
        ws.send(JSON.stringify({ type: 'lobby_chat_error', reason: '連続で送信できません。少し待ってください。' }));
        return;
    }
    ws.lastLobbyChat = now;
    const msg = { id: now.toString(36) + Math.random().toString(36).slice(2, 6), name: ws.playerName, text, time: now, ap: pidOf(ws.userToken) }; // レートは付けない（全体チャットに出さない）・ap: 書いた人（既読に自分を数えない）
    const list = Store.getChat();
    list.push(msg);
    Store.setChat(list.length > CHAT_MAX_SAVED ? list.slice(-CHAT_MAX_SAVED) : list);
    const out = JSON.stringify({ type: 'lobby_chat', message: pubChat(msg) });
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) client.send(out);
    });
}

// ===============================================================
// 🔑 開発者用コマンド（全体チャットに「/admin パスワード コマンド ...」と打つ）
//   パスワードは環境変数 ADMIN_KEY。コマンドの文字はチャットに流さず、保存もしない
//   お知らせ <文>  … 全員に大きなお知らせを出す（チャットにも残る）
//   全開放        … 打った人の図鑑のシークレットを全部見つけたことにする
//   消去 <名前>   … その名前のアカウント（オフラインの人だけ）を消す
//   ヘルプ        … 使い方
//   アカウント「管理者」でログインしている人は、パスワードなしで「/admin コマンド ...」と打てる
// ===============================================================
const Admin = {
    fails: new Map(),     // 接続ごとのまちがえた回数
    globalFails: [],      // 全体のまちがえた時刻（総当たり対策）
    reply(ws, text, ok) { try { ws.send(JSON.stringify({ type: 'admin_result', text, ok: !!ok })); } catch (e) {} },
    keyOk(given) {
        const key = process.env.ADMIN_KEY || '';
        if (!key || typeof given !== 'string') return false;
        const a = crypto.createHash('sha256').update(given).digest(), b = crypto.createHash('sha256').update(key).digest();
        return crypto.timingSafeEqual(a, b);
    },
    handle(ws, text) {
        const now = Date.now();
        const byAcct = Accounts.isAdmin(ws);
        if (!process.env.ADMIN_KEY && !byAcct) { this.reply(ws, '開発者用コマンドは使えません（サーバーに ADMIN_KEY が設定されていません）。'); return; }
        this.globalFails = this.globalFails.filter(t => now - t < 10 * 60 * 1000);
        const f = this.fails.get(ws) || { n: 0, until: 0 };
        if (f.until > now || this.globalFails.length >= 30) { this.reply(ws, 'しばらく使えません。時間をおいてください。'); return; }
        const parts = text.split(/\s+/);
        let key = parts[1], cmd = (parts[2] || '').toLowerCase(), rest = parts.slice(3).join(' ').trim();
        if (byAcct && !this.keyOk(key)) { cmd = (parts[1] || '').toLowerCase(); rest = parts.slice(2).join(' ').trim(); } // 管理者はパスワードなし
        else if (!this.keyOk(key)) {
            f.n++; if (f.n >= 5) { f.until = now + 10 * 60 * 1000; f.n = 0; }
            this.fails.set(ws, f);
            this.globalFails.push(now);
            this.reply(ws, 'パスワードがちがいます。');
            console.log(`[開発者] パスワードのまちがい（${ws.playerName}）`);
            return;
        }
        this.fails.delete(ws);
        if (cmd === 'お知らせ' || cmd === 'announce') {
            const msgText = rest.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 200);
            if (!msgText) { this.reply(ws, '使い方: /admin パスワード お知らせ 文'); return; }
            announce(msgText);
            this.reply(ws, `お知らせを ${wss.clients.size} 人に出しました。`, true);
            console.log(`[開発者] お知らせ: ${msgText}`);
        } else if (cmd === '全開放' || cmd === 'unlock') {
            try { ws.send(JSON.stringify({ type: 'admin_unlock' })); } catch (e) {}
            this.reply(ws, 'あなたの図鑑のシークレットを全部開放しました。', true);
            console.log(`[開発者] 全開放（${ws.playerName}）`);
        } else if (cmd === '消去' || cmd === 'delete') {
            if (!rest) { this.reply(ws, '使い方: /admin パスワード 消去 名前'); return; }
            const online = new Set(); for (const c of connectedPlayers.keys()) if (c.userToken) online.add(c.userToken);
            let n = 0, skipped = 0;
            for (const [t, d] of [...Store.users]) {
                if ((d.name || 'ゲスト') !== rest) continue;
                if (online.has(t)) { skipped++; continue; }
                if (Store.deleteUser(t)) n++;
            }
            this.reply(ws, n ? `「${rest}」のアカウントを ${n} 件消しました。` + (skipped ? `（オンラインの ${skipped} 件は消していません）` : '') : `「${rest}」という名前のオフラインのアカウントはありません。` + (skipped ? `（オンラインの人は消せません）` : ''), n > 0);
            console.log(`[開発者] 消去「${rest}」: ${n}件`);
        } else {
            this.reply(ws, '使えるコマンド: お知らせ <文> ／ 全開放 ／ 消去 <名前>（プレイヤーの管理は、左下の🛠「開発者のツール」）', true);
        }
    }
};

// 📢 全員に大きなお知らせ（チャットとお知らせの欄にも残す）
function announce(msgText) {
    const now = Date.now();
    const msg = { id: now.toString(36) + 'a', name: '📢 お知らせ', text: msgText, time: now, announce: true };
    const list = Store.getChat(); list.push(msg); Store.setChat(list.length > CHAT_MAX_SAVED ? list.slice(-CHAT_MAX_SAVED) : list);
    const news = Store.getNews().concat([{ text: msgText, time: now }]).slice(-30); Store.setNews(news);
    const out1 = JSON.stringify({ type: 'announcement', text: msgText }), out2 = JSON.stringify({ type: 'lobby_chat', message: msg });
    const out3 = JSON.stringify({ type: 'news_list', list: news });
    wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(out3); });
    wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) { c.send(out1); c.send(out2); } });
}
// 🛠 全体チャットを消す（pred に合うもの）。みんなの画面からも消す。消した数を返す
function removeChat(pred) {
    const list = Store.getChat(), ids = list.filter(pred).map(m => m.id);
    if (!ids.length) return 0;
    Store.setChat(list.filter(m => !ids.includes(m.id)));
    const out = JSON.stringify({ type: 'lobby_chat_delete', ids });
    wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(out); });
    return ids.length;
}

// 💌 個人チャット（2026-12-01: 1日残す）: 相手は pid（token から作った番号・つなぎ直しても変わらない）でさす。
//   to は pid か、オンラインの人の playerId（前の画面から）。オフラインの人にも送れる（次につないだときに届く）。
//   Store の dms に { a: 送った人の pid, b: 相手の pid, an・bn: 名前, text, time } を残し、24時間たったら消す。
//   つないだとき（register_player）に dm_history で、自分の1日分を送る
const DM_KEEP_MS = 24 * 3600 * 1000, DM_MAX = 5000;
const pidOf = t => (t ? AdminTools._pidOf(t) : null);
const StudyBoard = StudyBoardMake({ pidOf, muted: ws => AdminTools.muted(ws), roleOf: ws => AdminTools.roleOf(ws), sockets: () => wss.clients });
const pidCache = new Map(); // pid -> token
function tokenOfPid(pid) {
    const t = pidCache.get(pid);
    if (t && Store.getUser(t)) return t;
    for (const tt of Store.users.keys()) if (pidOf(tt) === pid) { pidCache.set(pid, tt); return tt; }
    return null;
}
function dmList() {
    const now = Date.now(), l = Store.getDMs(), keep = l.filter(m => now - m.time < DM_KEEP_MS);
    if (keep.length !== l.length) Store.setDMs(keep);
    return keep;
}
function sendDmHistory(ws) {
    const me = pidOf(ws.userToken); if (!me) return;
    const list = dmList().filter(m => m.a === me || m.b === me).map(m => ({ with: m.a === me ? m.b : m.a, name: m.a === me ? m.bn : m.an, me: m.a === me, text: m.text, time: m.time, rd: m.a === me && !!m.rd }));
    ws.send(JSON.stringify({ type: 'dm_history', list, keep: DM_KEEP_MS }));
}
// 👀 個人チャットの既読（2026-12-04）: 相手が会話を開いて見たら dm_read { with: 相手, upTo: どこまで } → その時刻までのメッセージに rd をつけ、送った人に知らせる
function handleDmRead(ws, data) {
    const me = pidOf(ws.userToken), other = String(data.with || ''); if (!me || !/^[0-9a-f]{16}$/.test(other)) return;
    const now = Date.now(), upTo = Math.min(now, Number(data.upTo) || now);
    const list = dmList(); let n = 0;
    for (const m of list) if (m.a === other && m.b === me && m.time <= upTo && !m.rd) { m.rd = now; n++; }
    if (!n) return;
    Store.setDMs(list);
    const tt = tokenOfPid(other), out = JSON.stringify({ type: 'dm_read', with: me, upTo });
    for (const c of connectedPlayers.keys()) if (c.readyState === WebSocket.OPEN && c.userToken === tt) c.send(out);
}
function handleDM(ws, data) {
    const now = Date.now();
    if (typeof data.text !== 'string' || typeof data.to !== 'string') return;
    const text = data.text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, CHAT_MAX_LENGTH);
    if (!text) return;
    if (/^\s*\/admin(\s|$)/i.test(text)) { ws.send(JSON.stringify({ type: 'dm_error', to: data.to, reason: '個人チャットではコマンドは使えません。' })); return; }
    const muted = AdminTools.muted(ws);
    if (muted) { ws.send(JSON.stringify({ type: 'dm_error', to: data.to, reason: muted })); return; }
    if (ws.lastDM && now - ws.lastDM < 700) { ws.send(JSON.stringify({ type: 'dm_error', to: data.to, reason: '少しゆっくり送ってください。' })); return; }
    ws.lastDM = now;
    if (!ws.userToken) { ws.send(JSON.stringify({ type: 'dm_error', to: data.to, reason: 'サーバーにつながってから送ってください。' })); return; }
    let tt = null;
    for (const c of connectedPlayers.keys()) if (c.playerId === data.to && c.readyState === WebSocket.OPEN) { tt = c.userToken; break; }
    if (!tt && /^[0-9a-f]{16}$/.test(data.to)) tt = tokenOfPid(data.to);
    const tu = tt && Store.getUser(tt);
    if (!tu || tt === ws.userToken) { ws.send(JSON.stringify({ type: 'dm_error', to: data.to, reason: 'その人が見つかりません。' })); return; }
    const from = pidOf(ws.userToken), to = pidOf(tt);
    const m = { a: from, b: to, an: ws.playerName || 'ゲスト', bn: tu.name || 'ゲスト', text, time: now };
    const list = dmList().concat([m]);
    Store.setDMs(list.length > DM_MAX ? list.slice(-DM_MAX) : list);
    let online = false;
    for (const c of connectedPlayers.keys()) {
        if (c.readyState !== WebSocket.OPEN) continue;
        if (c.userToken === tt) { online = true; c.send(JSON.stringify({ type: 'dm', from, name: m.an, text, time: now })); }
        else if (c.userToken === ws.userToken) c.send(JSON.stringify({ type: 'dm_sent', to, name: m.bn, text, time: now, offline: false }));
    }
    if (!online) ws.send(JSON.stringify({ type: 'dm_offline', to })); // オフライン: 次に来たときに届く
}

// 🎨 スキン: ゲームごとに id（英小文字だけ）を覚える。対戦の開始で、それぞれのゲームのサーバーが skins: [席ごと] にして配る
const SKIN_GAMES = ['shogi', 'chess', 'reversi', 'mahjong', 'block'];
function setSkins(ws, o) {
    const s = {};
    if (o && typeof o === 'object') for (const g of SKIN_GAMES) if (typeof o[g] === 'string' && /^[a-z]{1,12}$/.test(o[g])) s[g] = o[g];
    ws.skins = s;
}

wss.on('connection', (ws) => {
    const playerId = 'player_' + Math.random().toString(36).substr(2, 9);
    ws.playerId = playerId;
    ws.playerName = '匿名プレイヤー';
    connectedPlayers.set(ws, { id: playerId, name: ws.playerName });

    // 自分のID（一覧で「あなた」を見分ける用）と、全体チャットの履歴を送る
    ws.send(JSON.stringify({ type: 'welcome', playerId, version: CLIENT_VERSION }));
    ws.send(JSON.stringify({ type: 'news_list', list: Store.getNews() }));
    ws.send(JSON.stringify({ type: 'lobby_chat_history', messages: Store.getChat().slice(-CHAT_SEND_ON_JOIN).map(pubChat) }));

    broadcastOnlinePlayers();

    ws.on('message', (message) => {
        try {
            // 文字列として扱う（中継時もバイナリではなく文字で送り、受信側の変換の手間を省く）
            const text = message.toString();
            // 軽量化: 対戦中の中継データ（1秒に15回ほど届く）は、中身を読まずにそのまま相手へ渡す
            if (text.startsWith('{"type":"signal"')) {
                relaySignal(ws, text, text.startsWith('{"type":"signal","action":"state"'));
                return;
            }
            const data = JSON.parse(text);

            // 🏠 部屋（いなむー・チェス・将棋・麻雀）
            // 💬 部屋のチャット（2026-12-02）: 同じ部屋の人にだけ届く（保存しない）
            if (data.type === 'lobby_rchat') {
                const room = ws.lobbyRoom && Lobby._rooms.get(ws.lobbyRoom);
                const text = typeof data.text === 'string' ? data.text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, CHAT_MAX_LENGTH) : '';
                const muted = AdminTools.muted(ws);
                if (muted) { ws.send(JSON.stringify({ type: 'room_chat_error', reason: muted })); return; }
                if (!room || !text) return;
                if (ws.lastRChat && Date.now() - ws.lastRChat < 700) return;
                ws.lastRChat = Date.now();
                const msg = JSON.stringify({ type: 'room_chat', room: room.id, name: ws.playerName || 'ゲスト', mine: false, text, time: Date.now() });
                room.members.forEach(m => { if (m.readyState === WebSocket.OPEN) m.send(m === ws ? msg.replace('"mine":false', '"mine":true') : msg); });
                return;
            }
            if (typeof data.type === 'string' && data.type.startsWith('lobby_') && data.type !== 'lobby_chat') {
                const before = ws.lobbyRoom;
                Lobby.handle(ws, data, leaveEverything);
                // 🔔 部屋ができたら、ほかのオンラインの人に知らせる
                if (data.type === 'lobby_create' && ws.lobbyRoom && ws.lobbyRoom !== before) {
                    const room = Lobby._rooms.get(ws.lobbyRoom);
                    if (room) { const out = JSON.stringify({ type: 'room_new', id: room.id, game: room.game, host: ws.playerName || 'ゲスト', desc: room.desc }); for (const c of connectedPlayers.keys()) if (c !== ws && c.readyState === WebSocket.OPEN && c.userToken !== ws.userToken) c.send(out); }
                }
                broadcastOnlinePlayers();
                return;
            }

            // 🟦 落ちものパズル・⚫ リバーシ
            if (typeof data.type === 'string' && data.type.startsWith('xg_')) {
                ExtraGamesServer.handle(ws, data);
                if (!['xg_state', 'xg_attack', 'xg_snap', 'xg_cmd', 'xg_hello'].includes(data.type)) broadcastOnlinePlayers();
                return;
            }

            // 🕯 灯の底 みんなで
            if (typeof data.type === 'string' && data.type.startsWith('dp_')) {
                DeepServer.handle(ws, data);
                if (data.type === 'dp_end' || data.type === 'dp_leave') broadcastOnlinePlayers();
                return;
            }

            // ⚔ 勉強の対戦
            if (typeof data.type === 'string' && data.type.startsWith('sb_')) {
                StudyBattle.handle(ws, data);
                if (data.type !== 'sb_ans') broadcastOnlinePlayers();
                return;
            }

            // 🀄 麻雀
            if (typeof data.type === 'string' && data.type.startsWith('mj_')) {
                MahjongServer.handle(ws, data);
                broadcastOnlinePlayers();
                return;
            }

            // ♟ ☗ 将棋・チェス
            if (typeof data.type === 'string' && data.type.startsWith('bg_')) {
                BoardGamesServer.handle(ws, data);
                broadcastOnlinePlayers();
                return;
            }

            // 👤 アカウント連携・記録の保存
            if (Accounts.handle(ws, data)) return;
            // 🛠 開発者のツール（権限は admin-tools.js が確かめる）
            if (AdminTools.handle(ws, data)) return;
            // 📮 意見箱（権限のある人へ届ける）
            if (AdminTools.feedback(ws, data)) return;
            // 📊 アンケート（1人1回）
            if (AdminTools.survey(ws, data)) return;
            // 🏘 いなむ～ ほかの人の 町を 見る（towns.js）
            if (Towns.handle(ws, data, pidOf)) return;
            // 💬 勉強「みんなの問題」（study-board.js）
            if (StudyBoard.handle(ws, data)) return;

            switch (data.type) {
                case 'register_player': {
                    // レート表示用。トークンは他の人には送らない
                    if (typeof data.token === 'string' && /^[\w-]{1,64}$/.test(data.token)) {
                        ws.userToken = data.token;
                    }
                    // ✏ 名前: かぶっている・使えない名前なら受けつけず、本人に名前を決め直してもらう
                    const want = typeof data.name === 'string' ? data.name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20) : '';
                    // 名前が空（まだ決めていない）ときは何も言わない（名前を決める画面は、ブラウザが出す）
                    const bad = want ? nameProblem(want, ws.userToken) : null;
                    if (bad) { if (!ws.nameOk) ws.playerName = 'ゲスト'; ws.send(JSON.stringify({ type: 'name_taken', name: want, reason: bad, had: ws.nameOk ? ws.playerName : null })); }
                    else if (want) { ws.playerName = want; ws.nameOk = true; ws.send(JSON.stringify({ type: 'name_ok', name: want })); }
                    else if (!ws.nameOk) ws.playerName = 'ゲスト';
                    if (typeof data.device === 'string') ws.device = data.device.slice(0, 30);
                    if (typeof data.devId === 'string' && /^[\w-]{6,40}$/.test(data.devId)) ws.devId = data.devId; // 📱 端末の番号（アカウントは1つの端末で1つまで）
                    setSkins(ws, data.skins);
                    if (!ws.connectedAt) ws.connectedAt = Date.now();
                    connectedPlayers.set(ws, { id: ws.playerId, name: ws.playerName });
                    touchUser(ws);
                    Accounts.onRegister(ws);
                    if (AdminTools.onRegister(ws) === false) break; // ⏳ タイムアウト中は切る
                    sendDmHistory(ws); // 💌 1日分の個人チャット
                    broadcastOnlinePlayers();
                    break;
                }

                case 'endless_report': { // 🟦 ブロックのエンドレスの自己ベスト（よいときだけ書きかえる・1秒に1回まで）
                    if (!ws.userToken) break;
                    const nowE = Date.now(); if (ws.lastEndlessAt && nowE - ws.lastEndlessAt < 1000) break; ws.lastEndlessAt = nowE;
                    const n = (v, mx) => Math.max(0, Math.min(mx, Math.floor(Number(v) || 0)));
                    const e = { score: n(data.score, 1e8), lines: n(data.lines, 1e5), level: Math.max(1, n(data.level, 1e4)), time: n(data.time, 1e6), at: nowE };
                    if (!e.score) break;
                    const d = getOrCreateUser(ws.userToken);
                    if (!d.endless || e.score > (d.endless.score || 0)) { d.endless = e; Store.setUser(ws.userToken, d); }
                    break;
                }

                case 'skins': // 🎨 つけているスキン（部屋の対戦が始まると、相手の画面にも出す）
                    setSkins(ws, data.skins);
                    break;

                case 'profile_get': // 👤 プロフィール（オンラインの人は id、ほかは名前でさがす）
                    ws.send(JSON.stringify(profileOf(ws, data)));
                    break;

                case 'score_report': { // 🏆 ランキングの点（ブラウザで計算）。急にふえすぎないように1回 +5000 まで・2秒に1回まで。ゲームごとの点（parts）も
                    if (!ws.userToken || data.ver !== SCORE_VER) break; // 前の版の計算（古い画面）の点は受け取らない
                    const now2 = Date.now();
                    if (ws.lastScoreAt && now2 - ws.lastScoreAt < 2000) break;
                    ws.lastScoreAt = now2;
                    const v = Math.floor(Number(data.total));
                    if (!isFinite(v) || v < 0) break;
                    const d = getOrCreateUser(ws.userToken);
                    if (!d.score || d.score.ver !== SCORE_VER) d.score = Object.assign({ total: 0, base: 0, wk: weekId(), ver: SCORE_VER, parts: {} }, d.score ? { fresh: 1 } : {}); // 計算が変わったら、はじめの点を そのまま受け取り、そこから増えた分を数える
                    const sc = d.score; dropInamu(sc);
                    const fresh = !!sc.fresh; delete sc.fresh;
                    const prevT = fresh ? v : sc.total;
                    const next = fresh ? v : Math.min(v, sc.total + 5000);
                    let changed = false; const prevP0 = Object.assign({}, sc.parts || {});
                    if (next > sc.total) { sc.total = next; changed = true; }
                    // ゲームごとの点: 合計が全体の点をこえないように
                    const src = data.parts && typeof data.parts === 'object' ? data.parts : {}, parts = {};
                    let sum = 0; for (const g of SCORE_GAMES) { const p = Math.max(0, Math.floor(Number(src[g]) || 0)); parts[g] = p; sum += p; }
                    if (sum > sc.total && sum > 0) { const k = sc.total / sum; for (const g of SCORE_GAMES) parts[g] = Math.floor(parts[g] * k); }
                    if (JSON.stringify(parts) !== JSON.stringify(sc.parts || {})) { sc.parts = parts; changed = true; }
                    const prevP = fresh ? Object.assign({}, parts) : prevP0;
                    if (fresh) { rebuildWeek(sc, v, parts, data.week); changed = true; }
                    if (snapToday(sc, prevT, prevP)) changed = true; // 📅 7日間の点のための記録（前の週の base も使うので、週を切りかえる前に）
                    if (sc.wk !== weekId()) { sc.wk = weekId(); sc.base = prevT; changed = true; }
                    // 👤 プロフィールに出す記録（実績の数・もらったスター・ゲームごとの遊んだ分・称号）
                    if (data.prof && typeof data.prof === 'object') {
                        const p = data.prof, int = v => Math.max(0, Math.min(1e9, Math.floor(Number(v) || 0))), play = {};
                        for (const g of SCORE_GAMES.concat('home')) play[g] = int((p.play || {})[g]); // 🏠 ホームにいた分も
                        const prof = { ach: [int((p.ach || [])[0]), int((p.ach || [])[1])], stars: int(p.stars), play, title: String(p.title || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 12) };
                        if (JSON.stringify(prof) !== JSON.stringify(d.prof || null)) { d.prof = prof; changed = true; }
                    }
                    // 軽量化（2026-12-05）: オンラインの一覧に出るのは点だけなので、点が変わったときだけ全員に送る（遊んだ時間・実績だけなら送らない）
                    if (changed) { Store.setUser(ws.userToken, d); if (sc.total !== prevT) broadcastOnlinePlayers(); }
                    ws.send(JSON.stringify({ type: 'score_ok', seq: Number.isSafeInteger(data.seq) ? data.seq : undefined })); // 受け取った（返事がないとブラウザは送り直す）
                    break;
                }

                case 'dm': // 💌 個人チャット（オンラインの人へ。サーバーは中継するだけで保存しない）
                    handleDM(ws, data);
                    break;
                case 'dm_read': // 👀 個人チャットを見た（既読）
                    handleDmRead(ws, data);
                    break;
                case 'chat_seen': // 👀 全体チャットをここまで見た（既読 N）
                    handleChatSeen(ws, data);
                    break;

                case 'presence': // 今していること（ブラウザから）
                    if (typeof data.activity === 'string' && ACTIVITY_JP[data.activity] && ws.activity !== data.activity) { ws.activity = data.activity; broadcastOnlinePlayers(); }
                    break;

                case 'get_offline': // オフラインの一覧（ホームを見ているときだけ頼まれる）
                    ws.send(JSON.stringify({ type: 'offline_players', players: offlinePlayers(), now: Date.now() }));
                    break;

                case 'lobby_chat':
                    handleLobbyChat(ws, data);
                    break;

                case 'find_match': {
                    // 前の試合の部屋が残っていれば片付け、二重登録も防ぐ
                    leaveCurrentRoom(ws);
                    removeFromQueues(ws);
                    Lobby.leave(ws);

                    // レート戦はなくした。自動で相手をさがすのはイベント戦（週替わりルール）だけ
                    if (data.mode !== 'event') { ws.send(JSON.stringify({ type: 'match_error', reason: '自動で相手をさがすのはイベント戦だけです。ほかの人と遊ぶときは「部屋」を使ってください。' })); break; }
                    const isEvent = true;
                    ws.isRated = !isEvent;
                    const queueKey = isEvent ? 'event' : 'rated';
                    const queue = matchmakingQueues[queueKey];

                    // 切断済み・自分自身は対戦相手にしない
                    let opponent = null;
                    while (queue.length > 0) {
                        const candidate = queue.shift();
                        if (candidate !== ws && candidate.readyState === WebSocket.OPEN) {
                            opponent = candidate;
                            break;
                        }
                    }

                    if (opponent) {
                        startInamuMatch(opponent, ws, { rated: !isEvent, rule: isEvent ? currentWeeklyRule() : undefined });
                    } else {
                        queue.push(ws);
                        ws.send(JSON.stringify({ type: 'matching_started' }));
                    }
                    broadcastOnlinePlayers(); // 対戦待ち人数・状態が変わった
                    break;
                }

                case 'cancel_match':
                    removeFromQueues(ws);
                    ws.send(JSON.stringify({ type: 'matching_cancelled' }));
                    broadcastOnlinePlayers();
                    break;

                case 'rejoin':
                    handleRejoin(ws, data);
                    broadcastOnlinePlayers();
                    break;

                case 'match_result':
                    // 試合が終わったとき、両方の端末から「どちらが勝ったか」が届く
                    reportMatchResult(ws, data.winner);
                    break;

                case 'leave_room':
                    // 試合終了時にクライアントから送られる。部屋を解散する
                    leaveCurrentRoom(ws);
                    broadcastOnlinePlayers();
                    break;

                case 'signal':
                    relaySignal(ws, text, data.action === 'state');
                    break;
            }
        } catch (err) {
            console.error('Error handling message:', err);
        }
    });

    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('close', () => {
        connectedPlayers.delete(ws);
        touchUser(ws);
        Accounts.onClose(ws);
        removeFromQueues(ws);
        BoardGamesServer.onClose(ws);
        MahjongServer.onClose(ws);
        ExtraGamesServer.onClose(ws);
        DeepServer.onClose(ws);
        StudyBattle.onClose(ws);
        Lobby.onClose(ws);
        // 試合中に切れたときは、すぐ負けにせず30秒待つ（つなぎ直せば続きから）
        if (!startReconnectWait(ws)) leaveCurrentRoom(ws);
        broadcastOnlinePlayers();
    });
});

// ===============================================================
// 🔌 試合中に通信が切れたとき: 30秒だけ部屋を残して待つ（2026-11-21）
//   - 相手には opponent_paused を送り、ホストは試合を止めて待つ
//   - 同じ人（同じトークン）が rejoin で戻れば続きから。戻らなければ、その人の負け
// ===============================================================
const RECONNECT_WAIT_MS = 30 * 1000;
function startReconnectWait(ws) {
    const roomId = ws.roomId;
    const room = roomId && rooms.get(roomId);
    if (!room || !ws.userToken) return false;
    if (room.away) {
        // 2人とも切れた → もう待たない
        clearTimeout(room.away.timer);
        const other = room.away.ws;
        room.away = null;
        leaveCurrentRoom(other);
        return false;
    }
    const side = room.players[0] === ws ? 'left' : 'right';
    room.away = {
        ws, token: ws.userToken, side,
        timer: setTimeout(() => {
            if (!room.away || room.away.ws !== ws) return;
            room.away = null;
            leaveCurrentRoom(ws); // 相手に opponent_disconnected が届き、相手の勝ちになる
        }, RECONNECT_WAIT_MS)
    };
    room.players.forEach(p => {
        if (p !== ws && p.readyState === WebSocket.OPEN) p.send(JSON.stringify({ type: 'opponent_paused', seconds: RECONNECT_WAIT_MS / 1000 }));
    });
    return true;
}
function handleRejoin(ws, data) {
    const room = typeof data.roomId === 'string' ? rooms.get(data.roomId) : null;
    const away = room && room.away;
    if (!away || !ws.userToken || away.token !== ws.userToken || typeof data.token !== 'string' || data.token !== ws.userToken) {
        ws.send(JSON.stringify({ type: 'rejoin_failed' }));
        return;
    }
    clearTimeout(away.timer);
    room.away = null;
    const old = away.ws;
    room.players = room.players.map(p => (p === old ? ws : p));
    if (room.host === old) room.host = ws;
    ws.roomId = data.roomId;
    old.roomId = null;
    // レートの記録も新しい接続に付けかえる
    const rec = matchRecords.get(data.roomId);
    if (rec) ['left', 'right'].forEach(sd => { if (rec[sd].ws === old) rec[sd].ws = ws; });
    ws.send(JSON.stringify({ type: 'rejoined', side: away.side }));
    room.players.forEach(p => {
        if (p !== ws && p.readyState === WebSocket.OPEN) p.send(JSON.stringify({ type: 'opponent_back' }));
    });
    console.log(`Rejoined: ${data.roomId} (${ws.playerName})`);
}

// 通信が切れたのに気づけるように: 10秒ごとに確認し、返事がない接続は切る
// 試合中の人には5秒ごとに小さな合図（hb）を送る（端末側も「サーバーから何も来ない」で気づける）
setInterval(() => {
    wss.clients.forEach(ws => {
        if (ws.isAlive === false) { try { ws.terminate(); } catch (e) {} return; }
        ws.isAlive = false;
        try { ws.ping(); } catch (e) {}
    });
}, 10 * 1000).unref();
setInterval(() => {
    rooms.forEach(room => room.players.forEach(p => { if (p.readyState === WebSocket.OPEN) p.send('{"type":"hb"}'); }));
}, 5 * 1000).unref();

// 対戦の中継: 同じ部屋の相手に、届いた文字をそのまま送る
function relaySignal(ws, text, isState) {
    const currentRoom = rooms.get(ws.roomId);
    if (!currentRoom) return;
    currentRoom.players.forEach(p => {
        if (p === ws || p.readyState !== WebSocket.OPEN) return;
        // 相手側の受信が詰まっているときは盤面情報だけ間引く（召喚・試合終了などは必ず届ける）
        if (isState && p.bufferedAmount > MAX_RELAY_BUFFER) return;
        p.send(text);
    });
}

// 相手側の送信待ちがこれ以上溜まっていたら、盤面情報(state)の中継を見送る
const MAX_RELAY_BUFFER = 64 * 1024;

// ws が入っている部屋を解散する。同じ部屋に残っている相手には切断を知らせる
// （試合終了後なら、相手側は試合中ではないので無視される）
function leaveCurrentRoom(ws) {
    const roomId = ws.roomId;
    if (!roomId) return;
    markMatchGone(roomId, ws);
    ws.roomId = null;
    const room = rooms.get(roomId);
    if (!room) return;
    if (room.away) { clearTimeout(room.away.timer); if (room.away.ws !== ws) markMatchGone(roomId, room.away.ws); room.away = null; }
    rooms.delete(roomId);
    room.players.forEach(p => {
        // 相手がすでに別の部屋へ移っていたら何もしない（新しい試合を邪魔しない）
        if (p === ws || p.roomId !== roomId) return;
        p.roomId = null;
        if (p.readyState === WebSocket.OPEN) {
            try { p.send(JSON.stringify({ type: 'signal', action: 'opponent_disconnected' })); } catch (e) {}
        }
    });
}

// いなむーの対戦を始める（自動マッチングと部屋の両方から）。a が左（ホスト）、b が右
//   rated: レート戦なら true（試合の記録を作る）／ rule: 週替わりルール（イベント戦） ／ room: 部屋の対戦
function startInamuMatch(a, b, { rated = false, rule, room = false } = {}) {
    const roomId = Math.floor(100000 + Math.random() * 900000).toString();
    rooms.set(roomId, { players: [a, b], host: a });
    a.roomId = roomId;
    b.roomId = roomId;
    a.isRated = b.isRated = rated;
    a.inamuKind = b.inamuKind = room ? 'room' : rated ? 'rated' : 'event';
    if (rated) createMatchRecord(roomId, a, b);
    a.send(JSON.stringify({ type: 'created', roomId, side: 'left', opponentName: b.playerName, rule, room }));
    b.send(JSON.stringify({ type: 'joined', roomId, side: 'right', opponentName: a.playerName, rule, room }));
    console.log(`Matched: ${roomId} (${room ? 'room' : rated ? 'rated' : 'event'}) - ${a.playerName} vs ${b.playerName}`);
}

// 部屋に入る前に: 自動マッチングの待ち行列・前の試合・将棋やチェスの対局から外す
function leaveEverything(ws) {
    removeFromQueues(ws);
    leaveCurrentRoom(ws);
    BoardGamesServer.handle(ws, { type: 'bg_leave' });
    MahjongServer.handle(ws, { type: 'mj_leave' });
    ExtraGamesServer.leave(ws);
    DeepServer.leave(ws);
    StudyBattle.leave(ws);
}

// 🏠 部屋で遊べるもの
Lobby.register('inamu', {
    validate(st) {
        const rule = st.rule === 'event' ? 'event' : 'normal';
        return { settings: { rule }, max: 2, min: 2, desc: rule === 'event' ? 'いなむー 1対1・今週のイベントルール' : 'いなむー 1対1・ふつうのルール' };
    },
    start(members, settings) {
        const [a, b] = members;
        startInamuMatch(a, b, { rated: false, rule: settings.rule === 'event' ? currentWeeklyRule() : undefined, room: true });
        broadcastOnlinePlayers();
    }
});
// 💾 resumeKey: 前回のつづき（server/resume.js）を使える遊び
require('./resume').init({ get: t => Store.getUser(t), set: (t, d) => Store.setUser(t, d) });
Lobby.register('chess', { validate: BoardGamesServer.validateChess, resumeKey: BoardGamesServer.resumeKey, start: (m, st) => { BoardGamesServer.startRoom(m, st); broadcastOnlinePlayers(); } });
Lobby.register('shogi', { validate: BoardGamesServer.validateShogi, resumeKey: BoardGamesServer.resumeKey, start: (m, st) => { BoardGamesServer.startRoom(m, st); broadcastOnlinePlayers(); } });
Lobby.register('reversi', { validate: ExtraGamesServer.validateReversi, resumeKey: () => 'reversi', start: (m, st) => { ExtraGamesServer.startReversi(m, st); broadcastOnlinePlayers(); } });
Lobby.register('block', { validate: ExtraGamesServer.validateBlock, start: (m, st) => { ExtraGamesServer.startBlock(m, st); broadcastOnlinePlayers(); } });
Lobby.register('deep', { validate: DeepServer.validate, start: (m, st) => { DeepServer.start(m, st); broadcastOnlinePlayers(); } });
Lobby.register('study', { validate: StudyBattle.validate, start: (m, st) => { StudyBattle.start(m, st); broadcastOnlinePlayers(); } });
StudyBattle.onEnd = () => broadcastOnlinePlayers();
Lobby.register('king', { validate: ExtraGamesServer.validateKing, start: (m, st) => { ExtraGamesServer.startKing(m, st); broadcastOnlinePlayers(); } });
Lobby.register('mahjong', { validate: MahjongServer.validate, resumeKey: MahjongServer.resumeKey, start: (m, st) => { MahjongServer.startRoom(m, st); broadcastOnlinePlayers(); } });

function removeFromQueues(ws) {
    matchmakingQueues.rated = matchmakingQueues.rated.filter(p => p !== ws);
    matchmakingQueues.unrated = matchmakingQueues.unrated.filter(p => p !== ws);
    matchmakingQueues.event = matchmakingQueues.event.filter(p => p !== ws);
}

// ===============================================================
// 🏆 レート（ずる対策: 端末ではなくサーバーが計算する）
//   - 試合が終わると、両方の端末から勝った側が届く。両方が同じなら、レートを動かす
//   - 食いちがったら、どちらのレートも動かさない（うその報告では得をしない）
//   - 報告する前に抜けた（切断した）人は負け。残った人の報告でレートを動かす
// ===============================================================
const matchRecords = new Map(); // roomId -> 記録
const ELO_K = 32;

function createMatchRecord(roomId, leftWs, rightWs) {
    matchRecords.set(roomId, {
        left: { ws: leftWs, token: leftWs.userToken, name: leftWs.playerName, report: null, gone: false },
        right: { ws: rightWs, token: rightWs.userToken, name: rightWs.playerName, report: null, gone: false },
        done: false,
        created: Date.now()
    });
}
function recordSideOf(rec, ws) {
    return rec.left.ws === ws ? 'left' : rec.right.ws === ws ? 'right' : null;
}
function reportMatchResult(ws, winner) {
    if (winner !== 'left' && winner !== 'right') return;
    for (const [id, rec] of matchRecords) {
        const side = recordSideOf(rec, ws);
        if (!side || rec.done || rec[side].report || rec[side].gone) continue;
        rec[side].report = winner;
        resolveMatch(id, rec);
        return;
    }
}
function markMatchGone(roomId, ws) {
    const rec = matchRecords.get(roomId);
    if (!rec || rec.done) return;
    const side = recordSideOf(rec, ws);
    if (!side) return;
    rec[side].gone = true;
    resolveMatch(roomId, rec);
}
function resolveMatch(id, rec) {
    const L = rec.left, R = rec.right;
    let winner = null;
    if (L.report && R.report) {
        if (L.report !== R.report) { finishMatch(id, rec, null, '報告が食いちがったので、レートは動かしません'); return; }
        winner = L.report;
    } else if (L.report && R.gone) winner = L.report;
    else if (R.report && L.gone) winner = R.report;
    else if (L.gone && R.gone) { finishMatch(id, rec, null, '両方とも報告がありません'); return; }
    else return; // まだ待つ
    finishMatch(id, rec, winner);
}
function expectedScore(a, b) { return 1 / (1 + Math.pow(10, (b - a) / 400)); }
function finishMatch(id, rec, winner, note) {
    rec.done = true;
    matchRecords.delete(id);
    if (!winner) { if (note) console.log(`[レート] ${id}: ${note}`); return; }
    const W = rec[winner], Lz = rec[winner === 'left' ? 'right' : 'left'];
    if (!W.token || !Lz.token || W.token === Lz.token) return; // 同じ人どうし（同じ端末の2つの画面）は動かさない
    const wd = getOrCreateUser(W.token), ld = getOrCreateUser(Lz.token);
    const we = typeof wd.elo === 'number' ? wd.elo : START_ELO, le = typeof ld.elo === 'number' ? ld.elo : START_ELO;
    // 強い人に勝つと多く上がり、弱い人に負けると多く下がる（最低でも1は動く）
    const delta = Math.max(1, Math.round(ELO_K * (1 - expectedScore(we, le))));
    wd.elo = Math.min(9999, we + delta); ld.elo = Math.max(0, le - delta);
    wd.ratedGames = (wd.ratedGames || 0) + 1; ld.ratedGames = (ld.ratedGames || 0) + 1;
    wd.wins = (wd.wins || 0) + 1; ld.losses = (ld.losses || 0) + 1;
    Store.setUser(W.token, wd); Store.setUser(Lz.token, ld);
    const tell = (p, elo, d) => { if (p.ws && p.ws.readyState === WebSocket.OPEN) p.ws.send(JSON.stringify({ type: 'rating_update', elo, delta: d })); };
    tell(W, wd.elo, delta); tell(Lz, ld.elo, -delta);
    console.log(`[レート] ${id}: ${W.name} +${delta} (${wd.elo}) / ${Lz.name} -${delta} (${ld.elo})`);
    broadcastOnlinePlayers();
}
// 古い記録（1時間以上）は片付ける
setInterval(() => {
    const now = Date.now();
    for (const [id, rec] of matchRecords) if (now - rec.created > 60 * 60 * 1000) matchRecords.delete(id);
}, 5 * 60 * 1000).unref();

// ===============================================================
// サーバー起動
// ===============================================================
// 止めるとき（Renderの更新など）は、保存していない分を書いてから終わる
['SIGTERM', 'SIGINT'].forEach(sig => process.on(sig, () => {
    Store.flush().finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
}));

Store.init().then(() => {
applySeasonReset();
// 🗑 「プレイヤー」という名前（名前が空のときに付いていた名前）のプレイヤーを消す。アカウントのある人は消さずに名前を空にする（次に来たとき、名前を決め直す）
{
    let del = 0, cleared = 0;
    for (const [t, d] of [...Store.users]) {
        if (normName(d.name) !== normName('プレイヤー')) continue;
        if (d.account) { d.name = ''; Store.setUser(t, d); cleared++; } else if (Store.deleteUser(t)) del++;
    }
    if (del || cleared) console.log(`[プレイヤー] 「プレイヤー」という名前: ${del}人を消しました・アカウントのある${cleared}人は名前を空にしました`);
}
server.listen(port, '0.0.0.0', () => {
    console.log('==================================================');
    console.log('   いなむーレジェンズ サーバー起動');
    console.log('==================================================');
    console.log(`  http://localhost:${port}`);
    const isCloud = !!process.env.RENDER || !!process.env.RAILWAY_ENVIRONMENT;
    if (isCloud) {
        console.log('  ☁️  クラウド環境で動作中');
    }
    console.log(`  💾 データの保存先: ${Store.mode() === 'mongo' ? 'MongoDB' : 'ファイル'}`);
    console.log(`  📲 版: ${CLIENT_VERSION}`);
});
});
