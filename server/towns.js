// =====================================================================
// 🏘 いなむ～ ほかの人の 町を 見る（2026-12-07）
//   いなむ～の 保存は アカウントの 記録（d.cloud.data.inamu_colony）に 入っている。それを 読むだけ（書きかえない）
//   town_list {}      → town_list { list: [{ pid, name, day, ppl, tlv, seed }] }（人が 多い じゅん・40まで・自分は 出さない）
//   town_get { pid }  → town_data { ok, pid, name, raw }（raw は 保存の 文字。見る 人の 画面で 動かすだけで、保存は しない）
//   まとめ（日・人数）は 記録の 時刻（cloud.at）が 同じ あいだは おぼえておく（毎回 大きな 文字を 読まない）
//   いまの 形（v 3）で、終わっていない 町だけ
// =====================================================================
const Store = require('./store');

const VER = 3, MAX = 40, GAP_MS = 1500;
const cache = new Map(); // token -> { at, sum }

function rawOf(d) { const c = d && d.cloud, r = c && c.data && c.data.inamu_colony; return typeof r === 'string' ? r : null; }
function sumOf(t, d) {
    const raw = rawOf(d); if (!raw) return null;
    const at = (d.cloud && d.cloud.at) || 0, c = cache.get(t);
    if (c && c.at === at) return c.sum;
    let sum = null;
    try { const o = JSON.parse(raw); if (o && o.v === VER && !o.over && Array.isArray(o.ppl) && o.ppl.length) sum = { day: o.day | 0, ppl: o.ppl.length, tlv: o.tlv | 0, seed: o.seed >>> 0 }; } catch (e) { sum = null; }
    cache.set(t, { at, sum }); return sum;
}
const send = (ws, o) => { try { ws.send(JSON.stringify(o)); } catch (e) {} };

function handle(ws, data, pidOf) {
    if (!data || (data.type !== 'town_list' && data.type !== 'town_get')) return false;
    const now = Date.now(), get = data.type === 'town_get', k = get ? '_townGetAt' : '_townListAt'; // 一覧と 町は べつに 数える（一覧の すぐあとに 町を えらべる）
    if (ws[k] && now - ws[k] < (get ? GAP_MS : 300)) { send(ws, { type: get ? 'town_data' : 'town_list', ok: false, text: 'すこし まってね' }); return true; }
    ws[k] = now;
    if (data.type === 'town_list') {
        const list = [];
        for (const [t, d] of Store.users) { if (t === ws.userToken) continue; const s = sumOf(t, d); if (s) list.push(Object.assign({ pid: pidOf(t), name: d.name || 'ゲスト' }, s)); }
        list.sort((a, b) => b.ppl - a.ppl || b.day - a.day);
        send(ws, { type: 'town_list', ok: true, list: list.slice(0, MAX) });
        return true;
    }
    const pid = String(data.pid || '');
    for (const [t, d] of Store.users) {
        if (!pid || pidOf(t) !== pid || t === ws.userToken) continue;
        if (!sumOf(t, d)) break;
        send(ws, { type: 'town_data', ok: true, pid, name: d.name || 'ゲスト', raw: rawOf(d) });
        return true;
    }
    send(ws, { type: 'town_data', ok: false, text: 'この 町は 見られない' });
    return true;
}

module.exports = { handle };
