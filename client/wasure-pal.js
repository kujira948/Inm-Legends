// =====================================================================
// 🪢 わすれ野 相棒（オボエ）の覚える仕組み（2026-12-10・2段め: 1〜10）
//   画面を使わない。数えて決めるだけ（本物のAIは使わない）。tests/wasure.test.js が読む
//   数は遊んだ1分ごとに 0.985 倍にうすめる。覚えるとしっぽに結び目。同時に使えるのは3つ。本道の大わすれを倒すごとに1つ増える（s.ch）
//   なつき度 s.bond: いっしょにいる20分ごとに0.5・ほめる・大わすれで上がる。下がらない
// =====================================================================
(function (root) {
    'use strict';
    const DECAY = 0.985, SLOTS = 3, JOB_SHARE = 0.4, JOB_MIN = 10;
    const NEED = { ore: 12, fight: 30, foe: 3, torch: 20, heal: 8, night: 4, toss: 3, line: 6 };
    const JOBS = { dig: '掘る', fight: '戦う', build: '建てる', walk: '探す' };
    const ORE_JP = { coal: '石炭', cuore: '銅鉱', ironore: '鉄鉱', amber: '琥珀', quartz: '石英' };
    const FOE_JP = { glove: 'かた手袋', cup: 'ころがり湯のみ', kite: 'やぶれ凧', lint: '糸くず', broom: 'ほうき', umbrella: 'ひとり傘', bell: '迷い鈴', sandal: 'わらじ', boot: '長靴', rod: '釣り竿', bottle: '空びん', keys: '鍵束', pin: '針山', clock: '止まり時計', doll: '錆び人形', well: 'つるべ', cart: 'トロッコ', umbrellaB: '待ちぼうけの傘', wheel: '糸車', ship: '船', train: '汽車', table: '食卓' };
    const NIGHT_JP = { dig: '夜も掘る。暗い所に明かりを置く', craft: '夜は作る。かまどのそばで待つ', sleep: '夜は寝る。寝床で待っている' };
    const slots = (s) => Math.min(9, SLOTS + ((s && s.ch) || 0) + ((s && s.extra) || 0));

    function create(name, color) {
        return { name: name || 'コト', color: color || 0, bond: 0, ch: 0, deco: null, knots: [], c: { job: {}, ore: {}, fight: { n: 0, d: 0 }, foe: {}, torch: { n: 0, gaps: [] }, heal: { n: 0, f: 0 }, night: {}, toss: {}, line: {} }, lead: { k: null, min: 0 }, recent: [], play: 0, forced: false };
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
        // 2段め: 夜にしていたこと・捨てる物・並べて置く形・倒れた場所
        c.night = c.night || {}; c.toss = c.toss || {}; c.line = c.line || {};
        if (ev === 'night') { c.night[d.k] = (c.night[d.k] || 0) + 1; return; }
        if (ev === 'toss') { c.toss[d.id] = (c.toss[d.id] || 0) + 1; return; }
        if (ev === 'line') { c.line[d.id] = Math.max(c.line[d.id] || 0, d.n); return; }
        if (ev === 'death') { s.died = { x: d.x, y: d.y }; return; }
    }
    // 覚える: 1回に1つ。返すのは新しく覚えた（深くなった）結び目
    function learn(s, key, data) {
        const k = has(s, key);
        if (k) { if (k.lv >= 3) return null; k.lv++; Object.assign(k, data); return k; }
        const on = s.knots.filter(x => x.on).length < slots(s);
        const n = Object.assign({ key, lv: 1, on, at: s.play }, data); s.knots.push(n); return n;
    }
    // 毎秒よぶ: 遊んだ分を進めて、覚えることがあれば返す
    function tick(s, sec) {
        const before = Math.floor(s.play / 60); s.play += sec; const now = Math.floor(s.play / 60);
        if (Math.floor(s.play / 1200) > Math.floor((s.play - sec) / 1200)) s.bond = Math.min(10, (s.bond || 0) + 0.5); // いっしょに20分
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
        // 7. 夜にすること（4晩）・8. 捨てる物（3回）・9. 並べて置く形（6こ続けて）・10. 倒れた場所（1回）
        for (const k in c.night || {}) if (c.night[k] >= NEED.night) { c.night = {}; const r = learn(s, 'night', { mode: k }); if (r) return r; }
        for (const id in c.toss || {}) if (c.toss[id] >= NEED.toss) { c.toss[id] = 0; const r = learn(s, 'toss:' + id, { id }); if (r) return r; }
        for (const id in c.line || {}) if (c.line[id] >= NEED.line) { c.line[id] = 0; const r = learn(s, 'line:' + id, { id }); if (r) return r; }
        if (s.died) { const d = s.died; s.died = null; const k = has(s, 'death'); if (k) { k.x = d.x; k.y = d.y; } else { const r = learn(s, 'death', { x: d.x, y: d.y }); if (r) return r; } }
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
        if (k.key === 'night') return NIGHT_JP[k.mode] || '夜のくせを覚えた';
        if (k.key.startsWith('toss:')) return `${k.name || k.id}はいらない。拾わない`;
        if (k.key.startsWith('line:')) return `${k.name || k.id}を一列に並べる。続きを置く`;
        if (k.key === 'death') return '前に倒れた所。近くでは気をつける';
        return k.key;
    }
    function setOn(s, key, on) { const k = has(s, key); if (!k) return false; if (on && s.knots.filter(x => x.on).length >= slots(s)) return false; k.on = !!on; return true; }
    function drop(s, key) { const i = s.knots.findIndex(x => x.key === key); if (i < 0) return false; s.knots.splice(i, 1); return true; }
    const active = (s, pre) => s.knots.filter(k => k.on && k.key.startsWith(pre));

    const api = { DECAY, SLOTS, NEED, JOB_MIN, create, decay, note, tick, check, praise, line, setOn, drop, active, slots, FOE_JP };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WasurePal = api;
})(typeof window !== 'undefined' ? window : globalThis);
