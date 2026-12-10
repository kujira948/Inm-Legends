// =====================================================================
// 📚 勉強の採点（ブラウザ window.StudyCore とサーバー require の両方で使う）
//   1問: { q, ans: [[正解, ほかの書き方…], …], ord: 順番も合わせる, opt: 選択肢 か null }
//   数字にはさまれた / は分数の線（1/2 は「1か2」ではない。数字どうしを「どれか1つ」にするときは 1 / 2 と空白を入れる）。画面から投稿するときは、ほかの / も分数の線（U+2044）にして送る
//   書き方: 問題,答え,選択肢
//     答えの | は全部必要（順番は自由）・> は全部必要（書いた順に答える）・/ はどれか1つ（先頭を正解として見せる）
// =====================================================================
(function (root) {
    'use strict';
    const SUBJECTS = [['en', '🔤', '英語'], ['math', '➗', '数学'], ['jp', '🖋', '国語'], ['sci', '🔬', '理科'], ['soc', '🌏', '社会'], ['tech', '🔧', '技術家庭'], ['pe', '💪', '保健体育'], ['art', '🎨', '美術'], ['inamu', '🌾', '稲歴'], ['etc', '📚', 'その他']] /* 2026-12-10 技術家庭・保健体育・美術・稲歴（このサイトのこと） */;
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
        const inOpt = g => opt.some(x => g.some(y => norm(y) === norm(x))); // 2026-12-10 正しい選択肢がいくつもある（全部選ぶ）
        return (ans.length === 1 || !ord) && opt.length >= 2 && ans.length < opt.length && ans.every(inOpt) ? { q, ans, ord: false, opt } : null;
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
    //   正解すると自分の体力が HEAL 回復して、相手に HIT の攻撃。答えがいくつもある問題は、答えの数だけ（2026-12-10 クリティカルをやめた）
    //   体力は部屋を作る人が決める（HP_MIN〜HP_MAX・はじめは HP）。制限時間（SECS から選ぶ・はじめは SEC 秒）がきたら体力の低いほうが負け
    //   🏁 タイムアタック（rule 'race'）: 同じ N 問（RACE_MIN〜RACE_MAX・はじめは RACE）を先に全部正解した人の勝ち。間違えた問題は、うしろにもう一度出る
    //   READY 始まるまで・OK_MS NG_MS 次の問題までのミリ秒
    const BATTLE = { HP: 20, HP_MIN: 1, HP_MAX: 99, SEC: 60, SECS: [60, 120, 180, 300, 600], HEAL: 1, HIT: 1, RACE: 10, RACE_MIN: 3, RACE_MAX: 100, READY: 3000, OK_MS: 500, NG_MS: 1800, DECK: 130 };
    const clampN = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) && v >= lo ? Math.min(hi, v) : d; };
    const hpOf = v => clampN(v, BATTLE.HP_MIN, BATTLE.HP_MAX, BATTLE.HP), raceOf = v => clampN(v, BATTLE.RACE_MIN, BATTLE.RACE_MAX, BATTLE.RACE);
    // 問題が足りないときは、ひとまわりしてから混ぜ直して続ける。長い対戦で DECK 問を解ききったら、同じ順番で最初から
    function deck(qs, n) { if (n) { const a = qs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } const o = a.slice(0, n); while (o.length < n && qs.length) o.push(qs[o.length % qs.length]); return o; } // 🏁 N 問
        const o = []; while (qs.length && o.length < BATTLE.DECK) { const a = qs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } o.push(...a); } return o.slice(0, BATTLE.DECK); }
    // seat の人が q に正解した。hp = [席0, 席1] を変えて、起きたことを返す
    function strike(hp, seat, q, max) { const k = Math.max(1, q.ans.length), dmg = BATTLE.HIT * k, heal = Math.max(0, Math.min(BATTLE.HEAL * k, (max || BATTLE.HP) - hp[seat])); hp[seat] += heal; hp[1 - seat] = Math.max(0, hp[1 - seat] - dmg); return { dmg, heal }; }
    const winner = hp => hp[0] === hp[1] ? -1 : hp[0] > hp[1] ? 0 : 1;
    const api = { SUBJECTS, norm, make, parse, judge, ansText, altText, BATTLE, hpOf, raceOf, deck, strike, winner };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StudyCore = api;
})(typeof window !== 'undefined' ? window : this);
