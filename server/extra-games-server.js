// =====================================================================
// 🟦 落ちものパズル・⚫ リバーシのオンライン対戦（部屋 server/lobby.js から始まる）
//   リバーシ: 手はサーバーがルール（client/reversi-engine.js）で確かめてから2人に配る
//   落ちものパズル: それぞれの画面でゲームを動かす。サーバーは盤のようすを中継し、
//                   消したラインで出た「おじゃまライン」を相手に届け、最後に残った人を勝ちにする
//   ブラウザ → サーバー: xg_move { move } / xg_resign / xg_leave / xg_state { b, ... } / xg_attack { lines } / xg_dead
//   サーバー → ブラウザ: xg_start { game, seat, names, seed } / xg_move / xg_end { winner, loser } / xg_state { seat, ... } / xg_garbage { lines, from } / xg_error
// =====================================================================
const WebSocket = require('ws');
const crypto = require('crypto');
const R = require('../client/reversi-engine.js');

const rooms = new Map();
const send = (ws, o) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(JSON.stringify(o)); } catch (e) {} } };
const roomOf = ws => ws.xgRoom ? rooms.get(ws.xgRoom) : null;

function validateReversi() { return { settings: {}, max: 2, min: 2, desc: 'リバーシ 1対1（色はくじ引き）' }; }
const CPU_JP = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];
function validateBlock(st) {
    const n = [2, 3, 4].includes(+st.n) ? +st.n : 2;
    const level = Math.max(1, Math.min(5, Math.floor(+st.level) || 3));
    return { settings: { n, level }, max: n, min: 2, desc: `ブロック ${n}人バトル・空いた席は🤖（${CPU_JP[level]}）` };
}

function start(game, people, settings) {
    people.forEach(p => leave(p));
    const order = people.slice().sort(() => Math.random() - 0.5);
    // ブロック: 空いた席はCPU（部屋を作った人＝最初の人間の画面で動かす）
    const n = game === 'block' && settings && settings.n ? Math.max(order.length, settings.n) : order.length;
    const players = order.concat(new Array(n - order.length).fill(null));
    const cpu = players.map(p => !p);
    let c = 0;
    const id = 'xg' + crypto.randomBytes(4).toString('hex');
    const room = { id, game, players, cpu, host: 0, level: (settings && settings.level) || 3, names: players.map(p => p ? (p.playerName || 'プレイヤー') : `🤖CPU${++c}`), alive: players.map(() => true), state: game === 'reversi' ? R.create() : null, over: false };
    rooms.set(id, room);
    const seed = crypto.randomInt(1, 2 ** 31 - 1);
    players.forEach((p, seat) => { if (!p) return; p.xgRoom = id; p.xgSeat = seat; send(p, { type: 'xg_start', game, seat, names: room.names, seed, cpu, host: room.host, level: room.level }); });
}

function end(room, winner, loser) {
    if (room.over) return;
    room.over = true;
    room.players.forEach(p => send(p, { type: 'xg_end', game: room.game, winner, loser }));
}

function handle(ws, data) {
    if (!['xg_move', 'xg_resign', 'xg_leave', 'xg_state', 'xg_attack', 'xg_dead'].includes(data.type)) return false;
    const room = roomOf(ws);
    if (data.type === 'xg_leave') { leave(ws); return true; }
    if (!room || room.over) return true;
    const seat = ws.xgSeat;
    if (room.game === 'reversi') {
        if (data.type === 'xg_move') {
            const s = room.state;
            if (s.turn !== seat) { send(ws, { type: 'xg_error', reason: 'あなたの番ではありません。' }); return true; }
            const t = Number.isInteger(data.move) ? R.play(s, data.move) : null;
            if (!t) { send(ws, { type: 'xg_error', reason: 'そこには打てません。' }); return true; }
            room.state = t;
            room.players.forEach(p => send(p, { type: 'xg_move', game: 'reversi', move: data.move }));
            if (t.winner !== null) room.over = true;
        } else if (data.type === 'xg_resign') end(room, 1 - seat, seat);
        return true;
    }
    // 落ちものパズル。CPUの席の分は、部屋を作った人（host）の画面が as: 席 を付けて送る
    let src = seat;
    if (data.as !== undefined && data.as !== seat) {
        if (seat !== room.host || !room.cpu[data.as]) return true;
        src = data.as;
    }
    if (data.type === 'xg_state') {
        // 盤のようすを、ほかの人に中継（大きすぎるものは送らない）
        const b = typeof data.b === 'string' ? data.b.slice(0, 260) : '';
        const out = { type: 'xg_state', game: 'block', seat: src, b, lines: +data.lines || 0, sent: +data.sent || 0, pending: +data.pending || 0 };
        room.players.forEach((p, i) => { if (p && p !== ws) send(p, out); });
    } else if (data.type === 'xg_attack') {
        const lines = Math.max(0, Math.min(20, Math.floor(+data.lines) || 0));
        if (!lines || !room.alive[src]) return true;
        // 生きている相手の中から、ランダムに1人へ（CPUの席なら、CPUを動かしている人の画面へ）
        const targets = room.players.map((p, i) => i).filter(i => i !== src && room.alive[i]);
        if (!targets.length) return true;
        const to = targets[Math.floor(Math.random() * targets.length)];
        if (room.cpu[to]) send(room.players[room.host], { type: 'xg_garbage', game: 'block', lines, from: src, to });
        else send(room.players[to], { type: 'xg_garbage', game: 'block', lines, from: src });
    } else if (data.type === 'xg_dead') knockOut(room, src);
    return true;
}
function knockOut(room, seat) {
    if (!room.alive[seat]) return;
    room.alive[seat] = false;
    room.players.forEach(p => send(p, { type: 'xg_ko', game: 'block', seat }));
    const left = room.alive.map((a, i) => a ? i : -1).filter(i => i >= 0);
    if (left.length <= 1) end(room, left.length ? left[0] : -1, seat);
}
// 抜けた・切れた: リバーシは負け、落ちものパズルはその人だけ脱落。人がいなくなったら部屋を消す
function leave(ws) {
    const room = roomOf(ws);
    const seat = ws.xgSeat;
    ws.xgRoom = null; ws.xgSeat = null;
    if (!room) return;
    if (!room.over) {
        if (room.game === 'reversi') end(room, 1 - seat, seat);
        else { knockOut(room, seat); if (seat === room.host) room.cpu.forEach((c, i) => { if (c && !room.over) knockOut(room, i); }); } // CPUを動かしていた人が抜けたら、CPUも脱落
    }
    room.players[seat] = null;
    if (!room.players.some(p => p && p.xgRoom === room.id)) rooms.delete(room.id);
}
function onClose(ws) { leave(ws); }
function activity(ws) {
    const room = roomOf(ws);
    if (!room || room.over) return null;
    return room.game === 'reversi' ? 'リバーシ（オンライン）' : '落ちものパズル（オンライン）';
}
function isInRoom(ws) { const r = roomOf(ws); return !!(r && !r.over); }

module.exports = { handle, onClose, activity, isInRoom, leave, validateReversi, validateBlock, startReversi: p => start('reversi', p), startBlock: (p, st) => start('block', p, st), _rooms: rooms };
