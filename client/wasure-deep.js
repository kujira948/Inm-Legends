// =====================================================================
// 🪢 わすれ野 3段め（2026-12-11）: 湯気の柱・浮かぶ庭・沈んだ町・白い底・わすれもの12・大わすれ5〜8と寄り道3体・終わりと星の夜
//   wasure.js の Wasure に足す（wasure-foes.js・wasure-town.js のあと）
//   湯気: 蒸気の心を持っていると上へ運ばれる。持っていなくても、ゆっくり落ちて痛くない
//   名前のないもの: 3つの形。体力がなくなっても消えない。本当の名前（コト）を呼ぶと終わる。まちがえても、やり直せる
//   終わったあと: 夜の地上に霧が来ない・星が見える
// =====================================================================
(function () {
    'use strict';
    const WS = window.Wasure, D = window.WasureData, G = window.WasureGen, A = window.WasureArt, P = window.WasurePal;
    const { T, ITEMS, BOSSES, MEMS } = D, BAI = WS.BAI, C = A.C;
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = (L) => L[Math.floor(Math.random() * L.length)];
    const ws = (k, o, x) => { try { if (!window.SoundManager) return; const p = WS.st && WS.st.p; let pan = 0; if (x != null && p) { const d = x - p.x; if (Math.abs(d) > 30) return; pan = clamp(d / 20, -0.8, 0.8); } SoundManager.sfx('ws', k, Object.assign({ gap: 50, pan }, o || {})); } catch (e) {} };
    const GRAV = 50, MID = G.LAYER.WSHAFT[1] + 0.5;

    // ---------------- 大わすれ 5〜8・寄り道3体 ----------------
    Object.assign(BAI, {
        // ✉ とどかなかった手紙: 鳥（押す風）・波（すき間2つ）・手（影のあとに落ちる）・渦（まわりから寄る）
        letter: {
            tel: { bird: 0.7, wave: 0.8, hand: 0.9, swirl: 0.6 },
            pick(f) { return pick(f.half ? ['bird', 'wave', 'hand', 'swirl', 'hand'] : ['bird', 'wave', 'hand', 'swirl']); },
            start(W, f) {
                const p = W.st.p, a = W.st.boss.a, dir = Math.sign(p.x - f.x || 1); f.form = f.mv; f.vx = f.vy = 0;
                if (f.mv === 'bird') { for (let i = 0; i < 3; i++) W.shoot(f.x, f.y - 1.5, dir * (10 + i * 2), ((p.y - 1) - (f.y - 1.5)) * 0.8 + (i - 1) * 1.5, { dmg: 46, kind: 'gust', from: 'letter', life: 2, ghost: 1, r: 0.8, pull: 1, ox: p.x + dir * 200 }); ws('dodge', { gap: 0, pitch: 0.5 }, f.x); }
                if (f.mv === 'wave') { const g1 = rnd(a.x0 + 3, a.x1 - 3); let g2 = rnd(a.x0 + 3, a.x1 - 3); if (Math.abs(g2 - g1) < 8) g2 = g1 < (a.x0 + a.x1) / 2 ? g1 + 12 : g1 - 12; for (let x = a.x0 + 0.5; x <= a.x1 + 0.5; x += 1) if (Math.abs(x - g1) > 1.6 && Math.abs(x - g2) > 1.6) W.shoot(x, a.y1 + 1.2, 0, -9, { dmg: 50, kind: 'paper', from: 'letter', life: 1.8, ghost: 1, r: 0.4 }); ws('splash', { gap: 0, pitch: 1.6 }, f.x); }
                if (f.mv === 'hand') { f.handX = p.x; f.handT = 0.45; }
                if (f.mv === 'swirl') { for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; W.shoot(p.x + Math.cos(an) * 7, p.y - 1 + Math.sin(an) * 5, -Math.cos(an) * 4.4, -Math.sin(an) * 3.1, { dmg: 50, kind: 'paper', from: 'letter', life: 1.7, ghost: 1, r: 0.4 }); } }
            },
            run(W, f, dt) { if (f.mv === 'hand') { if ((f.handT -= dt) <= 0) { W.shoot(f.handX, W.st.boss.a.y0, 0, 28, { dmg: 56, kind: 'hand', from: 'letter', life: 1, ghost: 1, r: 1.1 }); f.handX = null; ws('land', { gap: 0, pitch: 0.5 }, f.x); return true; } return false; } return true; },
            idle(W, f, dt) { const p = W.st.p, a = W.st.boss.a; f.fly = true; f.form = 'swirl'; const tx = clamp(p.x + Math.sin(W.st.play * 0.7) * 5, a.x0 + 2, a.x1 - 1), ty = a.y1 - 1.2 + Math.sin(W.st.play * 1.3) * 0.6; f.vx = (tx - f.x) * 1.2; f.vy = (ty - f.y) * 2; }
        },
        // 🎹 ひき手のいないオルガン: 低い音（床の波・足場へ）・高い音（足場の高さの音・床へ）・和音（2回跳ぶ）・合唱（いすが4つ）
        organ: {
            tel: { low: 0.9, high: 0.9, chord: 0.8, choir: 1.0 },
            pick(f) { return pick(f.half ? ['low', 'high', 'chord', 'low', 'high', 'choir'] : ['low', 'high', 'chord', 'choir']); },
            start(W, f) {
                const a = W.st.boss.a;
                if (f.mv === 'low') { for (const sg of [-1, 1]) W.shoot(f.x + sg * 3, a.y1 + 0.55, sg * 11, 0, { dmg: 60, kind: 'floorwave', from: 'organ', life: 3.5, ghost: 1, r: 0.6 }); ws('organLow', { gap: 0 }, f.x); }
                if (f.mv === 'high') { for (const sg of [-1, 1]) for (let i = 0; i < 2; i++) W.shoot(sg < 0 ? a.x0 + 0.5 : a.x1 + 0.5, a.y1 - 3.9 - i * 0.9, -sg * 12, 0, { dmg: 60, kind: 'note', from: 'organ', life: 5, ghost: 1, r: 0.45 }); ws('organHigh', { gap: 0 }, f.x); }
                if (f.mv === 'chord') { f.n = 2; f.nT = 0; }
                if (f.mv === 'choir') { for (let i = 0; i < 4; i++) W.addFoe('chair', a.x0 + 4 + i * ((a.x1 - a.x0 - 8) / 3), a.y1 + 1, { hp: 60, minion: 1, life: 8 }); ws('organLow', { gap: 0, pitch: 1.5 }, f.x); }
            },
            run(W, f, dt) { if (f.mv === 'chord') { if ((f.nT -= dt) <= 0) { f.nT = 0.7; const a = W.st.boss.a; for (const sg of [-1, 1]) W.shoot(f.x + sg * 3, a.y1 + 0.55, sg * 8, 0, { dmg: 56, kind: 'floorwave', from: 'organ', life: 4.5, ghost: 1, r: 0.6 }); ws('organLow', { gap: 0, pitch: 1.25 }, f.x); if (--f.n <= 0) return true; } return false; } return true; },
            idle(W, f) { f.vx = 0; }
        },
        // 🚪 閉じたままの門: かんぬき（左右からはさむ・真ん中の溝へ）・のぞく（光・石で止まる）・たたく（床の輪3つ）・少しだけ開く（このときだけきく）
        gate: {
            tel: { bolt: 1.0, peek: 0.8, knock: 0.7, open: 1.2 },
            pick(f) { f.since = (f.since || 0) + 1; if (f.since >= 3) { f.since = 0; return 'open'; } const m = pick(['bolt', 'peek', 'knock', 'open']); if (m === 'open') f.since = 0; return m; },
            start(W, f) {
                const a = W.st.boss.a, p = W.st.p;
                if (f.mv === 'bolt') { W.shoot(a.x0 + 0.5, a.y1 - 1, 9, 0, { dmg: 82, kind: 'wall', from: 'gate', life: (MID - 1.5 - a.x0) / 9, ghost: 1, r: 2.2 }); W.shoot(f.x - 2.6, a.y1 - 1, -9, 0, { dmg: 82, kind: 'wall', from: 'gate', life: (f.x - 2.6 - MID - 1.5) / 9, ghost: 1, r: 2.2 }); ws('door', { gap: 0, pitch: 0.5 }, f.x); }
                if (f.mv === 'peek') { const sx = f.x - 1, sy = f.y - 4.6, dx = p.x - sx, dy = (p.y - 1) - sy, d = Math.hypot(dx, dy) || 1; W.shoot(sx, sy, dx / d * 26, dy / d * 26, { dmg: 72, kind: 'beam', from: 'gate', life: 3, r: 0.5 }); ws('shot', { gap: 0, pitch: 1.2 }, f.x); }
                if (f.mv === 'knock') { f.n = 3; f.nT = 0; }
                if (f.mv === 'open') { f.opening = 4; for (let i = 0; i < 3; i++) W.shoot(f.x - 3 - i * 2, a.y1 - 0.4, -4 - i, 0, { dmg: 76, kind: 'hand', from: 'gate', life: 4.5, ghost: 1, r: 0.9 }); ws('star', { gap: 0 }, f.x); W.mark('point'); }
            },
            run(W, f, dt) {
                if (f.mv === 'knock') { if ((f.nT -= dt) <= 0) { f.nT = 0.5; W.shoot(f.x - 3, W.st.boss.a.y1 + 0.55, -10, 0, { dmg: 66, kind: 'floorwave', from: 'gate', life: 6, ghost: 1, r: 0.6 }); ws('land', { gap: 0, pitch: 0.4 }, f.x); if (--f.n <= 0) return true; } return false; }
                if (f.mv === 'open') { if ((f.opening -= dt) <= 0) { f.opening = 0; return true; } return false; }
                return true;
            },
            idle(W, f) { f.vx = 0; f.dir = -1; }
        },
        // ⚪ 名前のないもの: はじめ（前の7体の技を白い線で）・なか（相棒の手帳・くせの反対から）・おわり（白い輪だけ）
        nameless: {
            tel: { rain: 0.7, needles: 0.6, aim: 0.6, coal: 0.7, dash: 0.9, glyphs: 0.7, near: 0.8, big: 1.4, rings: 0.7 },
            pick(f) {
                if (f.phase === 1) return pick(['rain', 'needles', 'aim', 'coal', 'dash']);
                if (f.phase === 2) { const L = f.habitNear ? ['glyphs', 'aim', 'big', 'glyphs'] : ['near', 'dash', 'big', 'near']; return pick(L.slice(0, Math.max(2, L.length - (f.untied || 0)))); }
                return pick(['rings', 'rings', 'big']);
            },
            start(W, f) {
                const p = W.st.p, a = W.st.boss.a, O = (o) => Object.assign({ from: 'nameless', ghost: 1, kind: 'ring', col: '#ffffff', rr: 2.5, r: 0.45 }, o);
                f.vx = f.vy = 0;
                if (f.mv === 'rain') { f.wave = 0; f.waveT = 0; }
                if (f.mv === 'needles') { f.cols = []; for (let x = a.x0 + 1; x <= a.x1; x += 2) f.cols.push(x + 0.5); if (p.x > f.x) f.cols.reverse(); f.col = 0; f.colT = 0; }
                if (f.mv === 'aim' || f.mv === 'glyphs') { f.n = f.mv === 'aim' ? 4 : 3; f.nT = 0; }
                if (f.mv === 'coal') for (let i = 0; i < 5; i++) W.shoot(f.x, f.y - 2, (p.x - f.x) * rnd(0.5, 0.9) / 1.2 + rnd(-2, 2), -13 - i, O({ dmg: 74, g: 25, life: 3 }));
                if (f.mv === 'dash') { f.y = a.y1 + 1; f.vx = Math.sign(p.x - f.x || 1) * 20; f.hit = 1; f.hitDmg = 86; }
                if (f.mv === 'near') { f.x = clamp(p.x - Math.sign(p.x - f.x || 1) * 2.5, a.x0 + 2, a.x1 - 1); f.y = a.y1 + 1; f.slam = 0.4; f.hit = 1; f.hitDmg = 84; for (const sg of [-1, 1]) W.shoot(f.x + sg, a.y1 + 0.55, sg * 10, 0, O({ dmg: 78, kind: 'floorwave', life: 3, r: 0.6 })); ws('land', { gap: 0, pitch: 0.4 }, f.x); }
                if (f.mv === 'big') { const gap = Math.floor(Math.random() * 16); for (let i = 0; i < 16; i++) { if (i === gap || i === (gap + 1) % 16) continue; const an = i / 16 * Math.PI * 2; W.shoot(f.x, f.y - f.h / 2, Math.cos(an) * 7, Math.sin(an) * 7, O({ dmg: 90, life: 4 })); } ws('boss', { gap: 0, pitch: 0.7 }, f.x); }
                if (f.mv === 'rings') { f.n = 3; f.nT = 0; }
            },
            run(W, f, dt) {
                const p = W.st.p, a = W.st.boss.a, O = (o) => Object.assign({ from: 'nameless', ghost: 1, kind: 'ring', col: '#ffffff', rr: 2.5, r: 0.45 }, o);
                if (f.mv === 'rain') { if ((f.waveT -= dt) <= 0) { f.waveT = 0.35; for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2 + f.wave * 0.2; W.shoot(f.x, f.y - f.h / 2, Math.cos(an) * 7, Math.sin(an) * 7, O({ dmg: 72, life: 2.5 })); } if (++f.wave >= 3) return true; } return false; }
                if (f.mv === 'needles') { if ((f.colT -= dt) <= 0) { f.colT = 0.16; const x = f.cols[f.col++]; if (x == null) return true; W.shoot(x, a.y0 + 0.3, 0, 13, O({ dmg: 74, kind: 'needle', life: 3 })); } return false; }
                if (f.mv === 'aim' || f.mv === 'glyphs') { if ((f.nT -= dt) <= 0) { f.nT = f.mv === 'aim' ? 0.35 : 0.55; const n = f.mv === 'aim' ? 1 : 5; for (let i = 0; i < n; i++) { const dx = p.x - f.x, dy = (p.y - 1) - (f.y - f.h / 2), an = Math.atan2(dy, dx) + (i - (n - 1) / 2) * 0.22; W.shoot(f.x, f.y - f.h / 2, Math.cos(an) * 10, Math.sin(an) * 10, O({ dmg: 76, kind: f.mv === 'aim' ? 'ring' : 'glyph', life: 3 })); } ws('shot', { gap: 0, pitch: 1.3 }, f.x); if (--f.n <= 0) return true; } return false; }
                if (f.mv === 'dash') { if (f.hitX || f.x <= a.x0 + f.w / 2 + 0.1 || f.x >= a.x1 + 1 - f.w / 2 - 0.1) { f.vx = 0; f.hit = 0; f.stun = 1.2; return true; } return false; }
                if (f.mv === 'near') { if ((f.slam -= dt) <= 0) { f.hit = 0; f.stun = 0.8; return true; } return false; }
                if (f.mv === 'rings') { if ((f.nT -= dt) <= 0) { f.nT = 0.6; for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2 + f.n * 0.3; W.shoot(f.x, f.y - f.h / 2, Math.cos(an) * 6, Math.sin(an) * 6, O({ dmg: 72, life: 4 })); } ws('star', { gap: 300, pitch: 1.5 }, f.x); if (--f.n <= 0) return true; } return false; }
                return true;
            },
            idle(W, f) { const p = W.st.p, a = W.st.boss.a; f.fly = true; const tx = clamp((a.x0 + a.x1) / 2 + Math.sin(W.st.play * 0.5) * 12, a.x0 + 3, a.x1 - 2), ty = a.y1 - (f.phase === 3 ? 1.5 : 3) + Math.sin(W.st.play) * 0.5; f.vx = (tx - f.x) * 1.5; f.vy = (ty - f.y) * 2; f.dir = Math.sign(p.x - f.x) || f.dir; }
        },
        // 🌬 まわらない風車: 風（外へ押す）・羽根（まわりに紙）・たたく（床の波）
        windmill: {
            tel: { gust: 0.8, blades: 0.7, slam: 0.9 },
            pick() { return pick(['gust', 'blades', 'slam']); },
            start(W, f) {
                const a = W.st.boss.a;
                if (f.mv === 'gust') { f.gust = 2.5; f.gT = 0; }
                if (f.mv === 'blades') { f.n = 2; f.nT = 0; }
                if (f.mv === 'slam') { for (const sg of [-1, 1]) W.shoot(f.x + sg * 2, a.y1 + 0.55, sg * 9, 0, { dmg: 40, kind: 'floorwave', from: 'windmill', life: 2.5, ghost: 1, r: 0.6 }); ws('land', { gap: 0, pitch: 0.5 }, f.x); }
            },
            run(W, f, dt) {
                const p = W.st.p;
                if (f.mv === 'gust') { p.vx += Math.sign(p.x - f.x || 1) * 26 * dt; if ((f.gT -= dt) <= 0) { f.gT = 0.45; W.shoot(f.x, f.y - 4.6, Math.sign(p.x - f.x || 1) * 11, ((p.y - 1) - (f.y - 4.6)) * 0.9, { dmg: 30, kind: 'gust', from: 'windmill', life: 2, ghost: 1, r: 0.7 }); ws('steam', { gap: 0, pitch: 0.7 }, f.x); } if ((f.gust -= dt) <= 0) return true; return false; }
                if (f.mv === 'blades') { if ((f.nT -= dt) <= 0) { f.nT = 0.6; for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2 + f.n * 0.4; W.shoot(f.x, f.y - 4.6, Math.cos(an) * 7, Math.sin(an) * 7, { dmg: 34, kind: 'paper', from: 'windmill', life: 2.5, ghost: 1, r: 0.4 }); } if (--f.n <= 0) return true; } return false; }
                return true;
            },
            idle(W, f) { f.vx = 0; }
        },
        // ⛄ とけない雪だるま: 雪玉（山なり3つ）・ころがる・つらら
        snowman: {
            tel: { balls: 0.6, roll: 0.8, icicle: 0.7 },
            pick() { return pick(['balls', 'roll', 'icicle']); },
            start(W, f) {
                const p = W.st.p;
                if (f.mv === 'balls') { for (let i = 0; i < 3; i++) W.shoot(f.x, f.y - 3, (p.x - f.x) / (0.9 + i * 0.25), -12 + i * 2, { dmg: 40, kind: 'snow', from: 'snowman', life: 3, g: 24 }); ws('swing', { gap: 0 }, f.x); }
                if (f.mv === 'roll') { f.vx = Math.sign(p.x - f.x || 1) * 12; f.hit = 1; f.hitDmg = 50; f.rollT = 2; }
                if (f.mv === 'icicle') { f.n = 6; f.nT = 0; }
            },
            run(W, f, dt) {
                const p = W.st.p, a = W.st.boss.a;
                if (f.mv === 'roll') { if (f.hitX || (f.rollT -= dt) <= 0) { f.vx = 0; f.hit = 0; f.stun = f.hitX ? 1.4 : 0.4; return true; } return false; }
                if (f.mv === 'icicle') { if ((f.nT -= dt) <= 0) { f.nT = 0.22; W.shoot(clamp(p.x + rnd(-3, 3), a.x0 + 0.5, a.x1 + 0.5), a.y0 + 0.5, 0, 14, { dmg: 44, kind: 'needle', from: 'snowman', life: 2 }); if (--f.n <= 0) return true; } return false; }
                return true;
            },
            idle(W, f) { const p = W.st.p; f.vx = Math.abs(p.x - f.x) > 4 ? Math.sign(p.x - f.x) * 1.2 : 0; }
        },
        // 📚 読まれない本棚: 本（5つに広がる）・落ちる本・押す・読む（白墨を2つ呼ぶ）
        bookshelf: {
            tel: { pages: 0.6, fall: 0.8, shove: 0.9, read: 1.0 },
            pick(f) { return pick(f.half ? ['pages', 'fall', 'shove', 'read', 'fall'] : ['pages', 'fall', 'shove', 'read']); },
            start(W, f) {
                const p = W.st.p, a = W.st.boss.a;
                if (f.mv === 'pages') { f.n = 2; f.nT = 0; }
                if (f.mv === 'fall') { f.cols = []; for (let x = a.x0 + 1; x <= a.x1; x += 2) f.cols.push(x + 0.5); if (p.x > f.x) f.cols.reverse(); f.col = 0; f.colT = 0; }
                if (f.mv === 'shove') { f.vx = Math.sign(p.x - f.x || 1) * 11; f.hit = 1; f.hitDmg = 76; }
                if (f.mv === 'read') { if (W.st.foes.filter(x => x.minion).length < 3) for (const sg of [-1, 1]) W.addFoe('chalk', f.x + sg * 4, a.y1 + 1, { hp: 80, minion: 1, life: 10 }); ws('chest', { gap: 0 }, f.x); }
            },
            run(W, f, dt) {
                const p = W.st.p, a = W.st.boss.a;
                if (f.mv === 'pages') { if ((f.nT -= dt) <= 0) { f.nT = 0.5; for (let i = 0; i < 5; i++) { const an = Math.atan2((p.y - 1) - (f.y - 4), p.x - f.x) + (i - 2) * 0.25; W.shoot(f.x, f.y - 4, Math.cos(an) * 10, Math.sin(an) * 10, { dmg: 60, kind: 'page', from: 'bookshelf', life: 3 }); } ws('swing', { gap: 0, pitch: 1.2 }, f.x); if (--f.n <= 0) return true; } return false; }
                if (f.mv === 'fall') { if ((f.colT -= dt) <= 0) { f.colT = 0.17; const x = f.cols[f.col++]; if (x == null) return true; W.shoot(x, a.y0 + 0.3, 0, 13, { dmg: 66, kind: 'page', from: 'bookshelf', life: 3 }); } return false; }
                if (f.mv === 'shove') { if (f.hitX) { f.vx = 0; f.hit = 0; f.stun = 1.5; ws('land', { gap: 0, pitch: 0.4 }, f.x); return true; } return false; }
                return true;
            },
            idle(W, f) { f.vx = 0; f.gone = Math.floor((1 - f.hp / f.max) * 10); }
        }
    });

    // ---------------- 3段めのわすれもの ----------------
    const AI3 = {
        paperbird(f, F, dt, tgt, dx, ad) { // まわりを回って羽を落とす・急に下りる。下りたあとが弱い
            f.fly = true; f.ang = (f.ang || Math.random() * 6) + dt * 1.6;
            if (f.tel > 0) { f.tel -= dt; f.vx *= 0.9; f.vy *= 0.9; if (f.tel <= 0) { const an = Math.atan2((tgt.y - 0.9) - f.y, dx); f.vx = Math.cos(an) * 13; f.vy = Math.sin(an) * 13; f.swoop = 0.8; } return false; }
            if (f.swoop > 0) { f.swoop -= dt; if (f.swoop <= 0) { f.vy = -6; f.weakT = 1; } if (f.hitX || (this.solidAt(f.x, f.y + 0.2))) { f.swoop = 0; f.vy = -5; f.weakT = 1; } return true; }
            f.weakT = Math.max(0, (f.weakT || 0) - dt); if (f.weakT > 0) f.weak = 1;
            const hx = tgt.x + Math.cos(f.ang) * 5, hy = tgt.y - 4 + Math.sin(f.ang * 2) * 1.2; f.vx += (clamp(hx - f.x, -1, 1) * F.speed - f.vx) * dt * 3; f.vy += (clamp(hy - f.y, -1, 1) * F.speed - f.vy) * dt * 3;
            if ((f.dropT = (f.dropT || 2) - dt) <= 0 && ad < 3) { f.dropT = 1.4; this.shoot(f.x, f.y, 0, 4, { dmg: Math.round(F.atk * 0.6), kind: 'feather', from: f.type, life: 3 }); }
            if (f.cd <= 0 && ad < 8) { f.tel = 0.6; f.cd = 3.2; }
            return false;
        },
        pinwheel(f, F, dt, tgt, dx, ad) { // 風で外へ押す。近くは風がなくて弱い
            f.spin = (f.spin || 0) + dt * (f.tel > 0 ? 20 : 4);
            if (ad < 2.2) f.weak = 1;
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.blow = 1.4; } return false; }
            if (f.blow > 0) { f.blow -= dt; f.vx = 0; if (ad >= 2.2 && ad < 10) { const p = this.st.p; if (tgt === p) p.vx += Math.sign(dx || 1) * 30 * dt; if ((f.gT = (f.gT || 0) - dt) <= 0) { f.gT = 0.45; this.shoot(f.x, f.y - 1.4, Math.sign(dx || 1) * 9, 0, { dmg: F.atk, kind: 'gust', from: f.type, life: 1.2, ghost: 1, r: 0.6 }); ws('steam', { gap: 200, pitch: 1.3 }, f.x); } } if (f.blow <= 0) f.cd = 2.5; return false; }
            f.vx = f.dir * F.speed * (ad > 5 ? 1 : 0); if (ad < 9 && f.cd <= 0 && f.onG) f.tel = 0.7; if (f.hitX && f.onG) f.vy = -10;
            return false;
        },
        birdcage(f, F, dt, tgt, dx, ad) { // とびついて2秒とじこめる（相棒が近いと早く開く）。とんだあとは戸が開いて弱い
            const p = this.st.p; f.open = Math.max(0, (f.open || 0) - dt); if (f.open > 0) f.weak = 1.5;
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.vx = f.dir * 9; f.vy = -10; f.leap = true; f.onG = false; } return false; }
            if (f.leap) { if (Math.abs(p.x - f.x) < (p.w + f.w) / 2 && p.y - p.h < f.y && p.y > f.y - f.h && !(p.trapT > 0) && !this.charm('cagec') && p.dodgeT <= 0) { p.trapT = Math.hypot(this.st.pal.x - p.x, this.st.pal.y - p.y) < 5 ? 1 : 2; this.toast('鳥かごにとじこめられた'); this.mark('surprise'); } if (f.onG) { f.leap = false; f.open = 1.5; f.cd = 2.6; f.vx = 0; } return true; }
            if (f.onG && (f.hopT = (f.hopT || 0) - dt) <= 0 && f.open <= 0) { f.hopT = 0.8; f.vy = -6; f.vx = f.dir * F.speed; } if (f.onG) f.vx *= 0.85;
            if (ad < 4.5 && f.cd <= 0 && f.onG && f.open <= 0) f.tel = 0.6;
            return false;
        },
        lampman(f, F, dt, tgt, dx, ad) { // 光の中で速い。光の外は弱い
            if ((f.litT = (f.litT || 0) - dt) <= 0) { f.litT = 0.5; f.lit = this.light(Math.floor(f.x), Math.floor(f.y - 1)) >= 9 ? 1 : 0; }
            if (!f.lit) f.weak = 1.3;
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) f.swing = 0.35; return false; }
            if (f.swing > 0) { f.swing -= dt; if (f.swing <= 0) f.cd = f.lit ? 0.9 : 1.6; return true; }
            f.vx = f.dir * F.speed * (f.lit ? 2.2 : 1); if (ad < 2.2 && f.cd <= 0) f.tel = f.lit ? 0.5 : 0.7; if (f.hitX && f.onG) f.vy = -11;
            return false;
        },
        chalk(f, F, dt, tgt, dx, ad) { // 線をかく。線はゆっくり進むかべ。かいている間は弱い
            f.draw = Math.max(0, (f.draw || 0) - dt);
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; f.weak = 1.5; f.draw = 0.2; if (f.tel <= 0) { this.shoot(f.x + f.dir * 0.6, f.y - 0.9, f.dir * 5, 0, { dmg: F.atk, kind: 'chalk', from: f.type, life: 2.6, ghost: 1, r: 0.5 }); f.cd = 2.6; ws('swing', { gap: 0, pitch: 1.6 }, f.x); } return false; }
            f.vx = f.dir * F.speed * (ad > 4 ? 1 : -0.5); if (ad < 11 && f.cd <= 0 && f.onG && Math.abs(tgt.y - f.y) < 3) f.tel = 0.8; if (f.hitX && f.onG) f.vy = -10;
            return false;
        },
        chair(f, F, dt, tgt, dx, ad) { // はねて寄る。近いと高くとんで落ちてくる
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.vy = -15; f.vx = clamp(dx, -6, 6); f.leap = true; f.onG = false; } return false; }
            if (f.leap) { if (f.onG) { f.leap = false; f.cd = 1.8; f.vx = 0; ws('land', { gap: 0, pitch: 0.8 }, f.x); } return f.vy > 0; }
            if (f.onG && (f.hopT = (f.hopT || 0) - dt) <= 0) { f.hopT = 0.7; f.vy = -7; f.vx = f.dir * F.speed; } if (f.onG) f.vx *= 0.8;
            if (ad < 3.5 && f.cd <= 0 && f.onG) f.tel = 0.6;
            return false;
        },
        sign(f, F, dt, tgt, dx, ad) { // 「とまれ」の間に動くと撃つ。字が変わる1秒が弱い
            const p = this.st.p; f.vx = 0; f.ph = (f.ph || 0) + dt; const L = 2.5, cyc = f.ph % (2 * (L + 1));
            f.stop = cyc < L; f.flip = (cyc >= L && cyc < L + 1) || cyc >= 2 * L + 1 ? 1 : 0; if (f.flip) { f.weak = 2; f.stop = false; }
            if (f.stop && ad < 14 && Math.abs(p.vx) > 1.5 && f.cd <= 0) { const d = Math.hypot(dx, (p.y - 1) - (f.y - 1.6)) || 1; this.shoot(f.x, f.y - 1.6, dx / d * 14, ((p.y - 1) - (f.y - 1.6)) / d * 14, { dmg: F.atk, kind: 'glyph', from: f.type, life: 1.5 }); f.cd = 0.8; ws('shot', { gap: 0, pitch: 1.4 }, f.x); }
            return false;
        },
        shapeless(f, F, dt, tgt, dx, ad) { // 近くのものをまねる: 突っこむか、針を8つ。まねの前が弱い
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; f.weak = 1.5; if (f.tel <= 0) { if (f.mode === 'dash') { f.vx = f.dir * 16; f.dash = 0.5; } else { for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; this.shoot(f.x, f.y - 0.6, Math.cos(an) * 10, Math.sin(an) * 10, { dmg: F.atk, kind: 'needle', from: f.type, life: 1 }); } f.cd = 2.2; } } return false; }
            if (f.dash > 0) { f.dash -= dt; if (f.dash <= 0 || f.hitX) { f.dash = 0; f.vx = 0; f.stun = 1; f.cd = 1.6; } return true; }
            f.vx = f.dir * F.speed * (ad > 3 ? 1 : 0); if (ad < 9 && f.cd <= 0 && f.onG) { f.mode = Math.random() < 0.5 ? 'dash' : 'burst'; f.tel = f.mode === 'dash' ? 0.6 : 0.8; } if (f.hitX && f.onG) f.vy = -11;
            return false;
        },
        linedog(f, F, dt, tgt, dx, ad) { // 3びきで囲む。1ぴきになると逃げる
            const mates = this.st.foes.filter(x => x !== f && x.type === 'linedog' && !x.die && Math.abs(x.x - f.x) < 20).length;
            if (!mates) { f.weak = 1.5; f.vx = -Math.sign(dx || 1) * F.speed; if (f.hitX && f.onG) f.vy = -11; return false; }
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.vx = f.dir * 14; f.dash = 0.4; f.vy = -4; } return false; }
            if (f.dash > 0) { f.dash -= dt; if (f.dash <= 0 || f.hitX) { f.dash = 0; f.vx = 0; f.cd = 1.8 + Math.random(); } return true; }
            const side = f.side || (f.side = Math.random() < 0.5 ? -1 : 1), want = tgt.x + side * 4; f.vx = clamp(want - f.x, -1, 1) * F.speed; if (Math.abs(want - f.x) < 1.5 && f.cd <= 0 && f.onG) { f.dir = Math.sign(dx || 1); f.tel = 0.5; } if (f.hitX && f.onG) f.vy = -11;
            return false;
        },
        blank(f, F, dt, tgt, dx, ad) { // ゆっくり寄る。当たると3秒、道具が使えない
            const p = this.st.p; f.fly = true; const dy = (tgt.y - 1) - (f.y - 0.7); f.vx = clamp(dx, -1, 1) * F.speed; f.vy = clamp(dy, -1, 1) * F.speed;
            if (Math.abs(p.x - f.x) < (p.w + f.w) / 2 && p.y - p.h < f.y && p.y > f.y - f.h && f.cd <= 0) { f.cd = 2; if (p.dodgeT <= 0) { p.blankT = 3; this.mark('question'); } return true; }
            return false;
        },
        nameshell(f, F, dt, tgt, dx, ad) { // 名前の字を飛ばす。字は打ち返せる
            if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { for (let i = 0; i < 3; i++) { const an = Math.atan2((tgt.y - 1) - (f.y - 1.2), dx) + (i - 1) * 0.3; this.shoot(f.x, f.y - 1.2, Math.cos(an) * 8, Math.sin(an) * 8, { dmg: F.atk, kind: 'glyph', from: f.type, life: 2.5 }); } f.cd = 2.6; ws('shot', { gap: 0, pitch: 0.9 }, f.x); } return false; }
            f.vx = f.dir * F.speed * (ad > 6 ? 1 : 0); if (ad < 12 && f.cd <= 0 && f.onG) f.tel = 0.8; if (f.hitX && f.onG) f.vy = -10;
            return false;
        },
        mote(f, F, dt, tgt, dx) { f.vx = Math.sign(dx || 1) * F.speed; if (f.hitX && f.onG) f.vy = -10; return true; }
    };

    const baseFoeAI = WS.foeAI, basePool = WS.foePool, baseSpawn = WS.spawn, baseHitMul = WS.hitMul, baseHitFoe = WS.hitFoe, baseMaxAir = WS.maxAir;
    Object.assign(WS, {
        foeAI(f, F, dt, tgt, dx, ad) { const ai = AI3[f.type]; if (ai) { f.weak = 0; return ai.call(this, f, F, dt, tgt, dx, ad); } return baseFoeAI.call(this, f, F, dt, tgt, dx, ad); },
        foePool(under, ph, x, y) { if (under && y >= 199) return ['shapeless', 'linedog', 'blank', 'nameshell']; if (under && y >= 158) return ['lampman', 'chalk', 'chair', 'sign']; return basePool.call(this, under, ph, x, y); },
        spawn(under, ph) {
            const st = this.st, p = st.p;
            if (p.y < 32) { // ☁ 浮かぶ庭: 島の上に出る（手紙の島はのぞく）
                const x = Math.floor(clamp(p.x + (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 8), 2, G.W - 3)), L = st.w.sites.letter && st.w.sites.letter.a;
                if (L && x >= L.x0 - 2 && x <= L.x1 + 2) return;
                let y = null; for (let yy = 4; yy < 31; yy++) if (this.solidAt(x, yy) && !this.solidAt(x, yy - 1) && !this.solidAt(x, yy - 2)) { y = yy; break; }
                if (y == null || st.foes.filter(f => Math.abs(f.x - p.x) < 30).length >= 5) return;
                const type = pick(['paperbird', 'pinwheel', 'birdcage']), nf = this.addFoe(type, x + 0.5, type === 'paperbird' ? y - 4 : y, { old: Math.random() < 0.03 });
                if (Math.abs(x - p.x) < 22) this.mark('surprise'); void nf; return;
            }
            const n0 = st.foes.length; baseSpawn.call(this, under, ph);
            const nf = st.foes.length > n0 ? st.foes[st.foes.length - 1] : null;
            if (nf && nf.type === 'linedog') for (const k of [-1.5, 1.5]) this.addFoe('linedog', nf.x + k, nf.y, { old: nf.old, side: k > 0 ? 1 : -1 });
        },
        hitMul(f, fromX) {
            if (f.boss && f.bk === 'gate') return f.opening > 0 ? 1.5 : 0.05;
            if (AI3[f.type]) return f.weak === 2 ? 2 : f.weak === 1.5 ? 1.5 : f.weak === 1.3 ? 1.3 : f.weak ? 1.5 : 1;
            return baseHitMul.call(this, f, fromX);
        },
        hitFoe(f, dmg, fromX) {
            const st = this.st;
            // 名前のないもの: 体力がなくなっても消えない。名前を待つ
            if (f.boss && f.bk === 'nameless' && !f.die && f.hp - dmg * this.hitMul(f, fromX) <= 1) { f.hp = 1; f.flash = 0.04; if (!st.naming) this.askName(); return; }
            baseHitFoe.call(this, f, dmg, fromX);
            // 綴じ糸: 相棒がいっしょに攻撃する
            const q = st.pal; if (st.p.inv.pagebind && !f.die && q.curl <= 0 && Math.hypot(q.x - f.x, q.y - f.y) < 6 && (st.pbT || 0) <= st.play) { st.pbT = st.play + 1.5; const n = Math.round(dmg * 0.4); f.hp -= n; if (q.onG) q.vy = -8; if (f.hp <= 0 && !(f.boss && f.bk === 'nameless')) { f.die = 0.001; f.vx = 0; f.hit = 0; f.mv = null; } else if (f.hp < 1) f.hp = 1; }
        },
        maxAir() { return baseMaxAir.call(this) + this.k3v('air'); },

        // ---------------- 大わすれの置き場所 ----------------
        bossPlace3(k, f, S) {
            const a = S.a, cx = (a.x0 + a.x1) / 2 + 0.5;
            if (k === 'letter') { f.fly = true; f.x = cx; f.y = a.y1 - 1.2; f.form = 'swirl'; }
            if (k === 'organ' || k === 'windmill' || k === 'bookshelf') { f.x = cx; f.y = a.y1 + 1; }
            if (k === 'gate') { f.x = a.x1 - 1.5; f.y = a.y1 + 1; f.dir = -1; }
            if (k === 'nameless') { f.fly = true; f.x = cx; f.y = a.y1 - 3; f.phase = 1; f.untied = 0; const kn = this.st.pal.s.knots.find(x => x.key === 'fight'); f.habitNear = !!(kn && kn.near); f.untieT = 20; }
        },

        // ---------------- 力（料理・防具のそろい・お守り） ----------------
        foodBuffs() { const st = this.st, p = st.p; return (p.food || []).filter(b => b.until > st.play); },
        set3() { const inv = this.st.p.inv; for (const k of ['wh', 'sv', 'bl']) if (inv[k + 'H'] && inv[k + 'B'] && inv[k + 'L']) return k; return null; },
        k3(k) {
            const p = this.st.p; let m = 1;
            for (const b of this.foodBuffs()) { if (b.k === k) m += b.v; if (b.k === 'all' && (k === 'dig' || k === 'spd' || k === 'atk')) m += b.v; }
            if (k === 'spd' && p.inv.windshoes && (p.runT || 0) > 1.2) m += 0.25;
            return m;
        },
        k3v(k) { let v = 0; for (const b of this.foodBuffs()) if (b.k === k) v += b.v; return v; },
        armor3() { const st = this.st, p = st.p; let a = 0; for (const b of this.foodBuffs()) { if (b.k === 'armor') a += b.v; if (b.k === 'all') a += 2; } if (this.charm('lampc') && p.y >= 158 && p.y < 198) a += 8; return a; },
        jumpV() { return Math.sqrt(2 * GRAV * (3.4 + (this.set3() === 'bl' ? 1 : 0) + this.k3v('jump'))); },
        fallK() { return this.set3() === 'bl' ? 0.5 : 1; },
        rem3() { const p = this.st.p; if (this.set3() === 'sv') p.hp = Math.min(p.max, p.hp + 3); },
        dodge3() { const st = this.st, p = st.p; if (!p.inv.snowball) return; st.decoy = { x: p.x, y: p.y, w: 0.8, h: 1.8, t: 2 }; for (let i = 0; i < 8; i++) st.fx.push({ x: p.x, y: p.y - 0.9, vx: Math.cos(i) * 3, vy: Math.sin(i) * 3, t: 0.4, col: '#f6f2ea', s: 2 }); },
        buff3(id) { const it = ITEMS[id], st = this.st, p = st.p; if (!it.buff) return; p.food = this.foodBuffs(); const max = p.inv.tablecloth ? 2 : 1; p.food.push({ id, k: it.buff.k, v: it.buff.v, until: st.play + it.buff.sec }); while (p.food.length > max) p.food.shift(); this.toast(`${it.name}を食べた`); },

        // ---------------- 湯気 ----------------
        steamPre(dt) {
            const st = this.st, p = st.p; if (this.tileAt(p.x, p.y - 0.9) !== T.STEAM && this.tileAt(p.x, p.y - 0.2) !== T.STEAM) return;
            p.peak = p.y;
            if (p.inv.steamheart && !this.keys.down) { p.vy = Math.max(-9, p.vy - 80 * dt); if ((st.steamS = (st.steamS || 0) - dt) <= 0) { st.steamS = 1.2; ws('steam', { gap: 0 }); } }
            else { p.vy = Math.min(p.vy, 3); if (!p.inv.steamheart && !st.steamHint) { st.steamHint = 1; this.toast('熱い湯気。蒸気の心があれば、乗れそう'); this.mark('question'); } }
        },

        // ---------------- 毎こま ----------------
        deepFrame(dt) {
            const st = this.st, p = st.p;
            p.trapT = Math.max(0, (p.trapT || 0) - dt); p.blankT = Math.max(0, (p.blankT || 0) - dt);
            if (p.trapT > 0) { p.vx *= 0.5; if (this.keys.jump || this.keys.left || this.keys.right) p.trapT -= dt * 0.5; }
            if (st.decoy && (st.decoy.t -= dt) <= 0) st.decoy = null;
            p.runT = p.onG && Math.abs(p.vx) > 5 ? (p.runT || 0) + dt : Math.abs(p.vx) < 2 ? 0 : (p.runT || 0);
            // 大わすれが呼んだものは、しばらくで消える
            for (let i = st.foes.length - 1; i >= 0; i--) { const f = st.foes[i]; if (f.life != null && !f.die && (f.life -= dt) <= 0) st.foes.splice(i, 1); }
            // 宛名の弓: 矢が相手を追う・名前の字は打ち返せる
            for (const s of st.shots) {
                if (s.home && s.mine) { let best = null, bd = 12; for (const f of st.foes) { if (f.die) continue; const d = Math.hypot(f.x - s.x, f.y - f.h / 2 - s.y); if (d < bd) { bd = d; best = f; } } if (best) { const sp = Math.hypot(s.vx, s.vy), an = Math.atan2(best.y - best.h / 2 - s.y, best.x - s.x), cur = Math.atan2(s.vy, s.vx); let da = an - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const nc = cur + clamp(da, -6 * dt, 6 * dt); s.vx = Math.cos(nc) * sp; s.vy = Math.sin(nc) * sp; } }
                if (s.kind === 'glyph' && !s.mine && p.swingT > 0.2 && Math.abs(s.x - p.x) < 2.6 && Math.abs(s.y - (p.y - 0.9)) < 1.6 && Math.sign(s.x - p.x || 1) === p.face) { s.mine = 1; s.back = 1; s.vx = p.face * 14; s.vy = 0; s.dmg = 60; s.t = 0; s.life = 1.5; ws('hit', { gap: 0, pitch: 1.5 }, s.x); }
            }
            const B = st.boss, f = B && B.f;
            if (f && B.k === 'windmill') f.spin = (f.spin || 0) + dt * (f.mv && f.tel <= 0 ? 6 : 0.2);
            if (f && B.k === 'nameless' && !f.die) {
                const ph = f.hp > 10000 ? 1 : f.hp > 5000 ? 2 : 3;
                if (ph !== f.phase) { f.phase = ph; f.mv = null; f.cd = 2; st.shots = []; this.mark('surprise'); if (ph === 2) this.toast(`${st.pal.s.name}の手帳が、宙に開いた`); if (ph === 3) { this.toast('白いものが小さくなった'); f.w = 1.6; f.h = 1.8; } ws('boss', { gap: 0, pitch: 0.6 }); }
                if (ph === 2 && (f.untieT -= dt) <= 0 && f.untied < 2) { f.untieT = 20; f.untied++; this.toast(`${st.pal.s.name}が、手帳の1行をほどいた`); this.mark('oldknot'); }
            }
            if ((st.d3T = (st.d3T || 0) - dt) <= 0) {
                st.d3T = 0.5;
                const ar = p.y < 31 ? 'garden' : p.y >= 199 ? 'white' : p.y >= 158 ? 'town' : null;
                if (ar && !st.areas[ar]) { st.areas[ar] = 1; this.toast(G.AREA_JP[ar]); this.renderGoal(); }
                st.pal.s.extra = this.charm('rollc') ? 1 : 0;
                for (const b of this.foodBuffs()) if (b.k === 'regen') p.hp = Math.min(p.max, p.hp + 0.5);
            }
            // 終わったあとの1分: 歩くだけ。そのあと結果の紙
            if (st.endWalk > 0 && (st.endWalk -= dt) <= 0) { st.endWalk = 0; this.results(); }
            this.lifeFrame(dt);
        },

        // ---------------- 終わり ----------------
        askName() {
            const st = this.st, pal = st.pal.s.name; st.naming = true;
            const L = ['コト', 'ユキ', 'ハル', 'ミオ', 'ソラ']; if (!L.includes(pal)) L[1 + Math.floor(Math.random() * 4)] = pal;
            L.sort(() => Math.random() - 0.5);
            this.dialog('名前のないもの', `白いものが、名前を待っている。\n5つの思い出を思い出して、本当の名前を呼ぶ。`, L.map(n => [n, () => { if (n === 'コト') this.named(); else { st.naming = false; this.toast('白いものが、首をふった'); this.mark('sad'); } }]), true);
        },
        named() {
            const st = this.st, b = st.boss; st.naming = false; if (!b) return;
            const f = b.f; f.hp = 0; f.die = 0.001; f.vx = f.vy = 0; f.hit = 0; f.mv = null; st.shots = [];
            ws('star', { gap: 0, important: true });
        },
        ending() {
            const st = this.st, pal = st.pal.s.name, steps = [
                ['コト', `「コト」と呼ぶと、白いものが小さくなって、${pal}と同じ形になった。`],
                ['コト', `夜の霧は、この子の息だった。名前を呼んでほしくて、長い間息をしていた。\n別れた日、半分は霧になってここに残り、半分は結び目を1つだけ持って、あなたを探しに出た。それが${pal}だった。`],
                ['結び目', `2つが1つにもどった。${pal}のしっぽの初めの結び目がほどけて、あなたの名前が読めた。\n探していたのは、${pal}だった。`],
                ['地上へ', '2人で上へ上がる。夜なのに、霧がない。']
            ];
            const next = (i) => { if (i >= steps.length) { this.afterEnd(); return; } this.dialog(steps[i][0], steps[i][1], [['うなずく', () => next(i + 1)]], true); };
            st.pal.s.morning = true; st.pal.s.bond = Math.min(10, (st.pal.s.bond || 0) + 1);
            next(0);
        },
        afterEnd() {
            const st = this.st, p = st.p; st.ended = true; st.endWalk = 60;
            p.x = st.w.spawn.x; p.y = st.w.spawn.y; p.vx = p.vy = 0; p.peak = p.y; p.hp = p.max; st.pal.x = p.x - 1.5; st.pal.y = p.y; st.foes = []; st.shots = [];
            st.t = this.dayLen() + D.TIME.DUSK + 5; st.fogm = G.fogMask(st.w); p.fogT = 0;
            const v = this.view(); this.cam.x = clamp(p.x - v.w / 2, 0, G.W - v.w); this.cam.y = clamp(p.y - 1 - v.h / 2, 0, G.H - v.h); this.lightT = 0;
            this.toast('星が見える'); ws('star', { gap: 0, important: true }); this.mark('note'); this.renderGoal(); this.save();
        },
        results() {
            const st = this.st, s = st.pal.s, ore = (s.c && s.c.ore) || {}; let best = null; for (const k in ore) if (!best || ore[k] > ore[best]) best = k;
            this.dialog('おわり', `かかった日数 ${st.day}日\n結び目 ${s.knots.length}こ\n思い出させた数 ${st.stats.rem}\nいちばん長くいっしょに掘った石 ${best && ITEMS[best] ? ITEMS[best].name : '石'}\n\n夜の地上を、${s.name}と歩ける。`, [['とじる', () => {}]]);
            this.save();
        },

        // ---------------- かく ----------------
        // layer 0: 空の上（星は時刻の色のあとに、もう一度かいて光らせる）
        drawSky3(c, v, ph, now, layer) {
            const st = this.st, cv = this.el.cv, S = this.S;
            if (st.ended && ph === 'night') {
                for (let i = 0; i < 90; i++) {
                    const wx = A.hash(i, 3) * G.W, wy = A.hash(i, 7) * 60, sx = (wx - v.x0 * 0.2) * S * 0.25 % cv.width, x = (sx + cv.width) % cv.width, y = (wy - v.y0) * S;
                    const tx = Math.floor(v.x0 + x / S), ty = Math.floor(v.y0 + y / S); if (y < 0 || y > cv.height || tx < 0 || tx >= G.W || ty >= (st.w.surf[tx] || 0) || (ty >= 0 && this.tileAt(tx, ty) !== T.AIR)) continue;
                    const tw = 0.55 + Math.sin(now * 2 + i * 1.7) * 0.35; c.fillStyle = layer ? `rgba(255,248,224,${tw.toFixed(2)})` : 'rgba(241,234,219,0.5)'; const z = i % 9 === 0 ? 3 : 2; c.fillRect(Math.round(x), Math.round(y), z, z);
                }
            }
            if (!layer) this.rainDraw(c, v, ph, now);
        },
        draw3(c, ox, oy, S, s, now, x0, y0, x1, y1) {
            const st = this.st;
            // 湯気の粒
            for (const x of G.LAYER.STEAM_X) { if (x < x0 - 1 || x > x1 + 1) continue; for (let i = 0; i < 10; i++) { const k = (now * 0.6 + i / 10) % 1, gy = st.w.surf[x], y = gy - k * (gy - G.LAYER.ISL[0].top + 4); c.fillStyle = `rgba(241,234,219,${(0.45 * (1 - k)).toFixed(2)})`; c.beginPath(); c.arc(ox + (x + 0.5 + Math.sin(now * 3 + i) * 0.3) * S, oy + y * S, (3 + k * 5) * s, 0, 7); c.fill(); } }
            // 手紙の手の影
            const B = st.boss; if (B && B.k === 'letter' && B.f.handX != null) { c.fillStyle = 'rgba(39,37,31,0.4)'; c.beginPath(); c.ellipse(ox + B.f.handX * S, oy + (B.a.y1 + 1) * S, S * 1.2, S * 0.3, 0, 0, 7); c.fill(); }
            // 雪の玉の身代わり
            if (st.decoy) { c.globalAlpha = 0.6; A.drawPlayer(c, ox + st.decoy.x * S, oy + st.decoy.y * S, s, { vx: 0, face: st.p.face, onG: true, hurtT: 0, dodgeT: 0 }, now); c.globalAlpha = 1; }
            // とじこめられている
            if (st.p.trapT > 0) { c.strokeStyle = A.C.ink[1]; c.lineWidth = s; const px = ox + st.p.x * S, py = oy + st.p.y * S; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(px + i * 4 * s, py); c.quadraticCurveTo(px + i * 3 * s, py - 32 * s, px, py - 32 * s); c.stroke(); } }
            this.lifeDraw(c, ox, oy, S, s, now, x0, y0, x1, y1);
        },

        // ---------------- 保存 ----------------
        save3() { const st = this.st; return { ended: !!st.ended, endWalk: Math.round(st.endWalk || 0), food: st.p.food || [], life: this.saveLife() }; },
        load3(x) {
            const st = this.st; st.ended = !!x.ended; st.endWalk = x.endWalk || 0; st.p.food = x.food || []; this.loadLife(x.life || {});
            // 3段めの前に倒した大わすれの思い出をわたす
            const old = { umbrella: 'redumb', wheel: 'kidcloth', train: 'oneway' }; let n = 0;
            for (const k in old) if (st.beaten[k] && !st.got[old[k]]) { st.p.inv[old[k]] = (st.p.inv[old[k]] || 0) + 1; st.got[old[k]] = 1; n++; }
            // 3段めの前の保存: 新しくできた所（湯気・浮かぶ庭・風車と雪だるまの所）は、前にいじった跡を消す
            if (!x.life && !st.migrated) {
                const w = st.w, L = G.LAYER, box = (x0, x1, y0, y1) => { for (let y = Math.max(0, y0); y <= y1; y++) for (let xx = x0; xx <= x1; xx++) { const i = G.idx(xx, y); w.t[i] = w.base[i]; w.placed.delete(i); delete st.chests[i]; } };
                box(L.STEAM_X[0] - 1, G.W - 1, 0, 36); L.STEAM_X.forEach(xx => box(xx, xx, 0, w.surf[xx]));
                for (const k of ['windmill', 'snowman']) { const a = w.sites[k].a; box(a.x0 - 1, a.x1 + 1, a.y0 - 2, a.y1 + 1); }
                for (const i in w.loot) if (!st.chests[i] && w.t[i] === T.CHEST) st.chests[i] = Object.assign({}, w.loot[i]);
                st.up3 = { mem: n }; st.fogDirty = true;
            }
        }
    });
    WS.AI3 = AI3;
})();
