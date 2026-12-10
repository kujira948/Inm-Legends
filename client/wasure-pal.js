// =====================================================================
// 🪢 わすれ野 相棒（オボエ）の覚える仕組み（2026-12-10・1段め: 1〜6）
//   画面を使わない。数えて決めるだけ（本物のAIは使わない）。tests/wasure.test.js が読む
//   数は遊んだ1分ごとに 0.985 倍にうすめる。覚えるとしっぽに結び目。同時に使えるのは3つ
// =====================================================================
(function (root) {
    'use strict';
    const DECAY = 0.985, SLOTS = 3, JOB_SHARE = 0.4, JOB_MIN = 10;
    const NEED = { ore: 12, fight: 30, foe: 3, torch: 20, heal: 8 };
    const JOBS = { dig: '掘る', fight: '戦う', build: '建てる', walk: '探す' };
    const ORE_JP = { coal: '石炭', cuore: '銅鉱' };
    const FOE_JP = { glove: 'かた手袋', cup: 'ころがり湯のみ', kite: 'やぶれ凧', lint: '糸くず' };

    function create(name, color) {
        return { name: name || 'コト', color: color || 0, bond: 0, knots: [], c: { job: {}, ore: {}, fight: { n: 0, d: 0 }, foe: {}, torch: { n: 0, gaps: [] }, heal: { n: 0, f: 0 } }, lead: { k: null, min: 0 }, recent: [], play: 0, forced: false };
    }
    // 1分ぶん うすめる（遊んだ時間だけ）
    function decay(s, min) {
        const k = Math.pow(DECAY, min), c = s.c;
        for (const j in c.job) c.job[j] *= k;
        for (const o in c.ore) c.ore[o] *= k;
        c.fight.n *= k; c.fight.d *= k;
        for (const f in c.foe) c.foe[f] *= k;
        c.torch.n *= k; c.heal.n *= k; c.heal.f *= k;
    }
    const has = (s, key) => s.knots.find(x => x.key === key);
    const remember = (s, kind, key, at) => { s.recent.push({ kind, key, at }); if (s.recent.length > 20) s.recent.shift(); };

    // できごとを数える。at: 遊んだ秒（ほめる・しかるで 8秒前まで見る）
    function note(s, ev, d, at) {
        const c = s.c;
        if (ev === 'job') { c.job[d.k] = (c.job[d.k] || 0) + d.sec; return; }
        if (ev === 'ore') { c.ore[d.ore] = (c.ore[d.ore] || 0) + 1; remember(s, 'ore', d.ore, at); return; }
        if (ev === 'fight') { c.fight.n++; c.fight.d += d.dist; remember(s, 'fight', 'fight', at); return; }
        if (ev === 'foe') { c.foe[d.type] = (c.foe[d.type] || 0) + 1; return; }
        if (ev === 'torch') { c.torch.n++; if (d.gap > 0 && d.gap <= 30) { c.torch.gaps.push(d.gap); if (c.torch.gaps.length > 20) c.torch.gaps.shift(); } remember(s, 'torch', 'torch', at); return; }
        if (ev === 'heal') { c.heal.n++; c.heal.f += d.f; remember(s, 'heal', 'heal', at); return; }
    }
    // 覚える: 1回に1つ。返すのは新しく覚えた（深くなった）結び目
    function learn(s, key, data) {
        const k = has(s, key);
        if (k) { if (k.lv >= 3) return null; k.lv++; Object.assign(k, data); return k; }
        const on = s.knots.filter(x => x.on).length < SLOTS;
        const n = Object.assign({ key, lv: 1, on, at: s.play }, data); s.knots.push(n); return n;
    }
    // 毎秒よぶ: 遊んだ分を進めて、覚えることがあれば返す
    function tick(s, sec) {
        const before = Math.floor(s.play / 60); s.play += sec; const now = Math.floor(s.play / 60);
        if (now > before) {
            decay(s, now - before);
            // 1. いちばん多い仕事が 40% をこえて 10分
            const c = s.c, tot = Object.values(c.job).reduce((a, b) => a + b, 0);
            let top = null; for (const j in c.job) if (!top || c.job[j] > c.job[top]) top = j;
            if (top && tot >= 30 && c.job[top] / tot > JOB_SHARE) { if (s.lead.k === top) s.lead.min += now - before; else s.lead = { k: top, min: now - before }; } else s.lead = { k: null, min: 0 };
            if (s.lead.k && s.lead.min >= JOB_MIN) { const k = s.lead.k; s.lead = { k: null, min: 0 }; const r = learn(s, 'job:' + k, { job: k }); if (r) return r; }
        }
        return check(s);
    }
    function check(s) {
        const c = s.c;
        for (const o in c.ore) if (c.ore[o] >= NEED.ore) { c.ore[o] = 0; const r = learn(s, 'ore:' + o, { ore: o }); if (r) return r; }
        if (c.fight.n >= NEED.fight) { const avg = c.fight.d / c.fight.n; c.fight = { n: 0, d: 0 }; const r = learn(s, 'fight', { near: avg < 2.5 }); if (r) return r; }
        for (const f in c.foe) if (c.foe[f] >= NEED.foe) { c.foe[f] = 0; const r = learn(s, 'foe:' + f, { foe: f }); if (r) return r; }
        if (c.torch.n >= NEED.torch) { const g = c.torch.gaps.slice().sort((a, b) => a - b), gap = g.length ? g[g.length >> 1] : 8; c.torch.n = 0; const r = learn(s, 'torch', { gap }); if (r) return r; }
        if (c.heal.n >= NEED.heal) { const f = Math.min(0.7, c.heal.f / c.heal.n + 0.05); c.heal = { n: 0, f: 0 }; const r = learn(s, 'heal', { at: f }); if (r) return r; }
        // 始めて10分で、1つめを必ず覚える（明かりか石のうち、数が多い方）
        if (!s.knots.length && s.play >= 600 && !s.forced) {
            s.forced = true; let best = 'coal', n = -1; for (const o in c.ore) if (c.ore[o] > n) { n = c.ore[o]; best = o; }
            return c.torch.n > n ? learn(s, 'torch', { gap: 8 }) : learn(s, 'ore:' + best, { ore: best });
        }
        return null;
    }
    // ほめる（+15%）・しかる（-25%）: 8秒前までにしたこと
    function praise(s, at, good) {
        const r = [...s.recent].reverse().find(x => at - x.at <= 8); if (!r) return null;
        const m = good ? 1.15 : 0.75, c = s.c;
        if (r.kind === 'ore') c.ore[r.key] = (c.ore[r.key] || 0) * m + (good ? 1 : 0);
        else if (r.kind === 'fight') { c.fight.n = c.fight.n * m + (good ? 1 : 0); c.fight.d *= m; }
        else if (r.kind === 'torch') c.torch.n = c.torch.n * m + (good ? 1 : 0);
        else if (r.kind === 'heal') { c.heal.n *= m; c.heal.f *= m; }
        if (good) s.bond = Math.min(10, s.bond + 0.05);
        return r.kind;
    }
    // 手帳の1行（ふつうの文）
    function line(k) {
        if (k.key.startsWith('job:')) return `${JOBS[k.job] || k.job}のが好き。${['', '自分からも', 'よく', 'いつも'][k.lv]}手伝う`;
        if (k.key.startsWith('ore:')) return `${ORE_JP[k.ore] || k.ore}をよく掘る。${[0, 8, 12, 16][k.lv]}歩の中で見つけたら教える`;
        if (k.key === 'fight') return k.near ? '近くで戦う。うしろから手伝う' : '離れて戦う。前に出て引きつける';
        if (k.key.startsWith('foe:')) return `${FOE_JP[k.foe] || k.foe}がきらい。3回やられた。先に引きつける`;
        if (k.key === 'torch') return `明かりは${k.gap}歩ごと。同じように置く`;
        if (k.key === 'heal') return `体力が${Math.round(k.at * 100)}%くらいで食べる。少し前にわたす`;
        return k.key;
    }
    function setOn(s, key, on) { const k = has(s, key); if (!k) return false; if (on && s.knots.filter(x => x.on).length >= SLOTS) return false; k.on = !!on; return true; }
    function drop(s, key) { const i = s.knots.findIndex(x => x.key === key); if (i < 0) return false; s.knots.splice(i, 1); return true; }
    const active = (s, pre) => s.knots.filter(k => k.on && k.key.startsWith(pre));

    const api = { DECAY, SLOTS, NEED, JOB_MIN, create, decay, note, tick, check, praise, line, setOn, drop, active };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WasurePal = api;
})(typeof window !== 'undefined' ? window : globalThis);
