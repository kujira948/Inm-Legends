// =====================================================================
// 📚 勉強の採点（ブラウザ window.StudyCore とサーバー require の両方で使う）
//   1問: { q, ans: [[正解, ほかの書き方…], …], ord: 順番も合わせる, opt: 選択肢 か null }
//   数字にはさまれた / は分数の線（1/2 は「1か2」ではない。数字どうしを「どれか1つ」にするときは 1 / 2 と空白を入れる）。画面から投稿するときは、ほかの / も分数の線（U+2044）にして送る
//   書き方: 問題,答え,選択肢
//     答えの | は全部必要（順番は自由）・> は全部必要（書いた順に答える）・/ はどれか1つ（先頭を正解として見せる）
// =====================================================================
(function (root) {
    'use strict';
    const SUBJECTS = [['en', '🔤', '英語'], ['math', '➗', '数学'], ['jp', '🖋', '国語'], ['sci', '🔬', '理科'], ['soc', '🌏', '社会'], ['etc', '📚', 'その他']];
    // くらべる前にそろえる: 全角の英数字 → 半角・空白と中点を消す・カタカナ → ひらがな
    const norm = s => String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[\u2044\u2215]/g, '/').replace(/\u2212/g, '-').replace(/[\s・「」『』]+/g, '').replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
    // カンマで分ける。"…" の中のカンマはそのまま（表計算ソフトの CSV）
    function cells(l) { const o = []; let t = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { t += '"'; i++; } else if (q || !t.trim()) q = !q; else t += c; } else if (!q && (c === ',' || c === '，')) { o.push(t.trim()); t = ''; } else t += c; } o.push(t.trim()); return o; }
    // 問題・答え・選択肢の文字から1問を作る。使えないときは null
    function make(q, a, o) {
        q = String(q || '').trim(); a = String(a || '').replace(/(\d)[/／](?=\d)/g, '$1\u2044'); const ord = a.includes('>');
        const ans = a.split(ord ? '>' : '|').map(g => g.split(/[/／]/).map(x => x.trim()).filter(Boolean)).filter(g => g.length);
        if (!q || !ans.length || ans.some(g => g.some(x => !norm(x)))) return null;
        if (!o) return { q, ans, ord, opt: null };
        const seen = new Set(), opt = String(o).split('|').map(x => x.trim()).filter(x => x && !seen.has(norm(x)) && seen.add(norm(x)));
        return ans.length === 1 && opt.length >= 2 && opt.some(x => ans[0].some(y => norm(y) === norm(x))) ? { q, ans, ord: false, opt } : null;
    }
    // 1行に1問。使えない行は bad に行番号
    function parse(text) {
        const qs = [], bad = [];
        String(text || '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).forEach((l, i) => {
            l = l.trim(); if (!l) return; const c = cells(l); if (c[0] === '問題' && c[1] === '答え') return;
            const q = make(c[0], c[1], c.slice(2).filter(Boolean).join(',')); if (q) qs.push(q); else bad.push(i + 1);
        });
        return { qs, bad };
    }
    // ins: 入力（答えの数だけ）。同じ入力は1回だけ数える
    function judge(q, ins) {
        const G = q.ans.map(g => g.map(norm)), I = ins.map(norm); if (I.length !== G.length || I.some(x => !x)) return false;
        if (q.ord) return G.every((g, i) => g.includes(I[i]));
        const used = I.map(() => false), go = k => k >= G.length || I.some((x, i) => { if (used[i] || !G[k].includes(x)) return false; used[i] = true; if (go(k + 1)) return true; used[i] = false; return false; });
        return go(0);
    }
    const ansText = q => q.ans.map(g => g[0]).join(q.ord ? ' → ' : '、');
    const altText = q => q.ans.filter(g => g.length > 1).map(g => g.slice(1).join('・')).join('、');
    // ---------------- ⚔ 対戦の決まり（サーバー server/study-battle.js と、CPU との対戦 study-battle.js で同じ） ----------------
    //   正解すると自分の体力が HEAL 回復して、相手に HIT の攻撃。CRIT の確率でクリティカル（×MUL）。答えがいくつもある問題は必ずクリティカル
    //   制限時間（SECS から選ぶ・はじめは SEC 秒）がきたら体力の低いほうが負け。READY 始まるまで・OK_MS NG_MS 次の問題までのミリ秒
    const BATTLE = { HP: 10, SEC: 60, SECS: [60, 120, 180, 300, 600], HEAL: 1, HIT: 2, CRIT: 0.2, MUL: 2, READY: 3000, OK_MS: 500, NG_MS: 1800, DECK: 130 };
    // 問題が足りないときは、ひとまわりしてから混ぜ直して続ける。長い対戦で DECK 問を解ききったら、同じ順番で最初から
    function deck(qs) { const o = []; while (qs.length && o.length < BATTLE.DECK) { const a = qs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } o.push(...a); } return o.slice(0, BATTLE.DECK); }
    // seat の人が q に正解した。hp = [席0, 席1] を変えて、起きたことを返す
    function strike(hp, seat, q) { const crit = q.ans.length > 1 || Math.random() < BATTLE.CRIT, dmg = BATTLE.HIT * (crit ? BATTLE.MUL : 1), heal = Math.min(BATTLE.HEAL, BATTLE.HP - hp[seat]); hp[seat] += heal; hp[1 - seat] = Math.max(0, hp[1 - seat] - dmg); return { dmg, heal, crit }; }
    const winner = hp => hp[0] === hp[1] ? -1 : hp[0] > hp[1] ? 0 : 1;
    const api = { SUBJECTS, norm, make, parse, judge, ansText, altText, BATTLE, deck, strike, winner };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StudyCore = api;
})(typeof window !== 'undefined' ? window : this);
