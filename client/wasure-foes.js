// =====================================================================
// 🪢 わすれ野 2段め（2026-12-10・3段めで呼ぶ品の形を足した）: わすれもの13種・飛んでくる物・大わすれ（4体と食べ残しの食卓）
//   wasure.js の Wasure に足す。どの攻撃にも0.5秒より長い合図（f.tel）がある
//   大わすれ: 呼び出す品を台に置くと現れる。戦っている間は出口が閉じ、夜は進まない。倒れると品はもどる
// =====================================================================
(function () {
    'use strict';
    const WS = window.Wasure, D = window.WasureData, G = window.WasureGen;
    const { T, TILES, ITEMS, FOES, BOSSES } = D;
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = (L) => L[Math.floor(Math.random() * L.length)];
    const ws = (k, o, x) => { try { if (!window.SoundManager) return; const p = WS.st && WS.st.p; let pan = 0; if (x != null && p) { const d = x - p.x; if (Math.abs(d) > 30) return; pan = clamp(d / 20, -0.8, 0.8); } SoundManager.sfx('ws', k, Object.assign({ gap: 50, pan }, o || {})); } catch (e) {} };

    // ---------------- 大わすれの動き（技の名前・合図の秒・始め・続き） ----------------
    // run(f, dt) が true を返したら技が終わる。f.hit が立っている間だけ、さわると痛い（f.hitDmg）
    const BAI = {
        // ☂ 待ちぼうけの傘: 突き・しずく・雨やどり・風。半分で屋根が落ちて、上からもしずく
        umbrella: {
            tel: { thrust: 0.8, drops: 0.6, shelter: 0.5, wind: 0.6 },
            pick(f, d) { return d < 6 ? pick(['thrust', 'shelter', 'wind']) : pick(['thrust', 'drops', 'wind', 'drops']); },
            start(W, f) {
                const p = W.st.p;
                if (f.mv === 'thrust') { f.vx = f.dir * 16; f.go = 0; f.hit = 1; f.hitDmg = 24; ws('dodge', { pitch: 0.6 }, f.x); }
                if (f.mv === 'drops') { f.wave = 0; f.waveT = 0; }
                if (f.mv === 'shelter') { f.open = 3; f.hit = 1; f.hitDmg = 20; }
                if (f.mv === 'wind') { f.vy = -24; f.air = 1; f.hover = 1.2; f.tx = p.x; ws('jump', { pitch: 0.5 }, f.x); }
            },
            run(W, f, dt) {
                const p = W.st.p;
                if (f.mv === 'thrust') { f.go += Math.abs(f.vx) * dt; if (f.hitX || f.go > 12) { f.hit = 0; f.vx = 0; f.stun = 2; return true; } return false; }
                if (f.mv === 'drops') { if ((f.waveT -= dt) <= 0) { f.waveT = 0.35; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + f.wave * 0.2; W.shoot(f.x, f.y - f.h * 0.7, Math.cos(a) * 7, Math.sin(a) * 7, { dmg: 18, kind: 'drop', from: 'umbrella', life: 2.5 }); } ws('splash', { gap: 0, pitch: 1.4 }, f.x); if (++f.wave >= 3) return true; } return false; }
                if (f.mv === 'shelter') { f.vx = Math.sign(p.x - f.x) * 3; f.dir = Math.sign(p.x - f.x) || f.dir; if ((f.open -= dt) <= 0) { f.hit = 0; f.vx = 0; return true; } return false; }
                if (f.mv === 'wind') {
                    if (f.air === 1) { if (f.vy >= 0) { f.air = 2; f.fly = true; f.vy = 0; } return false; }
                    if (f.air === 2) { f.x += (p.x - f.x) * Math.min(1, dt * 2); f.tx = f.x; if ((f.hover -= dt) <= 0) { f.air = 3; f.fly = false; f.vy = 25; f.hit = 1; f.hitDmg = 22; } return false; }
                    if (f.onG) { f.hit = 0; f.air = 0; f.stun = 0.8; ws('land', { gap: 0, pitch: 0.5 }, f.x); return true; } return false;
                }
                return true;
            },
            idle(W, f, dt) { const p = W.st.p; f.vx = Math.abs(p.x - f.x) > 5 ? Math.sign(p.x - f.x) * 2 : 0; if (f.half && (f.rainT = (f.rainT || 0) - dt) <= 0) { f.rainT = 1.2; const a = W.st.boss.a; W.shoot(rnd(a.x0 + 1, a.x1), a.y0 + 0.5, 0, 6, { dmg: 12, kind: 'drop', from: 'umbrella', life: 4, g: 8 }); } }
        },
        // 🧵 止まらない糸車: 張り糸・巻き取り・針の雨・ころがり。3分の1で糸が赤く、切ってもまた張る
        wheel: {
            tel: { threads: 0.8, reel: 0.7, needles: 0.6, roll: 0.8 },
            pick(f, d) { return pick(d < 5 ? ['roll', 'needles', 'threads'] : ['threads', 'reel', 'needles', 'roll']); },
            start(W, f) {
                const a = W.st.boss.a, p = W.st.p;
                if (f.mv === 'threads') { W.st.haz = W.st.haz.filter(h => h.kind !== 'thread'); for (let i = 0; i < 3; i++) W.st.haz.push({ kind: 'thread', x: Math.floor(a.x0 + (a.x1 - a.x0) * (0.25 + i * 0.25)) + 0.5, y0: a.y0, y1: a.y1 + 1, t: 12, red: f.third, re: 0 }); ws('tel', { pitch: 0.7 }, f.x); return; }
                if (f.mv === 'reel') { f.reel = 2; f.hit = 1; f.hitDmg = 30; }
                if (f.mv === 'needles') { f.col = 0; f.colT = 0; f.cols = []; for (let x = a.x0 + 1; x <= a.x1; x += 2) f.cols.push(x + 0.5); if (p.x > f.x) f.cols.reverse(); }
                if (f.mv === 'roll') { f.passes = 2; f.vx = Math.sign(p.x - f.x || 1) * 12; f.hit = 1; f.hitDmg = 32; f.rolling = true; }
            },
            run(W, f, dt) {
                const p = W.st.p;
                if (f.mv === 'threads') return true;
                if (f.mv === 'reel') {
                    const s = Math.sign(f.x - p.x); p.vx += s * 26 * dt;
                    // 糸が間に張ってあると、からんで止まる
                    if (W.st.haz.some(h => h.kind === 'thread' && (h.x - p.x) * (h.x - f.x) < 0)) { f.hit = 0; f.stun = 3; W.toast('糸がからんだ'); ws('knot', { gap: 0 }, f.x); return true; }
                    if ((f.reel -= dt) <= 0) { f.hit = 0; return true; } return false;
                }
                if (f.mv === 'needles') { if ((f.colT -= dt) <= 0) { f.colT = 0.18; const x = f.cols[f.col++]; if (x == null) return true; W.shoot(x, W.st.boss.a.y0 + 0.3, 0, 13, { dmg: 28, kind: 'needle', from: 'wheel', life: 3 }); ws('shot', { gap: 0, pitch: 1.6 }, x); } return false; }
                if (f.mv === 'roll') { if (f.hitX) { f.vx = -f.vx; ws('land', { gap: 0, pitch: 0.6 }, f.x); if (--f.passes <= 0) { f.vx = 0; f.hit = 0; f.rolling = false; f.stun = 1; return true; } } f.roll = (f.roll || 0) + f.vx * dt * 0.5; return false; }
                return true;
            },
            idle(W, f, dt) { f.vx = 0; f.roll = (f.roll || 0) + dt * 2; }
        },
        // ⛵ 沈んだままの船: いかり・横ゆれ・灯の目・荷くずれ。底の穴が弱い（下から当てると2倍）
        ship: {
            tel: { anchor: 0.7, sway: 0.8, lamp: 0.6, cargo: 0.6 },
            pick(f, d) { return pick(['anchor', 'sway', 'lamp', 'cargo', 'lamp', 'anchor']); },
            start(W, f) {
                const p = W.st.p, a = W.st.boss.a;
                if (f.mv === 'anchor') { W.shoot(p.x, f.y + 0.2, 0, 14, { dmg: 40, kind: 'anchor', from: 'ship', life: 3, drag: Math.sign(p.x - f.x || 1) * 5, r: 0.7 }); ws('shot', { gap: 0, pitch: 0.5 }, f.x); }
                if (f.mv === 'sway') { f.sway = 3; f.swayDir = Math.random() < 0.5 ? -1 : 1; ws('fogIn', { gap: 0 }, f.x); }
                if (f.mv === 'lamp') { f.n = 3; f.nT = 0; }
                if (f.mv === 'cargo') { const air = Math.floor(Math.random() * 4); for (let i = 0; i < 4; i++) W.shoot(a.x0 + 2 + (a.x1 - a.x0 - 3) * (i + 0.5) / 4, a.y1 + 0.5, 0, -3, { dmg: air === i ? 0 : 32, kind: air === i ? 'airbarrel' : 'barrel', from: 'ship', life: 6, ghost: 1, r: 0.6, air: air === i }); }
            },
            run(W, f, dt) {
                const p = W.st.p;
                if (f.mv === 'anchor' || f.mv === 'cargo') return true;
                if (f.mv === 'sway') { p.vx += f.swayDir * 7 * dt * 3; if ((f.sway -= dt) <= 0) return true; return false; }
                if (f.mv === 'lamp') { if ((f.nT -= dt) <= 0) { f.nT = 0.4; const dx = p.x - f.x, dy = (p.y - 0.9) - (f.y - 1), d = Math.hypot(dx, dy) || 1; W.shoot(f.x, f.y - 1, dx / d * 9, dy / d * 9, { dmg: 34, kind: 'light', from: 'ship', life: 3, ghost: 1 }); ws('shot', { gap: 0, pitch: 1.2 }, f.x); if (--f.n <= 0) return true; } return false; }
                return true;
            },
            idle(W, f, dt) { const p = W.st.p, a = W.st.boss.a; f.fly = true; f.vy = 0; const tx = clamp(p.x, a.x0 + 5, a.x1 - 4); f.vx = (tx - f.x) * 0.6; f.y = a.y0 + 8.5 + Math.sin(W.st.play * 0.8) * 0.4; }
        },
        // 🚂 迎えの来ない汽車: 通過・石炭・扉・逆走。線路を2マス掘っておくと外れて5秒止まる
        train: {
            tel: { pass: 1.0, coal: 0.7, doors: 0.8, back: 1.2 },
            pick(f, d) { return pick(['pass', 'pass', 'coal', 'doors', 'back']); },
            start(W, f) {
                const p = W.st.p, a = W.st.boss.a, R = W.st.w.sites.train.rails;
                if (f.mv === 'pass' || f.mv === 'back') {
                    let L = 0, bd = 99; R.forEach((r, i) => { const d = Math.abs(p.y - r); if (d < bd) { bd = d; L = i; } });
                    f.lv = L; f.y = R[L]; f.dir = f.x < (a.x0 + a.x1) / 2 ? 1 : -1; f.vx = f.dir * 22; f.hit = 1; f.hitDmg = 48; f.back = f.mv === 'back' ? 1 : 0; f.second = f.half ? 1 : 0;
                    ws('boss', { gap: 0, pitch: 1.6 }, f.x);
                }
                if (f.mv === 'coal') { for (let i = 0; i < 5; i++) { const dx = p.x - f.x; W.shoot(f.x + f.dir * 3, f.y - 2.6, dx * rnd(0.5, 0.9) / 1.2 + rnd(-2, 2), -14 - i, { dmg: 38, kind: 'coal', from: 'train', life: 3, g: 25 }); } ws('shot', { gap: 0, pitch: 0.7 }, f.x); }
                if (f.mv === 'doors') { for (let i = 0; i < 4; i++) W.addFoe('shade', f.x + (i - 1.5) * 2.5, f.y, { hp: 15 }); ws('door', { gap: 0 }, f.x); }
            },
            run(W, f, dt) {
                const a = W.st.boss.a, R = W.st.w.sites.train.rails;
                if (f.mv === 'coal' || f.mv === 'doors') return true;
                // 前の線路が2マスないと外れる
                const fx = Math.floor(f.x + f.dir * f.w / 2), row = Math.round(f.y);
                if (fx > a.x0 && fx < a.x1 && W.tileAt(fx, row) !== T.RAIL && W.tileAt(fx + f.dir, row) !== T.RAIL) { f.vx = 0; f.hit = 0; f.stun = 5; f.fly = false; W.toast('汽車が外れた'); ws('breakStone', { gap: 0 }, f.x); return true; }
                f.fly = true; f.vy = 0;
                const out = f.dir > 0 ? f.x - f.w / 2 > a.x1 + 1 : f.x + f.w / 2 < a.x0 - 1;
                if (out) {
                    if (f.back) { f.back = 0; f.dir = -f.dir; f.vx = f.dir * 22; ws('boss', { gap: 0, pitch: 1.8 }, f.x); return false; }
                    if (f.second) { f.second = 0; f.lv = (f.lv + 1) % R.length; f.y = R[f.lv]; f.dir = -f.dir; f.vx = f.dir * 22; return false; }
                    f.hit = 0; f.vx = 0; f.y = R[R.length - 1]; f.x = f.dir > 0 ? a.x1 - f.w / 2 + 0.5 : a.x0 + f.w / 2 + 0.5; f.dir = -f.dir; return true;
                }
                return false;
            },
            idle(W, f, dt) { f.vx = 0; f.fly = false; }
        },
        // 🍽 食べ残しの食卓: 皿・足ぶみ・呼ぶ・すべる
        table: {
            tel: { plates: 0.6, stomp: 0.8, call: 1.0, slide: 0.6 },
            pick(f, d) { return pick(d < 4 ? ['stomp', 'slide', 'plates'] : ['plates', 'call', 'slide', 'stomp']); },
            start(W, f) {
                const p = W.st.p;
                if (f.mv === 'plates') { for (let i = 0; i < 3; i++) W.shoot(f.x, f.y - f.h, (p.x - f.x) / (0.9 + i * 0.25), -12 + i * 2, { dmg: 20, kind: 'plate', from: 'table', life: 3, g: 24 }); ws('swing', { gap: 0 }, f.x); }
                if (f.mv === 'stomp') { f.vy = -14; f.stomp = 1; }
                if (f.mv === 'call') { if (W.st.foes.filter(x => x.type === 'cup').length < 3) for (let i = 0; i < 2; i++) W.addFoe('cup', f.x + (i ? 2 : -2), f.y); ws('chest', { gap: 0 }, f.x); }
                if (f.mv === 'slide') { f.vx = Math.sign(p.x - f.x || 1) * 10; f.slide = 1; f.hit = 1; f.hitDmg = 24; }
            },
            run(W, f, dt) {
                if (f.mv === 'plates' || f.mv === 'call') return true;
                if (f.mv === 'stomp') { if (f.stomp === 1 && f.vy > 0) f.stomp = 2; if (f.stomp === 2 && f.onG) { for (const s of [-1, 1]) W.shoot(f.x + s * f.w / 2, f.y - 0.3, s * 10, 0, { dmg: 28, kind: 'wave', from: 'table', life: 1.6, ghost: 1 }); ws('land', { gap: 0, pitch: 0.4 }, f.x); return true; } return false; }
                if (f.mv === 'slide') { if ((f.slide -= dt) <= 0 || f.hitX) { f.vx = 0; f.hit = 0; f.stun = f.hitX ? 1.2 : 0.3; return true; } return false; }
                return true;
            },
            idle(W, f, dt) { const p = W.st.p; f.vx = Math.abs(p.x - f.x) > 4 ? Math.sign(p.x - f.x) * 1.5 : 0; }
        }
    };

    Object.assign(WS, {
        // ---------------- わすれものを出す ----------------
        // 場所ごとに出るもの（地上: 湖・林・草地。地下: 根の層・石の層）
        foePool(under, ph, x, y) {
            if (under) return y >= 112 ? ['clock', 'doll', 'well', 'cart'] : ['lint', 'lint', 'keys', 'pin'];
            if (ph === 'dusk') return ['kite'];
            const b = G.biome(x);
            if (b === 'lake') return ['boot', 'rod', 'bottle'];
            if (b === 'forest') return ['umbrella', 'bell', 'sandal'];
            return ['glove', 'cup', 'broom'];
        },
        addFoe(type, x, y, o) {
            const F = FOES[type], old = !!(o && o.old);
            const f = Object.assign({ type, x, y, vx: 0, vy: 0, w: F.w * (old ? 1.5 : 1), h: F.h * (old ? 1.5 : 1), hp: F.hp * (old ? 4 : 1), max: F.hp * (old ? 4 : 1), old, dir: 1, tel: 0, cd: 1, stun: 0, flash: 0, die: 0 }, o || {});
            if (o && o.hp) f.max = o.hp;
            this.st.foes.push(f); return f;
        },

        // ---------------- 2段めのわすれものの動き ----------------
        // 返す値: さわると痛いか（攻撃の動きの間だけ）
        foeAI(f, F, dt, tgt, dx, ad) {
            const st = this.st, p = st.p, wet = this.wetAt(f.x, f.y - 0.3);
            f.weak = 0;
            switch (f.type) {
                case 'broom': // 葉を飛ばして見えなくする。はいている間は弱い
                    f.sweep = Math.max(0, (f.sweep || 0) - dt);
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; f.weak = 1; if (f.tel <= 0) { for (let i = 0; i < 3; i++) this.shoot(f.x + f.dir * 0.6, f.y - 0.5, f.dir * (6 + i * 2.5), -3 - i, { g: 14, dmg: F.atk, kind: 'leaf', blind: 2.5, from: f.type }); f.cd = 3; f.sweep = 0.6; ws('swing', { gap: 0, pitch: 1.3 }, f.x); } }
                    else { if (f.sweep > 0) { f.weak = 1; f.vx = 0; } else { f.vx = f.dir * F.speed; if (ad < 7 && f.cd <= 0 && f.onG) f.tel = 0.7; if (f.hitX && f.onG) f.vy = -11; } }
                    return false;
                case 'umbrella': // 開いて前からの攻撃を止める。閉じて突く。うしろが弱い
                    f.open = Math.max(0, (f.open || 0) - dt);
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; f.open = 0; if (f.tel <= 0) { f.vx = f.dir * 11; f.dash = 0.4; } }
                    else if (f.dash > 0) { f.dash -= dt; if (f.dash <= 0 || f.hitX) { f.dash = 0; f.vx = 0; f.stun = 0.8; } }
                    else { f.vx = f.open > 0 ? f.dir * 1 : f.dir * F.speed; if (ad < 4 && f.cd <= 0 && f.onG) { f.tel = 0.6; f.cd = 2.8; } else if (ad < 6 && !f.open && Math.random() < dt * 0.6) f.open = 1.6; if (f.hitX && f.onG) f.vy = -11; }
                    return f.dash > 0;
                case 'bell': // 鳴って、まわりを呼ぶ。鳴る前に止められる
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; f.ring = 1; if (f.tel <= 0) { f.ring = 0; f.cd = 9; const n = st.foes.filter(x => Math.abs(x.x - f.x) < 20).length; if (n < 7) for (let i = 0; i < 2; i++) { const t = pick(['umbrella', 'sandal']), x = clamp(f.x + (i ? 3 : -3), 2, G.W - 3); this.addFoe(t, x + 0.5, this.surfY(Math.floor(x)), t === 'sandal' ? { pair: Math.random() } : null); } ws('coin', { gap: 0, pitch: 0.7 }, f.x); this.mark('surprise'); } }
                    else { f.ring = 0; if (f.onG && (f.hopT = (f.hopT || 0) - dt) <= 0) { f.hopT = 0.9; f.vy = -7; f.vx = f.dir * 2.5; f.leap = true; } if (f.onG) { f.vx *= 0.8; f.leap = false; } if (ad < 10 && f.cd <= 0) f.tel = 1.1; }
                    return !!f.leap;
                case 'sandal': // 2ひきで交互にとぶ。5秒の間に両方たおさないと起きる
                    if (f.lone > 0) { f.lone -= dt; if (f.lone <= 0 && !f.die) { const n = this.addFoe('sandal', f.x - f.dir, f.y, { pair: f.pair }); n.cd = 1; this.mark('surprise'); this.toast('わらじが起きた'); } }
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.vx = f.dir * 8; f.vy = -12; f.leap = true; f.onG = false; } }
                    else if (f.leap) { if (f.onG) { f.leap = false; f.vx = 0; f.cd = 1.6; } }
                    else { f.vx = f.dir * F.speed; const mate = st.foes.find(x => x !== f && x.type === 'sandal' && x.pair === f.pair && !x.die); if (ad < 5 && f.onG && f.cd <= 0 && !(mate && (mate.leap || mate.tel > 0))) f.tel = 0.55; if (f.hitX && f.onG) f.vy = -11; }
                    return !!f.leap;
                case 'boot': // 水の中は速い。水から出て、ふみつける
                    if (f.tel > 0) { f.tel -= dt; f.vx *= 0.8; if (f.tel <= 0) { f.vy = -17; f.vx = f.dir * 6; f.leap = true; f.onG = false; } }
                    else if (f.leap) { if (f.onG || (wet && f.vy > 0)) { f.leap = false; f.cd = 2; if (f.onG) ws('land', { gap: 0, pitch: 0.7 }, f.x); } }
                    else { f.vx = f.dir * (wet ? 5 : 0.9); if (wet) { f.vy += ((tgt.y - 0.5) - f.y) * dt * 4; } if (ad < 4 && f.cd <= 0) f.tel = 0.7; if (f.hitX && f.onG) f.vy = -10; }
                    return !!f.leap && f.vy > 0;
                case 'rod': // 針で引き寄せる
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { const dy = (tgt.y - 1) - (f.y - 1.4), d = Math.hypot(dx, dy) || 1; this.shoot(f.x, f.y - 1.4, dx / d * 12, dy / d * 12, { dmg: F.atk, kind: 'hook', pull: 1, ox: f.x, from: f.type, life: 1.2 }); f.cd = 3.5; ws('arrow', { gap: 0, pitch: 0.8 }, f.x); } }
                    else { const want = ad < 5 ? -1 : ad > 8 ? 1 : 0; f.vx = f.dir * want * F.speed; if (ad > 3 && ad < 11 && f.cd <= 0 && f.onG) f.tel = 0.8; if (f.hitX && f.onG) f.vy = -10; }
                    return false;
                case 'bottle': // 水を吸って、まっすぐ飛ばす。吸っている間は弱い
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; f.weak = 2; if (f.tel <= 0) { this.shoot(f.x + f.dir * 0.5, f.y - 0.5, f.dir * 14, 0, { dmg: F.atk, kind: 'jet', from: f.type, life: 1.4 }); f.cd = 3; ws('splash', { gap: 0, pitch: 1.6 }, f.x); } }
                    else { f.vx = f.dir * F.speed * (ad > 6 ? 1 : 0); if (ad < 12 && f.cd <= 0 && f.onG && Math.abs(tgt.y - f.y) < 2) f.tel = 1; if (f.hitX && f.onG) f.vy = -10; }
                    return false;
                case 'keys': // 鍵を3本投げて、拾いに行く。鍵がない間は弱い
                    f.fetch = Math.max(0, (f.fetch || 0) - dt);
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { for (let i = 0; i < 3; i++) this.shoot(f.x, f.y - 0.8, dx * (0.6 + i * 0.25) / 0.8, -10 + i, { dmg: F.atk, kind: 'key', from: f.type, life: 2.5, g: 25 }); f.fetch = 3; f.cd = 4; ws('coin', { gap: 0, pitch: 1.4 }, f.x); } }
                    else if (f.fetch > 0) { f.weak = 1; f.vx = -f.dir * F.speed * 0.8; }
                    else { f.vx = f.dir * F.speed; if (ad < 9 && f.cd <= 0 && f.onG) f.tel = 0.6; if (f.hitX && f.onG) f.vy = -11; }
                    return false;
                case 'pin': // 8つの向きに針を飛ばす。針がもどるまで2秒
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; this.shoot(f.x, f.y - 0.5, Math.cos(a) * 10, Math.sin(a) * 10, { dmg: F.atk, kind: 'needle', from: f.type, life: 1 }); } f.cd = 2.4; f.bare = 2; ws('shot', { gap: 0, pitch: 1.5 }, f.x); } }
                    else { f.bare = Math.max(0, (f.bare || 0) - dt); if (f.bare > 0) f.weak = 1; f.vx = f.dir * F.speed * (ad > 3 ? 1 : 0); if (ad < 8 && f.cd <= 0 && f.onG) f.tel = 0.8; if (f.hitX && f.onG) f.vy = -9; }
                    return false;
                case 'clock': // 5秒に1回だけ、すごく速い。動いたあとが弱い
                    f.cyc = (f.cyc || 0) + dt;
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.vx = f.dir * 18; f.dash = 0.5; } }
                    else if (f.dash > 0) { f.dash -= dt; if (f.dash <= 0 || f.hitX) { f.dash = 0; f.vx = 0; f.stun = 1.5; f.cyc = 0; } }
                    else { f.vx = 0; if (f.cyc >= 4.4 && ad < 14) f.tel = 0.6; }
                    if (f.stun > 0) f.weak = 1;
                    return f.dash > 0;
                case 'doll': // おそい・攻撃しても止まらない。背中のねじが弱い
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) f.swing = 0.35; }
                    else if (f.swing > 0) { f.swing -= dt; if (f.swing <= 0) f.cd = 1.4; }
                    else { f.vx = f.dir * F.speed; if (ad < 2 && f.cd <= 0) f.tel = 0.6; if (f.hitX && f.onG) f.vy = -9; }
                    return f.swing > 0;
                case 'well': // 上から落ちて、また上がる。下にいる1秒が弱い
                    f.fly = f.st !== 'drop';
                    if (f.st === 'drop') { if (f.onG) { f.st = 'sit'; f.sit = 1.1; ws('land', { gap: 0, pitch: 0.6 }, f.x); } }
                    else if (f.st === 'sit') { f.weak = 1; f.vx = 0; if ((f.sit -= dt) <= 0) f.st = 'up'; }
                    else if (f.st === 'up') { f.vy = -4; f.vx = 0; if (f.y <= f.home) { f.y = f.home; f.vy = 0; f.st = null; f.cd = 1.5; } }
                    else if (f.tel > 0) { f.tel -= dt; f.vx = 0; f.vy = 0; if (f.tel <= 0) { f.st = 'drop'; f.vy = 20; f.fly = false; } }
                    else { f.vy = 0; f.vx = clamp(dx, -1, 1) * F.speed; if (ad < 1.2 && tgt.y > f.y && f.cd <= 0) f.tel = 0.7; }
                    return f.st === 'drop';
                case 'cart': // 平らな所を走る。床を1マス掘っておくと止まる
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) { f.run = 1; f.vx = f.dir * 9; } }
                    else if (f.run) {
                        const fx = f.x + Math.sign(f.vx) * (f.w / 2 + 0.2);
                        if (f.onG && !this.solidAt(fx, f.y + 0.5) && !(TILES[this.tileAt(fx, f.y + 0.5)] || {}).plat) { f.run = 0; f.vx = 0; f.stun = 3; this.toast('トロッコが止まった'); ws('breakStone', { gap: 0, pitch: 1.3 }, f.x); }
                        else if (f.hitX) { f.run = 0; f.vx = 0; f.cd = 1.2; }
                    }
                    else { f.vx = 0; if (ad < 16 && f.cd <= 0 && f.onG && Math.abs(tgt.y - f.y) < 2) f.tel = 0.8; }
                    if (f.stun > 0) f.weak = 1;
                    return !!f.run;
                case 'shade': // 汽車の影の客: ゆっくり寄ってきて、つかむ
                    if (f.tel > 0) { f.tel -= dt; f.vx = 0; if (f.tel <= 0) f.grab = 0.3; }
                    else if (f.grab > 0) f.grab -= dt;
                    else { f.vx = f.dir * F.speed; if (ad < 1.5 && f.cd <= 0) { f.tel = 0.5; f.cd = 1.5; } }
                    return f.grab > 0;
            }
            return false;
        },
        // 当てたときの強さ（開いた傘の前・うしろが弱い・合図の間が弱い）
        hitMul(f, fromX) {
            const front = Math.sign(fromX - f.x || 1) === f.dir;
            if (f.type === 'umbrella' && f.open > 0 && front) return 0.1;
            if (f.boss && f.bk === 'umbrella' && f.open > 0 && front) return 0.1;
            if (f.boss && f.bk === 'ship' && this.st.p.y > f.y + 0.3) return 2;
            let m = f.weak === 2 ? 2 : f.weak ? 1.5 : 1;
            if ((f.type === 'umbrella' || f.type === 'doll') && !front) m *= f.type === 'doll' ? 2 : 1.5;
            return m;
        },

        // ---------------- 飛んでくる物 ----------------
        shoot(x, y, vx, vy, o) { const st = this.st; if (st.shots.length > 120) st.shots.shift(); st.shots.push(Object.assign({ x, y, vx, vy, t: 0, g: 0, dmg: 10, r: 0.3, life: 3 }, o || {})); },
        updateShots(dt) {
            const st = this.st, p = st.p;
            for (let i = st.shots.length - 1; i >= 0; i--) {
                const s = st.shots[i]; s.t += dt; s.vy += (s.g || 0) * dt;
                if (s.kind === 'anchor' && s.landed) { s.vx = s.drag; s.vy = 0; }
                s.x += s.vx * dt; s.y += s.vy * dt;
                if (s.kind === 'anchor' && !s.landed && this.solidAt(s.x, s.y + 0.4)) { s.landed = 1; s.y = Math.floor(s.y + 0.4) - 0.4; s.life = s.t + 1.2; ws('land', { gap: 0, pitch: 0.4 }, s.x); }
                const wall = !s.ghost && s.kind !== 'anchor' && this.solidAt(s.x, s.y);
                if (s.t > s.life || wall) { st.shots.splice(i, 1); continue; }
                if (s.mine) {
                    let hit = null; for (const f of st.foes) if (!f.die && Math.abs(f.x - s.x) < f.w / 2 + s.r && s.y < f.y + s.r && s.y > f.y - f.h - s.r) { hit = f; break; }
                    if (hit) { this.hitFoe(hit, s.dmg, s.x - Math.sign(s.vx)); if (!s.pierce) st.shots.splice(i, 1); }
                    continue;
                }
                if (Math.abs(p.x - s.x) < p.w / 2 + s.r && s.y < p.y + s.r && s.y > p.y - p.h - s.r) {
                    if (s.air) { p.air = this.maxAir(); ws('bubble', { gap: 0 }); this.toast('息ができた'); st.shots.splice(i, 1); continue; }
                    if (this.blockShot(s)) { ws('nope', { gap: 0, pitch: 1.4 }); st.shots.splice(i, 1); continue; }
                    if (this.hurt(s.dmg, s.from)) { if (s.pull) { p.vx = Math.sign(s.ox - p.x) * 12; p.vy = -5; } if (s.blind) p.blindT = s.blind; }
                    if (!s.ghost || s.kind === 'light') st.shots.splice(i, 1);
                }
            }
        },
        // 待ち傘を持って、相手の方を向いていれば止まる
        blockShot(s) { const p = this.st.p, h = this.held(); return Math.sign(s.x - p.x || 1) === p.face && ((h === 'spearU' && p.swingT <= 0) || (h === 'bar' && p.atkCD > 0)); }, // かんぬき: 振ったあとの間は前からの物を全部受ける

        // ---------------- 糸（大わすれのわな） ----------------
        updateHaz(dt) {
            const st = this.st, p = st.p;
            for (let i = st.haz.length - 1; i >= 0; i--) {
                const h = st.haz[i];
                if (h.cut) { h.cut -= dt; if (h.cut <= 0) { if (h.red) { h.cut = 0; } else { st.haz.splice(i, 1); continue; } } continue; }
                if ((h.t -= dt) <= 0) { st.haz.splice(i, 1); continue; }
                if (Math.abs(p.x - h.x) < 0.5 && p.y > h.y0 && p.y - p.h < h.y1 && (h.cd = (h.cd || 0) - dt) <= 0) { h.cd = 1; if (this.hurt(26, 'wheel')) p.slowT = 1; }
            }
        },
        cutHaz(x, y, reach) { const st = this.st; let n = 0; for (const h of st.haz) if (!h.cut && Math.abs(h.x - x) < reach) { h.cut = h.red ? 2 : 0.01; n++; } if (n) ws('breakWood', { gap: 0, pitch: 1.6 }, x); return n; },

        // ---------------- 大わすれ ----------------
        bossAt(i) { const s = this.st.w.sites; for (const k in s) if (s[k].altar === i) return k; return null; },
        startBoss(k) {
            const st = this.st, S = st.w.sites[k], B = BOSSES[k], a = S.a; if (!S || st.boss) return false;
            // 呼ぶ品: ふつうは1つ使う。古い歌はなくならない。最後の台は5つの思い出を全部置く
            const has = B.summons ? B.summons.every(id => this.st.p.inv[id] > 0) : (this.st.p.inv[B.summon] || 0) > 0;
            if (!has) { this.toast(B.summons ? '5つの思い出を置く台' : `${ITEMS[B.summon].name}を置くと、何かが来る`); this.mark('question'); return false; }
            if (B.summons) B.summons.forEach(id => this.take(id, 1)); else if (!B.keepSummon) this.take(B.summon, 1);
            // 出口を閉じる
            const shut = []; for (const i of S.shut) if (st.w.t[i] === T.AIR || st.w.t[i] === T.WATER || TILES[st.w.t[i]].toggle != null) { shut.push([i, st.w.t[i]]); st.w.t[i] = T.BARRIER; }
            const p = st.p, side = p.x < (a.x0 + a.x1) / 2 ? 1 : -1;
            const f = this.addFoe('boss', side > 0 ? a.x1 - B.w / 2 - 1 : a.x0 + B.w / 2 + 1, a.y1 + 1, { boss: 1, bk: k, w: B.w, h: B.h, hp: B.hp, max: B.hp, cd: 2, dir: -side, name: B.name });
            if (k === 'ship') { f.y = a.y0 + 8.5; f.fly = true; }
            if (k === 'train') { f.y = S.rails[S.rails.length - 1]; f.x = a.x0 + B.w / 2 + 0.5; }
            if (this.bossPlace3) this.bossPlace3(k, f, S);
            st.boss = { k, f, a, shut }; st.haz = []; st.shots = [];
            st.foes = st.foes.filter(x => x === f || (Math.abs(x.x - p.x) > 40));
            ws('boss', { gap: 0, important: true }); this.mark('surprise'); this.toast(B.name);
            return true;
        },
        endBoss(win) {
            const st = this.st, b = st.boss; if (!b) return;
            for (const [i, v] of b.shut) if (st.w.t[i] === T.BARRIER) st.w.t[i] = v;
            st.boss = null; st.haz = []; st.shots = []; st.foes = st.foes.filter(f => f !== b.f && f.type !== 'shade' && !f.minion);
            st.fogDirty = true; st.fogT = 0;
            const B = BOSSES[b.k];
            if (!win) { if (B.summons) B.summons.forEach(id => this.give(id, 1)); else if (!B.keepSummon) this.give(B.summon, 1); this.toast('大わすれは、また待っている'); return; }
            const first = !st.beaten[b.k]; st.beaten[b.k] = (st.beaten[b.k] || 0) + 1;
            if (b.k === 'nameless') { this.renderGoal(); this.ending(); return; }
            if (first) { for (const id in B.reward) this.give(id, B.reward[id]); if (B.main) st.pal.s.ch = Math.min(5, (st.pal.s.ch || 0) + 1); }
            else this.give('ticket', 20);
            st.pal.s.bond = Math.min(10, (st.pal.s.bond || 0) + (B.bond || 0.5));
            for (let i = 0; i < 30; i++) st.fx.push({ x: b.f.x + Math.cos(i) * 3, y: b.f.y - b.f.h / 2 + Math.sin(i) * 2, vx: -Math.cos(i) * 4, vy: -Math.sin(i) * 4, t: 0.8, col: '#e0a33a', s: 2 });
            ws('bossDown', { gap: 0, important: true }); this.mark('thanks');
            this.dialog(B.name, B.end + (first ? '\n' + Object.keys(B.reward).map(id => ITEMS[id].name).join('・') + 'を拾った' : ''), [['うなずく', () => {}]]);
            this.renderGoal(); this.save();
        },
        updateBoss(dt) {
            const st = this.st, b = st.boss; if (!b) return;
            const f = b.f, p = st.p, a = b.a, AI = BAI[b.k];
            // 部屋から出たら、やめる
            if (p.x < a.x0 - 1.5 || p.x > a.x1 + 2.5 || p.y < a.y0 - 2 || p.y > a.y1 + 3) { this.endBoss(false); return; }
            if (f.die) return;
            f.half = f.hp < f.max / 2; f.third = f.hp < f.max / 3;
            if (f.third && !f.thirdOn && b.k === 'wheel') { f.thirdOn = 1; for (const h of st.haz) h.red = 1; this.mark('red'); }
            if (f.half && !f.halfOn) { f.halfOn = 1; if (b.k === 'umbrella') { this.toast('屋根が落ちた'); ws('breakWood', { gap: 0 }, f.x); } }
            f.flash = Math.max(0, f.flash - dt);
            const d = Math.abs(p.x - f.x);
            if (f.stun > 0) { f.stun -= dt; f.weak = 1; f.hit = 0; f.vx *= 0.85; if (!f.fly) this.move(f, dt); return; }
            f.weak = 0;
            if (!f.mv) {
                if (!f.air) f.dir = Math.sign(p.x - f.x) || f.dir;
                AI.idle(this, f, dt);
                if ((f.cd -= dt) <= 0) { f.mv = AI.pick(f, d); f.tel = AI.tel[f.mv] * (f.half ? 0.85 : 1); }
            } else if (f.tel > 0) {
                f.tel -= dt; if (b.k !== 'ship') f.vx = 0;
                if (f.tel <= 0) { f.tel = 0; AI.start(this, f); }
            } else if (AI.run(this, f, dt)) { f.mv = null; f.cd = f.half ? 0.9 : 1.4; }
            if (f.tel > 0 && !f.telS) { f.telS = 1; ws('tel', { gap: 0, pitch: 0.6 }, f.x); } else if (f.tel <= 0) f.telS = 0;
            f.hitX = 0;
            if (f.fly) { f.x += f.vx * dt; f.y += f.vy * dt; f.x = clamp(f.x, a.x0 + f.w / 2 - (b.k === 'train' ? f.w : 0), a.x1 + 1 - f.w / 2 + (b.k === 'train' ? f.w : 0)); if (b.k !== 'train' && (f.x <= a.x0 + f.w / 2 || f.x >= a.x1 + 1 - f.w / 2)) f.hitX = 1; }
            else this.move(f, dt);
            if (f.hit && Math.abs(p.x - f.x) < (p.w + f.w) / 2 && p.y - p.h < f.y && p.y > f.y - f.h) this.hurt(f.hitDmg || BOSSES[b.k].atk[0], b.k);
        },

        // ---------------- 水 ----------------
        wetAt(x, y) { return this.tileAt(x, y) === T.WATER; },
        maxAir() { const p = this.st.p; return 20 + (p.inv.bubblemask ? 40 : 0) + (this.charm('bootc') ? 20 : 0); },
        // 水が流れる: 下があいていれば落ちる。横へは、上に水がのっているときか、横の下があいているときだけ（1回に400マスまで）
        stepWater() {
            const st = this.st, t = st.w.t, Wd = G.W, H = G.H; if (!st.wq || !st.wq.size) return;
            const list = [...st.wq].slice(0, 400), next = new Set([...st.wq].slice(400));
            const wake = (i) => { for (const j of [i - 1, i + 1, i - Wd, i + Wd]) if (j >= 0 && j < Wd * H) next.add(j); next.add(i); };
            for (const i of list) {
                if (t[i] !== T.WATER) continue;
                const x = i % Wd, y = (i / Wd) | 0;
                if (y + 1 < H && t[i + Wd] === T.AIR) { t[i + Wd] = T.WATER; t[i] = T.AIR; wake(i); wake(i + Wd); continue; }
                const press = y > 0 && t[i - Wd] === T.WATER;
                const sides = Math.random() < 0.5 ? [-1, 1] : [1, -1];
                for (const s of sides) {
                    const X = x + s; if (X < 0 || X >= Wd) continue; const j = i + s; if (t[j] !== T.AIR) continue;
                    const under = y + 1 < H ? t[j + Wd] : T.BEDROCK;
                    if (press || under === T.AIR || under === T.WATER) { t[j] = T.WATER; t[i] = T.AIR; wake(i); wake(j); break; }
                }
            }
            st.wq = next;
        },
        wakeWater(x, y) { const st = this.st; st.wq = st.wq || new Set(); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < G.W && Y < G.H) st.wq.add(G.idx(X, Y)); } }
    });
    WS.BAI = BAI;
})();
