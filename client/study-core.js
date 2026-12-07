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
    const api = { SUBJECTS, norm, make, parse, judge, ansText, altText };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StudyCore = api;
})(typeof window !== 'undefined' ? window : this);
