// =====================================================================
// 📖 読みやすく（2026-12-05）: 「文の改行やかっこの中身が見づらい」と言われたので、サイト全体で
//   - かっこ（…）の中身は、小さめ・色ちがいの「ふだ」（<x-pr>）にして出す。かっこの字はかくす（textContent は変わらない）
//     （x-pr にするのは、icons.js の x-ic と同じで「.なにか span { … }」のような CSS がかからないようにするため）
//   - 1つの文字の中で閉じていなくても（あいだにアイコンや <b> があっても）、同じ親の中なら つなげて ふだにする
//   - 改行は 文節で（CSS の word-break: auto-phrase・styles.css）
//   あとから出た文字も MutationObserver で。<canvas> の字・入力らん・<option> は そのまま
// =====================================================================
(function () {
    'use strict';
    const SKIP = 'script,style,textarea,input,select,option,svg,canvas,x-pr,.no-pr,[contenteditable]';
    const INLINE = new Set(['X-IC', 'B', 'STRONG', 'EM', 'I', 'SMALL', 'SPAN', 'A', 'U', 'S', 'MARK', 'CODE', 'KBD', 'SUB', 'SUP', 'BR']);
    const OPEN = '（', CLOSE = '）';
    const bracket = ch => { const b = document.createElement('x-prb'); b.textContent = ch; return b; };
    // 親 el の 子どもを見て、（ … ）を x-pr でつつむ
    function wrapIn(el) {
        if (!el || el.nodeType !== 1 || el.closest(SKIP)) return;
        let kids = Array.from(el.childNodes);
        for (let i = 0; i < kids.length; i++) {
            const t = kids[i]; if (t.nodeType !== 3) continue;
            const v = t.nodeValue, o = v.indexOf(OPEN); if (o < 0) continue;
            // 閉じかっこをさがす（入れ子は数える）
            let depth = 0, endNode = null, endAt = -1;
            for (let j = i; j < kids.length && !endNode; j++) {
                const n = kids[j];
                if (n.nodeType === 3) {
                    const s = n.nodeValue;
                    for (let k = j === i ? o : 0; k < s.length; k++) { if (s[k] === OPEN) depth++; else if (s[k] === CLOSE && --depth === 0) { endNode = n; endAt = k; break; } }
                } else if (n.nodeType !== 1 || !INLINE.has(n.tagName)) break; // 段のかわる要素をこえない
            }
            if (!endNode) continue;
            // 文字を切って、かっこからかっこまでを x-pr に入れる
            const start = o > 0 ? t.splitText(o) : t;
            const after = endNode === t ? start.splitText(endAt - o + 1) : endNode.splitText(endAt + 1);
            const box = document.createElement('x-pr');
            el.insertBefore(box, start);
            let n = start;
            while (n && n !== after) { const nx = n.nextSibling; box.appendChild(n); n = nx; }
            // かっこの字だけ x-prb に（かくす）
            const first = box.firstChild; if (first.nodeType === 3) { const rest = first.nodeValue.length > 1 ? first.splitText(1) : null; box.replaceChild(bracket(OPEN), first); void rest; }
            const last = box.lastChild; if (last.nodeType === 3) { const v2 = last.nodeValue; if (v2.length > 1) { last.splitText(v2.length - 1); } box.replaceChild(bracket(CLOSE), box.lastChild); }
            kids = Array.from(el.childNodes); i = kids.indexOf(box);
        }
    }
    function scan(root) {
        if (!root) return;
        if (root.nodeType === 3) { wrapIn(root.parentElement); return; }
        if (root.nodeType !== 1 || root.closest(SKIP)) return;
        if (!root.textContent || root.textContent.indexOf(OPEN) < 0) return;
        const els = [root];
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
        let n; while ((n = w.nextNode())) els.push(n);
        els.forEach(wrapIn);
    }
    function start() {
        scan(document.body);
        new MutationObserver(list => {
            const todo = new Set();
            for (const r of list) {
                if (r.type === 'characterData') todo.add(r.target.parentElement);
                else { if (r.target.nodeType === 1) todo.add(r.target); r.addedNodes.forEach(a => { if (a.nodeType === 1) todo.add(a); }); }
            }
            todo.forEach(scan);
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    window.Readable = { scan, wrapIn };
})();
