// =====================================================================
// ⚔ 勉強の対戦（2026-12-07）: 1対1・制限時間は部屋を作る人が選ぶ。部屋（server/lobby.js）から始まる。決まりは client/study-core.js の BATTLE（CPU との対戦と同じ）
//   2人に同じ問題を同じ順番で出し、それぞれ自分の速さで解く。答え合わせ・体力・時間はサーバーが持つ
//   ブラウザ → サーバー
//     sb_ans { i, ins }   i 問目（0 から）の答え。わからないときは ins: null
//     sb_again {}         終わったあと、もう一度（2人とも押すと始まる）
//     sb_leave {}
//   サーバー → ブラウザ
//     sb_start { seat, names, set, deck, ready, sec, max, rule, goal }  deck は答えなし { q, n, ord, opt }・ready ミリ秒たったら始まり・max 体力
//              rule 'hp'（体力）か 'race'（🏁 goal 問を先に全部正解）。race では間違えた問題がその人のうしろにもう一度出る（i は何回目に答えたか）
//     sb_res   { seat, i, ok, hp, dmg, heal, ans, got }  ans（正しい答え）は答えた人だけに送る・got 正解した数 [席0, 席1]
//     sb_end   { win, hp, why, got, last }   win 席 か -1（引き分け）・why 'ko' 'time' 'left' 'race'・last 答えていなかった最後の問題の答え（その人の分だけ）
//     sb_again { seat } / sb_gone（終わったあと、相手が抜けた）
// =====================================================================
const WebSocket = require('ws');
const crypto = require('crypto');
const C = require('../client/study-core.js');
const SETS = require('../client/study-data.js').map(s => ({ id: s.id, name: s.name, qs: C.parse(s.csv).qs }));
const B = C.BATTLE;

const rooms = new Map();
const send = (ws, o) => { if (ws && ws.readyState === WebSocket.OPEN) { try { ws.send(JSON.stringify(o)); } catch (e) {} } };
const roomOf = ws => ws.sbRoom ? rooms.get(ws.sbRoom) : null;
const all = (room, o) => room.players.forEach(p => send(p, o));

function validate(st) {
    const s = SETS.find(x => x.id === st.set);
    const sec = B.SECS.includes(Number(st.sec)) ? Number(st.sec) : B.SEC, rule = st.rule === 'race' ? 'race' : 'hp', hp = C.hpOf(st.hp), goal = C.raceOf(st.goal);
    return s ? { settings: { set: s.id, sec, rule, hp, goal }, max: 2, min: 2, desc: `勉強の対戦 1対1・${sec / 60}分・${rule === 'race' ? `🏁 ${goal}問` : `体力${hp}`}・${s.name}` } : null;
}
function start(people, settings) {
    people.forEach(leave);
    const id = 'sb' + crypto.randomBytes(4).toString('hex'), room = { id, players: people.slice(0, 2), names: people.slice(0, 2).map(p => p.playerName || 'プレイヤー'), set: SETS.find(x => x.id === settings.set), sec: settings.sec || B.SEC, rule: settings.rule === 'race' ? 'race' : 'hp', max: C.hpOf(settings.hp), goal: C.raceOf(settings.goal), over: true };
    room.qAt = s => { const S = room.seq[s], k = room.i[s]; return room.rule === 'race' ? room.deck[S[Math.min(k, S.length - 1)]] : room.deck[k % room.deck.length]; };
    rooms.set(id, room); room.players.forEach((p, i) => { p.sbRoom = id; p.sbSeat = i; }); begin(room);
}
function begin(room) {
    const now = Date.now();
    const race = room.rule === 'race'; room.deck = C.deck(room.set.qs, race ? room.goal : 0);
    Object.assign(room, { hp: [room.max, room.max], got: [0, 0], seq: [room.deck.map((q, k) => k), room.deck.map((q, k) => k)], i: [0, 0], next: [now + B.READY, now + B.READY], over: false, again: [false, false] });
    const deck = room.deck.map(q => ({ q: q.q, n: q.ans.length, ord: q.ord, opt: q.opt }));
    room.players.forEach((p, seat) => send(p, { type: 'sb_start', seat, names: room.names, set: room.set.id, deck, ready: B.READY, sec: room.sec, max: room.max, rule: room.rule, goal: room.goal }));
    clearTimeout(room.timer); room.timer = setTimeout(() => end(room, C.winner(race ? room.got : room.hp), 'time'), B.READY + room.sec * 1000); room.timer.unref();
}
function end(room, win, why) {
    if (room.over) return; room.over = true; clearTimeout(room.timer);
    room.players.forEach((p, s) => { const q = room.deck.length && room.qAt(s); send(p, { type: 'sb_end', win, hp: room.hp, got: room.got, why, last: q && s !== win ? { q: q.q, ans: q.ans } : null }); }); // 📖 負けた人には、答えていなかった最後の問題の答え
    if (module.exports.onEnd) module.exports.onEnd();
}
function handle(ws, data) {
    const room = roomOf(ws), seat = ws.sbSeat; if (data.type === 'sb_leave') { leave(ws); return; } if (!room) return;
    if (data.type === 'sb_again') { if (!room.over || !room.players[0] || !room.players[1]) return; room.again[seat] = true; if (room.again[0] && room.again[1]) begin(room); else all(room, { type: 'sb_again', seat }); return; }
    if (data.type !== 'sb_ans' || room.over || data.i !== room.i[seat] || Date.now() < room.next[seat]) return;
    const q = room.qAt(seat), ins = Array.isArray(data.ins) ? data.ins.slice(0, 10).map(x => String(x == null ? '' : x).slice(0, 200)) : null, ok = !!ins && C.judge(q, ins);
    const race = room.rule === 'race', S = room.seq[seat]; if (race && !ok) S.push(S[room.i[seat] % S.length]); // 🏁 間違えた問題は、うしろにもう一度
    room.i[seat]++; room.next[seat] = Date.now() + (ok ? B.OK_MS : B.NG_MS); if (ok) room.got[seat]++;
    const r = ok && !race ? C.strike(room.hp, seat, q, room.max) : { dmg: 0, heal: 0 };
    room.players.forEach((p, s) => send(p, Object.assign({ type: 'sb_res', seat, i: data.i, ok, hp: room.hp, got: room.got }, r, s === seat ? { ans: q.ans } : {})));
    if (race ? room.got[seat] >= room.goal : room.hp[1 - seat] <= 0) end(room, seat, race ? 'race' : 'ko');
}
// 抜けた・切れた: 途中なら相手の勝ち
function leave(ws) {
    const room = roomOf(ws), seat = ws.sbSeat; ws.sbRoom = null; ws.sbSeat = null; if (!room) return;
    room.players[seat] = null; if (!room.over) end(room, 1 - seat, 'left'); all(room, { type: 'sb_gone' });
    if (!room.players.some(Boolean)) rooms.delete(room.id);
}
const isInRoom = ws => { const r = roomOf(ws); return !!(r && !r.over); };
module.exports = { handle, leave, onClose: leave, isInRoom, activity: ws => isInRoom(ws) ? '勉強の対戦' : null, validate, start, _rooms: rooms, onEnd: null };
