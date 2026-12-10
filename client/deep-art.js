// 🎨 灯の底の敵の絵（2026-12-07「各デザインを作って」）: deep.js より先に読みこむ
//   ・どの敵も自分だけの形。同じ骨組み（体）でも、飾り・色・武器を種類ごとに変える
//   ・座標: 足もとが (0, 0)・前が +x・上が −y（底の主だけは体のまんなかが (0, 0)）。左右の向きと つぶれは deep.js が先にかける
//   ・P は今の体の形（deep.js の animFoe が DPOSE へ なめらかに近づける）。fl = 当たって白く光る・dead = たおれた
//   ・色はくすませる（あざやかにしない）。光るのは灯・結晶・目だけ
(() => {
    const TAU = Math.PI * 2;
    const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const rgba = (h, a) => { const q = hx(h); return `rgba(${q[0]},${q[1]},${q[2]},${a})`; };
    const ell = (c, x, y, rx, ry, rot) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); };
    const poly = (c, L) => { c.beginPath(); L.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); };
    const vg = (c, y1, y2, a, b) => { const q = c.createLinearGradient(0, y1, 0, y2); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
    const rg = (c, x, y, r, a, b) => { const q = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
    const glow = (c, x, y, r, h, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(h, a)); q.addColorStop(1, rgba(h, 0)); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const edge = (c, w) => { c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = w || 1.1; c.stroke(); };
    // 先へ細くなる足（もと → ひざ → 先）
    const leg = (c, a, b, d, w, col, hi) => {
        c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.lineWidth = w * 0.62; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.stroke();
        if (hi) { c.strokeStyle = hi; c.lineWidth = w * 0.25; c.beginPath(); c.moveTo(a[0], a[1] - w * 0.25); c.lineTo(b[0], b[1] - w * 0.25); c.stroke(); }
        c.fillStyle = col; c.beginPath(); c.arc(b[0], b[1], w * 0.55, 0, TAU); c.fill(); c.lineCap = 'butt';
    };
    const eyeCol = (e, dead, n) => dead ? '#4c4c4c' : e.stun > 0 ? '#ffffff' : e.warn ? '#ff7a5c' : n;
    const eye = (c, x, y, rx, ry, col, e, dead) => { if (!dead && !(e.stun > 0)) glow(c, x, y, rx * 3.2, col, 0.35); c.fillStyle = col; ell(c, x, y, rx, ry); c.fill(); c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.arc(x + rx * 0.25, y - ry * 0.35, Math.max(0.5, rx * 0.28), 0, TAU); c.fill(); };


    // 🎨 種類ごとの色（b もと・h 明るい所・d 暗い所・l 足・m 刃や角・e 目・g 光る所）
    const PAL = {
        mantis: { b: '#55663f', h: '#869764', d: '#2b3421', l: '#1f2519', m: '#d3cfae', e: '#e2cd7c', g: '#9fd08a' },
        blademantis: { b: '#6d3f33', h: '#a56a52', d: '#33201c', l: '#1f1614', m: '#c5cad0', e: '#f0b25c', g: '#e08a5a' },
        rhino: { b: '#5b4d3e', h: '#8c7a62', d: '#2c241c', l: '#221b15', m: '#b3a284', e: '#d8ae64', g: '#7fa86a' },
        steelbeetle: { b: '#46515f', h: '#8796a6', d: '#1e252e', l: '#171c23', m: '#b9c5d0', e: '#ffb066', g: '#ff9a4e' },
        spider: { b: '#2f2a3c', h: '#584f70', d: '#14111c', l: '#1a1623', m: '#cfc7e2', e: '#c88af0', g: '#8f78c8' },
        poisonspider: { b: '#3c4a2c', h: '#728a4a', d: '#181f12', l: '#1c2315', m: '#d4dca6', e: '#d6f07a', g: '#a8e05a' },
        hornet: { b: '#4a3f2b', h: '#a58d4e', d: '#211b12', l: '#1b1710', m: '#e0d6b8', e: '#e8c56a', g: '#e0b45a' },
        queenbee: { b: '#5b3326', h: '#bd8140', d: '#291712', l: '#1f1310', m: '#f0e2c0', e: '#ffd27a', g: '#ffbe5a' },
        scorpion: { b: '#54403a', h: '#866a5e', d: '#271c19', l: '#211816', m: '#cbbba0', e: '#e2a76a', g: '#c87a5a' },
        sandking: { b: '#8d7752', h: '#cdb98a', d: '#4a3c26', l: '#3a2f1f', m: '#efe2bd', e: '#7fd8d0', g: '#e0c070' },
        moth: { b: '#5d5266', h: '#a597ac', d: '#2a2433', l: '#211c29', m: '#e2d8d0', e: '#ffcf7a', g: '#ffcf8a' },
        centi: { b: '#553029', h: '#95594a', d: '#24120f', l: '#7c5a3a', m: '#b0aca4', e: '#f0c860', g: '#c8683a' },
        hollow: { b: '#4d5058', h: '#8e939c', d: '#1b1c22', l: '#141419', m: '#b8bec8', e: '#b79af0', g: '#8a6ad8' },
        boss1: { b: '#58443c', h: '#947264', d: '#271c19', l: '#221916', m: '#d9c3ae', e: '#ffb27a', g: '#86c89a' },
        boss2: { b: '#23283a', h: '#56617f', d: '#0c0e17', l: '#12151f', m: '#dfe4ee', e: '#9fb8ff', g: '#ffcf7a' },
        boss3: { b: '#5a4658', h: '#957a92', d: '#261c28', l: '#2c2130', m: '#d8c8e0', e: '#f2d6ff', g: '#b99af5' },
        crawl: { b: '#34464e', h: '#6f929e', d: '#172126', l: '#141b1f', m: '#b8ad92', e: '#a6dcec', g: '#7fa9b8' },
        hop: { b: '#465535', h: '#86a064', d: '#1f2818', l: '#1a2114', m: '#c8d0a0', e: '#d8ee9a', g: '#9bb57a' },
        lance: { b: '#5a4032', h: '#a27a5e', d: '#281b15', l: '#201612', m: '#e8d2b8', e: '#ffc99a', g: '#c99470' },
        wing: { b: '#463a57', h: '#8d7ba8', d: '#1e1828', l: '#191421', m: '#d8cce8', e: '#d6b8ff', g: '#a991c4' },
        shell: { b: '#5e5132', h: '#b09860', d: '#2a2416', l: '#231d12', m: '#e0c98a', e: '#ffe09a', g: '#c8ad6a' },
        // 2026-12-11 しるしを150にしたときの 新しいむし（形は もとのむしと同じ・色だけ ちがう）
        kirimantis: { b: '#555b58', h: '#919b96', d: '#262827', l: '#1b1d1c', m: '#d1d4ca', e: '#d9d6bd', g: '#bcc5c0' },
        lavarhino: { b: '#5b3a2c', h: '#9b634b', d: '#281a13', l: '#1d130e', m: '#d6baa7', e: '#deb895', g: '#c59079' },
        glassspider: { b: '#546369', h: '#8ea8b2', d: '#252c2e', l: '#1b2022', m: '#d0dad8', e: '#d7ddcc', g: '#b9d1db' },
        thunderbee: { b: '#666039', h: '#aea461', d: '#2d2a19', l: '#211f12', m: '#dfd8b2', e: '#e8dba2', g: '#d7cd8f' },
        ashmoth: { b: '#53504d', h: '#8d8883', d: '#252322', l: '#1b1a19', m: '#cfcbc2', e: '#d7ccb3', g: '#b8b3ae' },
        frostmantis: { b: '#58676d', h: '#96afb9', d: '#272d30', l: '#1c2123', m: '#d3dedb', e: '#dbe1d0', g: '#c0d8e1' },
        ironcenti: { b: '#46484b', h: '#777a80', d: '#1f2021', l: '#161718', m: '#c5c5c0', e: '#cbc4b2', g: '#a3a6ab' },
        nightspider: { b: '#2f2f44', h: '#505073', d: '#15151e', l: '#0f0f16', m: '#b3b1ba', e: '#b7afab', g: '#7f7f9f' },
        crystalscorp: { b: '#5d546c', h: '#9e8eb7', d: '#29252f', l: '#1e1b22', m: '#d7ceda', e: '#e0cfcf', g: '#c7b9df' },
        ghostbee: { b: '#656271', h: '#aca7c0', d: '#2c2b32', l: '#201f24', m: '#dedade', e: '#e7dcd4', g: '#d5d0e8' },
        shadowhollow: { b: '#373745', h: '#5d5d75', d: '#18181e', l: '#111116', m: '#b9b7bb', e: '#bdb5ac', g: '#8a8aa1' },
        firemantis: { b: '#663f2d', h: '#ad6c4d', d: '#2d1c14', l: '#20140e', m: '#debea8', e: '#e8bd97', g: '#d5987b' },
        goldrhino: { b: '#695d39', h: '#b39f61', d: '#2e2919', l: '#221e12', m: '#e1d6b2', e: '#ebd8a2', g: '#dcc88f' },
        stormmoth: { b: '#495760', h: '#7c95a4', d: '#20262a', l: '#171c1f', m: '#c8d1d1', e: '#ced3c5', g: '#a8bfcd' },
        bonecenti: { b: '#6e6b62', h: '#bcb6a7', d: '#312f2b', l: '#23221f', m: '#e5e1d3', e: '#f0e5c6', g: '#e4dfd0' },
        blackscorp: { b: '#242124', h: '#3e383d', d: '#100e10', l: '#0c0a0b', m: '#aaa5a1', e: '#ada18e', g: '#6d676c' },
        lasthollow: { b: '#66573f', h: '#ad946b', d: '#2d261c', l: '#211c14', m: '#dfd1b6', e: '#e8d2a7', g: '#d6be98' },
        moonmaw: { b: '#626253', h: '#a7a78e', d: '#2b2b25', l: '#1f1f1b', m: '#dcdac7', e: '#e5dcb9', g: '#d0d0b8' },
        rustjaw: { b: '#4e392a', h: '#846048', d: '#221913', l: '#19120e', m: '#cbb9a6', e: '#d2b794', g: '#af8e77' },
        ashking: { b: '#4c4845', h: '#817b75', d: '#21201e', l: '#181716', m: '#cac5bb', e: '#d0c5ac', g: '#aca6a2' },
        frostmother: { b: '#596874', h: '#97b0c5', d: '#272e33', l: '#1c2125', m: '#d4dee1', e: '#dce1d6', g: '#c1d9ec' },
        nightweaver: { b: '#38384f', h: '#5e5e86', d: '#181823', l: '#121219', m: '#b9b8c3', e: '#beb6b5', g: '#8c8cb1' },
        burninggate: { b: '#643426', h: '#aa5840', d: '#2c1710', l: '#20110c', m: '#ddb5a2', e: '#e6b390', g: '#d3866f' },
        deepest: { b: '#21212b', h: '#383849', d: '#0f0f13', l: '#0b0b0e', m: '#a7a6a6', e: '#aaa295', g: '#686878' }
    };
    const pal = (t, fl, b) => { const q = PAL[t] || PAL[b] || PAL.mantis; return fl ? { b: '#dfe6f6', h: '#ffffff', d: '#b6c0d6', l: '#8f99ae', m: '#ffffff', e: '#ffffff', g: q.g } : q; };

    // ---------------- 🦗 かまきり（騎士・やいば） ----------------
    const mantis = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl), wp = e.wp || 0, cr = P.cr || 0, t = e.anim || 0, bl = e.t === 'blademantis', hipY = -r * 1.15 + cr, air = e.ya > 2;
        for (const back of [1, 0]) for (let i = back; i < 4; i += 2) {
            const hx0 = -r * 0.5 + i * r * 0.3, ph = wp * 0.9 + i * 1.7, k = dead || air ? 0 : Math.sin(ph) * r * 0.35, lift = dead || air ? 0 : Math.max(0, Math.cos(ph)) * 4;
            const fx = hx0 + (i < 2 ? -r * 0.55 : r * 0.5) + k, fy = air ? -r * 0.2 : -lift;
            leg(c, [hx0, hipY + 2], [(hx0 + fx) / 2 + (i < 2 ? -6 : 6), hipY - r * 0.35 - lift], [fx, fy], back ? 2.4 : 3, back ? C.l : C.d, back ? null : rgba(C.h, 0.4));
        }
        // おなか
        c.save(); c.translate(-r * 0.25, hipY); c.rotate(-0.28 + (P.lean || 0) * 0.3 + (dead ? 0 : Math.sin(t * 2) * 0.03));
        if (bl) { // 背中に刺さった たくさんの折れた刃
            for (let i = 0; i < 5; i++) { const bx = -r * (0.35 + i * 0.28), ba = -2.0 - i * 0.12, L = r * (1.15 - Math.abs(i - 1.5) * 0.2); c.save(); c.translate(bx, -r * 0.2); c.rotate(ba); c.fillStyle = i % 2 ? '#8d9299' : C.m; poly(c, [[0, -2], [L, -1.6], [L + 4, 0.6], [L * 0.9, 2], [0, 2]]); c.fill(); edge(c, 0.8); c.restore(); }
        } else { // 苔色の葉のマント
            const sw = dead ? 0 : Math.sin(t * 2.6) * 0.08;
            for (let i = 0; i < 3; i++) { c.save(); c.translate(r * 0.15, -r * 0.35); c.rotate(Math.PI - 0.1 + i * 0.26 + sw * (i + 1)); c.fillStyle = [C.d, C.b, C.h][i]; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.8, -r * 0.42, r * 1.75, 0); c.quadraticCurveTo(r * 0.8, r * 0.32, 0, 0); c.fill(); edge(c, 0.8); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.moveTo(2, 0); c.lineTo(r * 1.5, 0); c.stroke(); c.restore(); }
        }
        c.fillStyle = vg(c, -r * 0.45, r * 0.45, C.h, C.d); ell(c, -r * 0.75, 0, r * 0.95, r * 0.38); c.fill(); edge(c);
        c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1; for (let i = 1; i < 5; i++) { const sx = -r * 1.7 + i * r * 0.38; c.beginPath(); c.moveTo(sx, -r * 0.3); c.quadraticCurveTo(sx + 5, 0, sx + 2, r * 0.32); c.stroke(); }
        c.restore();
        c.save(); c.translate(0, hipY); c.rotate(P.lean || 0);
        const arm = back => {
            const a = back ? P.b : P.a, fold = back ? P.fb : P.fold, sh = [r * 0.18, -r * 1.0], L1 = r * 0.85, L2 = r * (bl ? 1.55 : 1.35);
            const el = [sh[0] + Math.cos(a) * L1, sh[1] + Math.sin(a) * L1], ba = a + fold;
            leg(c, sh, [(sh[0] + el[0]) / 2 + 1, (sh[1] + el[1]) / 2 - 1], el, back ? 4 : 5, back ? C.d : C.b, back ? null : rgba(C.h, 0.7));
            c.save(); c.translate(el[0], el[1]); c.rotate(ba);
            const G = c.createLinearGradient(0, -4, 0, r * 0.3); G.addColorStop(0, back ? C.l : C.b); G.addColorStop(0.45, back ? C.d : C.m); G.addColorStop(1, back ? '#7c7a6c' : '#ffffff');
            c.fillStyle = G;
            if (bl) { poly(c, [[-3, -2.6], [L2 * 0.86, -2.2], [L2, 1.5], [L2 * 0.8, r * 0.2], [L2 * 0.72, r * 0.11], [L2 * 0.55, r * 0.2], [L2 * 0.47, r * 0.11], [L2 * 0.3, r * 0.2], [2, r * 0.13]]); c.closePath(); } // まっすぐな長い刃・欠けている
            else { c.beginPath(); c.moveTo(-2, -2); c.quadraticCurveTo(L2 * 0.5, -r * 0.1, L2, r * 0.06); c.quadraticCurveTo(L2 * 0.5, r * 0.46, -1, r * 0.14); c.closePath(); }
            c.fill(); edge(c, 0.9);
            if (!bl) { c.fillStyle = back ? C.l : C.d; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(L2 * i / 7, r * 0.2); c.lineTo(L2 * i / 7 + 3, r * 0.3); c.lineTo(L2 * i / 7 + 5, r * 0.18); c.fill(); } }
            if (!back && e.st === 'act') { c.strokeStyle = 'rgba(255,252,238,0.85)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, r * 0.12); c.quadraticCurveTo(L2 * 0.55, r * 0.42, L2, r * 0.06); c.stroke(); }
            c.restore();
        };
        arm(true);
        c.fillStyle = vg(c, -r * 1.2, 0, C.h, C.b); c.beginPath(); c.moveTo(-r * 0.2, 2); c.quadraticCurveTo(-r * 0.3, -r * 0.6, 0, -r * 1.18); c.lineTo(r * 0.34, -r * 1.12); c.quadraticCurveTo(r * 0.18, -r * 0.55, r * 0.22, 2); c.closePath(); c.fill(); edge(c);
        c.strokeStyle = rgba(C.d, 0.8); for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(-r * 0.2, -r * 0.28 * i); c.lineTo(r * 0.2, -r * 0.28 * i - 2); c.stroke(); }
        // 肩よろい
        c.fillStyle = bl ? C.d : C.b; c.beginPath(); c.moveTo(-r * 0.22, -r * 0.82); c.quadraticCurveTo(r * 0.1, -r * 1.35, r * 0.5, -r * 0.88); c.quadraticCurveTo(r * 0.15, -r * 0.95, -r * 0.22, -r * 0.82); c.fill(); edge(c, 0.9);
        const hy = -r * 1.34, hxx = r * 0.28, sw = dead ? 0 : Math.sin(t * 3) * 3;
        c.strokeStyle = C.l; c.lineWidth = 1.2; c.beginPath(); c.moveTo(hxx, hy - r * 0.15); c.quadraticCurveTo(hxx + r * 0.3, hy - r * 0.9, hxx + r * 0.95 + sw, hy - r * 1.05); c.moveTo(hxx - r * 0.05, hy - r * 0.15); c.quadraticCurveTo(hxx + r * 0.1, hy - r * 0.9, hxx + r * 0.5 - sw, hy - r * 1.22); c.stroke();
        c.fillStyle = vg(c, hy - r * 0.3, hy + r * 0.3, C.h, C.b); c.beginPath(); c.moveTo(hxx - r * 0.34, hy - r * 0.16); c.quadraticCurveTo(hxx + r * 0.1, hy - r * 0.34, hxx + r * 0.5, hy - r * 0.06); c.lineTo(hxx + r * 0.14, hy + r * 0.36); c.closePath(); c.fill(); edge(c);
        if (bl) { c.fillStyle = C.m; for (const [a, b2] of [[-0.3, -0.75], [0.02, -0.95], [0.3, -0.72]]) { poly(c, [[hxx + r * a - 2.5, hy - r * 0.2], [hxx + r * (a * 1.6 - 0.12), hy + r * b2], [hxx + r * a + 2.5, hy - r * 0.2]]); c.fill(); edge(c, 0.7); } } // 角の生えたかぶと
        else { c.fillStyle = C.g; c.beginPath(); c.moveTo(hxx - r * 0.1, hy - r * 0.24); c.quadraticCurveTo(hxx - r * 0.5, hy - r * 0.75, hxx - r * 0.85, hy - r * 0.5 + sw * 0.4); c.quadraticCurveTo(hxx - r * 0.45, hy - r * 0.45, hxx - r * 0.22, hy - r * 0.1); c.fill(); edge(c, 0.7); } // 葉のかざり
        const E = eyeCol(e, dead, C.e); eye(c, hxx + r * 0.3, hy - r * 0.07, r * 0.12, r * 0.14, E, e, dead); eye(c, hxx - r * 0.14, hy - r * 0.1, r * 0.12, r * 0.15, E, e, dead);
        arm(false); c.restore();
    };

    // ---------------- 🪲 かぶと（いわ・はがね） ----------------
    const rhino = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl), wp = e.wp || 0, cr = P.cr || 0, t = e.anim || 0, st = e.t === 'steelbeetle', E = eyeCol(e, dead, C.e);
        const seam = a => { c.strokeStyle = rgba(C.g, a); c.shadowBlur = 0; };
        if ((P.c || 0) > 0.5) { // まるまって転がる
            c.save(); c.translate(0, -r); c.rotate(e.roll || 0); c.fillStyle = rg(c, 0, 0, r * 1.1, C.h, C.d); c.beginPath();
            for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, q = r * (st ? (i % 4 === 0 ? 1.2 : 1.0) : 1.02 + Math.sin(i * 2.3) * 0.05); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.fill(); edge(c, 1.6);
            for (let i = 0; i < 5; i++) { const a = i * TAU / 5; c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * 0.68, a, a + 0.95); c.stroke(); c.beginPath(); c.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25); c.quadraticCurveTo(Math.cos(a + 0.3) * r * 0.6, Math.sin(a + 0.3) * r * 0.6, Math.cos(a) * r, Math.sin(a) * r); c.stroke(); if (st) { seam(0.6); c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r * 0.45, a, a + 0.7); c.stroke(); } else { c.fillStyle = rgba(C.g, 0.6); ell(c, Math.cos(a + 0.5) * r * 0.82, Math.sin(a + 0.5) * r * 0.82, r * 0.16, r * 0.09, a); c.fill(); } }
            c.restore(); return;
        }
        for (const s of [1, 0]) for (let i = 0; i < 3; i++) {
            const h0 = -r * 0.6 + i * r * 0.58, ph = wp * 0.7 + i * 2.1 + s * Math.PI, k = dead ? 0 : Math.sin(ph) * r * 0.25, lift = dead ? 0 : Math.max(0, Math.cos(ph)) * 5;
            leg(c, [h0, -r * 0.5 + cr], [h0 + r * 0.3 + k * 0.5, -r * 0.42 - lift + cr * 0.4], [h0 + r * 0.16 + k, -lift * 0.3], s ? 4 : 5.2, s ? C.l : C.d, s ? null : rgba(C.h, 0.35));
        }
        c.save(); c.translate(0, -r * 0.6 + cr); c.rotate((P.lean || 0) + (e.pose === 'dizzy' ? Math.sin(t * 7) * 0.08 : 0));
        c.fillStyle = C.d; c.beginPath(); c.moveTo(-r * 1.2, r * 0.08); c.lineTo(r * 0.85, r * 0.1); c.lineTo(r * 0.7, r * 0.3); c.lineTo(-r * 0.95, r * 0.28); c.closePath(); c.fill();
        // 甲羅
        c.fillStyle = vg(c, -r * 1.15, r * 0.15, C.h, C.b); c.beginPath(); c.moveTo(-r * 1.34, r * 0.12);
        if (st) { c.lineTo(-r * 1.3, -r * 0.5); c.lineTo(-r * 0.75, -r * 1.02); c.lineTo(r * 0.1, -r * 1.1); c.lineTo(r * 0.72, -r * 0.72); c.lineTo(r * 0.9, -r * 0.1); }
        else { c.quadraticCurveTo(-r * 1.4, -r * 0.8, -r * 0.8, -r * 0.98); c.lineTo(-r * 0.55, -r * 1.2); c.lineTo(-r * 0.3, -r * 1.0); c.lineTo(0, -r * 1.16); c.quadraticCurveTo(r * 0.75, -r * 0.95, r * 0.88, -r * 0.15); }
        c.lineTo(r * 0.8, r * 0.14); c.closePath(); c.fill(); edge(c, 1.4);
        if (st) {
            c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.4; for (const x of [-0.75, -0.1, 0.45]) { c.beginPath(); c.moveTo(r * x, -r * 1.02); c.lineTo(r * (x - 0.12), r * 0.1); c.stroke(); }
            const gl2 = 0.45 + Math.sin(t * 4) * 0.2 + (e.warn ? 0.3 : 0); seam(gl2); c.lineWidth = 1.3; for (const x of [-0.72, -0.07, 0.48]) { c.beginPath(); c.moveTo(r * x, -r * 0.85); c.lineTo(r * (x - 0.09), -r * 0.05); c.stroke(); } // すき間から見える火
            c.fillStyle = 'rgba(230,238,246,0.65)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(-r * 1.12 + i * r * 0.235, -r * (0.02 + (i % 2) * 0.03), 1.4, 0, TAU); c.fill(); }
            c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-r * 0.72, -r * 0.96); c.lineTo(r * 0.08, -r * 1.04); c.stroke();
        } else {
            c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-r * 1.25, -r * 0.32); c.lineTo(-r * 0.7, -r * 0.5); c.lineTo(-r * 0.3, -r * 0.38); c.lineTo(r * 0.2, -r * 0.55); c.lineTo(r * 0.7, -r * 0.35); c.moveTo(-r * 0.3, -r * 0.38); c.lineTo(-r * 0.42, -r * 0.05); c.moveTo(-r * 0.7, -r * 0.5); c.lineTo(-r * 0.62, -r * 0.85); c.stroke(); // ひび
            c.fillStyle = rgba(C.g, 0.75); for (const [x, y, w] of [[-0.95, -0.78, 0.3], [-0.2, -1.02, 0.24], [0.35, -0.86, 0.2]]) { ell(c, r * x, r * y, r * w, r * 0.09, -0.15); c.fill(); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(r * (x - w * 0.6 + i * w * 0.6), r * (y - 0.06), r * 0.05, 0, TAU); c.fill(); } } // 苔
        }
        // 頭と角
        c.save(); c.translate(r * 0.8, -r * 0.3); c.rotate(P.h || 0);
        if (st) { // 2本の はさみ角
            for (const s of [1, 0]) { c.fillStyle = s ? C.b : vg(c, -r, r * 0.2, '#ffffff', C.m); c.save(); if (s) c.translate(-2, -5); c.beginPath(); c.moveTo(r * 0.35, -r * 0.18); c.quadraticCurveTo(r * 1.0, -r * 0.5, r * 1.5, -r * (s ? 0.75 : 0.45)); c.lineTo(r * 1.28, -r * (s ? 0.42 : 0.2)); c.lineTo(r * 1.08, -r * (s ? 0.5 : 0.28)); c.lineTo(r * 0.98, -r * 0.12); c.quadraticCurveTo(r * 0.7, -r * 0.02, r * 0.38, r * 0.14); c.closePath(); c.fill(); edge(c, 1); c.restore(); }
        } else { c.fillStyle = vg(c, -r * 1.2, r * 0.1, '#e8dcc0', C.m); c.beginPath(); c.moveTo(r * 0.38, -r * 0.2); c.quadraticCurveTo(r * 1.3, -r * 0.28, r * 1.28, -r * 1.25); c.quadraticCurveTo(r * 1.62, -r * 0.1, r * 0.45, r * 0.16); c.closePath(); c.fill(); edge(c, 1.1); c.strokeStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(r * (0.72 + i * 0.22), -r * (0.2 + i * 0.09)); c.lineTo(r * (0.8 + i * 0.24), r * (0.04 - i * 0.12)); c.stroke(); } }
        c.fillStyle = vg(c, -r * 0.3, r * 0.3, C.b, C.d); ell(c, r * 0.24, 0, r * 0.4, r * 0.32); c.fill(); edge(c);
        eye(c, r * 0.36, -r * 0.08, 3, 2.4, E, e, dead);
        c.restore(); c.restore();
    };

    // ---------------- 🕷 くも（かげ・どく） ----------------
    const spider = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl), t = e.anim || 0, s = P.s == null ? 0.4 : P.s, cr = P.cr || 0, gnd = P.g || 0, po = e.t === 'poisonspider', cy = -r * 1.0 + cr, warn = e.warn;
        if (!po && !dead) for (let i = 0; i < 4; i++) { const a = t * 0.8 + i * 1.6; glow(c, Math.cos(a) * r * 0.7, cy + Math.sin(a * 1.3) * r * 0.4, r * 1.1, '#1a1426', 0.45); } // 影のもや
        const legs = side => { for (let i = 0; i < 4; i++) {
            const wig = dead ? 0 : Math.sin(t * (warn ? 18 : 5) + i * 1.3 + side) * (warn ? 0.12 : 0.05), sp = s + wig, hx0 = side * r * 0.1 + (i - 1.5) * r * 0.12;
            const kx = side * (r * 0.55 + i * r * 0.24) * (0.75 + 0.45 * sp), ky = cy - r * (0.85 - i * 0.08) * (sp >= 0 ? 1 : -0.5) - (sp < 0 ? r * 0.6 : 0), fx = side * (r * 0.85 + i * r * 0.34) * (0.65 + 0.5 * Math.abs(sp)), fy = lerp(cy + r * (0.6 + 0.1 * i) * (sp < 0 ? -1.4 : 1), 0, gnd);
            leg(c, [hx0, cy], [kx, ky], [fx, fy], side > 0 ? 3.4 : 2.6, side > 0 ? C.d : C.l, side > 0 ? rgba(C.h, 0.55) : null);
            if (po && side > 0) { c.fillStyle = rgba(C.g, 0.75); c.beginPath(); c.arc(kx, ky, 2.2, 0, TAU); c.fill(); c.strokeStyle = C.d; c.lineWidth = 1.2; for (let j = 1; j < 3; j++) { const q = j / 3, bx = lerp(kx, fx, q), by = lerp(ky, fy, q); c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + side * 5, by - 4); c.stroke(); } } // とげの足
            else if (side > 0) { c.fillStyle = C.m; c.beginPath(); c.arc(fx, fy, 1.4, 0, TAU); c.fill(); }
        } };
        legs(-1);
        c.save(); c.translate(-r * 0.5, cy - r * 0.05); c.rotate(P.tilt || 0);
        const pulse = e.pose === 'brood' ? 1 + Math.sin(t * 14) * 0.07 : 1 + (dead ? 0 : Math.sin(t * 2.2) * 0.02), R1 = r * (po ? 1.02 : 0.9) * pulse, R2 = r * (po ? 0.9 : 0.74) * pulse;
        if (po) glow(c, -r * 0.15, 0, r * 1.5, C.g, 0.22 + (warn ? 0.2 : 0));
        c.fillStyle = rg(c, -r * 0.1, 0, r * 1.05, po ? '#8c9e58' : C.h, C.d); ell(c, -r * (po ? 0.12 : 0), 0, R1, R2); c.fill(); edge(c, 1.2);
        if (po) { // 毒の袋: あわが上がる・どくろのもよう
            c.save(); ell(c, -r * 0.12, 0, R1, R2); c.clip(); c.fillStyle = rgba(C.g, 0.35); c.fillRect(-r * 1.3, r * 0.05 + Math.sin(t * 2) * 2, r * 2.6, r * 1.2); for (let i = 0; i < 6; i++) { const k = (t * 0.5 + i * 0.37) % 1; c.fillStyle = rgba('#f0ffc0', 0.5 * (1 - k)); c.beginPath(); c.arc(-r * 0.8 + i * r * 0.27, r * (0.6 - k * 1.0), 1.5 + (i % 3), 0, TAU); c.fill(); } c.restore();
            c.fillStyle = rgba(C.d, 0.8); poly(c, [[-r * 0.52, -r * 0.34], [-r * 0.2, -r * 0.16], [-r * 0.24, r * 0.02], [-r * 0.44, -r * 0.06]]); c.closePath(); c.fill(); poly(c, [[r * 0.28, -r * 0.34], [-r * 0.04, -r * 0.16], [0, r * 0.02], [r * 0.2, -r * 0.06]]); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = rgba(C.d, 0.7); for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-r * 0.3 + i * r * 0.12, r * 0.2); c.lineTo(-r * 0.27 + i * r * 0.1, r * 0.46); c.stroke(); } // つり上がった目と きばのもよう
        } else { // お面のような白いもよう
            c.fillStyle = rgba(C.m, 0.8); c.beginPath(); c.moveTo(-r * 0.5, -r * 0.3); c.quadraticCurveTo(-r * 0.1, -r * 0.52, r * 0.3, -r * 0.3); c.quadraticCurveTo(r * 0.24, r * 0.2, -r * 0.1, r * 0.42); c.quadraticCurveTo(-r * 0.46, r * 0.2, -r * 0.5, -r * 0.3); c.fill();
            c.fillStyle = C.d; ell(c, -r * 0.28, -r * 0.1, r * 0.1, r * 0.17, 0.25); c.fill(); ell(c, r * 0.08, -r * 0.1, r * 0.1, r * 0.17, -0.25); c.fill(); c.strokeStyle = C.d; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-r * 0.1, r * 0.05); c.lineTo(-r * 0.1, r * 0.3); c.stroke();
        }
        if (e.pose === 'aimweb' || e.pose === 'shoot') { glow(c, -r * 0.85, r * 0.2, 12, po ? C.g : '#e6e1f5', 0.7); c.fillStyle = '#f4f0ff'; c.beginPath(); c.arc(-r * 0.85, r * 0.2, 3 + Math.sin(t * 20), 0, TAU); c.fill(); }
        c.restore();
        legs(1);
        c.fillStyle = vg(c, cy - r * 0.4, cy + r * 0.5, C.h, C.d); ell(c, r * 0.35, cy + r * 0.05, r * 0.52, r * 0.42); c.fill(); edge(c);
        // きば
        c.fillStyle = C.m; const op = e.st === 'act' ? 0.16 : 0; for (const q of [0, 1]) { c.beginPath(); c.moveTo(r * (0.62 + q * 0.16), cy + r * 0.28); c.quadraticCurveTo(r * (0.85 + q * 0.16 + op), cy + r * 0.45, r * (0.68 + q * 0.14 - op), cy + r * 0.78); c.lineTo(r * (0.56 + q * 0.16), cy + r * 0.36); c.fill(); edge(c, 0.7); }
        if (po && !dead) { const k = (t * 0.9) % 1; c.fillStyle = rgba(C.g, 0.9 * (1 - k)); ell(c, r * 0.72, cy + r * (0.85 + k * 0.7), 1.8, 2.8); c.fill(); }
        const E = eyeCol(e, dead, C.e); for (const [ex, ey, er] of [[0.7, -0.08, 3], [0.5, -0.2, 2.3], [0.8, 0.12, 1.9], [0.5, 0.04, 1.8]]) eye(c, r * ex, cy + r * ey, er, er, E, e, dead);
    };

    // ---------------- 🐝 はち（はりばち・女王） ----------------
    const hornet = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl), t = e.anim || 0, qb = e.t === 'queenbee';
        c.save(); c.translate(0, -r); c.rotate((P.lean || 0) + (dead ? 0 : Math.sin(t * 3) * 0.04));
        const flap = dead ? 0.2 : Math.sin(t * 46) * 0.55;
        const wing = (k, a, back) => { c.save(); c.translate(-r * 0.05, -r * 0.3); c.rotate(-a); const L = r * 1.75 * k; const G = c.createLinearGradient(0, 0, -L, 0); G.addColorStop(0, rgba(C.g, back ? 0.22 : 0.4)); G.addColorStop(1, 'rgba(225,232,245,0.12)'); c.fillStyle = G; c.strokeStyle = 'rgba(235,238,248,0.5)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-L * 0.4, -r * 0.5 * k, -L, -r * 0.12); c.quadraticCurveTo(-L * 0.75, r * 0.36 * k, 0, r * 0.08); c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(-L * 0.85, -r * 0.04); c.moveTo(-L * 0.3, -r * 0.06); c.lineTo(-L * 0.62, r * 0.16); c.moveTo(-L * 0.45, -r * 0.05); c.lineTo(-L * 0.72, -r * 0.22); c.stroke(); c.restore(); };
        wing(qb ? 1.2 : 1, -0.75 + flap, true); if (qb) wing(1.0, -0.35 + flap * 0.8, true);
        c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const sx = -r * 0.15 + i * r * 0.2, sw = dead ? 0 : Math.sin(t * 4 + i) * 2; leg(c, [sx, r * 0.25], [sx - r * 0.12 + sw, r * 0.6], [sx - r * 0.26 + sw, r * 1.0], 2.2, C.l); }
        // おなか
        const abA = Math.PI - 0.35 - (P.ab || 0) * 1.4, L = qb ? 1.25 : 1;
        c.save(); c.translate(-r * 0.32, r * 0.05); c.rotate(abA);
        c.fillStyle = C.m; c.beginPath(); c.moveTo(r * 1.38 * L, -r * 0.1); c.lineTo(r * (qb ? 2.15 : 2.1), 0); c.lineTo(r * 1.38 * L, r * 0.1); c.fill(); edge(c, 0.8); // 針
        if (e.st === 'act') glow(c, r * 2 * (qb ? 1.04 : 1), 0, 12, '#fff2cc', 0.6);
        c.save(); ell(c, r * 0.74 * L, 0, r * 0.8 * L, r * (qb ? 0.5 : 0.43)); c.fillStyle = vg(c, -r * 0.5, r * 0.5, C.h, C.b); c.fill(); c.clip();
        c.fillStyle = C.d; for (let i = 0; i < 4; i++) { const sx = r * (0.3 + i * 0.36) * L; c.beginPath(); c.moveTo(sx, -r * 0.6); c.quadraticCurveTo(sx + r * 0.14, 0, sx, r * 0.6); c.lineTo(sx + r * 0.15, r * 0.6); c.quadraticCurveTo(sx + r * 0.3, 0, sx + r * 0.15, -r * 0.6); c.fill(); }
        if (qb) { c.fillStyle = rgba('#ffdc8a', 0.5 + Math.sin(t * 3) * 0.15); for (let i = 0; i < 4; i++) { c.beginPath(); for (let j = 0; j < 6; j++) { const a = j * TAU / 6; c.lineTo(r * (0.52 + i * 0.36) * L + Math.cos(a) * 3, Math.sin(a) * 3); } c.fill(); } } // 蜜の小部屋
        c.restore(); ell(c, r * 0.74 * L, 0, r * 0.8 * L, r * (qb ? 0.5 : 0.43)); edge(c, 1.2); c.restore();
        wing(qb ? 1.25 : 1.05, -1.0 + flap, false);
        // むね・えり
        c.fillStyle = rg(c, 0, 0, r * 0.55, C.h, C.d); ell(c, 0, 0, r * 0.48, r * 0.42); c.fill(); edge(c);
        c.strokeStyle = qb ? '#e8d4b0' : C.h; c.lineWidth = qb ? 2 : 1.2; for (let i = 0; i < (qb ? 12 : 7); i++) { const a = -1.9 + i * (qb ? 0.3 : 0.42), q = qb ? 0.36 : 0.16; c.beginPath(); c.moveTo(r * 0.28 + Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.3); c.lineTo(r * 0.24 + Math.cos(a) * r * (0.22 + q), Math.sin(a) * r * (0.3 + q)); c.stroke(); }
        if (!qb) { c.fillStyle = C.m; poly(c, [[-r * 0.25, -r * 0.34], [r * 0.05, -r * 0.62], [r * 0.25, -r * 0.3]]); c.fill(); edge(c, 0.8); } // 肩の板
        c.strokeStyle = C.l; c.lineWidth = 1.3; c.beginPath(); c.moveTo(r * 0.6, -r * 0.3); c.quadraticCurveTo(r * 0.8, -r * 0.85, r * 1.1, -r * 0.85 + Math.sin(t * 5) * 2); c.moveTo(r * 0.52, -r * 0.3); c.quadraticCurveTo(r * 0.6, -r * 0.9, r * 0.85, -r * 1.0 - Math.sin(t * 5) * 2); c.stroke();
        c.fillStyle = vg(c, -r * 0.35, r * 0.25, C.h, C.b); ell(c, r * 0.56, -r * 0.06, r * 0.33, r * 0.3); c.fill(); edge(c);
        if (qb) { c.fillStyle = '#c4a05c'; poly(c, [[r * 0.3, -r * 0.3], [r * 0.26, -r * 0.72], [r * 0.44, -r * 0.5], [r * 0.56, -r * 0.85], [r * 0.68, -r * 0.5], [r * 0.88, -r * 0.68], [r * 0.8, -r * 0.26]]); c.closePath(); c.fill(); edge(c, 0.9); glow(c, r * 0.56, -r * 0.5, 7, '#ff9a7a', 0.8); } // かんむり
        c.strokeStyle = C.l; c.lineWidth = 2; const mo = e.st === 'act' ? 0.5 : 0.15; c.beginPath(); c.moveTo(r * 0.78, r * 0.1); c.quadraticCurveTo(r * 1.05, r * 0.1, r * 0.98, r * (0.24 + mo * 0.3)); c.moveTo(r * 0.7, r * 0.17); c.quadraticCurveTo(r * 0.9, r * 0.3, r * 0.82, r * (0.36 + mo * 0.2)); c.stroke();
        eye(c, r * 0.63, -r * 0.12, r * 0.15, r * 0.19, eyeCol(e, dead, C.e), e, dead);
        c.restore();
    };

    // ---------------- 🦂 さそり（よろい・砂の王） ----------------
    const scorpion = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl), t = e.anim || 0, wp = e.wp || 0, cr = P.cr || 0, und = clamp(P.und || 0, 0, 1), sk = e.t === 'sandking';
        if (und > 0.05) { c.fillStyle = sk ? '#6d5c3c' : '#3a3128'; c.beginPath(); c.moveTo(-r * (0.9 + und), 1); c.quadraticCurveTo(-r * 0.3, -6 - und * 8, 0, -5 - und * 9 - Math.sin(t * 20) * 1.5); c.quadraticCurveTo(r * 0.4, -5 - und * 7, r * (0.9 + und), 1); c.fill(); }
        c.save(); c.beginPath(); c.rect(-r * 12, -r * 12, r * 24, r * 12 + 1); c.clip(); c.translate(0, und * r * 1.9); c.rotate(P.lean || 0);
        const by = -r * 0.52 + cr * 0.5;
        for (const s of [1, 0]) for (let i = 0; i < 4; i++) { const h0 = -r * 0.6 + i * r * 0.34 + s * 4, ph = wp + i * 1.6 + s * 2, k = dead ? 0 : Math.sin(ph) * r * 0.22, lift = dead ? 0 : Math.max(0, Math.cos(ph)) * 3; leg(c, [h0, by + 2], [h0 + k * 0.5 - r * 0.2, by - r * 0.32 - lift], [h0 + k - r * 0.42, -lift], s ? 2.4 : 3.2, s ? C.l : C.d, s ? null : rgba(C.h, 0.4)); }
        // しっぽ
        const T = P.tail || 0, reach = e.reach || r * 3, b0 = [-r * 0.95, by - r * 0.05];
        const P0 = { e: [-r * 0.15, by - r * 1.6], c: [-r * 1.8, by - r * 1.9] }, P1 = { e: [r * 0.25, by - r * 2.35], c: [-r * 1.55, by - r * 2.95] }, P2 = { e: [reach, -5], c: [reach * 0.35, by - r * 3.2] }, mp = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
        const te = T <= 1 ? mp(P0.e, P1.e, T) : mp(P1.e, P2.e, clamp((T - 1) / 1.2, 0, 1)), tc = T <= 1 ? mp(P0.c, P1.c, T) : mp(P1.c, P2.c, clamp((T - 1) / 1.2, 0, 1)), q = k => [(1 - k) * (1 - k) * b0[0] + 2 * (1 - k) * k * tc[0] + k * k * te[0], (1 - k) * (1 - k) * b0[1] + 2 * (1 - k) * k * tc[1] + k * k * te[1]];
        for (let i = 0; i <= 10; i++) { const [x, y] = q(i / 10), [x2, y2] = q(Math.min(1, i / 10 + 0.03)), a = Math.atan2(y2 - y, x2 - x), rr = r * (0.31 - i * 0.015); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = vg(c, -rr, rr, i % 2 ? C.h : C.b, C.d); c.beginPath(); c.moveTo(-rr * 0.9, -rr * 0.75); c.lineTo(rr * 0.9, -rr); c.lineTo(rr * 1.05, rr); c.lineTo(-rr * 0.9, rr * 0.75); c.closePath(); c.fill(); edge(c, 0.9); if (sk && i % 3 === 1) { c.fillStyle = '#b5975a'; c.fillRect(-1.5, -rr, 3.4, rr * 2); } c.restore(); }
        const [px2, py2] = q(0.9), sa = Math.atan2(te[1] - py2, te[0] - px2); c.save(); c.translate(te[0], te[1]); c.rotate(sa);
        if (e.st === 'act' && T > 1.3) glow(c, r * 0.4, 0, 16, C.g, 0.7);
        c.fillStyle = rg(c, 2, 0, r * 0.36, C.h, C.b); ell(c, 2, 0, r * 0.3, r * 0.22); c.fill(); edge(c); c.fillStyle = C.m; c.beginPath(); if (sk) { c.moveTo(r * 0.2, -r * 0.2); c.quadraticCurveTo(r * 0.85, -r * 0.2, r * 0.9, r * 0.34); c.quadraticCurveTo(r * 0.55, r * 0.08, r * 0.2, r * 0.16); } else { c.moveTo(r * 0.24, -r * 0.1); c.quadraticCurveTo(r * 0.62, -r * 0.08, r * 0.6, r * 0.28); c.quadraticCurveTo(r * 0.42, r * 0.06, r * 0.22, r * 0.1); } c.fill(); edge(c, 0.8); c.restore();
        // からだの よろい
        c.fillStyle = vg(c, by - r * 0.5, by + r * 0.35, C.h, C.d); ell(c, -r * 0.3, by, r * 0.9, r * 0.4); c.fill(); edge(c, 1.2);
        for (let i = 0; i < 5; i++) { const x = -r * 1.0 + i * r * 0.3; c.fillStyle = i % 2 ? C.b : C.h; c.beginPath(); c.moveTo(x, by - r * 0.3); c.quadraticCurveTo(x + r * 0.16, by - r * (sk ? 0.72 : 0.6), x + r * 0.34, by - r * 0.3); c.quadraticCurveTo(x + r * 0.16, by - r * 0.2, x, by - r * 0.3); c.fill(); edge(c, 0.9); }
        c.fillStyle = vg(c, by - r * 0.4, by + r * 0.3, C.h, C.b); ell(c, r * 0.46, by - r * 0.06, r * 0.44, r * 0.34); c.fill(); edge(c);
        if (sk) { // 王のかんむり・布・砂がこぼれる
            c.fillStyle = '#b5975a'; poly(c, [[r * 0.18, by - r * 0.34], [r * 0.1, by - r * 0.85], [r * 0.3, by - r * 0.6], [r * 0.46, by - r * 1.0], [r * 0.6, by - r * 0.58], [r * 0.82, by - r * 0.78], [r * 0.76, by - r * 0.28]]); c.closePath(); c.fill(); edge(c, 0.9); c.fillStyle = '#5fb8b0'; c.beginPath(); c.arc(r * 0.46, by - r * 0.52, 2.6, 0, TAU); c.fill();
            c.fillStyle = 'rgba(122,60,48,0.85)'; c.beginPath(); c.moveTo(-r * 0.85, by + r * 0.1); c.lineTo(r * 0.05, by + r * 0.16); c.lineTo(-r * 0.08, by + r * 0.5 + Math.sin(t * 3) * 1.5); c.lineTo(-r * 0.3, by + r * 0.36); c.lineTo(-r * 0.52, by + r * 0.52); c.lineTo(-r * 0.75, by + r * 0.34); c.closePath(); c.fill(); edge(c, 0.8);
            if (!dead) { c.fillStyle = 'rgba(222,200,150,0.6)'; for (let i = 0; i < 5; i++) { const k = (t * 1.3 + i * 0.21) % 1; c.fillRect(-r * 0.8 + i * r * 0.35, by - r * 0.1 + k * r * 0.6, 1.6, 2.4); } }
        }
        const E = eyeCol(e, dead, C.e); eye(c, r * 0.64, by - r * 0.2, 2.6, 2.6, E, e, dead); eye(c, r * 0.46, by - r * 0.26, 2.1, 2.1, E, e, dead);
        const cl = P.cl || 0, K = sk ? 1.35 : 1.15;
        const claw = back => {
            const ext = r * (0.6 + 0.55 * Math.max(0, cl)), lift = cl < 0 ? -cl * r * 0.65 : 0, open = cl < 0.5 ? 0.5 : 0.08, oy = back ? -r * 0.1 : r * 0.06, s0 = [r * 0.65, by + oy], el = [s0[0] + ext * 0.45, s0[1] - r * 0.3 - lift * 0.6], hd = [s0[0] + ext, s0[1] - lift];
            leg(c, s0, el, hd, back ? 4 : 5, back ? C.l : C.b, back ? null : rgba(C.h, 0.5));
            c.save(); c.translate(hd[0], hd[1]); c.fillStyle = back ? C.d : vg(c, -r * 0.25, r * 0.25, C.h, C.b);
            for (const s of [-1, 1]) { c.save(); c.rotate(s * open * (s < 0 ? 1 : 0.6)); c.beginPath(); c.moveTo(-r * 0.12, 0); c.quadraticCurveTo(r * 0.2 * K, s * r * 0.36 * K, r * 0.82 * K, s * r * 0.06); c.quadraticCurveTo(r * 0.4 * K, s * r * 0.04, r * 0.1, 0); c.closePath(); c.fill(); edge(c, 0.9); c.restore(); }
            c.restore();
        };
        claw(true); claw(false); c.restore();
    };

    // ---------------- 🦋 灯喰い蛾: 羽に大きな目のもよう・ふわふわのえり・灯の粉 ----------------
    //   w: 羽の開き（−1 下ろす … 0 … 1 高く上げる）・sp: 大きく広げる 0〜1・lean・gl: 光
    const moth = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl, 'moth'), t = e.anim || 0, w = (P.w || 0) + (dead ? 0 : Math.sin(t * (e.st === 'act' ? 22 : 8)) * 0.22), sp = P.sp || 0, gl = P.gl || 0;
        c.save(); c.translate(0, -r); c.rotate((P.lean || 0) + (dead ? 0 : Math.sin(t * 1.7) * 0.05));
        if (gl > 0.05 && !e.warn) glow(c, 0, 0, r * (2.2 + gl * 1.6), C.g, 0.14 + gl * 0.22);
        const wing = (back) => {
            c.save(); c.translate(-r * 0.1, -r * 0.15); c.rotate(w * 0.5 - 0.12 + (back ? 0.2 : 0)); const S = (1 + sp * 0.22) * (back ? 0.94 : 1), B1 = back ? C.d : C.b, B2 = back ? C.b : C.h;
            // うしろ羽
            c.save(); c.rotate(0.55); const g2 = c.createLinearGradient(0, 0, -r * 1.7, r * 0.6); g2.addColorStop(0, B2); g2.addColorStop(1, B1); c.fillStyle = g2; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-r * 0.6 * S, -r * 0.35, -r * 1.75 * S, -r * 0.1, -r * 1.7 * S, r * 0.55); c.lineTo(-r * 1.42 * S, r * 0.5); c.lineTo(-r * 1.35 * S, r * 0.82); c.lineTo(-r * 1.05 * S, r * 0.62); c.bezierCurveTo(-r * 0.7 * S, r * 0.8, -r * 0.2, r * 0.45, 0, 0); c.fill(); edge(c, 1);
            c.fillStyle = rgba(C.m, 0.5); ell(c, -r * 1.05 * S, r * 0.25, r * 0.2, r * 0.17); c.fill(); c.fillStyle = rgba(C.d, 0.9); c.beginPath(); c.arc(-r * 1.05 * S, r * 0.25, r * 0.09, 0, TAU); c.fill(); c.restore();
            // まえ羽
            const g1 = c.createLinearGradient(0, 0, -r * 1.6, -r * 1.6); g1.addColorStop(0, B2); g1.addColorStop(0.6, B1); g1.addColorStop(1, C.d); c.fillStyle = g1; c.beginPath(); c.moveTo(r * 0.1, 0); c.bezierCurveTo(-r * 0.1, -r * 1.1 * S, -r * 1.1 * S, -r * 2.15 * S, -r * 2.05 * S, -r * 1.95 * S); c.quadraticCurveTo(-r * 1.95 * S, -r * 1.5 * S, -r * 2.1 * S, -r * 1.15 * S); c.lineTo(-r * 1.8 * S, -r * 0.95 * S); c.lineTo(-r * 1.75 * S, -r * 0.6 * S); c.bezierCurveTo(-r * 1.2 * S, -r * 0.2, -r * 0.5, 0, r * 0.1, 0); c.fill(); edge(c, 1.1);
            c.strokeStyle = 'rgba(20,14,26,0.35)'; c.lineWidth = 0.9; for (const [x, y] of [[-1.85, -1.7], [-1.9, -1.2], [-1.6, -0.72], [-1.1, -1.8]]) { c.beginPath(); c.moveTo(0, -r * 0.05); c.quadraticCurveTo(r * x * 0.45, r * y * 0.6, r * x * S, r * y * S); c.stroke(); }
            c.strokeStyle = rgba(C.m, 0.4); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-r * 1.0 * S, -r * 1.72 * S); c.quadraticCurveTo(-r * 1.5 * S, -r * 1.1 * S, -r * 1.35 * S, -r * 0.48 * S); c.stroke();
            // 目のもよう（灯が中で光る）
            const ex = -r * 1.1 * S, ey = -r * 1.02 * S; if (!dead) glow(c, ex, ey, r * 0.75, C.g, 0.22 + gl * 0.45); c.fillStyle = rgba(C.m, 0.9); ell(c, ex, ey, r * 0.34, r * 0.3, -0.6); c.fill(); c.fillStyle = C.d; ell(c, ex, ey, r * 0.25, r * 0.22, -0.6); c.fill(); c.fillStyle = dead ? '#555' : C.g; c.beginPath(); c.arc(ex, ey, r * 0.11, 0, TAU); c.fill(); c.restore();
        };
        wing(true);
        for (let i = 0; i < 3; i++) { const sx = -r * 0.05 + i * r * 0.14, sw = dead ? 0 : Math.sin(t * 3 + i) * 2; leg(c, [sx, r * 0.2], [sx + r * 0.08 + sw, r * 0.5], [sx - r * 0.05 + sw, r * 0.82], 2, C.l); }
        c.save(); c.translate(-r * 0.1, r * 0.1); c.rotate(2.2 - (P.lean || 0) * 0.5); c.fillStyle = vg(c, -r * 0.35, r * 0.35, C.b, C.h); ell(c, r * 0.62, 0, r * 0.72, r * 0.3); c.fill(); edge(c); c.strokeStyle = rgba(C.d, 0.7); c.lineWidth = 1.2; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(r * 0.26 * i, -r * 0.27); c.quadraticCurveTo(r * 0.26 * i + 3, 0, r * 0.26 * i, r * 0.27); c.stroke(); } c.restore();
        wing(false);
        // ふわふわのえり
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = r * (0.42 + (i % 2) * 0.08); c.fillStyle = i % 2 ? C.m : C.h; c.save(); c.translate(r * 0.12 + Math.cos(a) * q * 0.45, -r * 0.05 + Math.sin(a) * q * 0.5); c.rotate(a); ell(c, r * 0.12, 0, r * 0.22, r * 0.1); c.fill(); c.restore(); }
        c.fillStyle = rg(c, r * 0.42, -r * 0.2, r * 0.36, C.h, C.b); ell(c, r * 0.42, -r * 0.2, r * 0.3, r * 0.28); c.fill(); edge(c);
        for (const s of [0, 1]) { c.save(); c.translate(r * 0.48, -r * 0.42); c.rotate(-1.05 + s * 0.45 + (dead ? 0.6 : Math.sin(t * 2 + s) * 0.06)); c.strokeStyle = C.m; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.5, -r * 0.12, r * 0.95, r * 0.1); c.stroke(); c.lineWidth = 0.9; for (let i = 1; i < 8; i++) { const x = r * 0.12 * i, h = r * 0.2 * Math.sin(i / 8 * Math.PI); c.beginPath(); c.moveTo(x, -r * 0.05); c.lineTo(x + 3, -r * 0.05 - h); c.moveTo(x, -r * 0.03); c.lineTo(x + 3, h); c.stroke(); } c.restore(); } // くしの形の触角
        eye(c, r * 0.54, -r * 0.2, r * 0.13, r * 0.15, eyeCol(e, dead, C.e), e, dead);
        if (!dead) for (let i = 0; i < 7; i++) { const k = (t * 0.45 + i * 0.143) % 1; c.fillStyle = rgba(C.g, 0.75 * (1 - k)); c.beginPath(); c.arc(-r * 1.6 + i * r * 0.42 + Math.sin(t * 2 + i) * 5, -r * 0.7 + k * r * 2.3, 1.5 - k * 0.7, 0, TAU); c.fill(); } // 灯の粉
        c.restore();
    };

    // ---------------- ⛓ 鎖むかで: 通ったあとを体がついてくる（e.hist = deep.js が おぼえる頭の通り道） ----------------
    //   h: 頭の上げ方（− で上げる）・op: あごの開き・und: 地面の下 0〜1
    const centi = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl, 'centi'), t = e.anim || 0, f = e.face || 1, N = 13, SP = r * 0.66, und = clamp(P.und || 0, 0, 1), H = e.hist && e.hist.length > 1 ? e.hist : null;
        // 頭から i 番目の ふしの場所（通り道を たどる）
        const seg = []; let hx0 = e.x, hy0 = e.y - r * 0.62, k = 0, need = SP, px = hx0, py = hy0;
        if (H) { for (let i = 0; i < H.length && seg.length < N; i++) { let q = H[i], d = Math.hypot(q.x - px, q.y - py); while (d >= need && seg.length < N) { const u = need / d; px += (q.x - px) * u; py += (q.y - py) * u; seg.push([px, py]); d -= need; need = SP; } need -= d; px = q.x; py = q.y; } }
        while (seg.length < N) { const L = seg[seg.length - 1] || [hx0, hy0]; seg.push([L[0] - f * SP, L[1]]); }
        const loc = seg.map(([x, y], i) => [(x - e.x) * f, y - e.y - (dead ? 0 : Math.max(0, Math.sin(t * 5 - i * 0.9)) * (e.ya > 2 ? 0 : 2.4))]);
        const lf = Math.max(0, -(P.h || 0)) * r * 1.25 * (e.ya > 2 ? 0 : 1); for (let i = 0; i < 4; i++) loc[i][1] -= lf * [0.82, 0.55, 0.28, 0.08][i]; // 頭をもち上げる
        if (und > 0.05) { c.fillStyle = '#332a2e'; c.beginPath(); c.moveTo(-r * (0.9 + und), 1); c.quadraticCurveTo(0, -12 - und * 12 - Math.sin(t * 22) * 2, r * (0.9 + und), 1); c.fill(); }
        c.save(); c.beginPath(); c.rect(-r * 20, -r * 20, r * 40, r * 20 + 1); c.clip(); c.translate(0, und * r * 1.7);
        for (let i = N - 1; i >= 0; i--) {
            const [x, y] = loc[i], A = i ? loc[i - 1] : [0, -r * 0.62 - lf], a = Math.atan2(A[1] - y, A[0] - x), rr = r * (0.56 - i * 0.02), air = y < -r * 1.3;
            c.save(); c.translate(x, y); c.rotate(a);
            for (const s of [-1, 1]) { const ph = t * 12 - i * 1.1 + (s > 0 ? 1.5 : 0), sw = dead ? 0 : Math.sin(ph) * 5, L = r * (air ? 0.85 : 0.75); c.strokeStyle = s > 0 ? C.l : C.d; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, s * rr * 0.5); c.quadraticCurveTo(sw * 0.5 - 2, s * (rr + L * 0.35), sw - 4, s > 0 || air ? s * (rr + L * 0.55) : -(rr + L * 0.3)); c.stroke(); }
            if (i % 2) { // 体にまきついた鎖の輪
                c.fillStyle = vg(c, -rr, rr, C.h, C.d); ell(c, 0, 0, rr * 0.85, rr * 0.92); c.fill(); edge(c, 1); c.strokeStyle = C.m; c.lineWidth = 2.6; ell(c, 0, 0, rr * 0.42, rr * 1.02); c.stroke(); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 0.8; ell(c, 1.6, 0, rr * 0.42, rr * 1.02); c.stroke();
            } else { c.fillStyle = vg(c, -rr, rr, C.h, C.d); c.beginPath(); c.moveTo(-rr * 1.05, -rr * 0.7); c.quadraticCurveTo(0, -rr * 1.25, rr * 0.95, -rr * 0.82); c.lineTo(rr * 0.95, rr * 0.8); c.quadraticCurveTo(0, rr * 1.05, -rr * 1.05, rr * 0.65); c.closePath(); c.fill(); edge(c, 1.1); c.fillStyle = C.d; c.beginPath(); c.moveTo(-rr * 0.6, -rr * 0.9); c.lineTo(-rr * 1.3, -rr * 1.55); c.lineTo(rr * 0.1, -rr * 1.08); c.fill(); c.fillStyle = rgba(C.g, 0.55); c.beginPath(); c.arc(0, rr * 0.05, 1.9, 0, TAU); c.fill(); }
            if (i === N - 1) { c.strokeStyle = C.d; c.lineWidth = 2; c.beginPath(); c.moveTo(-rr, -2); c.quadraticCurveTo(-rr * 2.2, -6, -rr * 3, -rr); c.moveTo(-rr, 2); c.quadraticCurveTo(-rr * 2.2, 5, -rr * 3.1, rr * 0.8); c.stroke(); for (let j = 0; j < 3; j++) { c.strokeStyle = C.m; c.lineWidth = 1.6; ell(c, -rr * (1.4 + j * 0.75), j * 1.5, 4.2, 2.6, j % 2 ? 0.9 : 0); c.stroke(); } } // しっぽの鎖
            c.restore();
        }
        // 頭: 進む向きへ かたむく
        const dir = e.ya > 2 && H ? Math.atan2(-(loc[0][1] + r * 0.62), -loc[0][0]) * 0.9 : (P.h || 0);
        c.save(); c.translate(0, -r * 0.66 - lf); c.rotate(dir); const op = P.op == null ? 0.25 : P.op;
        c.strokeStyle = C.h; c.lineWidth = 1.8; for (const s of [-1, 1]) { const sw = dead ? 0 : Math.sin(t * 4 + s) * 5; c.beginPath(); c.moveTo(r * 0.4, -r * 0.35); c.quadraticCurveTo(r * 1.1, -r * 1.2 + s * 4, r * 1.75 + sw, -r * (0.9 + s * 0.25)); c.stroke(); }
        for (const s of [-1, 1]) { c.save(); c.translate(r * 0.62, s * r * 0.16); c.rotate(s * op); c.fillStyle = C.m; c.beginPath(); c.moveTo(-2, -s * 3); c.quadraticCurveTo(r * 0.75, -s * -r * 0.28, r * 0.95, -s * r * 0.24); c.quadraticCurveTo(r * 0.5, s * r * 0.02, -2, s * r * 0.12); c.fill(); edge(c, 1); c.restore(); }
        c.fillStyle = rg(c, r * 0.1, -r * 0.05, r * 0.85, C.h, C.d); c.beginPath(); c.moveTo(-r * 0.62, -r * 0.5); c.quadraticCurveTo(r * 0.2, -r * 0.86, r * 0.82, -r * 0.2); c.lineTo(r * 0.82, r * 0.24); c.quadraticCurveTo(r * 0.1, r * 0.66, -r * 0.62, r * 0.45); c.closePath(); c.fill(); edge(c, 1.3);
        c.fillStyle = C.m; poly(c, [[-r * 0.1, -r * 0.62], [-r * 0.5, -r * 1.05], [r * 0.2, -r * 0.6]]); c.fill(); edge(c, 0.8);
        c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-r * 0.3, -r * 0.55); c.quadraticCurveTo(-r * 0.1, 0, -r * 0.3, r * 0.48); c.stroke();
        const E = eyeCol(e, dead, C.e); eye(c, r * 0.42, -r * 0.2, r * 0.13, r * 0.1, E, e, dead); eye(c, r * 0.16, -r * 0.26, r * 0.08, r * 0.07, E, e, dead); eye(c, r * 0.6, -r * 0.02, r * 0.08, r * 0.07, E, e, dead);
        c.restore(); c.restore();
    };

    // ---------------- 🏮 灯をなくした者: 前に底へ下りた灯もり。やぶれたマント・割れた灯・長い剣 ----------------
    //   a: 剣の腕の向き・s: 剣の向き（腕から）・lean・cr・st 足の開き・gd 受けるかまえ 0〜1
    const hollow = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl, 'hollow'), t = e.anim || 0, wp = e.wp || 0, cr = P.cr || 0, S = r / 20, air = e.ya > 2, mv = dead || air ? 0 : Math.min(1, Math.abs(e.vx || 0) / 120), st = P.st || 0;
        c.save(); c.scale(S, S); const hip = -27 + cr, br = dead ? 0 : Math.sin(t * 2.2) * 0.8;
        if (!dead) for (let i = 0; i < 5; i++) { const k = (t * 0.5 + i * 0.2) % 1; c.fillStyle = rgba('#14121c', 0.4 * (1 - k)); c.beginPath(); c.arc(-8 + Math.sin(i * 9 + t) * 12, -6 - k * 52, 5 * (1 - k) + 1, 0, TAU); c.fill(); } // 体からもれる影
        // 足
        for (const s of [1, 0]) { const ph = wp * 1.2 + s * Math.PI, k = Math.sin(ph) * 11 * mv + (s ? -1 : 1) * st * 12, lift = Math.max(0, Math.cos(ph)) * 6 * mv; leg(c, [s ? -2 : 2, hip], [(s ? -1 : 3) + k * 0.6 + 4, hip * 0.5 - lift], [k + (s ? -4 : 2), -2 - lift], s ? 5 : 6, s ? C.l : C.d, null); c.fillStyle = s ? C.l : C.d; c.beginPath(); c.moveTo(k + (s ? -8 : -2), -lift); c.lineTo(k + (s ? 5 : 11), -lift); c.lineTo(k + (s ? 1 : 7), -5 - lift); c.lineTo(k + (s ? -7 : -1), -6 - lift); c.fill(); }
        c.save(); c.translate(0, hip); c.rotate(P.lean || 0);
        const cape = (col, n, off, w) => { const sw = dead ? 0 : Math.sin(t * 3 + off) * 2, back = clamp((e.vx || 0) * (e.face || 1) * 0.03, -10, 16); c.fillStyle = col; c.beginPath(); c.moveTo(-2, -33); c.quadraticCurveTo(-18 - back * 0.5, -14, -21 - back + sw, 18 - Math.max(0, back) * 0.6); for (let i = 0; i < n; i++) { const x = -21 - back + sw + (i + 1) * ((w || 25) + back) / n; c.lineTo(x - 3, (i % 2 ? 23 : 8) - Math.max(0, back) * 0.5 + Math.sin(t * 4 + i) * 1.5); } c.quadraticCurveTo(w ? 1 : 9, -8, w ? 3 : 6, -33); c.closePath(); c.fill(); edge(c, 0.9); };
        cape(C.l, 5, 0);
        // うしろの腕（割れた灯を下げる）
        const la = 1.5 - (P.gd || 0) * 1.3 + (dead ? 0 : Math.sin(t * 2) * 0.05), lx = 2 + Math.cos(la) * 14, ly = -27 + Math.sin(la) * 14; leg(c, [1, -28], [lx * 0.6 + 3, (ly - 28) * 0.5], [lx, ly], 5, C.d);
        // からだ・胸の板
        c.fillStyle = vg(c, -34, 6, C.b, C.d); c.beginPath(); c.moveTo(-8, 4); c.quadraticCurveTo(-11, -18, -7, -33); c.lineTo(8, -33); c.quadraticCurveTo(11, -16, 7, 4); c.lineTo(2, 10); c.lineTo(-1, 3); c.lineTo(-5, 11); c.closePath(); c.fill(); edge(c, 1);
        c.fillStyle = C.h; c.beginPath(); c.moveTo(-4, -30); c.quadraticCurveTo(5, -32, 9, -26); c.quadraticCurveTo(9, -18, 3, -13); c.quadraticCurveTo(-3, -19, -4, -30); c.fill(); edge(c, 0.9); c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(1, -30); c.lineTo(4, -24); c.lineTo(1, -20); c.stroke();
        c.strokeStyle = '#6a5a44'; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, -3); c.lineTo(9, -5); c.stroke();
        // 頭: フードと白い面
        c.save(); c.translate(2, -38 + br * 0.5); c.rotate((dead ? 0.5 : 0.06) - (P.lean || 0) * 0.5);
        c.fillStyle = vg(c, -16, 8, C.b, C.d); c.beginPath(); c.moveTo(-9, 7); c.quadraticCurveTo(-15, -6, -8, -14); c.quadraticCurveTo(-14, -19, -20, -15 + Math.sin(t * 2.5)); c.quadraticCurveTo(-9, -24, 2, -16); c.quadraticCurveTo(11, -12, 10, -2); c.lineTo(7, 7); c.closePath(); c.fill(); edge(c, 1);
        c.fillStyle = '#08070c'; ell(c, 3.4, -2.6, 6.6, 8.2); c.fill(); c.fillStyle = fl ? '#fff' : '#c9c4bc'; c.beginPath(); c.moveTo(0.5, -9); c.quadraticCurveTo(9.5, -9, 9.4, -2); c.quadraticCurveTo(9, 4, 5, 6); c.quadraticCurveTo(1.5, 3, 0.8, -1); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(6, -9); c.lineTo(4.4, -5.5); c.lineTo(6.4, -3.6); c.stroke();
        eye(c, 6.4, -2, 1.5, 2.2, eyeCol(e, dead, C.e), e, dead); c.fillStyle = '#16141c'; ell(c, 2.6, -2, 1, 2); c.fill(); c.restore();
        cape(rgba(C.b, fl ? 1 : 0.9), 4, 1.4, 17);
        c.save(); const gk = clamp(P.gd || 0, 0, 1); c.translate(lerp(10, lx, gk), lerp(-7, ly + 2, gk)); c.rotate(dead ? 0.8 : Math.sin(t * 2.4) * 0.16); c.strokeStyle = C.m; c.lineWidth = 1; c.beginPath(); c.arc(0, 2, 3, Math.PI, 0); c.stroke(); if (!dead) glow(c, 0, 10, 17, C.g, 0.4 + Math.sin(t * 9) * 0.08); c.fillStyle = '#2b2624'; c.fillRect(-5, 3, 10, 2.4); c.fillRect(-5, 15, 10, 2.4); c.fillStyle = rgba(C.g, dead ? 0.1 : 0.55); c.fillRect(-4, 5.4, 8, 9.6); c.fillStyle = dead ? '#333' : '#cbb4ff'; c.beginPath(); c.moveTo(-1.8, 14); c.quadraticCurveTo(-2.4, 10, 0, 6.6 + Math.sin(t * 12)); c.quadraticCurveTo(2.4, 10, 1.8, 14); c.fill(); c.strokeStyle = '#100e12'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-4, 8); c.lineTo(0, 10.5); c.lineTo(-1.5, 13); c.moveTo(4, 6); c.lineTo(0, 10.5); c.stroke(); c.restore();
        c.fillStyle = C.h; c.beginPath(); c.moveTo(-10, -29); c.quadraticCurveTo(-4, -37, 5, -33); c.quadraticCurveTo(0, -27, -10, -25); c.closePath(); c.fill(); edge(c, 0.9); // 肩
        // 剣の腕
        const a = P.a == null ? 1 : P.a, sx = 1, sy = -27, ex = sx + Math.cos(a) * 18, ey = sy + Math.sin(a) * 18; leg(c, [sx, sy], [(sx + ex) / 2 + 2, (sy + ey) / 2 + 2], [ex, ey], 6, C.b, rgba(C.h, 0.5));
        c.save(); c.translate(ex, ey); c.rotate(a + (P.s || 0)); if ((P.gd || 0) > 0.5) glow(c, 22, 0, 34, C.g, 0.45 + Math.sin(t * 16) * 0.12);
        c.fillStyle = '#3b3230'; c.fillRect(-9, -1.8, 13, 3.6); c.fillStyle = '#80766a'; c.fillRect(3, -6, 3.4, 12); const BG = c.createLinearGradient(0, -4, 0, 4); BG.addColorStop(0, '#f2f5fa'); BG.addColorStop(0.5, C.m); BG.addColorStop(1, '#5c6270'); c.fillStyle = BG; poly(c, [[6, -3.6], [34, -3.2], [38, -1.2], [44, -2.8], [66, -1.6], [72, 0.4], [60, 3], [46, 3.2], [42, 1.4], [36, 3.5], [6, 3.6]]); c.closePath(); c.fill(); edge(c, 0.9);
        if (e.st === 'act') { c.strokeStyle = 'rgba(220,205,255,0.85)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(8, 3.6); c.lineTo(70, 1); c.stroke(); } c.restore();
        c.restore(); c.restore();
    };

    // ---------------- 👑 大あごの番人: 門のような大あご・苔むした岩の甲羅・門の鍵 ----------------
    //   op: あごの開き・lean・cr・hd: 頭の向き（− で上）
    const boss1 = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl, 'boss1'), t = e.anim || 0, wp = e.wp || 0, cr = P.cr || 0, air = e.ya > 2, op = P.op == null ? 0.25 : P.op;
        const legs = s => { for (let i = 0; i < 3; i++) { const h0 = -r * 0.75 + i * r * 0.58, ph = wp * 0.6 + i * 2 + s * Math.PI, k = dead || air ? 0 : Math.sin(ph) * 11, lift = dead || air ? 0 : Math.max(0, Math.cos(ph)) * 8, fx = h0 + (i - 1) * r * 0.45 + k; leg(c, [h0, -r * 0.6 + cr], [(h0 + fx) / 2 + (i - 0.8) * 12, -r * 1.05 - lift + cr * 0.6], [fx, air ? -4 : -lift * 0.6], s ? 8 : 10, s ? C.l : C.d, s ? null : rgba(C.h, 0.4)); } };
        legs(1);
        c.save(); c.translate(-r * 0.2, -r * 0.85 + cr); c.rotate(P.lean || 0);
        c.fillStyle = C.d; ell(c, 0, r * 0.12, r * 1.15, r * 0.6); c.fill();
        // 甲羅: 岩の板を重ねる
        c.fillStyle = vg(c, -r * 1.0, r * 0.4, C.h, C.d); c.beginPath(); c.moveTo(-r * 1.4, r * 0.28); c.lineTo(-r * 1.42, -r * 0.25); c.lineTo(-r * 1.1, -r * 0.66); c.lineTo(-r * 0.78, -r * 0.7); c.lineTo(-r * 0.6, -r * 0.98); c.lineTo(-r * 0.1, -r * 0.94); c.lineTo(r * 0.15, -r * 1.08); c.lineTo(r * 0.62, -r * 0.8); c.lineTo(r * 0.92, -r * 0.3); c.lineTo(r * 0.9, r * 0.3); c.closePath(); c.fill(); edge(c, 2);
        for (const [x, y, w, h, a] of [[-1.0, -0.2, 0.42, 0.52, 0.1], [-0.42, -0.45, 0.5, 0.56, -0.06], [0.28, -0.42, 0.5, 0.56, 0.1]]) { c.save(); c.translate(r * x, r * y); c.rotate(a); c.fillStyle = vg(c, -r * h, r * h, C.h, C.b); poly(c, [[-r * w * 0.7, r * h * 0.8], [-r * w, -r * h * 0.1], [-r * w * 0.5, -r * h * 0.85], [r * w * 0.5, -r * h * 0.8], [r * w, 0], [r * w * 0.72, r * h * 0.85]]); c.closePath(); c.fill(); edge(c, 1.6); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-r * w * 0.2, -r * h * 0.8); c.lineTo(-r * w * 0.05, -r * h * 0.1); c.lineTo(r * w * 0.25, r * h * 0.35); c.stroke(); c.restore(); }
        // 苔ときのこ（ほんのり光る）
        for (const [x, y, w] of [[-1.05, -0.64, 0.3], [-0.35, -0.97, 0.36], [0.38, -0.93, 0.26]]) { c.fillStyle = rgba('#5d8a63', fl ? 0.2 : 0.95); ell(c, r * x, r * y, r * w, r * 0.1, -0.1); c.fill(); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(r * (x - w * 0.7 + i * w * 0.45), r * (y + 0.06 + (i % 2) * 0.05), r * 0.075, 0, TAU); c.fill(); } }
        for (const [x, y, s] of [[-0.95, -0.7, 1], [-0.22, -1.0, 1.35], [-0.42, -1.0, 0.9], [0.45, -0.96, 0.8]]) { const mx = r * x, my = r * y, h = 12 * s; c.strokeStyle = '#b9c8ac'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + 1, my - h); c.stroke(); if (!dead) glow(c, mx + 1, my - h, 13 * s, C.g, 0.45); c.fillStyle = C.g; c.beginPath(); c.ellipse(mx + 1, my - h, 5.5 * s, 4 * s, 0, Math.PI, 0); c.fill(); }
        // 鎖で下げた門の鍵
        c.save(); c.translate(r * 0.02, r * 0.16); c.scale(0.72, 0.72); c.rotate(dead ? 0 : Math.sin(t * 1.8) * 0.12 - (e.vx || 0) * (e.face || 1) * 0.0008); c.strokeStyle = '#8f8676'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { ell(c, 0, 4 + i * 7, i % 2 ? 1.6 : 3.2, 4.4); c.stroke(); } c.strokeStyle = '#c8a860'; c.lineWidth = 3.2; c.beginPath(); c.arc(0, 30, 6, 0, TAU); c.moveTo(0, 36); c.lineTo(0, 54); c.moveTo(0, 46); c.lineTo(7, 46); c.moveTo(0, 53); c.lineTo(9, 53); c.stroke(); c.restore();
        // 頭
        c.save(); c.translate(r * 0.9, -r * 0.1); c.rotate(P.hd || 0);
        const jaw = s => { c.save(); c.translate(r * 0.34, s * r * 0.16); c.rotate(s * op * 0.85); c.fillStyle = s < 0 ? vg(c, -r * 0.5, r * 0.1, '#f2e2cf', C.m) : C.m; c.beginPath(); c.moveTo(-r * 0.12, -s * r * 0.1); c.quadraticCurveTo(r * 0.6, s * r * 0.5, r * 1.42, -s * r * 0.08); c.quadraticCurveTo(r * 1.2, -s * r * 0.02, r * 1.02, s * r * 0.02); c.lineTo(r * 0.94, -s * r * 0.16); c.lineTo(r * 0.78, s * r * 0.07); c.lineTo(r * 0.64, -s * r * 0.12); c.lineTo(r * 0.48, s * r * 0.06); c.lineTo(-r * 0.05, -s * r * 0.14); c.closePath(); c.fill(); edge(c, 1.6); c.strokeStyle = 'rgba(80,50,40,0.45)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(r * 0.1, s * r * 0.08); c.quadraticCurveTo(r * 0.6, s * r * 0.3, r * 1.1, s * r * 0.08); c.stroke(); c.restore(); };
        jaw(1); c.fillStyle = '#140d0c'; ell(c, r * 0.36, r * 0.02, r * 0.26, r * (0.14 + op * 0.2)); c.fill(); if (op > 0.7 && !dead) glow(c, r * 0.36, 0, r * 0.5, '#ff9a6a', 0.45);
        c.fillStyle = vg(c, -r * 0.55, r * 0.4, C.h, C.d); c.beginPath(); c.moveTo(-r * 0.35, r * 0.3); c.quadraticCurveTo(-r * 0.5, -r * 0.45, r * 0.05, -r * 0.56); c.lineTo(r * 0.5, -r * 0.3); c.lineTo(r * 0.52, -r * 0.08); c.quadraticCurveTo(r * 0.22, 0, r * 0.4, r * 0.22); c.quadraticCurveTo(0, r * 0.46, -r * 0.35, r * 0.3); c.fill(); edge(c, 1.8);
        c.strokeStyle = rgba('#e8d0b8', 0.7); c.lineWidth = 2; c.beginPath(); c.moveTo(r * 0.02, -r * 0.46); c.lineTo(r * 0.14, -r * 0.1); c.stroke(); // 古い傷
        jaw(-1); const E = eyeCol(e, dead, C.e); eye(c, r * 0.22, -r * 0.24, 5.2, 4, E, e, dead); eye(c, r * 0.05, -r * 0.18, 3, 2.6, E, e, dead); eye(c, r * 0.36, -r * 0.14, 2.8, 2.4, E, e, dead);
        c.strokeStyle = C.l; c.lineWidth = 2.4; const sw = dead ? 0 : Math.sin(t * 2.6) * 5; c.beginPath(); c.moveTo(0, -r * 0.52); c.quadraticCurveTo(r * 0.3, -r * 1.2, r * 0.95 + sw, -r * 1.15); c.moveTo(-r * 0.1, -r * 0.5); c.quadraticCurveTo(0, -r * 1.3, r * 0.5 - sw, -r * 1.42); c.stroke();
        c.restore(); c.restore(); legs(0);
    };

    // ---------------- 👑 晶を背負うもの: 結晶と坑夫の小屋を背負った大きなやどかり ----------------
    //   cl: 大ばさみの上げ方（1 高く … 0 … −1 前へ打つ）・lean・cr・sh: からへ こもる 0〜1・gl: 結晶の光
    const boss3 = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl, 'boss3'), t = e.anim || 0, wp = e.wp || 0, cr = P.cr || 0, sh = clamp(P.sh || 0, 0, 1), gl = (P.gl || 0) + (dead ? 0 : Math.sin(t * 2) * 0.06), cl = P.cl || 0, inX = -sh * r * 0.75;
        const legs = s => { for (let i = 0; i < 3; i++) { const h0 = -r * 0.35 + i * r * 0.42 + inX * 0.6, ph = wp * 0.6 + i * 2.1 + s * Math.PI, k = dead ? 0 : Math.sin(ph) * 11, lift = dead ? 0 : Math.max(0, Math.cos(ph)) * 8, fx = h0 + (i - 0.6) * r * 0.5 * (1 - sh * 0.7) + k; leg(c, [h0, -r * 0.45 + cr], [(h0 + fx) / 2 + (i - 0.6) * 10, -r * (0.95 - sh * 0.35) - lift + cr], [fx, -lift * 0.5], s ? 8 : 10, s ? C.l : C.b, s ? null : rgba(C.h, 0.6)); } };
        legs(1);
        c.save(); c.translate(0, -r * 0.5 + cr); c.rotate(P.lean || 0);
        const claw = (big) => {
            const K = big ? 1 : 0.6, up = cl > 0 ? cl : 0, fw = cl < 0 ? -cl : 0, s0 = [r * 0.62 + inX, big ? 0 : -r * 0.14], el = [s0[0] + r * (0.42 - up * 0.25 + fw * 0.35) * K, s0[1] - r * (0.35 + up * 0.75 + fw * 0.12) * K], hd = [el[0] + r * (0.48 - up * 0.15 + fw * 0.5) * K, el[1] + r * (0.22 - up * 0.75 + fw * 0.22) * K];
            leg(c, s0, el, hd, big ? 13 : 8, big ? C.b : C.d, big ? rgba(C.h, 0.6) : null); c.save(); c.translate(hd[0], hd[1]); c.rotate(-up * 0.9 + fw * 0.35); c.scale(K, K); const open = up > 0.4 ? 0.5 : fw > 0.4 ? 0.04 : 0.26;
            for (const s of [1, -1]) { c.save(); c.rotate(s * open * 0.7); c.fillStyle = big ? vg(c, -r * 0.45, r * 0.45, C.h, C.b) : C.b; c.beginPath(); c.moveTo(-r * 0.2, 0); c.bezierCurveTo(-r * 0.1, s * r * 0.55, r * 0.55, s * r * 0.6, r * 1.05, s * r * 0.08); c.lineTo(r * 0.8, s * r * 0.07); c.lineTo(r * 0.66, -s * r * 0.02); c.lineTo(r * 0.52, s * r * 0.08); c.lineTo(r * 0.36, -s * r * 0.01); c.lineTo(r * 0.1, 0); c.closePath(); c.fill(); edge(c, 1.6); c.restore(); }
            if (big) { for (const [x, y, h, a] of [[0.05, -0.28, 0.36, -0.5], [0.32, -0.36, 0.48, -0.1], [0.6, -0.26, 0.3, 0.3]]) crystal(r * x, r * y, r * h, r * 0.1, a, 0.6); } c.restore();
        };
        const crystal = (x, y, h, w, a, k) => { c.save(); c.translate(x, y); c.rotate(a); const G = c.createLinearGradient(-w, 0, w, -h); G.addColorStop(0, fl ? '#fff' : '#4b3a78'); G.addColorStop(0.55, fl ? '#fff' : '#8d72cc'); G.addColorStop(1, '#e8dcff'); c.fillStyle = G; poly(c, [[-w, 4], [-w * 0.85, -h * 0.76], [-w * 0.1, -h], [w * 0.85, -h * 0.72], [w, 4]]); c.closePath(); c.fill(); edge(c, 1.2); c.fillStyle = `rgba(255,255,255,${0.16 + gl * 0.3})`; poly(c, [[-w * 0.15, 4], [-w * 0.1, -h], [w * 0.85, -h * 0.72], [w * 0.5, 4]]); c.closePath(); c.fill(); if (gl * k > 0.12 && !dead) glow(c, 0, -h * 0.75, w * 2.6 + h * 0.2, C.g, Math.min(0.4, gl * k * 0.45)); c.restore(); };
        claw(false);
        // から: 岩のうず・結晶・小屋と灯
        c.save(); c.translate(-r * 0.45, -r * 0.15);
        for (const [x, y, h, w, a] of [[-0.9, -0.5, 0.9, 0.15, -0.75], [-0.55, -0.85, 1.35, 0.2, -0.38], [0.5, -0.75, 1.15, 0.18, 0.42], [0.0, -1.0, 1.6, 0.24, 0.02]]) crystal(r * x, r * y, r * h, r * w, a, 1);
        c.fillStyle = rg(c, 0, -r * 0.35, r * 1.2, '#7d6a80', '#2a2030'); if (fl) c.fillStyle = '#e8ecfa'; c.beginPath(); c.moveTo(-r * 1.2, r * 0.35); c.bezierCurveTo(-r * 1.4, -r * 0.6, -r * 0.7, -r * 1.2, 0, -r * 1.15); c.bezierCurveTo(r * 0.75, -r * 1.12, r * 1.08, -r * 0.4, r * 0.85, r * 0.3); c.quadraticCurveTo(0, r * 0.62, -r * 1.2, r * 0.35); c.fill(); edge(c, 2);
        c.strokeStyle = 'rgba(0,0,0,0.38)'; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i < 34; i++) { const a = i * 0.31, q = r * (0.98 - i * 0.027); c[i ? 'lineTo' : 'moveTo'](-r * 0.1 + Math.cos(a + 0.4) * q, -r * 0.32 + Math.sin(a + 0.4) * q * 0.72); } c.stroke();
        for (const [x, y, h, w, a] of [[-0.85, -0.2, 0.42, 0.1, -0.8], [-0.4, -0.72, 0.6, 0.14, -0.3], [0.55, -0.5, 0.5, 0.12, 0.6], [-1.02, 0.12, 0.3, 0.08, -1.1]]) crystal(r * x, r * y, r * h, r * w, a, 0.8);
        c.save(); c.translate(r * 0.14, -r * 0.98); c.rotate(0.1); c.fillStyle = fl ? '#fff' : '#4a382c'; c.fillRect(-13, -17, 26, 19); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * 5, -17); c.lineTo(i * 5, 2); c.stroke(); } c.fillStyle = fl ? '#fff' : '#2f241d'; poly(c, [[-18, -16], [1, -31], [19, -16]]); c.fill(); edge(c, 1.2); if (!dead) glow(c, 1, -9, 18, '#ffcf8a', 0.5); c.fillStyle = dead ? '#333' : '#ffd79a'; c.fillRect(-4, -13, 9, 8); c.strokeStyle = '#2a1e16'; c.strokeRect(-4, -13, 9, 8); c.beginPath(); c.moveTo(0.5, -13); c.lineTo(0.5, -5); c.stroke(); c.restore(); // 坑夫の小屋（まだ灯がついている）
        c.restore();
        // からだ・目
        c.save(); c.translate(inX, 0); c.fillStyle = '#120c14'; if (sh > 0.1) { ell(c, r * 0.34 - inX, r * 0.02, r * 0.5, r * 0.42); c.fill(); }
        c.fillStyle = vg(c, -r * 0.4, r * 0.35, C.h, C.d); c.beginPath(); c.moveTo(-r * 0.1, -r * 0.3); c.quadraticCurveTo(r * 0.6, -r * 0.48, r * 0.88, -r * 0.05); c.quadraticCurveTo(r * 0.8, r * 0.34, r * 0.1, r * 0.34); c.closePath(); c.fill(); edge(c, 1.6);
        const E = eyeCol(e, dead, C.e); for (const s of [1, 0]) { const sw = dead ? 4 : Math.sin(t * 1.9 + s * 2) * 3, ex = r * (0.78 + s * 0.12) + sw, ey = -r * (0.82 - s * 0.14) * (1 - sh * 0.6); c.strokeStyle = s ? C.d : C.b; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(r * (0.5 + s * 0.12), -r * 0.25); c.quadraticCurveTo(r * 0.6, ey * 0.7, ex, ey); c.stroke(); c.lineCap = 'butt'; c.fillStyle = C.d; c.beginPath(); c.arc(ex, ey, 7, 0, TAU); c.fill(); eye(c, ex + 1.5, ey - 0.5, 4.4, 4.4, E, e, dead); }
        c.strokeStyle = C.h; c.lineWidth = 1.8; for (let i = 0; i < 4; i++) { const sw = dead ? 0 : Math.sin(t * 5 + i) * 3; c.beginPath(); c.moveTo(r * 0.8, r * (0.02 + i * 0.06)); c.quadraticCurveTo(r * 1.0, r * (0.1 + i * 0.06), r * (0.98 + i * 0.03), r * (0.3 + i * 0.04) + sw); c.stroke(); } c.restore();
        claw(true); c.restore(); legs(0);
    };

    // ---------------- 👑 底の主: 最初の灯もり。国じゅうの灯を ぼろぼろの衣に抱えこんでいる ----------------
    //   a, b: 前・うしろの腕・sp: 衣の広がり・hd: 面のかたむき・gl: 胸の火
    const boss2 = (c, e, P, fl, dead) => {
        const r = e.r, C = pal(e.t, fl, 'boss2'), t = e.anim || 0, sp = P.sp || 0, low = !dead && e.hp < e.max * 0.5, gl = (P.gl || 0) + (low ? 0.45 : 0), f = e.face || 1, drift = clamp((e.vx || 0) * f * 0.05, -14, 14), bob = dead ? 0 : Math.sin(t * 1.8) * 2;
        c.save(); c.translate(0, bob);
        if (!dead && !e.warn) { glow(c, 0, 0, r * 3.1, '#05060c', 0.55); if (gl > 0.1) glow(c, r * 0.1, -r * 0.1, r * (1.8 + gl), C.g, 0.12 + gl * 0.2); }
        const robe = (col, w, h, n, off, al) => { c.fillStyle = col; c.globalAlpha *= al; c.beginPath(); c.moveTo(-r * 0.45, -r * 1.05); c.bezierCurveTo(-r * (0.95 + sp * 0.5) * w, -r * 0.6, -r * (1.0 + sp * 0.8) * w - drift, r * 0.5, -r * (1.15 + sp) * w - drift * 1.6, r * h); for (let i = 0; i < n; i++) { const k = (i + 1) / n, x = lerp(-r * (1.15 + sp) * w - drift * 1.6, r * (1.0 + sp) * w - drift * 1.6, k), up = (i % 2 ? 1 : 0.62); c.lineTo(x - r * 0.1, r * h * up + Math.sin(t * 3 + i * 1.4 + off) * 6 + (k > 0.3 && k < 0.7 ? 10 : 0)); } c.bezierCurveTo(r * (1.0 + sp * 0.8) * w, r * 0.5, r * (0.9 + sp * 0.5) * w, -r * 0.6, r * 0.5, -r * 1.05); c.closePath(); c.fill(); c.globalAlpha /= al; };
        robe(C.l, 1.12, 1.75, 11, 0, 0.75);
        const arm = (a, back) => { const s0 = [back ? -r * 0.25 : r * 0.3, -r * 0.72], L1 = r * 0.72, L2 = r * 0.78, el = [s0[0] + Math.cos(a) * L1, s0[1] + Math.sin(a) * L1], a2 = a - 0.55, hd = [el[0] + Math.cos(a2) * L2, el[1] + Math.sin(a2) * L2]; c.strokeStyle = back ? C.d : C.b; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(s0[0], s0[1]); c.quadraticCurveTo(el[0], el[1] + 6, (el[0] + hd[0]) / 2, (el[1] + hd[1]) / 2); c.stroke(); c.lineWidth = 3.4; c.strokeStyle = back ? '#7e879c' : C.m; c.beginPath(); c.moveTo((el[0] + hd[0]) / 2, (el[1] + hd[1]) / 2); c.lineTo(hd[0], hd[1]); c.stroke(); c.lineWidth = 1.8; for (let i = -1; i < 3; i++) { const q = a2 + i * 0.28; c.beginPath(); c.moveTo(hd[0], hd[1]); c.lineTo(hd[0] + Math.cos(q) * 11, hd[1] + Math.sin(q) * 11); c.stroke(); } c.lineCap = 'butt'; return [hd, a2]; };
        arm(P.b == null ? 0.9 : P.b, true);
        robe(fl ? '#dfe6f6' : C.b, 0.95, 1.5, 9, 1.3, 1); c.strokeStyle = rgba(C.h, 0.5); c.lineWidth = 1.3; c.stroke();
        c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * r * 0.14, -r * 0.5); c.quadraticCurveTo(i * r * 0.26 - drift * 0.4, r * 0.3, i * r * 0.4 - drift, r * 1.1); c.stroke(); }
        // 胸の裂け目の中の火（最初の火）
        const fk = 1 + Math.sin(t * 8) * 0.06; c.fillStyle = '#0a0608'; c.beginPath(); c.moveTo(r * 0.02, -r * 0.62); c.quadraticCurveTo(r * (0.34 + sp * 0.2), -r * 0.2, r * 0.06, r * 0.42); c.quadraticCurveTo(-r * (0.26 + sp * 0.2), -r * 0.2, r * 0.02, -r * 0.62); c.fill();
        if (!dead) { glow(c, r * 0.04, -r * 0.06, r * (0.55 + gl * 0.5) * fk, C.g, 0.55 + gl * 0.3); c.fillStyle = '#ffdf9a'; c.beginPath(); c.moveTo(-r * 0.08, r * 0.12); c.quadraticCurveTo(-r * 0.14, -r * 0.12, r * 0.04, -r * (0.34 + gl * 0.1) * fk); c.quadraticCurveTo(r * 0.2, -r * 0.1, r * 0.14, r * 0.12); c.quadraticCurveTo(r * 0.04, r * 0.2, -r * 0.08, r * 0.12); c.fill(); c.fillStyle = '#fffbe8'; ell(c, r * 0.04, r * 0.02, r * 0.05, r * 0.11); c.fill(); }
        // 集めた灯: 衣から下がる小さなランタン
        for (let i = 0; i < 6; i++) { const x0 = -r * 0.85 + i * r * 0.34 - drift * 0.6, y0 = r * (0.35 + (i % 3) * 0.2), L = r * (0.32 + (i % 2) * 0.2), a = (dead ? 0.5 : Math.sin(t * 1.6 + i) * 0.18) - drift * 0.02, x = x0 + Math.sin(a) * L, y = y0 + Math.cos(a) * L, on = i % 3 !== 1; c.strokeStyle = '#59617a'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke(); if (on && !dead) glow(c, x, y + 5, 13, C.g, 0.5); c.fillStyle = '#2e2824'; c.fillRect(x - 4, y, 8, 2); c.fillRect(x - 4, y + 9, 8, 2); c.fillStyle = on && !dead ? '#ffd68a' : '#3c404e'; c.fillRect(x - 3, y + 2, 6, 7); }
        // 肩・えり
        c.fillStyle = C.d; c.beginPath(); c.moveTo(-r * 0.75, -r * 0.62); c.quadraticCurveTo(-r * 0.4, -r * 1.2, r * 0.05, -r * 1.12); c.quadraticCurveTo(r * 0.5, -r * 1.2, r * 0.8, -r * 0.6); c.quadraticCurveTo(r * 0.4, -r * 0.86, r * 0.04, -r * 0.66); c.quadraticCurveTo(-r * 0.35, -r * 0.88, -r * 0.75, -r * 0.62); c.fill(); edge(c, 1.4);
        // 頭: 光の輪のような枝角・ひびの入った面
        c.save(); c.translate(r * 0.08, -r * 1.28); c.rotate(P.hd || 0);
        c.strokeStyle = fl ? '#fff' : '#6d7690'; c.lineCap = 'round'; for (const s of [-1, 1]) { c.lineWidth = 4; c.beginPath(); c.moveTo(s * r * 0.22, -r * 0.34); c.quadraticCurveTo(s * r * 0.75, -r * 0.62, s * r * 0.72, -r * 1.25); c.stroke(); c.lineWidth = 2.4; c.beginPath(); c.moveTo(s * r * 0.58, -r * 0.66); c.lineTo(s * r * 1.0, -r * 0.88); c.moveTo(s * r * 0.71, -r * 0.95); c.lineTo(s * r * 0.48, -r * 1.22); c.moveTo(s * r * 0.4, -r * 0.5); c.lineTo(s * r * 0.36, -r * 0.82); c.stroke(); if (!dead) for (const [x, y] of [[0.72, -1.28], [1.02, -0.9], [0.48, -1.25]]) { glow(c, s * r * x, r * y, 9, C.g, 0.65); c.fillStyle = '#ffe2a6'; c.beginPath(); c.arc(s * r * x, r * y, 1.9, 0, TAU); c.fill(); } } c.lineCap = 'butt';
        c.fillStyle = C.d; c.beginPath(); c.moveTo(-r * 0.48, r * 0.4); c.quadraticCurveTo(-r * 0.62, -r * 0.5, 0, -r * 0.62); c.quadraticCurveTo(r * 0.6, -r * 0.5, r * 0.5, r * 0.4); c.closePath(); c.fill(); edge(c, 1.2);
        c.fillStyle = vg(c, -r * 0.5, r * 0.5, '#f4f6fb', '#aab3c6'); c.beginPath(); c.moveTo(r * 0.06, -r * 0.46); c.quadraticCurveTo(r * 0.46, -r * 0.4, r * 0.42, r * 0.02); c.quadraticCurveTo(r * 0.34, r * 0.4, r * 0.08, r * 0.54); c.quadraticCurveTo(-r * 0.2, r * 0.4, -r * 0.28, r * 0.02); c.quadraticCurveTo(-r * 0.32, -r * 0.4, r * 0.06, -r * 0.46); c.fill(); edge(c, 1.4);
        c.fillStyle = '#06070c'; ell(c, -r * 0.07, 0, r * 0.095, r * 0.17, 0.12); c.fill(); ell(c, r * 0.22, 0, r * 0.095, r * 0.17, -0.12); c.fill();
        const E = eyeCol(e, dead, low ? C.g : C.e); for (const x of [-0.07, 0.22]) { if (!dead) glow(c, r * x, r * 0.02, 8, E, 0.7); c.fillStyle = E; c.beginPath(); c.arc(r * x, r * 0.03, 2.4, 0, TAU); c.fill(); }
        c.strokeStyle = 'rgba(40,46,66,0.8)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(r * 0.24, -r * 0.42); c.lineTo(r * 0.16, -r * 0.26); c.lineTo(r * 0.28, -r * 0.16); if (low) { c.moveTo(r * 0.28, r * 0.14); c.lineTo(r * 0.16, r * 0.3); c.lineTo(r * 0.22, r * 0.4); c.moveTo(-r * 0.16, -r * 0.38); c.lineTo(-r * 0.12, -r * 0.2); } c.stroke(); c.strokeStyle = 'rgba(255,190,110,0.7)'; c.beginPath(); c.moveTo(-r * 0.07, r * 0.2); c.lineTo(-r * 0.09, r * 0.34); c.stroke(); // なみだのあと
        c.restore();
        // 前の腕と 灯の杖（大きな鎌の形）
        const [hd, a2] = arm(P.a == null ? 0.7 : P.a, false); c.save(); c.translate(hd[0], hd[1]); c.rotate(P.k == null ? 0.12 : P.k); c.strokeStyle = '#4b4650'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, r * 0.9); c.lineTo(0, -r * 1.35); c.stroke(); c.fillStyle = vg(c, -r * 1.6, -r * 0.9, '#f6f8ff', '#7f8aa8'); c.beginPath(); c.moveTo(-2, -r * 1.35); c.quadraticCurveTo(r * 0.9, -r * 1.75, r * 1.5, -r * 0.82); c.quadraticCurveTo(r * 0.8, -r * 1.28, 2, -r * 1.12); c.closePath(); c.fill(); edge(c, 1.2); if (e.st === 'slash' || e.st === 'act') { c.strokeStyle = 'rgba(230,238,255,0.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(2, -r * 1.12); c.quadraticCurveTo(r * 0.8, -r * 1.28, r * 1.5, -r * 0.82); c.stroke(); }
        c.strokeStyle = '#59617a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-2, -r * 1.3); c.lineTo(-r * 0.26, -r * 1.14); c.stroke(); if (!dead) glow(c, -r * 0.26, -r * 0.98, 16, C.g, 0.6); c.fillStyle = '#2e2824'; c.fillRect(-r * 0.26 - 5, -r * 1.14, 10, 2.4); c.fillRect(-r * 0.26 - 5, -r * 0.84, 10, 2.4); c.fillStyle = dead ? '#3c404e' : '#ffd68a'; c.fillRect(-r * 0.26 - 4, -r * 1.08, 8, r * 0.24); c.restore();
        c.restore();
    };

    // ---------------- 🐛 ざこ ----------------
    const small = {
        // はいむし: 節が波のように動く・苔色の背板・大きなあご
        crawl(c, e, P, fl, dead) {
            const r = e.r, C = pal('crawl', fl), t = e.anim || 0, wp = e.wp || 0, hk = dead ? 0 : e.st === 'wind' ? -1 : e.st === 'act' ? 1 : e.st === 'rec' ? 0.35 : 0, hx0 = hk * 8, hy0 = e.st === 'wind' && !dead ? -7 + Math.sin(t * 40) : 0;
            for (let i = 0; i < 6; i++) { const x = r * (0.7 - i * 0.42), ph = wp + i * 1.4, k = dead ? 0 : Math.sin(ph) * 3.5, l = dead ? 0 : Math.max(0, Math.cos(ph)) * 3; leg(c, [x, -r * 0.45], [x + k * 0.5 + 2, -r * 0.35 - l], [x + k - 1, -l], 2, C.l); }
            for (let i = 4; i >= 0; i--) { const sx = -i * r * 0.48 + r * 0.25 + hx0 * [1, 0.6, 0.25, 0.05, 0][i], sy = -r * 0.66 - (dead ? 0 : Math.sin(wp + i * 1.1) * 2) + hy0 * [1, 0.6, 0.2, 0, 0][i], q = r * (0.68 - i * 0.07); c.fillStyle = vg(c, sy - q, sy + q, C.h, C.d); ell(c, sx, sy, q, q * 0.82); c.fill(); edge(c, 1); if (i) { c.fillStyle = C.b; c.beginPath(); c.moveTo(sx - q * 0.75, sy - q * 0.3); c.quadraticCurveTo(sx, sy - q * 1.25, sx + q * 0.75, sy - q * 0.3); c.quadraticCurveTo(sx, sy - q * 0.5, sx - q * 0.75, sy - q * 0.3); c.fill(); edge(c, 0.8); c.fillStyle = rgba(C.e, dead ? 0.1 : 0.5); c.beginPath(); c.arc(sx, sy + q * 0.15, 1.5, 0, TAU); c.fill(); } }
            const op = e.st === 'wind' ? 0.8 : e.st === 'act' ? 0.05 : 0.3, jx = r * 0.78 + hx0, jy = -r * 0.6 + hy0; for (const s of [-1, 1]) { c.save(); c.translate(jx, jy + s * 2); c.rotate(s * op); c.fillStyle = C.m; c.beginPath(); c.moveTo(0, -s * 2); c.quadraticCurveTo(r * 0.45, s * r * 0.22, r * 0.66, -s * r * 0.1); c.lineTo(0, -s * r * 0.02 + s * 2.5); c.fill(); edge(c, 0.8); c.restore(); }
            const sw = dead ? 0 : Math.sin(t * 6) * 3; c.strokeStyle = C.h; c.lineWidth = 1.2; c.beginPath(); c.moveTo(r * 0.45 + hx0, -r * 1.15 + hy0); c.quadraticCurveTo(r * 0.8 + hx0, -r * 1.8, r * 1.25 + hx0 + sw, -r * 1.75); c.moveTo(r * 0.3 + hx0, -r * 1.2 + hy0); c.quadraticCurveTo(r * 0.5 + hx0, -r * 1.9, r * 0.8 + hx0 - sw, -r * 2.05); c.stroke();
            eye(c, r * 0.6 + hx0, -r * 0.82 + hy0, 2.3, 2.3, eyeCol(e, dead, C.e), e, dead);
        },
        // とびむし: ばねのような後ろ足・細いおなか
        hop(c, e, P, fl, dead) {
            const r = e.r, C = pal('hop', fl), t = e.anim || 0, air = e.ya > 1 && !dead, cr = air || dead ? 0 : e.st === 'wind' ? 8 + Math.sin(t * 50) : e.st === 'rec' ? 5 : e.cd < 0.25 ? 4 : 0, by = -r * 0.95 + cr;
            for (const s of [1, 0]) leg(c, [-r * 0.3 + s * 3, by], [-r * (air ? 1.2 : 1.0) + s * 4, air ? by + r * 0.5 : by - r * 0.95 + cr * 0.6], [air ? -r * 2.0 + s * 4 : -r * 0.55 + s * 4, air ? by + r * 1.0 : 0], s ? 3 : 4.2, s ? C.l : C.d, s ? null : rgba(C.h, 0.5));
            leg(c, [r * 0.35, by + r * 0.3], [r * 0.65, by + r * 0.5], [r * 0.55, air ? by + r * 1.1 : 0], 2.4, C.l);
            c.save(); c.translate(0, by); c.rotate(air ? (e.st === 'act' ? -0.4 : -0.2) : 0);
            c.fillStyle = vg(c, -r * 0.7, r * 0.6, C.h, C.d); c.beginPath(); c.moveTo(r * 0.9, -r * 0.1); c.quadraticCurveTo(r * 0.3, -r * 0.95, -r * 0.6, -r * 0.5); c.quadraticCurveTo(-r * 1.4, -r * 0.2, -r * 1.75, r * 0.12); c.quadraticCurveTo(-r * 0.6, r * 0.7, r * 0.5, r * 0.45); c.closePath(); c.fill(); edge(c, 1.1);
            c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(r * 0.5, -r * 0.5); c.quadraticCurveTo(-r * 0.5, -r * 0.2, -r * 1.5, r * 0.1); c.stroke(); c.fillStyle = rgba(C.m, 0.35); for (let i = 0; i < 3; i++) { ell(c, -r * (0.1 + i * 0.4), -r * 0.36 + i * 2.2, r * 0.13, r * 0.07, 0.3); c.fill(); }
            c.fillStyle = vg(c, -r * 0.8, r * 0.2, C.h, C.b); ell(c, r * 0.85, -r * 0.28, r * 0.5, r * 0.46); c.fill(); edge(c); c.strokeStyle = C.l; c.lineWidth = 1.2; c.beginPath(); c.moveTo(r * 0.9, -r * 0.7); c.quadraticCurveTo(r * 0.5, -r * 1.5, -r * 0.4, -r * 1.5 + Math.sin(t * 5) * 2); c.stroke();
            eye(c, r * 1.02, -r * 0.34, 3.1, 3.4, eyeCol(e, dead, C.e), e, dead); c.restore();
        },
        // やりむし: 骨の面・長い槍
        lance(c, e, P, fl, dead) {
            const r = e.r, C = pal('lance', fl), t = e.anim || 0, wp = e.wp || 0, L = dead ? 0.4 : e.st === 'wind' ? -0.22 : e.st === 'act' ? 0.06 : e.st === 'rec' ? 0.2 : Math.sin(t * 2) * 0.05;
            for (let i = 0; i < 4; i++) { const h0 = -r * 0.45 + i * r * 0.24, ph = wp + i * 1.7, k = dead ? 0 : Math.sin(ph) * 5, l = dead ? 0 : Math.max(0, Math.cos(ph)) * 3, fx = h0 + (i < 2 ? -r * 0.5 : r * 0.45) + k; leg(c, [h0, -r * 0.7], [(h0 + fx) / 2 + (i < 2 ? -4 : 4), -r * 0.95 - l], [fx, -l], 2.4, i % 2 ? C.d : C.l); }
            c.save(); c.translate(0, -r * 0.7); c.rotate(L);
            c.fillStyle = vg(c, -r * 0.6, r * 0.5, C.h, C.d); ell(c, -r * 0.55, -r * 0.05, r * 0.9, r * 0.42, -0.25); c.fill(); edge(c, 1.1); c.strokeStyle = 'rgba(0,0,0,0.3)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r * (0.35 + i * 0.3), -r * 0.42 + i * 2); c.lineTo(-r * (0.28 + i * 0.3), r * 0.36); c.stroke(); }
            c.fillStyle = vg(c, -r * 1.6, 0, C.h, C.b); c.beginPath(); c.moveTo(-r * 0.15, 0); c.quadraticCurveTo(-r * 0.2, -r * 0.9, r * 0.1, -r * 1.4); c.lineTo(r * 0.5, -r * 1.3); c.quadraticCurveTo(r * 0.4, -r * 0.6, r * 0.35, 0); c.closePath(); c.fill(); edge(c, 1.1);
            c.fillStyle = C.m; c.beginPath(); c.moveTo(r * 0.0, -r * 1.65); c.quadraticCurveTo(r * 0.4, -r * 1.95, r * 0.75, -r * 1.62); c.lineTo(r * 1.1, -r * 1.35); c.lineTo(r * 0.55, -r * 1.12); c.quadraticCurveTo(r * 0.1, -r * 1.15, 0, -r * 1.65); c.fill(); edge(c, 1); c.fillStyle = C.d; for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(r * (0.12 + i * 0.22), -r * 1.75); c.lineTo(-r * (0.25 - i * 0.2), -r * 2.35); c.lineTo(r * (0.3 + i * 0.22), -r * 1.8); c.fill(); }
            eye(c, r * 0.55, -r * 1.5, 2.4, 2.8, eyeCol(e, dead, C.e), e, dead);
            const out = e.st === 'act' ? 70 : e.st === 'wind' ? -12 : e.st === 'rec' ? 8 : 18, ly = e.st === 'rec' ? -r * 0.35 : -r * 0.85; leg(c, [r * 0.15, -r * 1.05], [r * 0.45, ly + 8], [r * 0.6 + out * 0.15, ly], 3.4, C.b); c.strokeStyle = '#6a5040'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, ly + 1); c.lineTo(r + out - 8, ly); c.stroke(); c.fillStyle = C.m; poly(c, [[r + out - 10, ly - 4], [r + out + 2, ly - 5], [r + out + 12, ly], [r + out + 2, ly + 5], [r + out - 10, ly + 4]]); c.closePath(); c.fill(); edge(c, 0.9); c.fillStyle = '#8c4a3a'; c.beginPath(); c.moveTo(r + out - 12, ly + 2); c.lineTo(r + out - 16, ly + 12 + Math.sin(t * 6) * 2); c.lineTo(r + out - 20, ly + 2); c.fill(); c.restore();
        },
        // はねむし: うすい4枚の羽・おなかに光る玉
        wing(c, e, P, fl, dead) {
            const r = e.r, C = pal('wing', fl), t = e.anim || 0, f = e.face || 1, dv = e.kind === 'dive' && !dead ? e.st : '', wf = dead ? 0 : dv === 'wind' ? -0.6 + Math.sin(t * 40) * 0.2 : dv === 'act' ? 0.9 : Math.sin(t * 28), cy = -r * 0.2, tilt = dv === 'wind' ? -0.35 : dv === 'act' ? (f > 0 ? e.dang : Math.PI - e.dang) * 0.8 : 0;
            c.save(); c.translate(0, cy); c.rotate(Math.atan2(Math.sin(tilt), Math.cos(tilt)));
            for (const [a, k, al] of [[0.5, 1.5, 0.22], [1.0, 1.15, 0.2], [0.62, 1.7, 0.36], [1.15, 1.3, 0.3]]) { c.save(); c.translate(-r * 0.05, -r * 0.35); c.rotate(a + wf * 0.55 - (dv === 'act' ? 0.9 : 0)); const L = r * k * 1.15; c.fillStyle = `rgba(216,200,245,${al})`; c.strokeStyle = 'rgba(236,226,255,0.5)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-L * 0.6, -r * 0.5, -L, -r * 0.1); c.quadraticCurveTo(-L * 0.7, r * 0.22, 0, 0); c.fill(); c.stroke(); c.restore(); }
            const gl = e.st === 'wind' && !dv ? 0.9 : 0.35; c.save(); c.rotate(2.35); c.fillStyle = vg(c, -r * 0.4, r * 0.4, C.b, C.h); ell(c, r * 0.75, 0, r * 0.8, r * 0.36); c.fill(); edge(c, 1); if (!dead) glow(c, r * 1.1, 0, r * (0.6 + gl * 0.6), C.e, gl * 0.8); c.fillStyle = dead ? '#555' : C.e; ell(c, r * 1.12, 0, r * 0.24, r * 0.2); c.fill(); c.restore();
            c.fillStyle = rg(c, 0, 0, r * 0.5, C.h, C.d); ell(c, r * 0.05, 0, r * 0.45, r * 0.4); c.fill(); edge(c); c.fillStyle = vg(c, -r * 0.6, r * 0.3, C.h, C.b); ell(c, r * 0.55, -r * 0.18, r * 0.42, r * 0.4); c.fill(); edge(c);
            c.strokeStyle = C.h; c.lineWidth = 1.1; c.beginPath(); c.moveTo(r * 0.6, -r * 0.5); c.quadraticCurveTo(r * 0.7, -r * 1.2, r * 1.2, -r * 1.25 + Math.sin(t * 6) * 2); c.moveTo(r * 0.45, -r * 0.52); c.quadraticCurveTo(r * 0.4, -r * 1.2, r * 0.75, -r * 1.45 - Math.sin(t * 6) * 2); c.stroke(); eye(c, r * 0.7, -r * 0.22, 3, 3.4, eyeCol(e, dead, C.e), e, dead); c.restore();
        },
        // こうらむし: 前に立てる盾の甲羅
        shell(c, e, P, fl, dead) {
            const r = e.r, C = pal('shell', fl), t = e.anim || 0, wp = e.wp || 0, up = e.st === 'wind' ? -6 : e.st === 'act' ? -2 : 0, lean = dead ? 0 : e.st === 'act' ? 0.18 : e.st === 'wind' ? -0.14 : 0;
            for (let i = 0; i < 5; i++) { const h0 = -r * 0.85 + i * r * 0.42, ph = wp * 0.8 + i * 1.8, k = dead ? 0 : Math.sin(ph) * 4, l = dead ? 0 : Math.max(0, Math.cos(ph)) * 3; leg(c, [h0, -r * 0.45], [h0 + k * 0.5 + 3, -r * 0.4 - l], [h0 + k, -l], 3, i % 2 ? C.l : C.d); }
            c.save(); c.rotate(lean); c.translate(0, up); c.fillStyle = vg(c, -r * 1.7, -r * 0.3, C.h, C.d); c.beginPath(); c.moveTo(-r * 1.3, -r * 0.4); c.bezierCurveTo(-r * 1.35, -r * 1.3, -r * 0.6, -r * 1.72, 0, -r * 1.7); c.bezierCurveTo(r * 0.7, -r * 1.68, r * 1.1, -r * 1.1, r * 1.05, -r * 0.4); c.closePath(); c.fill(); edge(c, 1.3);
            c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.3; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r * (0.95 - i * 0.55), -r * (1.2 + (i === 1 ? 0.45 : 0.3))); c.quadraticCurveTo(-r * (0.8 - i * 0.5), -r * 0.9, -r * (0.9 - i * 0.6), -r * 0.42); c.stroke(); } c.fillStyle = 'rgba(255,240,200,0.16)'; ell(c, -r * 0.35, -r * 1.4, r * 0.45, r * 0.12, -0.2); c.fill();
            c.fillStyle = C.b; ell(c, r * 0.95, -r * 0.7, r * 0.34, r * 0.32); c.fill(); edge(c);
            c.fillStyle = vg(c, -r * 1.9, 0, '#f0deaa', C.b); c.beginPath(); c.moveTo(r * 0.75, -r * 1.75); c.quadraticCurveTo(r * 1.65, -r * 1.35, r * 1.45, -r * 0.12); c.quadraticCurveTo(r * 1.15, -r * 0.35, r * 0.95, -r * 0.2); c.quadraticCurveTo(r * 1.15, -r * 1.1, r * 0.75, -r * 1.75); c.fill(); edge(c, 1.4); c.strokeStyle = 'rgba(90,70,30,0.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(r * 0.95, -r * 1.5); c.quadraticCurveTo(r * 1.4, -r * 1.1, r * 1.28, -r * 0.35); c.stroke(); c.fillStyle = C.d; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(r * (1.16 + i * 0.07), -r * (1.35 - i * 0.36), 1.7, 0, TAU); c.fill(); }
            eye(c, r * 1.0, -r * 0.82, 2.5, 2.5, eyeCol(e, dead, C.e), e, dead); c.restore();
        }
    };

    // ---------------- 🗺 場所の景色（遠くの建物・道具） ----------------
    //   M: [x, k, 種類0〜3]。X は deep.js が奥行きの分ずらした横の場所。G = 地面の高さ
    const far2 = (g, h, k) => { const q = hx(g), w = hx(h); return `rgb(${Math.round(lerp(q[0], w[0], k))},${Math.round(lerp(q[1], w[1], k))},${Math.round(lerp(q[2], w[2], k))})`; };
    const lampS = (c, x, y, s, col, on, t, k) => { if (on) glow(c, x, y + 5 * s, 34 * s, col, 0.3 + Math.sin(t * 5 + k * 20) * 0.06); c.fillStyle = '#0d0b0c'; c.fillRect(x - 5 * s, y - 2 * s, 10 * s, 2.4 * s); c.fillRect(x - 5 * s, y + 10 * s, 10 * s, 2.4 * s); c.fillStyle = on ? rgba(col, 0.85) : 'rgba(90,96,110,0.4)'; c.fillRect(x - 3.6 * s, y + 0.4 * s, 7.2 * s, 9.6 * s); };
    const LAND = {
        moss: [
            (c, X, G, k, A, t) => { // 石の門（灯は消えている）
                const C = far2(A.mid, A.edge, 0.12), D = far2(A.far, '#000000', 0.2), h = 220 + k * 30;
                c.fillStyle = C; c.fillRect(X - 92, G - h, 34, h); c.fillRect(X + 58, G - h, 34, h);
                c.beginPath(); c.moveTo(X - 104, G - h + 6); c.quadraticCurveTo(X, G - h - 92, X + 104, G - h + 6); c.lineTo(X + 62, G - h + 14); c.quadraticCurveTo(X, G - h - 34, X - 62, G - h + 14); c.fill();
                c.strokeStyle = D; c.lineWidth = 2; for (let y = G - h + 30; y < G; y += 34) { c.beginPath(); c.moveTo(X - 92, y); c.lineTo(X - 58, y); c.moveTo(X + 58, y + 10); c.lineTo(X + 92, y + 10); c.stroke(); }
                c.fillStyle = rgba(A.edge, 0.3); for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(X - 88 + i * 29, G - h - 4 - Math.sin(i / 6 * Math.PI) * 42, 15, 5, 0, 0, TAU); c.fill(); }
                c.strokeStyle = D; c.beginPath(); c.moveTo(X, G - h - 30); c.lineTo(X, G - h + 22); c.stroke(); lampS(c, X, G - h + 22, 1.5, A.glow, false, t, k);
            },
            (c, X, G, k, A, t) => { // 大きなきのこ
                for (const [dx, s] of [[-30, 0.7], [34, 0.55], [0, 1]]) {
                    const x = X + dx, h = (150 + k * 60) * s, w = 62 * s;
                    c.fillStyle = far2(A.mid, A.edge, 0.1); c.beginPath(); c.moveTo(x - 9 * s, G); c.quadraticCurveTo(x - 3, G - h * 0.5, x - 6 * s, G - h); c.lineTo(x + 6 * s, G - h); c.quadraticCurveTo(x + 5, G - h * 0.5, x + 11 * s, G); c.fill();
                    glow(c, x, G - h + 6, w * 1.2, A.glow, 0.13 + Math.sin(t * 1.2 + k * 8 + dx) * 0.03);
                    c.fillStyle = far2(A.mid, A.edge, 0.24); c.beginPath(); c.moveTo(x - w, G - h + 5); c.bezierCurveTo(x - w * 0.8, G - h - 46 * s, x + w * 0.8, G - h - 46 * s, x + w, G - h + 5); c.quadraticCurveTo(x, G - h - 8 * s, x - w, G - h + 5); c.fill();
                    c.fillStyle = rgba(A.glow, 0.4); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x - w * 0.5 + i * w * 0.33, G - h - 14 * s - Math.sin(i + 0.6) * 5, 2.4 * s, 0, TAU); c.fill(); }
                }
            },
            (c, X, G, k, A, t) => { // 細い滝
                const q = c.createLinearGradient(0, G - 470, 0, G); q.addColorStop(0, rgba(A.glow, 0.16)); q.addColorStop(1, rgba(A.glow, 0.04));
                c.fillStyle = q; c.beginPath(); c.moveTo(X - 12, G - 700); c.lineTo(X + 12, G - 700); c.lineTo(X + 18 + Math.sin(t * 2) * 2, G); c.lineTo(X - 18 + Math.sin(t * 2.3) * 2, G); c.fill();
                c.strokeStyle = rgba(A.glow, 0.22); c.lineWidth = 1.2; for (let i = 0; i < 5; i++) { const y = (t * 260 + i * 130 + k * 400) % 640; c.beginPath(); c.moveTo(X - 9 + i * 4.5, G - 660 + y); c.lineTo(X - 9 + i * 4.5, G - 620 + y); c.stroke(); }
                c.fillStyle = rgba(A.glow, 0.1); c.beginPath(); c.ellipse(X, G, 46 + Math.sin(t * 3) * 3, 8, 0, 0, TAU); c.fill();
            },
            (c, X, G, k, A, t) => { // 道しるべと並んだ消えた灯
                const C = far2(A.mid, A.edge, 0.16); c.fillStyle = C; c.fillRect(X - 3, G - 92, 6, 92);
                c.save(); c.translate(X, G - 78); c.rotate(-0.08); poly(c, [[-34, -9], [26, -9], [38, 0], [26, 9], [-34, 9]]); c.fill(); c.restore();
                for (let i = 0; i < 4; i++) { c.fillStyle = C; c.fillRect(X + 48 + i * 30, G - 30, 3, 30); lampS(c, X + 49.5 + i * 30, G - 44, 1, A.glow, i === 2 && k > 0.5, t, k); }
            }
        ],
        crystal: [
            (c, X, G, k, A, t) => { // 坑の木わく・つり灯
                const C = far2(A.mid, '#8a6a4a', 0.16), h = 225; c.fillStyle = C; c.fillRect(X - 88, G - h, 15, h); c.fillRect(X + 73, G - h, 15, h); c.fillRect(X - 108, G - h - 13, 216, 16);
                c.strokeStyle = C; c.lineWidth = 9; c.beginPath(); c.moveTo(X - 80, G - h + 54); c.lineTo(X - 34, G - h); c.moveTo(X + 80, G - h + 54); c.lineTo(X + 34, G - h); c.stroke();
                c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X - 100, G - h - 5); c.lineTo(X + 100, G - h - 5); c.stroke();
                const sw = Math.sin(t * 1.1 + k * 6) * 5; c.strokeStyle = '#17111f'; c.beginPath(); c.moveTo(X, G - h); c.lineTo(X + sw, G - h + 40); c.stroke(); lampS(c, X + sw, G - h + 40, 1.6, '#ffc98a', k > 0.35, t, k);
            },
            (c, X, G, k, A, t) => { // 大きな結晶
                glow(c, X, G - 110, 190, A.glow, 0.1 + Math.sin(t * 0.9 + k * 7) * 0.025);
                for (const [dx, h, w, a] of [[-52, 130, 20, -0.4], [50, 150, 22, 0.35], [-18, 215 + k * 40, 30, -0.1], [24, 180, 24, 0.14]]) {
                    c.save(); c.translate(X + dx, G + 6); c.rotate(a); const q = c.createLinearGradient(-w, 0, w, -h); q.addColorStop(0, far2(A.far, A.edge, 0.12)); q.addColorStop(1, far2(A.mid, A.glow, 0.34));
                    c.fillStyle = q; poly(c, [[-w, 0], [-w * 0.8, -h * 0.8], [0, -h], [w * 0.8, -h * 0.76], [w, 0]]); c.closePath(); c.fill();
                    c.fillStyle = 'rgba(255,255,255,0.06)'; poly(c, [[-w * 0.1, 0], [0, -h], [w * 0.8, -h * 0.76], [w * 0.5, 0]]); c.fill(); c.restore();
                }
            },
            (c, X, G, k, A, t) => { // 止まった荷車と線路
                const C = far2(A.mid, '#8a6a4a', 0.2); c.fillStyle = C; c.fillRect(X - 170, G - 12, 340, 4); for (let x = X - 165; x < X + 170; x += 26) c.fillRect(x, G - 8, 12, 8);
                c.fillStyle = far2(A.far, '#7d8494', 0.24); poly(c, [[X - 48, G - 66], [X + 48, G - 66], [X + 36, G - 24], [X - 36, G - 24]]); c.closePath(); c.fill();
                c.fillStyle = '#120d1c'; for (const d of [-22, 22]) { c.beginPath(); c.arc(X + d, G - 20, 10, 0, TAU); c.fill(); }
                for (let i = 0; i < 4; i++) { c.fillStyle = far2(A.mid, A.glow, 0.3 + (i % 2) * 0.12); poly(c, [[X - 36 + i * 19, G - 64], [X - 31 + i * 19, G - 88 - (i % 2) * 14], [X - 20 + i * 19, G - 64]]); c.fill(); }
                glow(c, X, G - 78, 60, A.glow, 0.16);
            },
            (c, X, G, k, A, t) => { // 巻き上げの かごと はしご
                const C = far2(A.mid, '#8a6a4a', 0.14); c.strokeStyle = C; c.lineWidth = 4; c.beginPath(); c.moveTo(X - 12, G); c.lineTo(X - 12, G - 600); c.moveTo(X + 12, G); c.lineTo(X + 12, G - 600); c.stroke();
                c.lineWidth = 3; c.beginPath(); for (let y = G - 20; y > G - 600; y -= 24) { c.moveTo(X - 12, y); c.lineTo(X + 12, y); } c.stroke();
                const by = G - 190 + Math.sin(t * 0.4 + k * 5) * 26; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X + 54, G - 600); c.lineTo(X + 54, by); c.stroke(); c.fillStyle = C; poly(c, [[X + 36, by], [X + 72, by], [X + 66, by + 32], [X + 42, by + 32]]); c.fill();
            }
        ],
        ruin: [
            (c, X, G, k, A, t) => { // 家なみ（窓に少しだけ灯）
                for (const [dx, w, h, r] of [[-78, 62, 150, 34], [66, 70, 128, 30], [-8, 76, 196, 44]]) {
                    c.fillStyle = far2(A.mid, '#000000', dx === -8 ? 0 : 0.16); c.fillRect(X + dx - w / 2, G - h, w, h); poly(c, [[X + dx - w / 2 - 7, G - h + 2], [X + dx - (k > 0.5 ? 4 : 0), G - h - r], [X + dx + w / 2 + 7, G - h + 2]]); c.fill();
                    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
                        const on = ((i * 7 + j * 3 + Math.floor(k * 40) + dx) % 9 + 9) % 9 === 1, x = X + dx - w * 0.28 + i * w * 0.38, y = G - h + 18 + j * 38; if (y > G - 30) continue;
                        if (on) glow(c, x + 6, y + 8, 26, '#ffb46a', 0.2);
                        c.fillStyle = on ? `rgba(255,190,110,${0.55 + Math.sin(t * 3 + k * 9) * 0.1})` : 'rgba(0,0,0,0.35)'; c.fillRect(x, y, 12, 17);
                    }
                }
            },
            (c, X, G, k, A, t) => { // 大灯の塔（いちばん上は空いている）
                const C = far2(A.far, A.edge, 0.1), h = 350; c.fillStyle = C; poly(c, [[X - 46, G], [X - 27, G - h], [X + 27, G - h], [X + 46, G]]); c.fill(); c.fillRect(X - 42, G - h - 8, 84, 12);
                c.strokeStyle = C; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(X + s * 34, G - h - 6); c.quadraticCurveTo(X + s * 46, G - h - 60, X + s * 10, G - h - 88); c.stroke(); } c.fillRect(X - 16, G - h - 96, 32, 10);
                glow(c, X, G - h - 36, 60, '#ff9a5a', 0.1 + Math.sin(t * 1.3) * 0.04); c.fillStyle = 'rgba(255,150,90,0.55)'; c.beginPath(); c.arc(X, G - h - 16, 2.4, 0, TAU); c.fill();
                c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 2; for (let y = G - h + 30; y < G; y += 42) { const w = lerp(27, 46, (y - G + h) / h); c.beginPath(); c.moveTo(X - w, y); c.lineTo(X + w, y); c.stroke(); }
            },
            (c, X, G, k, A) => { // こわれた橋
                c.fillStyle = far2(A.mid, '#000000', 0.08);
                for (const [x0, w] of [[X - 150, 112], [X - 30, 112]]) { c.beginPath(); c.moveTo(x0, G - 138); c.lineTo(x0 + w, G - 138); c.lineTo(x0 + w, G); c.lineTo(x0 + w - 16, G); c.quadraticCurveTo(x0 + w - 18, G - 96, x0 + w / 2, G - 100); c.quadraticCurveTo(x0 + 18, G - 96, x0 + 16, G); c.lineTo(x0, G); c.fill(); }
                poly(c, [[X + 82, G - 138], [X + 122, G - 138], [X + 112, G - 126], [X + 118, G - 116], [X + 98, G - 108], [X + 82, G - 112]]); c.fill(); for (let x = X - 146; x < X + 90; x += 22) c.fillRect(x, G - 152, 6, 16);
            },
            (c, X, G, k, A, t) => { // 祭りの旗
                const C = far2(A.mid, A.edge, 0.08); c.fillStyle = C; c.fillRect(X - 70, G - 150, 5, 150); c.fillRect(X + 66, G - 165, 5, 165);
                c.strokeStyle = C; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X - 68, G - 148); c.quadraticCurveTo(X, G - 112, X + 68, G - 162); c.stroke();
                for (let i = 1; i < 7; i++) { const u = i / 7, x = lerp(X - 68, X + 68, u), y = (1 - u) * (1 - u) * (G - 148) + 2 * u * (1 - u) * (G - 112) + u * u * (G - 162); c.fillStyle = i % 2 ? 'rgba(146,72,52,0.5)' : 'rgba(168,132,84,0.45)'; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.lineTo(x + Math.sin(t * 2 + i) * 3, y + 22); c.fill(); }
            }
        ]
    };
    const land = (c, A, M, t, G, X) => { const L = LAND[A.prop]; if (L) L[M[2] % L.length](c, X, G, M[1], A, t); };
    // 🪨 足場（場所ごとの形）
    const plat = (c, A, x, y, w) => {
        const G1 = far2(A.ground, A.mid, 0.75), G2 = far2(A.ground, '#000000', 0.2);
        if (A.prop === 'crystal') { // 木の足場
            c.fillStyle = far2(A.mid, '#8a6a4a', 0.34); c.fillRect(x, y, w, 9); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1.2; c.beginPath(); for (let i = x + 24; i < x + w - 6; i += 27) { c.moveTo(i, y + 1); c.lineTo(i, y + 9); } c.stroke();
            c.strokeStyle = far2(A.mid, '#8a6a4a', 0.22); c.lineWidth = 6; c.beginPath(); c.moveTo(x + 16, y + 9); c.lineTo(x + 34, y + 32); c.moveTo(x + w - 16, y + 9); c.lineTo(x + w - 34, y + 32); c.moveTo(x + 30, y + 30); c.lineTo(x + w - 30, y + 30); c.stroke();
        } else if (A.prop === 'ruin') { // こわれたれんが
            c.fillStyle = G1; poly(c, [[x, y], [x + w, y], [x + w - 5, y + 11], [x + w - 16, y + 13], [x + w - 22, y + 25], [x + w - 44, y + 22], [x + w * 0.5, y + 28], [x + 38, y + 21], [x + 20, y + 25], [x + 13, y + 13], [x + 4, y + 10]]); c.closePath(); c.fill();
            c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + 6, y + 11); c.lineTo(x + w - 8, y + 11); for (let i = 0; i * 26 < w - 14; i++) { c.moveTo(x + 14 + i * 26, y + 1); c.lineTo(x + 14 + i * 26, y + 11); if (i * 26 > 14 && i * 26 < w - 44) { c.moveTo(x + 26 + i * 26, y + 11); c.lineTo(x + 26 + i * 26, y + 21); } } c.stroke();
        } else { // 苔の岩
            const q = c.createLinearGradient(0, y, 0, y + 30); q.addColorStop(0, G1); q.addColorStop(1, G2); c.fillStyle = q; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.quadraticCurveTo(x + w - 6, y + 16, x + w - 28, y + 18); c.quadraticCurveTo(x + w * 0.62, y + 36, x + w * 0.46, y + 24); c.quadraticCurveTo(x + 26, y + 28, x + 14, y + 14); c.closePath(); c.fill();
            c.fillStyle = rgba(A.edge, 0.55); for (let i = 0; i * 15 < w - 8; i++) { c.beginPath(); c.ellipse(x + 8 + i * 15, y + 1.5, 9, 3.4 + (i * 7 % 3), 0, 0, TAU); c.fill(); }
        }
    };
    // 🟫 地面の中（石・結晶・れんが）
    const soil = (c, A, x0, x1, G, h) => {
        const q = c.createLinearGradient(0, G, 0, G + 120); q.addColorStop(0, far2(A.ground, A.mid, 0.55)); q.addColorStop(0.25, A.ground); q.addColorStop(1, far2(A.ground, '#000000', 0.5)); c.fillStyle = q; c.fillRect(x0, G, x1 - x0, h);
        for (let i = Math.floor(x0 / 58); i * 58 < x1; i++) {
            const n = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1, x = i * 58 + n * 30, y = G + 16 + (n * 97 % 1) * 44;
            if (A.prop === 'ruin') { c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.2; c.strokeRect(i * 58, G + 8, 58, 18); c.strokeRect(i * 58 + 29, G + 26, 58, 18); if (n > 0.6) { c.fillStyle = 'rgba(224,138,82,0.06)'; c.fillRect(i * 58 + 1, G + 9, 56, 16); } }
            else if (A.prop === 'crystal') { c.fillStyle = rgba(A.glow, 0.1 + n * 0.16); c.save(); c.translate(x, y); c.rotate(n * 5); poly(c, [[-4, 0], [0, -9], [5, 1], [0, 5]]); c.closePath(); c.fill(); c.restore(); }
            else { c.fillStyle = `rgba(120,160,140,${0.05 + n * 0.06})`; c.beginPath(); c.ellipse(x, y, 9 + n * 12, 5 + n * 5, n, 0, TAU); c.fill(); }
        }
    };

    const BODIES = { mantis, rhino, spider, hornet, scorpion, moth, centi, hollow, boss1, boss2, boss3 };
    window.DeepArt = {
        PAL, BODIES, small, land, plat, soil,
        // 体を1つ描く。e.warn = かまえ中（目が赤い）・e.ya = 地面からの高さ（deep.js が入れる）
        draw(c, body, e, P, fl, dead) { (BODIES[body] || small[body] || mantis)(c, e, P, fl, dead); }
    };
})();
