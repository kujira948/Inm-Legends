// =====================================================================
// 🏠 部屋（ロビー）: だれかが部屋を作り、ほかの人は一覧から選んで入る。作った人が「開始」を押すと始まる。
//   いなむー・チェス・将棋・麻雀で共通。ゲームごとの決まり（設定の確かめ方・始め方）は register() で登録する。
//   部屋の対戦ではレートは変わらない。
//
//   ブラウザ → サーバー
//     lobby_watch  { game }            その遊びの部屋一覧を受け取る（game: null でやめる）
//     lobby_create { game, settings }  部屋を作る
//     lobby_join   { id }              部屋に入る
//     lobby_leave  {}                  部屋を出る（作った人が出ると部屋はなくなる）
//     lobby_start  {}                  作った人だけ。開始（空いている席はCPU。いなむーは2人そろうまで開始できない）
//     lobby_resume { on }              作った人だけ。💾 前回のつづきから始める・新しく始める（server/resume.js）
//   サーバー → ブラウザ
//     lobby_list  { game, rooms: [{ id, host, members, count, max, desc }] }
//     lobby_room  { room: { id, game, desc, members, max, min, isHost } | null, reason? }
//     lobby_error { reason }
// =====================================================================
const WebSocket = require('ws');
const Resume = require('./resume');

const games = new Map();   // game -> { validate(settings) => { settings, max, min, desc } | null, start(members, settings) }
const rooms = new Map();   // id -> { id, game, settings, max, min, desc, host, members: [ws], created }
const watchers = new Map(); // ws -> game
const MAX_ROOMS = 200;

const send = (ws, o) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(JSON.stringify(o)); } catch (e) {} } };
const nameOf = ws => ws.playerName || 'プレイヤー';

function register(game, def) { games.set(game, def); }

function roomInfo(room, ws) {
    return { id: room.id, game: room.game, desc: room.desc, members: room.members.map(nameOf), max: room.max, min: room.min, isHost: room.host === ws,
        resume: room.resInfo ? Object.assign({ on: !!room.resume }, room.resInfo) : null }; // 💾 前回のつづき（あるときだけ）
}
// game が '*' なら、全部の遊びの部屋
function listFor(game) {
    return [...rooms.values()].filter(r => game === '*' || r.game === game)
        .sort((a, b) => b.created - a.created)
        .map(r => ({ id: r.id, game: r.game, host: nameOf(r.host), members: r.members.map(nameOf), count: r.members.length, max: r.max, desc: r.desc + (r.resume ? '（💾 前回のつづき）' : '') }));
}
function broadcastList(game) {
    const msg = { type: 'lobby_list', game, rooms: listFor(game) };
    let all = null;
    for (const [ws, g] of watchers) {
        if (g === game) send(ws, msg);
        else if (g === '*') send(ws, all || (all = { type: 'lobby_list', game: '*', rooms: listFor('*') }));
    }
}
function sendRoom(room) { room.members.forEach(ws => send(ws, { type: 'lobby_room', room: roomInfo(room, ws) })); }

function roomOf(ws) { return ws.lobbyRoom ? rooms.get(ws.lobbyRoom) : null; }
function isInLobbyRoom(ws) { return !!roomOf(ws); }

// 部屋を出る。作った人が出たら部屋をなくす
function leave(ws, reason) {
    const room = roomOf(ws);
    ws.lobbyRoom = null;
    if (!room) return;
    if (room.host === ws) {
        rooms.delete(room.id);
        room.members.forEach(m => { if (m !== ws) { m.lobbyRoom = null; send(m, { type: 'lobby_room', room: null, reason: reason || '部屋を作った人が抜けたので、部屋がなくなりました。' }); } });
    } else {
        room.members = room.members.filter(m => m !== ws);
        sendRoom(room);
    }
    send(ws, { type: 'lobby_room', room: null });
    broadcastList(room.game);
}

function create(ws, data, beforeJoin) {
    const def = games.get(data.game);
    if (!def) return send(ws, { type: 'lobby_error', reason: 'その遊びの部屋は作れません。' });
    const v = def.validate(data.settings || {});
    if (!v) return send(ws, { type: 'lobby_error', reason: '設定がおかしいです。' });
    if (rooms.size >= MAX_ROOMS) return send(ws, { type: 'lobby_error', reason: '部屋がいっぱいです。少し待ってください。' });
    leave(ws);
    if (beforeJoin) beforeJoin(ws);
    const id = Math.random().toString(36).slice(2, 8);
    const room = { id, game: data.game, settings: v.settings, max: v.max, min: v.min, desc: v.desc, host: ws, members: [ws], created: Date.now() };
    // 💾 同じ遊び方で、前に途中で切れたものがあれば「前回のつづき」を選べる（はじめは「つづきから」）
    if (def.resumeKey) { const key = def.resumeKey(v.settings), snap = Resume.get(ws.userToken, key); if (snap) { room.resumeKey = key; room.resume = true; room.resInfo = { names: snap.names || [], info: snap.info || '', at: snap.at }; } }
    rooms.set(id, room);
    ws.lobbyRoom = id;
    sendRoom(room);
    broadcastList(room.game);
}

function join(ws, data, beforeJoin) {
    const room = rooms.get(String(data.id || ''));
    if (!room) return send(ws, { type: 'lobby_error', reason: 'その部屋はもうありません。' });
    if (room.members.includes(ws)) return sendRoom(room);
    if (room.members.length >= room.max) return send(ws, { type: 'lobby_error', reason: 'その部屋はいっぱいです。' });
    leave(ws);
    if (beforeJoin) beforeJoin(ws);
    room.members.push(ws);
    ws.lobbyRoom = room.id;
    sendRoom(room);
    broadcastList(room.game);
}

function start(ws) {
    const room = roomOf(ws);
    if (!room) return send(ws, { type: 'lobby_error', reason: '部屋に入っていません。' });
    if (room.host !== ws) return send(ws, { type: 'lobby_error', reason: '開始できるのは部屋を作った人だけです。' });
    room.members = room.members.filter(m => m.readyState === WebSocket.OPEN);
    if (room.members.length < room.min) return send(ws, { type: 'lobby_error', reason: `あと${room.min - room.members.length}人そろうと開始できます。` });
    rooms.delete(room.id);
    room.members.forEach(m => { m.lobbyRoom = null; });
    broadcastList(room.game);
    let st = room.settings;
    if (room.resume && room.resumeKey) { const snap = Resume.get(room.host.userToken, room.resumeKey); if (snap) st = Object.assign({}, st, { resume: snap, resumeKey: room.resumeKey }); }
    games.get(room.game).start(room.members.slice(), st);
}

// server.js の message から呼ぶ。部屋のメッセージなら true。beforeJoin(ws) は部屋に入る前に、ほかの待ち行列などから外す
function handle(ws, data, beforeJoin) {
    switch (data.type) {
        case 'lobby_watch':
            if (games.has(data.game) || data.game === '*') { watchers.set(ws, data.game); send(ws, { type: 'lobby_list', game: data.game, rooms: listFor(data.game) }); }
            else watchers.delete(ws);
            return true;
        case 'lobby_create': create(ws, data, beforeJoin); return true;
        case 'lobby_join': join(ws, data, beforeJoin); return true;
        case 'lobby_leave': leave(ws); return true;
        case 'lobby_start': start(ws); return true;
        case 'lobby_resume': { const room = roomOf(ws); if (room && room.host === ws && room.resInfo) { room.resume = !!data.on; sendRoom(room); broadcastList(room.game); } return true; }
    }
    return false;
}
function onClose(ws) {
    watchers.delete(ws);
    leave(ws, '部屋を作った人の通信が切れたので、部屋がなくなりました。');
}

module.exports = { register, handle, onClose, leave, isInLobbyRoom, _rooms: rooms };
