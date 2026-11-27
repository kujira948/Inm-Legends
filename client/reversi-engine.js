// =====================================================================
// ⚫ リバーシのルール・CPU（ブラウザ window.ReversiEngine とサーバー require の両方で使う）
//   盤: 8×8 の配列（0 空き / 1 黒 / 2 白）。席0 = 黒（先手）、席1 = 白
//   打てる場所がない人はパス。2人とも打てなくなったら終わり。石の多いほうの勝ち
// =====================================================================
(function (root) {
    'use strict';
    const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    // 場所の値（角は強い・角のとなりは弱い）
    const W = [
        120, -20, 20, 5, 5, 20, -20, 120,
        -20, -40, -5, -5, -5, -5, -40, -20,
        20, -5, 15, 3, 3, 15, -5, 20,
        5, -5, 3, 3, 3, 3, -5, 5,
        5, -5, 3, 3, 3, 3, -5, 5,
        20, -5, 15, 3, 3, 15, -5, 20,
        -20, -40, -5, -5, -5, -5, -40, -20,
        120, -20, 20, 5, 5, 20, -20, 120];

    function create() {
        const b = new Array(64).fill(0);
        b[27] = 2; b[28] = 1; b[35] = 1; b[36] = 2;
        return { board: b, turn: 0, winner: null, last: -1, passed: false, moves: 0 };
    }
    const color = seat => seat + 1;
    function flipsAt(b, idx, c) {
        if (b[idx]) return [];
        const x0 = idx % 8, y0 = idx >> 3, o = 3 - c, out = [];
        for (const [dx, dy] of DIRS) {
            let x = x0 + dx, y = y0 + dy;
            const line = [];
            while (x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === o) { line.push(y * 8 + x); x += dx; y += dy; }
            if (line.length && x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === c) out.push(...line);
        }
        return out;
    }
    function legalFor(b, c) { const out = []; for (let i = 0; i < 64; i++) if (!b[i] && flipsAt(b, i, c).length) out.push(i); return out; }
    function legal(s) { return s.winner !== null ? [] : legalFor(s.board, color(s.turn)); }
    function count(b) { let k = 0, w = 0; for (const v of b) { if (v === 1) k++; else if (v === 2) w++; } return [k, w]; }
    // 打つ（できなければ null）。次の人が打てなければパス、2人とも打てなければ終わり
    function play(s, idx) {
        const c = color(s.turn);
        const fl = flipsAt(s.board, idx, c);
        if (!fl.length) return null;
        const b = s.board.slice();
        b[idx] = c; fl.forEach(i => { b[i] = c; });
        const t = { board: b, turn: 1 - s.turn, winner: null, last: idx, flipped: fl, passed: false, moves: s.moves + 1 };
        if (!legalFor(b, color(t.turn)).length) {
            if (legalFor(b, color(s.turn)).length) { t.turn = s.turn; t.passed = true; }
            else finish(t);
        }
        return t;
    }
    function finish(t) {
        const [k, w] = count(t.board);
        t.winner = k > w ? 0 : w > k ? 1 : -1;
        return t;
    }
    function resign(s, seat) { const t = { ...s, board: s.board.slice(), winner: 1 - seat, resigned: seat }; return t; }

    // ---------------- CPU ----------------
    function evaluate(b, c) {
        const o = 3 - c;
        let pos = 0, mine = 0, theirs = 0;
        for (let i = 0; i < 64; i++) { if (b[i] === c) { pos += W[i]; mine++; } else if (b[i] === o) { pos -= W[i]; theirs++; } }
        const mob = legalFor(b, c).length - legalFor(b, o).length;
        const empties = 64 - mine - theirs;
        if (empties < 12) return (mine - theirs) * 10 + pos * 0.3;
        return pos + mob * 8;
    }
    function search(b, c, depth, alpha, beta, budget, passed) {
        if (budget.n-- <= 0) return evaluate(b, c);
        const moves = legalFor(b, c);
        if (!moves.length) {
            if (passed || !legalFor(b, 3 - c).length) { const [k, w] = count(b); const d = c === 1 ? k - w : w - k; return d * 1000; }
            return -search(b, 3 - c, depth, -beta, -alpha, budget, true);
        }
        if (depth === 0) return evaluate(b, c);
        moves.sort((p, q) => W[q] - W[p]);
        for (const m of moves) {
            const nb = b.slice(); nb[m] = c; flipsAt(b, m, c).forEach(i => { nb[i] = c; });
            const v = -search(nb, 3 - c, depth - 1, -beta, -alpha, budget, false);
            if (v > alpha) alpha = v;
            if (alpha >= beta) break;
        }
        return alpha;
    }
    // level: 1 よわい / 2 ふつう / 3 つよい
    function ai(s, level, rnd) {
        rnd = rnd || Math.random;
        const c = color(s.turn), moves = legal(s);
        if (!moves.length) return null;
        const L5 = Math.max(1, Math.min(5, level || 3));
        if (L5 === 1) return rnd() < 0.6 ? moves[Math.floor(rnd() * moves.length)] : moves.slice().sort((a, b) => flipsAt(s.board, b, c).length - flipsAt(s.board, a, c).length)[0];
        level = [0, 1, 1, 2, 3, 3][L5];
        if (level === 1) {
            // ひっくり返す数が多いところ（ときどきでたらめ）
            if (rnd() < 0.3) return moves[Math.floor(rnd() * moves.length)];
            return moves.slice().sort((a, b) => flipsAt(s.board, b, c).length - flipsAt(s.board, a, c).length || rnd() - 0.5)[0];
        }
        const empties = s.board.filter(v => !v).length;
        const depth = L5 === 3 ? 2 : L5 === 4 ? (empties <= 10 ? 10 : 4) : (empties <= 14 ? 14 : 6);
        const budget = { n: L5 === 3 ? 4000 : L5 === 4 ? 40000 : 120000 };
        // ゆらぎ（同じ手ばかりにならない）は正しい値に足す。打ち切った手の値は「これ以下」なので、ゆらぎで逆転しないように窓をずらす
        const amp = level === 2 ? 6 : 0.5;
        let best = moves[0], bestV = -Infinity, bestRaw = -Infinity;
        for (const m of moves.slice().sort((p, q) => W[q] - W[p])) {
            const nb = s.board.slice(); nb[m] = c; flipsAt(s.board, m, c).forEach(i => { nb[i] = c; });
            const raw = -search(nb, 3 - c, depth - 1, -Infinity, -(bestRaw - amp), budget, false);
            const v = raw + rnd() * amp;
            if (v > bestV) { bestV = v; best = m; }
            if (raw > bestRaw) bestRaw = raw;
        }
        return best;
    }

    const api = { create, legal, play, resign, count, flipsAt, ai, color };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.ReversiEngine = api;
})(typeof window !== 'undefined' ? window : this);
