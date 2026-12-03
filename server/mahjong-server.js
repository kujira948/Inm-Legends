// =====================================================================
// 🀄 麻雀のオンライン対戦（2人・3人・4人）
//   部屋（server/lobby.js）で作った人が「開始」を押すと startRoom() が呼ばれる。
//   全部の牌はサーバーだけが持ち、それぞれの人には「その人に見えるもの」（MahjongEngine.view）だけを送る。
//   空いた席・抜けた人・通信が切れた人の席はCPUが打つ。考える時間には制限がある（過ぎたら自動でツモ切り・スキップ）。
//
//   ブラウザ → サーバー: mj_act { action } / mj_next（局の結果を見終わった） / mj_leave
//   サーバー → ブラウザ: mj_start { roomId, seat, names, cpu, rules } / mj_view { view, events, deadline, cpu } / mj_error { reason }
// =====================================================================
const WebSocket = require('ws');
const crypto = require('crypto');
const Resume = require('./resume');
const M = require('../client/mahjong-engine.js');

const CPU_JP = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];
const ACT_MS = 25000;     // 自分の番で考えられる時間
const REACT_MS = 10000;   // 鳴き・ロンを決める時間
const NEXT_MS = 25000;    // 局の結果を見る時間（過ぎたら次の局へ）
const CPU_ACT_MS = 650, CPU_REACT_MS = 300;
const rooms = new Map();

const send = (ws, o) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(JSON.stringify(o)); } catch (e) {} } };
const rng = () => crypto.randomInt(0, 2 ** 31) / 2 ** 31;

function isInMjRoom(ws) { return !!(ws.mjRoom && rooms.has(ws.mjRoom)); }

function validate(st) {
    const n = [2, 3, 4].includes(+st.n) ? +st.n : null;
    if (!n) return null;
    const length = st.length === 'east' ? 'east' : 'south';
    const level = Math.max(1, Math.min(5, Math.floor(+st.level) || 3));
    return { settings: { n, length, level }, max: n, min: 2, desc: `麻雀 ${n}人・${length === 'east' ? '東風戦' : '半荘戦'}・空いた席はCPU（${CPU_JP[level]}）` };
}

function startRoom(people, settings) {
    const { n, length, level } = settings;
    people.forEach(p => leave(p));
    const snap = settings.resume && settings.resume.data ? settings.resume : null; // 💾 前回のつづき
    let players = new Array(n).fill(null);
    if (snap) players = Resume.seatPeople(people, n, snap);
    else { const order = [...Array(n).keys()].sort(() => rng() - 0.5); people.slice(0, n).forEach((p, i) => { players[order[i]] = p; }); }
    const roomId = 'mj' + crypto.randomBytes(4).toString('hex');
    let c = 0;
    const room = {
        id: roomId, G: snap ? Object.assign(JSON.parse(snap.data.G), { rng }) : M.newGame({ n, length, red: true }, rng), players, level, settings: { n, length, level },
        cpu: players.map(p => !p),
        names: players.map(p => p ? (p.playerName || 'プレイヤー') : `CPU${++c}（${CPU_JP[level]}）`),
        skins: players.map(p => (p && p.skins && p.skins.mahjong) || null), // 🎨 席ごとのスキン（牌の色）
        sent: new Array(n).fill(0), ready: new Set(), timer: null, cpuTimer: null, deadlineAt: 0, pendKey: '', created: Date.now()
    };
    rooms.set(roomId, room);
    if (snap) Resume.clear(snap.seats.concat(people.map(p => p.userToken)), settings.resumeKey);
    players.forEach((p, seat) => {
        if (!p) return;
        p.mjRoom = roomId; p.mjSeat = seat;
        send(p, { type: 'mj_start', roomId, seat, names: room.names, skins: room.skins, cpu: room.cpu, rules: room.G.rules });
    });
    pump(room);
}

// 全員に今の様子を送り、CPUと時間切れの準備をする
function pump(room) {
    const G = room.G;
    clearTimeout(room.timer); room.timer = null;
    clearTimeout(room.cpuTimer); room.cpuTimer = null;
    const pend = M.pendingSeats(G);
    const key = G.over ? 'over' : G.H.result ? 'result:' + G.seq : pend.join(',') + ':' + G.seq;
    if (key !== room.pendKey) {
        room.pendKey = key;
        room.deadlineAt = G.over ? 0 : Date.now() + (G.H.result ? NEXT_MS : G.H.react ? REACT_MS : ACT_MS);
        if (G.H.result) room.ready = new Set();
    }
    broadcast(room);
    if (G.over) return;
    if (G.H.result) {
        // 人がみんな「次へ」を押したら、または時間が来たら次の局
        const humans = room.players.map((p, s) => p && !room.cpu[s] ? s : -1).filter(s => s >= 0);
        if (humans.every(s => room.ready.has(s))) { room.cpuTimer = setTimeout(() => { M.nextHand(G); pump(room); }, 600); return; }
        room.timer = setTimeout(() => { M.nextHand(G); pump(room); }, Math.max(0, room.deadlineAt - Date.now()));
        return;
    }
    const cpus = pend.filter(s => room.cpu[s]);
    if (cpus.length) {
        room.cpuTimer = setTimeout(() => {
            room.cpuTimer = null;
            for (const s of cpus) {
                if (!M.pendingSeats(G).includes(s)) continue;
                const a = M.ai(G, s, room.level);
                if (!a || !M.act(G, s, a)) autoAct(G, s);
                if (G.H.result) break;
            }
            pump(room);
        }, G.H.react ? CPU_REACT_MS : CPU_ACT_MS);
    }
    if (pend.some(s => !room.cpu[s])) {
        room.timer = setTimeout(() => {
            room.timer = null;
            for (const s of M.pendingSeats(G)) { if (!room.cpu[s]) autoAct(G, s); if (G.H.result) break; }
            pump(room);
        }, Math.max(0, room.deadlineAt - Date.now()));
    }
}
// 時間切れ: 鳴きはスキップ、自分の番はツモ切り（立直のときも同じ）
function autoAct(G, s) {
    const H = G.H, o = H.need[s];
    if (!o) return;
    if (H.react) { M.act(G, s, { type: 'pass' }); return; }
    const t = o.discard.includes(H.drawn) ? H.drawn : o.discard[o.discard.length - 1];
    M.act(G, s, { type: 'discard', tile: t });
}
function broadcast(room) {
    const G = room.G;
    const pend = M.pendingSeats(G);
    room.players.forEach((p, seat) => {
        if (!p || room.cpu[seat]) return;
        // ほかの人がひいた牌は見せない
        const events = G.events.filter(e => e.q > room.sent[seat]).map(e => e.e === 'draw' && e.seat !== seat ? { e: 'draw', seat: e.seat, q: e.q } : e);
        room.sent[seat] = G.seq;
        const showDeadline = G.H.result ? !room.ready.has(seat) : pend.includes(seat);
        send(p, { type: 'mj_view', view: M.view(G, seat), events, cpu: room.cpu, deadline: showDeadline && room.deadlineAt ? Math.max(0, room.deadlineAt - Date.now()) : 0 });
    });
}

function act(ws, data) {
    const room = rooms.get(ws.mjRoom);
    if (!room) return send(ws, { type: 'mj_error', reason: '対局が見つかりません。' });
    const s = ws.mjSeat;
    if (!M.pendingSeats(room.G).includes(s)) return send(ws, { type: 'mj_error', reason: 'いまは決める番ではありません。' });
    const a = data && data.action;
    if (!a || typeof a !== 'object' || !M.act(room.G, s, a)) return send(ws, { type: 'mj_error', reason: 'それはできません。' });
    pump(room);
}
function next(ws) {
    const room = rooms.get(ws.mjRoom);
    if (!room || !room.G.H.result || room.G.over) return;
    room.ready.add(ws.mjSeat);
    pump(room);
}
// 抜けた・切れた: その席はCPUが代わりに打つ。人がいなくなったら部屋を消す
function leave(ws) {
    const room = ws.mjRoom ? rooms.get(ws.mjRoom) : null;
    const seat = ws.mjSeat;
    ws.mjRoom = null; ws.mjSeat = null;
    if (!room || room.players[seat] !== ws) return;
    room.players[seat] = null;
    room.cpu[seat] = true;
    room.names[seat] = room.names[seat] + '（CPU）';
    if (!room.players.some(p => p)) { clearTimeout(room.timer); clearTimeout(room.cpuTimer); rooms.delete(room.id); return; }
    room.pendKey = '';
    pump(room);
}

function handle(ws, data) {
    switch (data.type) {
        case 'mj_act': act(ws, data); return true;
        case 'mj_next': next(ws); return true;
        case 'mj_leave': leave(ws); return true;
    }
    return false;
}
// 💾 途中で通信が切れたら、そのときの卓を残す（次に同じ遊び方で部屋を作ると、つづきから始められる）
function resumeKey(st) { return st && st.n ? `mahjong:${st.n}:${st.length === 'east' ? 'east' : 'south'}` : null; }
function onClose(ws) {
    const room = ws.mjRoom ? rooms.get(ws.mjRoom) : null;
    if (room && room.settings && !room.G.over) {
        const seats = room.players.map(p => (p && p.userToken) || null), G = Object.assign({}, room.G); delete G.rng;
        Resume.save(resumeKey(room.settings), seats, { names: room.names.map(s => s.replace(/（CPU）$/, '')), info: `麻雀 ${'東南西北'[room.G.wind] || '東'}${(room.G.dealer || 0) + 1}局`, data: { G: JSON.stringify(G) } });
    }
    leave(ws);
}

module.exports = { handle, onClose, isInMjRoom, startRoom, validate, resumeKey, _rooms: rooms };
