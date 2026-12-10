// =====================================================================
// 🕯 灯の底 みんなで（2026-12-05）: 部屋（server/lobby.js）から 2〜4人で 始める
//   部屋を作った人（host・席0）の画面が むしを動かす。ほかの人は 自分の灯もりだけ 自分の画面で動かす
//   サーバーは 中継するだけ（大きすぎるものは 送らない）
//   ブラウザ → サーバー
//     dp_me   { s }            自分の灯もりの ようす（みんなへ）
//     dp_snap { s }            host だけ。むし・弾・場所の ようす（ほかの人へ）
//     dp_ev   { e }            host 以外。さした・ひるませた・弾を消した・はね返した（host へ）
//     dp_end  { clear }        host だけ。夜明け・みんな たおれた
//     dp_leave {}
//     dp_emo  { i }            💬 エモート（0〜7・みんなへ）2026-12-10
//     dp_ready {}              じゅんびOK（みんなへ）2026-12-06
//     dp_go {}                 host だけ。じゅんびの画面から 出発（ほかの人へ）2026-12-06
//     dp_raise { to }          たおれた なかまを おこした（だれでも・その人へ。CPU の 席なら host へ）2026-12-06
//     dp_bot  { seat, s }      host だけ。CPU（空いた席・ぬけた人の かわり）の ようす（みんなへ dp_me として）2026-12-06
//     dp_rejoin { room, seat, key } 切れた人が もどる（dp_start の key が いる）2026-12-06
//   サーバー → ブラウザ
//     dp_start { seat, names, host, n, diff, seed, bots, room, key, mid } / dp_me { seat, s } / dp_snap { s } / dp_ev { seat, e } / dp_end { clear, hostLeft } / dp_left { seat } / dp_raise { from, to } / dp_ready { seat } / dp_go / dp_join { seat } / dp_nojoin
//   2026-12-06「灯にCPUがいない」: 1人から 始められる。空いた 席は CPU（host の 画面が 動かす）
//   2026-12-06「切断された場合、戻ってきたら途中参加・その間は代わりのCPU」: host いがいが ぬけても 席は のこる（key で もどれる）
// =====================================================================
const WebSocket = require('ws');
const crypto = require('crypto');

const rooms = new Map();
const send = (ws, o) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(JSON.stringify(o)); } catch (e) {} } };
const roomOf = ws => ws.dpRoom ? rooms.get(ws.dpRoom) : null;
const DIFF_JP = ['やさしい', 'ふつう', '難しい', 'とても難しい', '地獄'];
const TYPES = ['dp_emo', 'dp_me', 'dp_snap', 'dp_ev', 'dp_end', 'dp_leave', 'dp_raise', 'dp_ready', 'dp_go', 'dp_bot', 'dp_rejoin'];

function validate(st) {
    const n = [2, 3, 4].includes(+st.n) ? +st.n : 2;
    const diff = Math.max(0, Math.min(4, Math.floor(+st.diff)));
    const d = Number.isFinite(diff) ? diff : 1;
    return { settings: { n, diff: d }, max: n, min: 1, desc: `灯の底 ${n}人まで・${DIFF_JP[d]}・空席はCPU` };
}

function start(people, settings) {
    people.forEach(p => leave(p));
    const id = 'dp' + crypto.randomBytes(4).toString('hex');
    const n = Math.max(people.length, Math.min(4, +settings.n || people.length));
    const players = people.slice(); while (players.length < n) players.push(null);
    const names = players.map((p, i) => p ? (p.playerName || 'プレイヤー') : `CPU ${i + 1}`), bots = players.map((p, i) => p ? -1 : i).filter(i => i >= 0);
    const room = { id, players, names, bots, keys: players.map(() => crypto.randomBytes(8).toString('hex')), over: false, diff: settings.diff, n, seed: crypto.randomInt(1, 2 ** 31 - 1) };
    rooms.set(id, room);
    room.players.forEach((p, seat) => { if (!p) return; p.dpRoom = id; p.dpSeat = seat; send(p, startMsg(room, seat)); });
}

function startMsg(room, seat, mid) { return { type: 'dp_start', seat, names: room.names, host: 0, n: room.n, diff: room.diff, seed: room.seed, bots: room.bots, room: room.id, key: room.keys[seat], mid: !!mid }; }
// 切れた人が もどる: 席が あいていて key が 合えば その席へ（host の 画面では CPU が 人に もどる）
function rejoin(ws, data) {
    const room = rooms.get(String(data.room || '')), seat = Math.floor(+data.seat);
    if (!room || room.over || !(seat > 0) || seat >= room.n || room.players[seat] || room.keys[seat] !== String(data.key || '') || !room.players[0]) { send(ws, { type: 'dp_nojoin' }); return; }
    if (ws.dpRoom) leave(ws);
    room.players[seat] = ws; ws.dpRoom = room.id; ws.dpSeat = seat; room.names[seat] = ws.playerName || room.names[seat];
    send(ws, startMsg(room, seat, true));
    room.players.forEach(p => { if (p && p !== ws) send(p, { type: 'dp_join', seat, name: room.names[seat] }); });
}
function end(room, extra) {
    if (room.over) return;
    room.over = true;
    room.players.forEach(p => send(p, Object.assign({ type: 'dp_end' }, extra)));
}

// 中身を 1回だけ 文字にする（大きすぎるものは null）。みんなへ 同じ文字を送る（人数ぶん作り直さない）
const pack = (v, max) => { try { const s = v && typeof v === 'object' ? JSON.stringify(v) : ''; return s && s.length <= max ? s : null; } catch (e) { return null; } };
const raw = (ws, t) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(t); } catch (e) {} } };

function handle(ws, data) {
    if (!TYPES.includes(data.type)) return false;
    if (data.type === 'dp_leave') { leave(ws); return true; }
    if (data.type === 'dp_rejoin') { rejoin(ws, data); return true; }
    const room = roomOf(ws);
    if (!room || room.over) return true;
    const seat = ws.dpSeat, host = seat === 0, cast = t => room.players.forEach(p => { if (p && p !== ws) raw(p, t); }), others = o => cast(JSON.stringify(o));
    if (data.type === 'dp_me') { const s = pack(data.s, 3000); if (s) cast(`{"type":"dp_me","seat":${seat},"s":${s}}`); }
    else if (data.type === 'dp_snap' && host) { const s = pack(data.s, 200000); if (s) cast(`{"type":"dp_snap","s":${s}}`); }
    else if (data.type === 'dp_ev' && !host) { const e = pack(data.e, 400); if (e) raw(room.players[0], `{"type":"dp_ev","seat":${seat},"e":${e}}`); }
    else if (data.type === 'dp_end' && host) end(room, { clear: !!data.clear });
    else if (data.type === 'dp_ready') others({ type: 'dp_ready', seat });
    else if (data.type === 'dp_emo') { const i = Math.floor(+data.i), now = Date.now(); if (i >= 0 && i < 8 && !(now - (ws.dpEmoAt || 0) < 500)) { ws.dpEmoAt = now; others({ type: 'dp_emo', seat, i }); } } // 💬 エモート（2026-12-10）
    else if (data.type === 'dp_go' && host) others({ type: 'dp_go' });
    else if (data.type === 'dp_raise') { const to = Math.floor(+data.to); const p = room.players[to]; if (p && to !== seat) send(p, { type: 'dp_raise', from: seat }); else if (!p && to > 0 && to < room.n && seat !== 0) send(room.players[0], { type: 'dp_raise', from: seat, to }); } // CPU の 席は host が おこす
    else if (data.type === 'dp_bot' && host) { const to = Math.floor(+data.seat); if (to > 0 && to < room.n && !room.players[to]) { const s = pack(data.s, 3000); if (s) cast(`{"type":"dp_me","seat":${to},"s":${s}}`); } }
    return true;
}

// 抜けた・切れた: host なら 終わり。ほかの人なら その人だけ いなくなる
function leave(ws) {
    const room = roomOf(ws);
    const seat = ws.dpSeat;
    ws.dpRoom = null; ws.dpSeat = null;
    if (!room) return;
    if (!room.over) {
        if (seat === 0) end(room, { clear: false, hostLeft: true });
        else room.players.forEach(p => { if (p && p !== ws) send(p, { type: 'dp_left', seat }); });
    }
    room.players[seat] = null;
    if (!room.players.some(p => p && p.dpRoom === room.id)) rooms.delete(room.id);
}
function onClose(ws) { leave(ws); }
function activity(ws) { const r = roomOf(ws); return r && !r.over ? '灯の底・みんなで' : null; }
function isInRoom(ws) { const r = roomOf(ws); return !!(r && !r.over); }

module.exports = { handle, onClose, activity, isInRoom, leave, validate, start, _rooms: rooms };
