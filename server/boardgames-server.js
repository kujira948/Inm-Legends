// =====================================================================
// ♟ ☗ 将棋・チェスのオンライン対戦（2人・3人・4人）
//   部屋（server/lobby.js）で作った人が「開始」を押すと startRoom() が呼ばれる。
//   人間が足りない席はCPUで、サーバーが代わりに指す（席はくじ引き）。
//   手はサーバーがルール（client/boardgames-engine.js）で確かめてから、部屋の全員に配る。
// =====================================================================
const WebSocket = require('ws');
const E = require('../client/boardgames-engine.js');
const Resume = require('./resume');

const GAMES = ['chess', 'shogi'];
const GAME_JP = { chess: 'チェス', shogi: '将棋' };
const rooms = new Map();    // roomId -> { game, n, players: [ws|null], cpu: [bool], level, names, state, tc, clock, timer, cpuTimer }

const send = (ws, o) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(JSON.stringify(o)); } catch (e) {} } };

function isInBgRoom(ws) { return !!(ws.bgRoom && rooms.has(ws.bgRoom)); }

const CPU_JP = ['', 'とてもよわい', 'よわい', 'ふつう', 'つよい', 'さいきょう'];
const CPU_DELAY_MS = 500;

function tcText(tc) {
    if (!E.clockOn(tc)) return '時間制限なし';
    const m = tc.main ? (tc.main >= 60 ? tc.main / 60 + '分' : tc.main + '秒') : '持ち時間なし';
    return m + (tc.mode === 'byoyomi' ? `＋秒読み${tc.extra}秒` : tc.mode === 'increment' ? `＋加算${tc.extra}秒` : '');
}

// 部屋の設定を確かめる（lobby.js から呼ぶ）。settings: { game, n, tc, level }
function makeValidator(game) {
    return function validate(st) {
        const n = [2, 3, 4].includes(+st.n) ? +st.n : null;
        if (!n) return null;
        const level = Math.max(1, Math.min(5, Math.floor(+st.level) || 3));
        const tc = E.normalizeTc(st.tc);
        return { settings: { game, n, tc, level }, max: n, min: 2,
            desc: `${GAME_JP[game]} ${n}人・${tcText(tc)}・空いた席はCPU（${CPU_JP[level]}）` };
    };
}

// 部屋の開始: 集まった人を席に（くじ引き）、残りはCPU
function startRoom(people, settings) {
    const { game, n, tc, level } = settings;
    people.forEach(p => leave(p, '退出'));
    const snap = settings.resume && settings.resume.data && settings.resume.data.game === game ? settings.resume : null; // 💾 前回のつづき
    let players = new Array(n).fill(null);
    if (snap) players = Resume.seatPeople(people, n, snap);
    else { const order = [...Array(n).keys()].sort(() => Math.random() - 0.5); people.slice(0, n).forEach((p, i) => { players[order[i]] = p; }); }
    const cpu = players.map(p => !p);
    const roomId = 'bg' + Math.random().toString(36).slice(2, 9);
    const room = { game, n, players, cpu, level, names: players.map(p => p ? (p.playerName || 'プレイヤー') : `CPU（${CPU_JP[level]}）`),
        skins: players.map(p => (p && p.skins && p.skins[game]) || null), // 🎨 席ごとのスキン（相手の駒も、その人のスキンで描く）
        state: snap ? JSON.parse(snap.data.state) : E.create(game, n), tc, clock: null, timer: null, cpuTimer: null, resumed: !!snap };
    if (E.clockOn(tc)) { room.clock = E.clockCreate(tc, n, Date.now()); if (snap && Array.isArray(snap.data.left) && snap.data.left.length === n) { room.clock.left = snap.data.left.slice(); room.clock.seat = room.state.turn; } }
    if (snap) Resume.clear(snap.seats.concat(people.map(p => p.userToken)), settings.resumeKey);
    rooms.set(roomId, room);
    players.forEach((p, seat) => {
        if (!p) return;
        p.bgRoom = roomId; p.bgSeat = seat;
        send(p, { type: 'bg_start', roomId, game, n, seat, names: room.names, skins: room.skins, cpu, tc, clock: clockMsg(room), state: snap ? room.state : undefined });
    });
    schedule(roomId);
}

// 手をすすめて全員に配る（人もCPUも）
function applyMove(roomId, seat, legal, now) {
    const room = rooms.get(roomId);
    room.state = E.play(room.state, legal);
    if (room.clock) room.clock = E.clockAfterMove(room.tc, room.clock, room.state.turn, now);
    room.players.forEach(p => send(p, { type: 'bg_move', seat, move: legal, clock: clockMsg(room) }));
    schedule(roomId);
    cleanupIfOver(roomId);
}

// CPUの番: 少し待ってからサーバーが指す（CPUの考える時間は時計に数えない）
function runCpu(roomId) {
    const room = rooms.get(roomId);
    if (!room || room.state.winner !== null || !room.cpu[room.state.turn]) return;
    const s = room.state;
    room.cpuTimer = setTimeout(() => {
        room.cpuTimer = null;
        if (rooms.get(roomId) !== room || room.state !== s || s.winner !== null) return;
        const seat = s.turn;
        const ai = E.aiMove(s, room.level);
        const m = ai ? E.findLegal(s, ai) : null;
        const now = Date.now();
        if (room.clock) room.clock = { ...room.clock, turnStart: now };
        if (!m) {
            room.state = E.resign(s, seat, '指せる手がない');
            if (room.clock) room.clock = E.clockSwitch(room.clock, room.state.turn, now);
            room.players.forEach(p => send(p, { type: 'bg_resign', seat, reason: '指せる手がない', clock: clockMsg(room) }));
            schedule(roomId);
            cleanupIfOver(roomId);
            return;
        }
        applyMove(roomId, seat, m, now);
    }, CPU_DELAY_MS);
}

function move(ws, data) {
    const room = rooms.get(ws.bgRoom);
    if (!room) return send(ws, { type: 'bg_error', reason: '対局が見つかりません。' });
    const s = room.state;
    if (s.winner !== null) return send(ws, { type: 'bg_error', reason: '対局は終わっています。' });
    if (s.turn !== ws.bgSeat) return send(ws, { type: 'bg_error', reason: 'あなたの番ではありません。' });
    const now = Date.now();
    // 時間切れの手は受け付けない（時計はサーバーが計る）
    if (room.clock && now > E.clockDeadline(room.tc, room.clock)) { flag(ws.bgRoom); return; }
    const m = data && data.move;
    const legal = m && typeof m === 'object' ? E.findLegal(s, m) : null;
    if (!legal) return send(ws, { type: 'bg_error', reason: 'その手は指せません。' });
    applyMove(ws.bgRoom, ws.bgSeat, legal, now);
}

// 投了・退出・切断: 2人なら相手の勝ち、3・4人ならその人だけ脱落
function resign(ws, reason) {
    const room = rooms.get(ws.bgRoom);
    if (!room) return;
    const seat = ws.bgSeat;
    if (room.state.winner === null && room.state.alive[seat]) {
        room.state = E.resign(room.state, seat, reason);
        if (room.clock) room.clock = E.clockSwitch(room.clock, room.state.turn, Date.now());
        room.players.forEach(p => send(p, { type: 'bg_resign', seat, reason, clock: clockMsg(room) }));
        schedule(ws.bgRoom);
    }
    cleanupIfOver(ws.bgRoom);
}
function leave(ws, reason) {
    if (!ws.bgRoom) return;
    resign(ws, reason);
    const room = rooms.get(ws.bgRoom);
    if (room) {
        room.players = room.players.map(p => p === ws ? null : p);
        if (room.players.every(p => !p || p.bgRoom !== ws.bgRoom)) { stopTimers(room); rooms.delete(ws.bgRoom); }
    }
    ws.bgRoom = null; ws.bgSeat = null;
}
// 決着した部屋は、全員が抜けたら消す（決着後も盤を見られるように、すぐには消さない）
function cleanupIfOver(roomId) {
    const room = rooms.get(roomId);
    if (!room) return;
    if (room.state.winner !== null) stopTimers(room);
    if (room.state.winner === null) return;
    if (!room.players.some(p => p && p.readyState === WebSocket.OPEN && p.bgRoom === roomId)) rooms.delete(roomId);
}
function stopTimers(room) {
    if (room.timer) { clearTimeout(room.timer); room.timer = null; }
    if (room.cpuTimer) { clearTimeout(room.cpuTimer); room.cpuTimer = null; }
}

// ⏱ 時計: 送る形（残りの持ち時間と、今の番の席。番の始まりは受け取った時刻とする）
function clockMsg(room) { return room.clock ? { left: room.clock.left, seat: room.clock.seat } : null; }
// 今の番の人の時間切れに合わせてタイマーをかける
function schedule(roomId) {
    const room = rooms.get(roomId);
    if (!room) return;
    stopTimers(room);
    if (room.state.winner !== null) return;
    if (room.cpu && room.cpu[room.state.turn]) { runCpu(roomId); return; } // CPUは時間切れにならない
    if (!room.clock) return;
    const delay = Math.max(0, E.clockDeadline(room.tc, room.clock) - Date.now()) + 30;
    room.timer = setTimeout(() => flag(roomId), delay);
}
// 時間切れ: 2人なら負け、3・4人ならその人だけ脱落
function flag(roomId) {
    const room = rooms.get(roomId);
    if (!room || !room.clock || room.state.winner !== null) return;
    const now = Date.now();
    if (now < E.clockDeadline(room.tc, room.clock)) { schedule(roomId); return; }
    const seat = room.clock.seat;
    room.state = E.resign(room.state, seat, '時間切れ');
    room.clock = E.clockSwitch(room.clock, room.state.turn, now);
    room.clock.left[seat] = 0;
    room.players.forEach(p => send(p, { type: 'bg_resign', seat, reason: '時間切れ', clock: clockMsg(room) }));
    schedule(roomId);
    cleanupIfOver(roomId);
}

// server.js の message から呼ぶ。ボードゲームのメッセージなら true
function handle(ws, data) {
    switch (data.type) {
        case 'bg_move': move(ws, data); return true;
        case 'bg_resign': resign(ws, '投了'); return true;
        case 'bg_leave': leave(ws, '退出'); return true;
    }
    return false;
}
function onClose(ws) {
    snapshot(ws);
    leave(ws, '切断');
}
// 💾 途中で通信が切れたら、そのときの盤を残す（次に同じ遊び方で部屋を作ると、つづきから始められる）
function resumeKey(st) { return st && st.game && st.n ? `${st.game}:${st.n}` : null; }
function snapshot(ws) {
    const room = ws.bgRoom && rooms.get(ws.bgRoom);
    if (!room || room.state.winner !== null) return;
    const seats = room.players.map(p => (p && p.userToken) || null);
    const left = room.clock ? room.clock.left.slice() : null;
    if (room.clock && room.clock.turnStart) left[room.clock.seat] = Math.max(0, left[room.clock.seat] - (Date.now() - room.clock.turnStart)); // 今の番の人の使った時間も
    Resume.save(resumeKey({ game: room.game, n: room.n }), seats, { names: room.names, info: `${GAME_JP[room.game]} ${room.state.ply}手目`, data: { game: room.game, state: JSON.stringify(room.state), left } });
}

module.exports = { handle, onClose, isInBgRoom, startRoom, resumeKey, validateChess: makeValidator('chess'), validateShogi: makeValidator('shogi'), _rooms: rooms };
