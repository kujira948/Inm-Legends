// =====================================================================
// 💾 部屋の遊びの「前回のつづき」（2026-12-03）
//   部屋で遊んでいる途中に、だれかの通信が切れたら、そのときの盤を、その部屋にいた人みんなの記録に残す。
//   次に同じ遊び方（同じ遊び・同じ人数など）で部屋を作ると、「前回のつづきから」を選べる（server/lobby.js）。
//   使ったら消す。7日たったものは使わない。
//   今つかっている遊び: 将棋・チェス（boardgames-server.js）・リバーシ（extra-games-server.js）・麻雀（mahjong-server.js）
//   記録の場所: ユーザーのデータ d.resume[key] = { at, names, seats: [席ごとのトークン], info, data }
// =====================================================================
const KEEP_MS = 7 * 24 * 3600 * 1000;
let store = null; // { get(token), set(token, d) }（server.js からわたす）

function init(s) { store = s; }

function save(key, seats, snap) {
    if (!store || !key) return;
    const toks = [...new Set((seats || []).filter(t => typeof t === 'string' && t))];
    if (!toks.length) return;
    const rec = Object.assign({ at: Date.now(), seats: seats.map(t => t || null) }, snap);
    for (const t of toks) {
        const d = store.get(t); if (!d) continue;
        const r = Object.assign({}, d.resume || {});
        for (const k of Object.keys(r)) if (!r[k] || Date.now() - r[k].at > KEEP_MS) delete r[k]; // 古いものは消す
        r[key] = rec; d.resume = r;
        store.set(t, d);
    }
}
function get(token, key) {
    if (!store || !token || !key) return null;
    const d = store.get(token), s = d && d.resume && d.resume[key];
    return s && Date.now() - s.at <= KEEP_MS ? s : null;
}
// 使ったつづきは、その遊びにいた人みんなから消す
function clear(tokens, key) {
    if (!store || !key) return;
    for (const t of new Set((tokens || []).filter(Boolean))) {
        const d = store.get(t); if (!d || !d.resume || !d.resume[key]) continue;
        const r = Object.assign({}, d.resume); delete r[key]; d.resume = r; store.set(t, d);
    }
}
// 前と同じ人は前と同じ席に。新しい人は、前に人がいた席から先にうめる。残りはCPU
function seatPeople(people, n, snap) {
    const players = new Array(n).fill(null), rest = [];
    for (const p of people) {
        const i = p.userToken ? snap.seats.indexOf(p.userToken) : -1;
        if (i >= 0 && i < n && !players[i]) players[i] = p; else rest.push(p);
    }
    const order = [...Array(n).keys()].sort((a, b) => (snap.seats[b] ? 1 : 0) - (snap.seats[a] ? 1 : 0));
    for (const p of rest) { const i = order.find(k => !players[k]); if (i === undefined) break; players[i] = p; }
    return players;
}

module.exports = { init, save, get, clear, seatPeople, KEEP_MS };
