// =====================================================================
// 💬 勉強「みんなの問題」（2026-12-07）: 自分の問題を投稿し、ほかの人が質問・回答する。答えは、見る人が「答えを見る」を押すか正解するまで送らない
//   2026-12-10: 1回にいくつも投稿・1つの「まとめ」にできる・あとから自分の問題をまとめる・編集・続けて解く（ふつうの問題と同じ画面）・1人100問まで
//     投稿は t = { id, by, name, sj, title, items: [{ q, a, o, note }], time, last, seen, posts }。items が2つ以上なら「まとめ」（title が名前）
//     前の形（t.q t.a t.o t.note）は読むときに items にする
//   study { act }:
//     list  {}                                → study_list { list }（新しく動いた順・答えは入らない）
//     open  { id }                            → study_thread { th }（前に見た人・投稿した人には ans も。自分の物と権限のある人には raw: 書いたままの items）
//     post  { sj, items: [{ q, a, o, note }], title, group }  → study_thread { th, made: true }（group なら1つのまとめ。ちがえば1問ずつ。前の { sj, q, a, o, note } も使える）
//     edit  { id, sj, title, items }          → study_thread { th, edited: true }（投稿した人か権限のある人）
//     merge { ids, title }                    → 自分の投稿をまとめて1つにする → study_thread { th, made: true }
//     quiz  { sj } か { id }                  → study_quiz { deck: [{ q, a, o }], name }（続けて解く。答えも送る・自分の問題は入らない）
//     ans   { id, ins: [] }                   → 採点して残す（1問の投稿だけ）。study_thread { th, res: true/false }
//     say   { id, text }                      → 質問（投稿した人は返事）
//     show  { id }                            → 答えを見る
//     del   { id, pid? }                      → 投稿（pid なし）か書きこみを消す。自分の物か、権限のある人
//     delby { id }                            → 🛠 権限のある人: その投稿をした人の投稿を全部消す
//     leave {}                                → スレッドを閉じた（動いても送らない）
//   だめなときは study_error { text }。ほかの人の回答の中身は、答えを見た人・正解した人・投稿した人にだけ見せる
//   人は pid（token から作った番号）で覚える。token は残さない・送らない
// =====================================================================
const Store = require('./store');
const C = require('../client/study-core.js');

const MAX_TH = 600, MAX_MINE = 100, MAX_POST = 200, MAX_TRY = 10, GAP_POST = 8000, GAP_SAY = 1500, LIST_MAX = 200, QUIZ_MAX = 300;
const LEN = { q: 1000, a: 1000, o: 1000, note: 1000, title: 40, say: 1000, ins: 200 };
const SJ = new Set(C.SUBJECTS.map(s => s[0]));
const send = (ws, o) => { try { ws.send(JSON.stringify(o)); } catch (e) {} };
const line = (s, n) => (typeof s === 'string' ? s : '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, '').trim().slice(0, n);
const one = (s, n) => line(s, n * 2).replace(/\s*\n\s*/g, ' ').slice(0, n);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// 前の形 → items
function itemsOf(t) { if (!Array.isArray(t.items)) { t.items = [{ q: t.q || '', a: t.a || '', o: t.o || '', note: t.note || '' }]; delete t.a; delete t.o; delete t.note; } return t.items; }
const isGroup = t => itemsOf(t).length > 1;
const head = t => isGroup(t) ? (t.title || itemsOf(t)[0].q) : itemsOf(t)[0].q;
// 送られてきた1問をきれいにして、使えるか確かめる
function cleanItem(x) { x = x || {}; return { q: line(x.q, LEN.q), a: one(x.a, LEN.a), o: one(x.o, LEN.o), note: line(x.note, LEN.note) }; }
function checkItem(it, n) {
    const q = C.make(it.q, it.a, it.o), at = n > 1 ? `${n}問目: ` : '';
    if (!it.q) return at + '問題を入れてください';
    if (!q) return at + '答えと選択肢を確かめてください';
    if (q.ans.length > 10 || (q.opt && q.opt.length > 10)) return at + '答えと選択肢は10こまでです';
    return '';
}

module.exports = function ({ pidOf, muted, roleOf, sockets }) {
    const quest = it => C.make(it.q, it.a, it.o);
    const open = (t, me) => t.by === me || t.seen.includes(me);
    const countMine = (list, me, but) => list.reduce((n, x) => n + (x.by === me && x !== but ? itemsOf(x).length : 0), 0);
    function pub(t, me, staff) {
        const L = itemsOf(t), un = open(t, me), Q = L.map(quest), q0 = Q[0] || { ans: [], ord: false, opt: null };
        const o = { id: t.id, sj: t.sj, q: head(t), title: t.title || '', name: t.name, time: t.time, mine: t.by === me, del: staff || t.by === me, staff: !!staff, open: un, group: L.length > 1,
            n: q0.ans.length, ord: q0.ord, opt: q0.opt, ans: un ? q0.ans : null, note: un ? L[0].note : '',
            items: L.map((it, k) => ({ q: it.q, n: (Q[k] || q0).ans.length, ans: un && Q[k] ? Q[k].ans : null, ord: Q[k] ? Q[k].ord : false, note: un ? it.note : '' })),
            posts: t.posts.map(p => ({ id: p.id, k: p.k, name: p.name, time: p.time, mine: p.by === me, owner: p.by === t.by, del: staff || p.by === me, ok: p.ok, text: p.k === 'a' && !un && p.by !== me ? null : p.text })) };
        if (t.by === me || staff) o.raw = L.map(it => Object.assign({}, it)); // ✏ 編集用（書いたまま）
        return o;
    }
    const item = (t, me) => ({ id: t.id, sj: t.sj, q: head(t), group: isGroup(t), k: itemsOf(t).length, name: t.name, time: t.time, last: t.last, nq: t.posts.filter(p => p.k === 'q').length, na: t.posts.filter(p => p.k === 'a').length, mine: t.by === me, open: open(t, me), lastMine: t.posts.length ? t.posts[t.posts.length - 1].by === me : t.by === me });
    const sendTh = (ws, t, more) => send(ws, Object.assign({ type: 'study_thread', th: pub(t, pidOf(ws.userToken), !!roleOf(ws)) }, more));
    function changed(t, except) { Store.setStudy(Store.getStudy()); for (const w of sockets()) if (w !== except && w.studyView === t.id && w.readyState === 1) sendTh(w, t); }
    const gone = ids => { for (const w of sockets()) if (ids.includes(w.studyView)) { const id = w.studyView; w.studyView = null; send(w, { type: 'study_gone', id }); } };
    function keep(L) { while (L.length > MAX_TH) L.splice(L.reduce((m, x, i) => x.last < L[m].last ? i : m, 0), 1); return L; } // いっぱいなら、長く動いていない物から消える

    function handle(ws, data) {
        if (!data || data.type !== 'study') return false;
        const me = pidOf(ws.userToken), act = String(data.act || ''), err = text => { send(ws, { type: 'study_error', act, text }); return true; };
        if (!me) return err('サーバーにつながってから、もう一度試してください');
        const now = Date.now(), list = Store.getStudy(), staff = !!roleOf(ws);
        if (act === 'leave') { ws.studyView = null; return true; }
        if (act === 'list') { ws.studyView = null; send(ws, { type: 'study_list', list: list.slice().sort((a, b) => b.last - a.last).slice(0, LIST_MAX).map(t => item(t, me)) }); return true; }
        if (act === 'quiz') { // ▶ 続けて解く（答えも送る）
            const one1 = data.id && list.find(x => x.id === data.id); if (data.id && !one1) return err('この問題は消されました');
            const L = one1 ? [one1] : list.filter(t => t.by !== me && (!data.sj || data.sj === 'all' || t.sj === data.sj));
            const deck = [].concat(...L.map(t => itemsOf(t).map(it => ({ q: it.q, a: it.a, o: it.o })))).slice(0, QUIZ_MAX * 3);
            send(ws, { type: 'study_quiz', deck, name: one1 ? head(one1) : 'みんなの問題', sj: one1 ? one1.sj : data.sj || 'all', id: one1 ? one1.id : null }); return true;
        }
        if (act === 'post' || act === 'edit' || act === 'merge') {
            const no = muted(ws); if (no) return err(no);
            if (ws.studyPostAt && now - ws.studyPostAt < GAP_POST && act === 'post') return err('続けて投稿できません。少し待ってください');
            if (act === 'merge') { // 📦 自分の投稿をまとめる
                const ids = Array.isArray(data.ids) ? data.ids.map(String) : [], L = ids.map(id => list.find(x => x.id === id)).filter(Boolean);
                if (L.length < 2) return err('まとめる問題を2つ以上選んでください'); if (L.some(x => x.by !== me)) return err('自分の投稿だけまとめられます');
                const title = line(data.title, LEN.title); if (!title) return err('まとめの名前を入れてください');
                const t = L[0], rest = L.slice(1); t.items = [].concat(...L.map(itemsOf)); t.title = title; t.posts = [].concat(...L.map(x => x.posts)).sort((a, b) => a.time - b.time).slice(-MAX_POST); t.seen = [...new Set([].concat(...L.map(x => x.seen)))].filter(p => L.every(x => x.seen.includes(p))); t.last = now;
                Store.setStudy(list.filter(x => !rest.includes(x))); gone(rest.map(x => x.id)); ws.studyView = t.id; sendTh(ws, t, { made: true }); return true;
            }
            const raw = Array.isArray(data.items) ? data.items : [{ q: data.q, a: data.a, o: data.o, note: data.note }], items = raw.slice(0, MAX_MINE + 1).map(cleanItem);
            if (!items.length) return err('問題を入れてください');
            for (let k = 0; k < items.length; k++) { const e = checkItem(items[k], items.length > 1 ? k + 1 : 0); if (e) return err(e); }
            const sj = SJ.has(data.sj) ? data.sj : 'etc', title = line(data.title, LEN.title);
            if (act === 'edit') {
                const t = list.find(x => x.id === data.id); if (!t) return err('この問題は消されました'); if (!staff && t.by !== me) return err('自分の投稿だけ編集できます');
                if (countMine(list, t.by, t) + items.length > MAX_MINE) return err(`1人${MAX_MINE}問までです`);
                if (items.length > 1 && !title) return err('まとめの名前を入れてください');
                const was = JSON.stringify(itemsOf(t).map(it => [it.q, it.a, it.o]));
                t.items = items; t.sj = sj; t.title = items.length > 1 ? title : ''; t.last = now; if (JSON.stringify(items.map(it => [it.q, it.a, it.o])) !== was) t.posts.forEach(p => { if (p.k === 'a') p.old = true; }); // 答えが変わったら、前の回答は「前の問題」
                changed(t, ws); sendTh(ws, t, { edited: true }); return true;
            }
            const group = items.length > 1 && data.group !== false;
            if (group && !title) return err('まとめの名前を入れてください');
            if (countMine(list, me) + items.length > MAX_MINE) return err(`投稿できるのは1人${MAX_MINE}問までです。古い投稿を消してください`);
            ws.studyPostAt = now; const mk = (L, ti) => ({ id: uid(), by: me, name: ws.playerName || 'ゲスト', sj, title: ti, items: L, time: now, last: now, seen: [], posts: [] });
            const made = group ? [mk(items, title)] : items.map(it => mk([it], ''));
            Store.setStudy(keep(list.concat(made))); const t = made[0]; ws.studyView = t.id; sendTh(ws, t, { made: true, n: made.length }); return true;
        }
        const t = list.find(x => x.id === data.id); if (!t) return err('この問題は消されました');
        if (act === 'open') { ws.studyView = t.id; sendTh(ws, t); return true; }
        if (act === 'show') { if (!open(t, me)) { t.seen.push(me); Store.setStudy(list); } sendTh(ws, t); return true; }
        if (act === 'del') {
            if (data.pid) { const i = t.posts.findIndex(p => p.id === data.pid); if (i < 0) return true; if (!staff && t.posts[i].by !== me) return err('自分の書きこみだけ消せます'); t.posts.splice(i, 1); changed(t, ws); sendTh(ws, t); return true; }
            if (!staff && t.by !== me) return err('自分の投稿だけ消せます');
            Store.setStudy(list.filter(x => x !== t)); gone([t.id]); return true;
        }
        if (act === 'delby') { // 🛠 その人の投稿を全部消す
            if (!staff) return err('権限がありません');
            const L = list.filter(x => x.by === t.by); Store.setStudy(list.filter(x => x.by !== t.by)); gone(L.map(x => x.id)); send(ws, { type: 'study_deleted', n: L.length }); return true;
        }
        if (act !== 'ans' && act !== 'say') return true;
        const no = muted(ws); if (no) return err(no);
        if (ws.studySayAt && now - ws.studySayAt < GAP_SAY) return err('続けて送れません。少し待ってください');
        if (t.posts.length >= MAX_POST) return err('この問題にはもう書きこめません');
        const p = { id: uid(), by: me, name: ws.playerName || 'ゲスト', time: now };
        if (act === 'say') { p.k = t.by === me ? 'r' : 'q'; p.text = line(data.text, LEN.say); if (!p.text) return err('文を入れてください'); }
        else {
            if (isGroup(t)) return err('まとめの問題は「続けて解く」で答えます');
            if (t.by === me) return err('自分の問題には回答できません'); if (open(t, me)) return err('答えを見たあとは回答できません');
            if (t.posts.filter(x => x.k === 'a' && x.by === me).length >= MAX_TRY) return err(`回答は1人${MAX_TRY}回までです`);
            const q = quest(itemsOf(t)[0]), ins = (Array.isArray(data.ins) ? data.ins : []).slice(0, 10).map(x => one(x, LEN.ins)); if (!q || ins.length !== q.ans.length || ins.some(x => !x)) return err('答えを入れてください');
            p.k = 'a'; p.text = ins.join(q.ord ? ' → ' : '、'); p.ok = C.judge(q, ins); if (p.ok) t.seen.push(me);
        }
        ws.studySayAt = now; t.posts.push(p); t.last = now; changed(t, ws); sendTh(ws, t, act === 'ans' ? { res: p.ok } : {}); return true;
    }
    return { handle };
};
