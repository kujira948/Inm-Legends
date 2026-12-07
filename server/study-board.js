// =====================================================================
// 💬 勉強「みんなの問題」（2026-12-07）: 自分の問題を投稿し、ほかの人が質問・回答する。答えは、見る人が「答えを見る」を押すか正解するまで送らない
//   study { act }:
//     list  {}                                → study_list { list }（新しく動いた順・答えは入らない）
//     open  { id }                            → study_thread { th }（前に見た人・投稿した人には ans も）
//     post  { sj, q, a, o, note }             → study_thread { th, made: true }（a・o の書き方は client/study-core.js）
//     ans   { id, ins: [] }                   → 採点して残す。study_thread { th, res: true/false }
//     say   { id, text }                      → 質問（投稿した人は返事）
//     show  { id }                            → 答えを見る
//     del   { id, pid? }                      → 投稿（pid なし）か書きこみを消す。自分の物か、権限のある人
//     leave {}                                → スレッドを閉じた（動いても送らない）
//   だめなときは study_error { text }。ほかの人の回答の中身は、答えを見た人・正解した人・投稿した人にだけ見せる
//   人は pid（token から作った番号）で覚える。token は残さない・送らない
// =====================================================================
const Store = require('./store');
const C = require('../client/study-core.js');

const MAX_TH = 300, MAX_MINE = 20, MAX_POST = 100, MAX_TRY = 10, GAP_POST = 8000, GAP_SAY = 1500, LIST_MAX = 100;
const SJ = new Set(C.SUBJECTS.map(s => s[0]));
const send = (ws, o) => { try { ws.send(JSON.stringify(o)); } catch (e) {} };
const line = (s, n) => (typeof s === 'string' ? s : '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, '').trim().slice(0, n);
const one = (s, n) => line(s, n * 2).replace(/\s*\n\s*/g, ' ').slice(0, n);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

module.exports = function ({ pidOf, muted, roleOf, sockets }) {
    const quest = t => C.make(t.q, t.a, t.o);
    const open = (t, me) => t.by === me || t.seen.includes(me);
    function pub(t, me, staff) {
        const q = quest(t), un = open(t, me);
        return { id: t.id, sj: t.sj, q: t.q, name: t.name, time: t.time, mine: t.by === me, del: staff || t.by === me, open: un, n: q.ans.length, ord: q.ord, opt: q.opt, ans: un ? q.ans : null, note: un ? t.note : '',
            posts: t.posts.map(p => ({ id: p.id, k: p.k, name: p.name, time: p.time, mine: p.by === me, owner: p.by === t.by, del: staff || p.by === me, ok: p.ok, text: p.k === 'a' && !un && p.by !== me ? null : p.text })) };
    }
    const item = (t, me) => ({ id: t.id, sj: t.sj, q: t.q, name: t.name, time: t.time, last: t.last, nq: t.posts.filter(p => p.k === 'q').length, na: t.posts.filter(p => p.k === 'a').length, mine: t.by === me, open: open(t, me), lastMine: t.posts.length ? t.posts[t.posts.length - 1].by === me : t.by === me });
    const sendTh = (ws, t, more) => send(ws, Object.assign({ type: 'study_thread', th: pub(t, pidOf(ws.userToken), !!roleOf(ws)) }, more));
    function changed(t, except) { Store.setStudy(Store.getStudy()); for (const w of sockets()) if (w !== except && w.studyView === t.id && w.readyState === 1) sendTh(w, t); }

    function handle(ws, data) {
        if (!data || data.type !== 'study') return false;
        const me = pidOf(ws.userToken), act = String(data.act || ''), err = text => { send(ws, { type: 'study_error', act, text }); return true; };
        if (!me) return err('サーバーにつながってから、もう一度試してください');
        const now = Date.now(), list = Store.getStudy();
        if (act === 'leave') { ws.studyView = null; return true; }
        if (act === 'list') { ws.studyView = null; send(ws, { type: 'study_list', list: list.slice().sort((a, b) => b.last - a.last).slice(0, LIST_MAX).map(t => item(t, me)) }); return true; }
        if (act === 'post') {
            const no = muted(ws); if (no) return err(no);
            if (ws.studyPostAt && now - ws.studyPostAt < GAP_POST) return err('続けて投稿できません。少し待ってください');
            const sj = SJ.has(data.sj) ? data.sj : 'etc', t = { id: uid(), by: me, name: ws.playerName || 'ゲスト', sj, q: line(data.q, 300), a: one(data.a, 400), o: one(data.o, 400), note: line(data.note, 300), time: now, last: now, seen: [], posts: [] }, q = quest(t);
            if (!q) return err(t.q ? '答えと選択肢を確かめてください' : '問題を入れてください');
            if (q.ans.length > 5 || (q.opt && q.opt.length > 6)) return err('答えは5つ、選択肢は6つまでです');
            if (list.filter(x => x.by === me).length >= MAX_MINE) return err(`投稿できるのは1人${MAX_MINE}問までです。古い投稿を消してください`);
            ws.studyPostAt = now; const L = list.concat([t]); while (L.length > MAX_TH) L.splice(L.reduce((m, x, i) => x.last < L[m].last ? i : m, 0), 1); // いっぱいなら、長く動いていない物から消える
            Store.setStudy(L); ws.studyView = t.id; sendTh(ws, t, { made: true }); return true;
        }
        const t = list.find(x => x.id === data.id); if (!t) return err('この問題は消されました');
        if (act === 'open') { ws.studyView = t.id; sendTh(ws, t); return true; }
        if (act === 'show') { if (!open(t, me)) { t.seen.push(me); Store.setStudy(list); } sendTh(ws, t); return true; }
        if (act === 'del') {
            const staff = !!roleOf(ws);
            if (data.pid) { const i = t.posts.findIndex(p => p.id === data.pid); if (i < 0) return true; if (!staff && t.posts[i].by !== me) return err('自分の書きこみだけ消せます'); t.posts.splice(i, 1); changed(t, ws); sendTh(ws, t); return true; }
            if (!staff && t.by !== me) return err('自分の投稿だけ消せます');
            Store.setStudy(list.filter(x => x !== t)); for (const w of sockets()) if (w.studyView === t.id) { w.studyView = null; send(w, { type: 'study_gone', id: t.id }); } return true;
        }
        if (act !== 'ans' && act !== 'say') return true;
        const no = muted(ws); if (no) return err(no);
        if (ws.studySayAt && now - ws.studySayAt < GAP_SAY) return err('続けて送れません。少し待ってください');
        if (t.posts.length >= MAX_POST) return err('この問題にはもう書きこめません');
        const p = { id: uid(), by: me, name: ws.playerName || 'ゲスト', time: now };
        if (act === 'say') { p.k = t.by === me ? 'r' : 'q'; p.text = line(data.text, 200); if (!p.text) return err('文を入れてください'); }
        else {
            if (t.by === me) return err('自分の問題には回答できません'); if (open(t, me)) return err('答えを見たあとは回答できません');
            if (t.posts.filter(x => x.k === 'a' && x.by === me).length >= MAX_TRY) return err(`回答は1人${MAX_TRY}回までです`);
            const q = quest(t), ins = (Array.isArray(data.ins) ? data.ins : []).slice(0, 5).map(x => one(x, 60)); if (ins.length !== q.ans.length || ins.some(x => !x)) return err('答えを入れてください');
            p.k = 'a'; p.text = ins.join(q.ord ? ' → ' : '、'); p.ok = C.judge(q, ins); if (p.ok) t.seen.push(me);
        }
        ws.studySayAt = now; t.posts.push(p); t.last = now; changed(t, ws); sendTh(ws, t, act === 'ans' ? { res: p.ok } : {}); return true;
    }
    return { handle };
};
