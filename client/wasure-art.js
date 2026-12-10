// =====================================================================
// 🪢 わすれ野 絵（2026-12-11・3段め。3段めの絵は wasure-art3.js が EXT に足す）: 全部コードでかく。1マス16ドット。色は docs/WASURENO-DESIGN.md の6色
//   マス・持ち物の絵は 16×16 の小さな画面にかいてとっておき、大きくして写す
// =====================================================================
(function () {
    'use strict';
    const D = window.WasureData, { T } = D;
    const C = {
        paper: ['#f1eadb', '#ddd3bd', '#bfb39a', '#9a8f78'], green: ['#c6cfb8', '#9fae94', '#76866f', '#4f5c4b'], blue: ['#c3ccd3', '#95a3ae', '#6b7a87', '#46525e'],
        straw: ['#e2d3a4', '#c8b27a', '#a08a56', '#74623a'], rust: ['#d7a98c', '#b57e5f', '#8c5a40', '#5f3b2a'], ink: ['#5a5650', '#3d3a36', '#27251f', '#16140f'],
        amber: '#e0a33a', amber2: '#9c6a1f', shu: '#c8553d', ai: '#3f5f8a', fog: '#cfe0c4', fog2: '#9fb89a', scarf: '#c9a3a0', copper: '#7f9c82'
    };
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const EXT = {}; // 3段めの絵（wasure-art3.js が足す）: tile・icon・foe・boss・shot・res
    const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    // 文字の絵（1文字 = 1ドット。'.' はぬらない）
    function sprite(rows, pal) {
        const c = mk(rows[0].length, rows.length), x = c.getContext('2d');
        rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) { const k = r[i]; if (k !== '.' && pal[k]) { x.fillStyle = pal[k]; x.fillRect(i, y, 1, 1); } } });
        return c;
    }

    // ---------------- マス ----------------
    const tileCache = new Map();
    function tile(v, n) {
        const key = v * 8 + (n & 3); if (tileCache.has(key)) return tileCache.get(key);
        const c = mk(16, 16), x = c.getContext('2d'), R = (i, j) => hash(i + n * 31, j + v * 17);
        const fill = col => { x.fillStyle = col; x.fillRect(0, 0, 16, 16); };
        const dots = (col, k, sz) => { x.fillStyle = col; for (let i = 0; i < k; i++) x.fillRect(Math.floor(R(i, 1) * (16 - sz)), Math.floor(R(i, 2) * (16 - sz)), sz, sz); };
        const p = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w || 1, h || 1); };
        switch (v) {
            case T.DIRT: fill(C.straw[2]); dots(C.straw[3], 6, 2); dots(C.straw[1], 3, 1); break;
            case T.GRASS: fill(C.straw[2]); dots(C.straw[3], 4, 2); p(C.green[1], 0, 0, 16, 3); p(C.green[2], 0, 3, 16, 1); for (let i = 0; i < 16; i += 3) p(C.green[1], i + (n & 1), 3, 1, 1 + (i % 2)); break;
            case T.STONE: case T.SBRICK: fill(C.blue[2]); dots(C.blue[3], 5, 2); if (v === T.SBRICK) { p(C.blue[3], 0, 7, 16, 1); p(C.blue[3], 7, 0, 1, 7); p(C.blue[3], 3, 8, 1, 8); p(C.blue[3], 11, 8, 1, 8); p(C.blue[1], 0, 0, 16, 1); } else { p(C.blue[3], 3, 5, 5, 1); p(C.blue[3], 8, 6, 1, 4); p(C.blue[1], 10, 11, 3, 1); } break;
            case T.ROOT: fill(C.straw[2]); dots(C.straw[3], 3, 2); p(C.rust[3], 0, 5, 16, 3); p(C.straw[3], 0, 8, 16, 1); p(C.rust[2], 2, 6, 6, 1); break;
            case T.COAL: fill(C.blue[2]); dots(C.blue[3], 3, 2); p(C.ink[2], 3, 3, 3, 3); p(C.ink[1], 9, 5, 3, 3); p(C.ink[2], 5, 10, 4, 3); p(C.ink[0], 4, 3, 1, 1); break;
            case T.COPPER: fill(C.blue[2]); dots(C.blue[3], 3, 2); x.strokeStyle = C.copper; x.lineWidth = 2; x.beginPath(); x.moveTo(2, 4); x.quadraticCurveTo(8, 6, 7, 12); x.moveTo(10, 3); x.quadraticCurveTo(13, 8, 11, 14); x.stroke(); p(C.rust[1], 3, 4, 1, 1); p(C.rust[1], 11, 9, 1, 1); break;
            case T.TRUNK: p(C.straw[3], 5, 0, 6, 16); p(C.straw[2], 6, 0, 2, 16); p(C.rust[3], 9, 4, 1, 3); p(C.rust[3], 7, 11, 1, 2); break;
            case T.LEAF: x.fillStyle = C.green[2]; x.beginPath(); x.arc(8, 8, 7, 0, 7); x.fill(); x.fillStyle = C.green[1]; x.beginPath(); x.arc(6, 6, 4, 0, 7); x.fill(); p(C.green[0], 5, 4, 2, 1); break;
            case T.BEDROCK: fill(C.ink[1]); dots(C.ink[2], 6, 2); break;
            case T.PLANK: fill(C.straw[1]); p(C.straw[2], 0, 4, 16, 1); p(C.straw[2], 0, 9, 16, 1); p(C.straw[2], 0, 14, 16, 1); p(C.straw[3], 5, 1, 1, 3); p(C.straw[3], 11, 6, 1, 3); p(C.straw[3], 3, 11, 1, 3); break;
            case T.TORCH: p(C.straw[3], 7, 7, 2, 9); p(C.amber, 6, 3, 4, 4); p(C.paper[0], 7, 4, 2, 2); p(C.amber2, 7, 6, 2, 1); break;
            case T.BENCH: p(C.straw[2], 1, 6, 14, 3); p(C.straw[1], 1, 6, 14, 1); p(C.straw[3], 2, 9, 2, 7); p(C.straw[3], 12, 9, 2, 7); p(C.blue[2], 4, 4, 4, 2); break;
            case T.FURNACE: p(C.blue[2], 1, 2, 14, 14); p(C.blue[1], 1, 2, 14, 1); p(C.ink[1], 5, 8, 6, 6); p(C.amber, 6, 11, 4, 3); p(C.shu, 7, 12, 2, 2); p(C.blue[3], 1, 7, 14, 1); break;
            case T.CHEST: p(C.straw[2], 1, 5, 14, 11); p(C.straw[1], 1, 5, 14, 2); p(C.straw[3], 1, 9, 14, 1); p(C.rust[2], 7, 8, 2, 3); break;
            case T.BED: p(C.paper[1], 0, 8, 16, 4); p(C.paper[0], 1, 7, 5, 2); p(C.straw[3], 0, 12, 16, 2); p(C.straw[3], 0, 14, 2, 2); p(C.straw[3], 14, 14, 2, 2); p(C.green[2], 6, 8, 10, 2); break;
            case T.DOOR: fill(C.straw[2]); p(C.straw[3], 0, 0, 16, 1); p(C.straw[3], 5, 0, 1, 16); p(C.straw[3], 10, 0, 1, 16); p(C.ink[1], 12, 8, 2, 2); break;
            case T.DOOR_OPEN: p(C.straw[3], 0, 0, 3, 16); p(C.straw[2], 1, 0, 1, 16); break;
            case T.LID: p(C.straw[2], 0, 0, 16, 6); p(C.straw[3], 0, 5, 16, 1); p(C.straw[3], 4, 0, 1, 6); p(C.straw[3], 11, 0, 1, 6); p(C.ink[1], 7, 2, 2, 2); break;
            case T.LID_OPEN: p(C.straw[3], 0, 0, 3, 6); break;
            case T.PLAT: p(C.straw[1], 0, 0, 16, 3); p(C.straw[3], 0, 3, 16, 1); p(C.straw[3], 2, 4, 1, 3); p(C.straw[3], 13, 4, 1, 3); break;
            case T.MUSH: p(C.paper[1], 7, 10, 2, 6); p(C.rust[1], 4, 7, 8, 3); p(C.rust[0], 5, 6, 6, 1); p(C.paper[0], 6, 8, 1, 1); break;
            // ---- 2段め ----
            case T.SAND: fill(C.straw[1]); dots(C.straw[2], 6, 1); dots(C.straw[0], 4, 1); p(C.straw[0], 0, 0, 16, 1); break;
            case T.CLAY: fill('#a7a294'); dots('#8f8a7c', 5, 2); p('#bdb8a9', 2, 3, 5, 1); break;
            case T.IRON: fill(C.blue[2]); dots(C.blue[3], 3, 2); p(C.rust[2], 3, 4, 3, 2); p(C.rust[3], 9, 8, 2, 2); p(C.rust[1], 5, 11, 3, 2); p(C.rust[2], 11, 3, 2, 2); break;
            case T.AMBER: fill(C.blue[2]); dots(C.blue[3], 3, 2); x.fillStyle = C.amber; x.beginPath(); x.ellipse(8, 8, 4, 3, 0.4, 0, 7); x.fill(); p(C.amber2, 9, 9, 2, 1); p(C.ink[1], 7, 8, 1, 1); p(C.paper[0], 6, 6, 1, 1); break;
            case T.QUARTZ: fill(C.blue[2]); dots(C.blue[3], 3, 2); p(C.paper[0], 4, 4, 1, 6); p(C.blue[0], 5, 5, 1, 5); p(C.paper[0], 10, 7, 1, 5); p(C.blue[0], 11, 8, 1, 4); break;
            case T.SNOW: fill(C.paper[0]); p(C.paper[1], 0, 11, 16, 5); dots(C.paper[1], 3, 1); break;
            case T.REED: p(C.straw[2], 4, 3, 1, 13); p(C.straw[3], 8, 1, 1, 15); p(C.straw[2], 12, 5, 1, 11); p(C.rust[2], 7, 1, 3, 4); p(C.rust[2], 3, 3, 3, 3); break;
            case T.TALL: p(C.green[1], 3, 8, 1, 8); p(C.green[2], 6, 5, 1, 11); p(C.green[1], 9, 9, 1, 7); p(C.green[2], 12, 7, 1, 9); p(C.green[0], 6, 5, 1, 2); break;
            case T.THICK: fill(C.rust[3]); p(C.rust[2], 0, 3, 16, 3); p(C.straw[3], 0, 10, 16, 2); p(C.rust[2], 3, 12, 6, 1); p(C.ink[1], 0, 15, 16, 1); break;
            case T.TDOOR: fill(C.ink[1]); x.strokeStyle = C.paper[1]; x.lineWidth = 1; x.beginPath(); for (let i = -16; i < 16; i += 4) { x.moveTo(i, 0); x.lineTo(i + 16, 16); x.moveTo(i + 16, 0); x.lineTo(i, 16); } x.stroke(); break;
            case T.GATE: fill(C.ink[1]); p(C.blue[3], 2, 0, 2, 16); p(C.blue[3], 7, 0, 2, 16); p(C.blue[3], 12, 0, 2, 16); p(C.paper[1], 5, 6, 6, 3); p(C.shu, 5, 7, 6, 1); break;
            case T.OLDWALL: fill(C.ink[0]); p(C.ink[1], 0, 7, 16, 1); p(C.ink[1], 5, 0, 1, 7); p(C.ink[1], 11, 8, 1, 8); dots(C.ink[1], 3, 1); break;
            case T.BARRIER: x.strokeStyle = 'rgba(241,234,219,0.7)'; x.lineWidth = 1; x.beginPath(); for (let i = 2; i < 16; i += 4) { x.moveTo(i, 0); x.lineTo(i + 1, 16); } x.stroke(); break;
            case T.RAIL: p(C.blue[1], 0, 0, 16, 2); p(C.blue[3], 0, 2, 16, 1); p(C.straw[3], 0, 3, 16, 2); p(C.straw[3], 2, 5, 2, 11); p(C.straw[3], 12, 5, 2, 11); p(C.straw[2], 4, 7, 2, 2); p(C.straw[2], 6, 9, 2, 2); p(C.straw[2], 8, 11, 2, 2); p(C.straw[2], 10, 13, 2, 2); break;
            case T.ALTAR: p(C.blue[1], 3, 9, 10, 7); p(C.blue[0], 3, 9, 10, 1); p(C.blue[2], 5, 12, 6, 4); p(C.paper[0], 6, 5, 4, 4); p(C.shu, 7, 6, 2, 1); break;
            case T.ANVIL: p(C.blue[3], 2, 6, 12, 3); p(C.blue[2], 2, 6, 12, 1); p(C.blue[3], 6, 9, 4, 4); p(C.blue[3], 4, 13, 8, 3); p(C.blue[3], 13, 7, 2, 1); break;
            case T.LOOM: p(C.straw[3], 1, 2, 2, 14); p(C.straw[3], 13, 2, 2, 14); p(C.straw[3], 1, 2, 14, 2); p(C.paper[1], 4, 5, 8, 6); for (let i = 4; i < 12; i += 2) p(C.paper[2], i, 5, 1, 6); p(C.straw[2], 1, 11, 14, 2); break;
            case T.DESK: p(C.straw[2], 0, 7, 16, 3); p(C.straw[1], 0, 7, 16, 1); p(C.straw[3], 1, 10, 2, 6); p(C.straw[3], 13, 10, 2, 6); p(C.paper[0], 3, 4, 4, 3); p(C.amber, 10, 4, 3, 3); break;
            case T.BRICK: fill(C.rust[1]); p(C.paper[2], 0, 4, 16, 1); p(C.paper[2], 0, 9, 16, 1); p(C.paper[2], 0, 14, 16, 1); p(C.paper[2], 7, 0, 1, 4); p(C.paper[2], 3, 5, 1, 4); p(C.paper[2], 11, 5, 1, 4); p(C.paper[2], 7, 10, 1, 4); break;
            case T.GLASSW: p(C.straw[3], 0, 0, 16, 2); p(C.straw[3], 0, 14, 16, 2); p(C.straw[3], 0, 0, 2, 16); p(C.straw[3], 14, 0, 2, 16); x.fillStyle = 'rgba(195,204,211,0.55)'; x.fillRect(2, 2, 12, 12); p(C.paper[0], 4, 4, 2, 1); break;
            case T.PINE: p(C.rust[3], 6, 0, 4, 16); p(C.rust[2], 7, 0, 1, 16); break;
            case T.SNOWLEAF: x.fillStyle = C.green[3]; x.beginPath(); x.moveTo(8, 1); x.lineTo(15, 15); x.lineTo(1, 15); x.closePath(); x.fill(); p(C.paper[0], 6, 3, 4, 2); p(C.paper[0], 3, 10, 3, 1); p(C.paper[0], 10, 11, 3, 1); break;
            default: if (EXT.tile) EXT.tile(v, x, p, fill, dots, n); break;
        }
        tileCache.set(key, c); return c;
    }
    // 地下の うしろ（掘った所・ほら穴）
    const backCache = new Map();
    // lv: 0 浅い・1 深い・2 沈んだ町（古れんがの目地）・3 白い底（うすい線）
    function back(n, lv) {
        lv = lv === true ? 1 : lv || 0; const key = (n & 3) + lv * 4; if (backCache.has(key)) return backCache.get(key);
        const c = mk(16, 16), x = c.getContext('2d');
        x.fillStyle = ['#6f6650', '#5e5747', '#4d4842', '#d9d4c8'][lv]; x.fillRect(0, 0, 16, 16);
        x.fillStyle = ['#635a46', '#544d3f', '#433f3a', '#cbc5b8'][lv]; for (let i = 0; i < 4; i++) x.fillRect(Math.floor(hash(i, n) * 14), Math.floor(hash(n, i + 9) * 14), 2, 2);
        if (lv === 2) { x.fillStyle = '#3e3a35'; x.fillRect(0, 7, 16, 1); x.fillRect((n & 1) * 8 + 3, 0, 1, 7); x.fillRect((n & 1) * 8 + 11 - 8 * (n & 1), 8, 1, 8); }
        if (lv === 3) { x.fillStyle = '#bdb6a8'; if (n & 1) x.fillRect(0, 11, 16, 1); else x.fillRect(5, 0, 1, 16); }
        backCache.set(key, c); return c;
    }

    // ---------------- 持ち物の絵 ----------------
    const iconCache = new Map();
    function icon(id) {
        if (iconCache.has(id)) return iconCache.get(id);
        const I = D.ITEMS[id] || {}, c = mk(16, 16), x = c.getContext('2d');
        const p = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w || 1, h || 1); };
        const ball = (col, hi) => { x.fillStyle = C.ink[1]; x.beginPath(); x.arc(8, 9, 6, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(8, 9, 5, 0, 7); x.fill(); if (hi) p(hi, 6, 6, 2, 2); };
        const tool = (col, kind) => { x.save(); x.translate(8, 8); x.rotate(-Math.PI / 4); p(C.straw[3], -1, -2, 2, 10); if (kind === 'pick') { p(C.ink[1], -6, -5, 12, 3); p(col, -5, -4, 10, 1); } else { p(C.ink[1], -2, -9, 4, 9); p(col, -1, -8, 2, 7); p(C.straw[3], -3, 0, 6, 1); } x.restore(); };
        const bar = (c1, c2) => { p(C.ink[1], 2, 6, 12, 6); p(c1, 3, 7, 10, 4); p(c2, 3, 7, 10, 1); };
        const spear = (col) => { x.save(); x.translate(8, 8); x.rotate(-Math.PI / 4); p(C.straw[3], -1, -7, 2, 15); p(C.ink[1], -2, -9, 4, 4); p(col, -1, -8, 2, 3); x.restore(); };
        const bow = (col) => { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.arc(4, 8, 8, -1.1, 1.1); x.stroke(); x.strokeStyle = C.paper[1]; x.lineWidth = 1; x.beginPath(); x.moveTo(7.5, 1); x.lineTo(7.5, 15); x.stroke(); };
        const armor = (col, slot) => { x.fillStyle = C.ink[1]; if (slot === 'head') { x.beginPath(); x.arc(8, 10, 6, Math.PI, 0); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(8, 10, 5, Math.PI, 0); x.fill(); p(C.ink[1], 2, 10, 12, 2); } else if (slot === 'body') { p(C.ink[1], 3, 3, 10, 11); p(col, 4, 4, 8, 9); p(C.ink[1], 7, 4, 2, 4); } else { p(C.ink[1], 3, 3, 4, 11); p(C.ink[1], 9, 3, 4, 11); p(col, 4, 4, 2, 9); p(col, 10, 4, 2, 9); } };
        const charm = (col) => { x.strokeStyle = C.paper[2]; x.lineWidth = 1; x.beginPath(); x.moveTo(8, 1); x.lineTo(8, 5); x.stroke(); x.fillStyle = C.ink[1]; x.beginPath(); x.arc(8, 10, 5, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(8, 10, 4, 0, 7); x.fill(); p(C.paper[0], 6, 8, 2, 1); };
        const MATC = { cu: '#b37b52', fe: C.blue[1], am: C.amber, bl: C.ai, sv: '#b9bec2', wh: C.paper[0] };
        if (I.place != null && ['torch', 'bench', 'furnace', 'chest', 'bed', 'door', 'lid', 'plat', 'anvil', 'loom', 'desk', 'brick', 'glass'].includes(id)) x.drawImage(tile(I.place, 0), 0, 0);
        else if (I.charm) charm([C.shu, C.ai, C.amber, C.green[2], C.rust[1], C.copper][id.length % 6]);
        else if (I.armor) armor(id === 'suit' ? C.paper[1] : MATC[id.slice(0, 2)] || C.paper[1], I.slot);
        else switch (id) {
            case 'dirt': ball(C.straw[2], C.straw[1]); break;
            case 'stone': ball(C.blue[2], C.blue[1]); break;
            case 'wood': p(C.ink[1], 2, 5, 12, 7); p(C.straw[2], 3, 6, 10, 5); p(C.straw[1], 3, 6, 10, 1); p(C.straw[0], 11, 7, 2, 3); break;
            case 'coal': ball(C.ink[1], C.ink[0]); break;
            case 'cuore': ball(C.blue[2]); p(C.copper, 5, 7, 5, 2); p(C.rust[1], 8, 10, 2, 1); break;
            case 'copper': p(C.ink[1], 2, 6, 12, 6); p('#b37b52', 3, 7, 10, 4); p('#d7a98c', 3, 7, 10, 1); break;
            case 'fogball': x.fillStyle = 'rgba(207,224,196,0.6)'; x.beginPath(); x.arc(8, 8, 7, 0, 7); x.fill(); x.fillStyle = '#eef3e8'; x.beginPath(); x.arc(8, 8, 4, 0, 7); x.fill(); break;
            case 'cloth': p(C.paper[2], 3, 4, 10, 9); p(C.paper[1], 3, 4, 10, 2); p(C.paper[3], 6, 8, 5, 1); break;
            case 'shard': p(C.blue[1], 4, 5, 7, 6); p(C.blue[2], 7, 8, 5, 4); p(C.paper[0], 5, 6, 2, 1); break;
            case 'bamboo': p(C.straw[1], 3, 2, 2, 12); p(C.straw[1], 8, 3, 2, 11); p(C.straw[3], 3, 7, 2, 1); p(C.straw[3], 8, 8, 2, 1); break;
            case 'thread': x.strokeStyle = C.paper[2]; x.lineWidth = 1.5; x.beginPath(); x.arc(8, 8, 5, 0, 5); x.stroke(); x.beginPath(); x.arc(8, 8, 2.5, 1, 6); x.stroke(); break;
            case 'mush': x.drawImage(tile(T.MUSH, 0), 0, -3); break;
            case 'pick1': tool(C.straw[2], 'pick'); break; case 'pick2': tool(C.blue[2], 'pick'); break; case 'pick3': tool('#b37b52', 'pick'); break;
            case 'sword1': tool(C.straw[2], 'sword'); break; case 'sword2': tool(C.blue[1], 'sword'); break; case 'sword3': tool('#b37b52', 'sword'); break;
            case 'mask': p(C.paper[1], 3, 5, 10, 6); p(C.paper[2], 3, 7, 10, 1); p(C.ink[0], 1, 6, 2, 1); p(C.ink[0], 13, 6, 2, 1); break;
            case 'sand': ball(C.straw[1], C.straw[0]); break; case 'clay': ball('#a7a294', '#bdb8a9'); break; case 'snow': ball(C.paper[0], '#ffffff'); break;
            case 'ironore': ball(C.blue[2]); p(C.rust[2], 5, 7, 3, 2); p(C.rust[1], 9, 10, 2, 2); break;
            case 'iron': bar(C.blue[1], C.blue[0]); break; case 'amberplate': bar(C.amber, '#f0c878'); break;
            case 'amber': x.fillStyle = C.ink[1]; x.beginPath(); x.ellipse(8, 9, 6, 5, 0.4, 0, 7); x.fill(); x.fillStyle = C.amber; x.beginPath(); x.ellipse(8, 9, 5, 4, 0.4, 0, 7); x.fill(); p(C.amber2, 8, 9, 2, 1); p(C.paper[0], 6, 7, 1, 1); break;
            case 'quartz': p(C.ink[1], 5, 2, 3, 13); p(C.paper[0], 6, 3, 1, 11); p(C.ink[1], 9, 5, 3, 10); p(C.blue[0], 10, 6, 1, 8); break;
            case 'reed': p(C.straw[2], 5, 3, 1, 12); p(C.straw[3], 9, 2, 1, 13); p(C.rust[2], 4, 2, 3, 4); p(C.rust[2], 8, 1, 3, 4); break;
            case 'grass': p(C.green[1], 4, 5, 1, 10); p(C.green[2], 7, 3, 1, 12); p(C.green[1], 10, 6, 1, 9); p(C.green[2], 12, 8, 1, 7); break;
            case 'sap': x.fillStyle = C.amber2; x.beginPath(); x.moveTo(8, 2); x.quadraticCurveTo(14, 11, 8, 14); x.quadraticCurveTo(2, 11, 8, 2); x.fill(); p(C.amber, 6, 9, 2, 2); break;
            case 'fabric': p(C.ink[1], 2, 4, 12, 9); p(C.scarf, 3, 5, 10, 7); p(C.paper[1], 3, 8, 10, 1); break;
            case 'leather': p(C.ink[1], 3, 3, 10, 10); p(C.rust[2], 4, 4, 8, 8); p(C.rust[3], 6, 6, 4, 1); break;
            case 'glassbit': p(C.blue[0], 3, 6, 4, 3); p(C.paper[0], 8, 4, 3, 5); p(C.blue[1], 6, 10, 5, 2); break;
            case 'gear': x.fillStyle = C.ink[1]; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.fillRect(8 + Math.cos(a) * 6 - 1, 8 + Math.sin(a) * 6 - 1, 2, 2); } x.beginPath(); x.arc(8, 8, 5, 0, 7); x.fill(); x.fillStyle = C.blue[1]; x.beginPath(); x.arc(8, 8, 2, 0, 7); x.fill(); break;
            case 'spring': x.strokeStyle = C.blue[1]; x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i <= 12; i++) x.lineTo(i % 2 ? 11 : 5, 2 + i); x.stroke(); break;
            case 'rust': x.fillStyle = C.rust[1]; x.beginPath(); x.moveTo(2, 14); x.quadraticCurveTo(8, 2, 14, 14); x.fill(); p(C.rust[2], 6, 10, 2, 2); break;
            case 'ticket': p(C.ink[1], 1, 4, 14, 8); p(C.paper[0], 2, 5, 12, 6); p(C.shu, 2, 7, 12, 1); p(C.ink[1], 10, 5, 1, 6); break;
            case 'salve': p(C.ink[1], 4, 4, 8, 10); p(C.blue[1], 5, 5, 6, 8); p(C.green[1], 5, 5, 6, 3); p(C.straw[3], 5, 3, 6, 2); break;
            case 'cmush': x.drawImage(tile(T.MUSH, 0), 0, -3); p(C.ink[1], 5, 4, 2, 1); p(C.ink[1], 9, 5, 2, 1); break;
            case 'sapcandy': p(C.straw[3], 7, 9, 2, 6); x.fillStyle = C.amber; x.beginPath(); x.arc(8, 6, 4, 0, 7); x.fill(); p(C.paper[0], 6, 4, 1, 1); break;
            case 'reedbake': x.fillStyle = C.green[2]; x.beginPath(); x.ellipse(8, 9, 7, 4, 0, 0, 7); x.fill(); p(C.straw[2], 3, 8, 10, 1); p(C.green[3], 7, 5, 2, 8); break;
            case 'pick4': tool(C.blue[1], 'pick'); break; case 'pick5': tool(C.amber, 'pick'); break;
            case 'pick6': tool(C.ai, 'pick'); break; case 'pick7': tool('#b9bec2', 'pick'); break; case 'pick8': tool(C.paper[0], 'pick'); break;
            case 'sword6': tool(C.ai, 'sword'); break; case 'sword7': tool('#b9bec2', 'sword'); break; case 'sword8': tool(C.paper[0], 'sword'); break;
            case 'spear6': spear(C.ai); break; case 'spear7': spear('#b9bec2'); break; case 'spear8': spear(C.paper[0]); break;
            case 'bow6': bow(C.ai); break; case 'bow7': bow('#b9bec2'); break; case 'bow8': bow(C.paper[0]); break; case 'bowL': bow(C.shu); break;
            case 'sword4': tool(C.blue[0], 'sword'); break; case 'sword5': tool(C.amber, 'sword'); break;
            case 'spear1': spear(C.straw[2]); break; case 'spear2': spear(C.blue[2]); break; case 'spear3': spear('#b37b52'); break; case 'spear4': spear(C.blue[0]); break; case 'spear5': spear(C.amber); break;
            case 'bow1': bow(C.straw[2]); break; case 'bow3': bow('#b37b52'); break; case 'bow4': bow(C.blue[1]); break; case 'bow5': bow(C.amber); break;
            case 'arrow': case 'arrowI': x.save(); x.translate(8, 8); x.rotate(-Math.PI / 4); p(C.straw[3], -1, -6, 1, 13); p(id === 'arrowI' ? C.blue[1] : C.straw[1], -2, -8, 3, 3); p(C.paper[1], -2, 5, 3, 2); x.restore(); break;
            case 'returnthread': x.strokeStyle = C.paper[1]; x.lineWidth = 1.5; x.beginPath(); x.arc(7, 9, 5, 0, 6); x.stroke(); x.fillStyle = 'rgba(207,224,196,0.8)'; x.beginPath(); x.arc(12, 4, 3, 0, 7); x.fill(); break;
            case 'wetticket': p(C.ink[1], 1, 4, 14, 8); p(C.blue[0], 2, 5, 12, 6); p(C.blue[2], 4, 7, 1, 2); p(C.blue[2], 9, 8, 1, 2); break;
            case 'emptyspool': p(C.straw[3], 4, 2, 8, 2); p(C.straw[3], 4, 12, 8, 2); p(C.straw[2], 6, 4, 4, 8); break;
            case 'shiplamp': p(C.ink[1], 4, 2, 8, 2); p(C.ink[1], 3, 4, 10, 10); p(C.amber, 5, 6, 6, 6); p(C.paper[0], 7, 7, 2, 2); break;
            case 'lastcoal': ball(C.ink[1], C.ink[0]); p(C.shu, 7, 8, 3, 2); p(C.amber, 8, 8, 1, 1); break;
            case 'coldmeal': p(C.ink[1], 2, 8, 12, 6); p(C.paper[1], 3, 9, 10, 4); p(C.paper[0], 4, 6, 8, 3); break;
            case 'spearU': x.save(); x.translate(8, 8); x.rotate(-Math.PI / 4); p(C.straw[3], 0, -2, 1, 10); x.fillStyle = C.shu; x.beginPath(); x.moveTo(0, -8); x.lineTo(4, -1); x.lineTo(-4, -1); x.fill(); x.restore(); break;
            case 'scissors': x.strokeStyle = C.blue[0]; x.lineWidth = 2; x.beginPath(); x.moveTo(3, 3); x.lineTo(12, 12); x.moveTo(12, 3); x.lineTo(3, 12); x.stroke(); x.strokeStyle = C.ink[1]; x.beginPath(); x.arc(4, 13, 2, 0, 7); x.arc(12, 13, 2, 0, 7); x.stroke(); break;
            case 'anchor': x.strokeStyle = C.ink[1]; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 2); x.lineTo(8, 14); x.moveTo(3, 10); x.quadraticCurveTo(8, 16, 13, 10); x.moveTo(5, 5); x.lineTo(11, 5); x.stroke(); break;
            case 'whistle': p(C.ink[1], 2, 6, 10, 5); p(C.blue[0], 3, 7, 8, 3); p(C.ink[1], 11, 4, 3, 4); p(C.ink[2], 5, 8, 2, 1); break;
            case 'rainbone': for (let i = 0; i < 4; i++) p(C.paper[1], 3 + i * 3, 3 + Math.abs(i - 1.5) * 2, 1, 10); p(C.shu, 7, 1, 2, 3); break;
            case 'windthread': p(C.straw[3], 4, 2, 8, 2); p(C.straw[3], 4, 12, 8, 2); p(C.shu, 5, 4, 6, 8); p(C.rust[0], 5, 6, 6, 1); break;
            case 'bubblemask': p(C.ink[1], 3, 4, 10, 8); p(C.blue[1], 4, 5, 8, 6); x.strokeStyle = C.paper[0]; x.lineWidth = 1; x.beginPath(); x.arc(13, 3, 2, 0, 7); x.stroke(); break;
            case 'steamheart': x.fillStyle = C.shu; x.beginPath(); x.arc(6, 7, 3.5, 0, 7); x.arc(10, 7, 3.5, 0, 7); x.fill(); x.beginPath(); x.moveTo(3, 8); x.lineTo(8, 14); x.lineTo(13, 8); x.fill(); p(C.paper[1], 7, 1, 1, 3); break;
            case 'tablecloth': for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p((i + j) % 2 ? C.paper[0] : C.shu, 2 + i * 3, 3 + j * 3, 3, 3); break;
            default: if (EXT.icon && EXT.icon(id, x, p, { ball, bar, tool, tile })) break; p(C.paper[1], 3, 3, 10, 10); p(C.ink[0], 3, 3, 10, 1); p(C.ink[0], 7, 1, 2, 3); break; // わすれものの品: 小さな札
        }
        iconCache.set(id, c); return c;
    }

    // ---------------- 自分（旅人） ----------------
    const PL = { h: C.straw[1], H: C.straw[2], d: C.straw[3], k: C.ink[2], e: C.paper[0], s: C.scarf, S: '#a8817b', c: C.paper[1], C: C.paper[2], b: C.straw[2], B: C.straw[3], l: C.straw[3], o: C.ink[1] };
    const PLAYER = [
        ['.......hh.......', '.....hhHHh......', '...hhHHHHHhh....', '.hhHHHHHHHHHhh..', 'dddddddddddddddd', '....kkkkkkk.....', '....kekkkek.....', '....kkkkkkk.....', '...sssssssss....', '..SsssssssssS...', '..bbcccccccss...', '.bBBcccccccC.s..', '.bBBcccccccC..s.', '.bBBccCCcccC....', '..bbcccccccC....', '....ccccccc.....', '....BBBBBBB.....', '....cccCccc.....', '....cc...cc.....', '....cc...cc.....', '....cc...cc.....', '....cc...cc.....', '....ll...ll.....', '...lll...lll....'],
        ['.......hh.......', '.....hhHHh......', '...hhHHHHHhh....', '.hhHHHHHHHHHhh..', 'dddddddddddddddd', '....kkkkkkk.....', '....kekkkek.....', '....kkkkkkk.....', '...sssssssss....', '..SsssssssssSs..', '..bbcccccccC.s..', '.bBBcccccccC..s.', '.bBBcccccccC....', '.bBBccCCcccC....', '..bbcccccccC....', '....ccccccc.....', '....BBBBBBB.....', '....cccCccc.....', '...cc....cc.....', '...cc.....cc....', '..cc......cc....', '..cc.......cc...', '.ll........ll...', '.ll.........ll..']
    ].map(r => sprite(r, PL));
    function drawPlayer(c, sx, sy, s, p, t) {
        const moving = Math.abs(p.vx) > 0.5 && p.onG, f = moving ? Math.floor(t / 0.16) % 2 : 0, bob = moving && f ? -s : 0;
        c.save(); c.translate(Math.round(sx), Math.round(sy + bob)); if (p.face < 0) c.scale(-1, 1);
        if (p.hurtT > 0.56 || p.flash > 0) c.filter = 'brightness(1.8)';
        c.globalAlpha = p.dodgeT > 0 ? 0.55 : 1;
        c.drawImage(PLAYER[f], -8 * s, -24 * s, 16 * s, 24 * s);
        // 布（走るとうしろへ）
        c.fillStyle = C.scarf; const fl = Math.min(4, Math.abs(p.vx) / 2); c.fillRect(-(5 + fl) * s, -15 * s + Math.sin(t * 6) * s * 0.5, (2 + fl) * s, s);
        // 持っている物
        if (p.swingT > 0 || p.digging) { const a = p.swingT > 0 ? (1 - p.swingT / 0.3) * 2.2 - 1.2 : Math.sin(t * 18) * 0.8; c.translate(4 * s, -12 * s); c.rotate(a); c.fillStyle = C.straw[3]; c.fillRect(0, -s, 9 * s, 2 * s); c.fillStyle = p.digging ? C.blue[2] : C.paper[2]; c.fillRect(7 * s, -3 * s, 3 * s, 6 * s); }
        c.restore();
    }

    // ---------------- 相棒（オボエ） ----------------
    const PAL_ROWS = ['.....B.....', '....BBB....', '...BBBBB...', '..BBBBBBB..', '..BBBBBBB..', '.BBBBBBBBB.', '.BBeBBBeBB.', '.BBBBBBBBB.', 'BBhBBBBBBBB', 'BBBBBBBBBBB', '.BBBBBBBBB.', '..SSSSSSS..', '...SSSSS...'];
    const palCache = new Map();
    function palSprite(ci) { if (palCache.has(ci)) return palCache.get(ci); const P = D.PAL_COLORS[ci] || D.PAL_COLORS[0]; const sp = sprite(PAL_ROWS, { B: P.body, S: P.shade, e: C.ink[2], h: P.ear }); palCache.set(ci, sp); return sp; }
    // ear: 'up' | 'down' | 'one' | 'shake'
    function drawPal(c, sx, sy, s, q, ci, t) {
        const P = D.PAL_COLORS[ci] || D.PAL_COLORS[0];
        c.save(); c.translate(Math.round(sx), Math.round(sy)); if (q.face < 0) c.scale(-1, 1);
        if (q.flash > 0) c.filter = 'brightness(1.8)';
        const curl = q.curl > 0 || q.gone > 0;
        // しっぽ（結び目つき）
        const knots = Math.min(12, q.knots || 0);
        c.strokeStyle = P.shade; c.lineWidth = Math.max(1, s * 1.2); c.beginPath();
        const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([-5 * s - k * 9 * s, -2 * s - Math.sin(k * 2.6) * 7 * s - Math.sin(t * 3 + k * 3) * s * k]); }
        if (curl) { c.arc(0, -5 * s, 7 * s, 0.3, 5.9); } else { c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); }
        c.stroke();
        if (!curl) for (let i = 0; i < knots + 1; i++) { const p = pts[Math.min(10, 2 + i * 0.7 | 0)]; c.fillStyle = i === 0 ? C.ink[0] : P.shade; c.fillRect(p[0] - s, p[1] - s, s * 2, s * 2); }
        // 体
        const sq = q.onG && Math.abs(q.vx) > 0.5 ? Math.abs(Math.sin(t * 10)) * 0.12 : Math.sin(t * 2) * 0.03;
        const sp = palSprite(ci);
        if (curl) { c.globalAlpha = q.gone > 0 ? Math.max(0.2, 1 - q.gone) : 1; c.drawImage(sp, -5.5 * s, -9 * s, 11 * s, 9 * s); }
        else c.drawImage(sp, -5.5 * s, -13 * s * (1 - sq), 11 * s, 13 * s * (1 - sq));
        // 耳（葉の形）
        if (!curl) {
            const ear = q.ear || 'up', base = -11 * s * (1 - sq);
            const leaf = (x0, ang) => { c.save(); c.translate(x0, base); c.rotate(ang + (ear === 'shake' ? Math.sin(t * 40) * 0.15 : 0)); c.fillStyle = P.body; c.fillRect(-s, -5 * s, 2 * s, 5 * s); c.fillStyle = P.ear; c.fillRect(-s * 0.5, -4 * s, s, 3 * s); c.restore(); };
            const up = ear === 'up' || ear === 'shake', down = ear === 'down';
            leaf(-2.5 * s, down ? -2.2 : up ? -0.35 : -1.9);
            leaf(2.5 * s, down ? 2.2 : 0.35);
            // かざり（ぬい手）
            const dc = q.s && q.s.deco;
            if (dc === 'ribbon') { c.fillStyle = C.shu; c.fillRect(-1 * s, base - 1 * s, 3 * s, 2 * s); c.fillRect(-3 * s, base - 2 * s, 2 * s, 2 * s); c.fillRect(2 * s, base - 2 * s, 2 * s, 2 * s); }
            if (dc === 'flower') { c.fillStyle = C.paper[0]; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillRect((3 + dx) * s, base + (dy - 1) * s, 1.5 * s, 1.5 * s); c.fillStyle = C.amber; c.fillRect(3 * s, base - 1 * s, 1.5 * s, 1.5 * s); }
            if (dc === 'bellD') { c.fillStyle = '#b37b52'; c.fillRect(-1 * s, -3 * s, 3 * s, 3 * s); c.fillStyle = C.rust[3]; c.fillRect(0, -1 * s, 1 * s, 1 * s); }
        }
        c.restore();
    }
    // 🏷 札（紙の札に筆の絵）
    function drawMark(c, sx, sy, s, k, a) {
        c.save(); c.globalAlpha = a; c.translate(Math.round(sx), Math.round(sy));
        c.fillStyle = C.ink[1]; c.fillRect(-0.5 * s, -16 * s, s, 3 * s);
        c.fillStyle = C.ink[1]; c.fillRect(-6.5 * s, -14 * s, 13 * s, 15 * s); c.fillStyle = C.paper[0]; c.fillRect(-5.5 * s, -13 * s, 11 * s, 13 * s);
        c.strokeStyle = k === 'red' ? C.shu : k === 'fog' ? C.ai : k === 'sweat' ? C.blue[2] : C.ink[1]; c.fillStyle = c.strokeStyle; c.lineWidth = 2 * s; c.lineCap = 'round';
        const L = (pts) => { c.beginPath(); c.moveTo(pts[0] * s, pts[1] * s); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * s, pts[i + 1] * s); c.stroke(); };
        const dot = (x, y) => { c.fillRect((x - 1) * s, (y - 1) * s, 2 * s, 2 * s); };
        switch (k) {
            case 'red': c.beginPath(); c.arc(0, -7 * s, 3 * s, 0, 7); c.stroke(); L([2, -4, 3, -1]); L([-2, -4, -3, -1]); break;
            case 'surprise': L([0, -11, 0, -5]); dot(0, -2.5); L([-4, -11, -3, -8]); L([4, -11, 3, -8]); break;
            case 'sweat': c.beginPath(); c.moveTo(0, -11 * s); c.quadraticCurveTo(4 * s, -5 * s, 0, -3 * s); c.quadraticCurveTo(-4 * s, -5 * s, 0, -11 * s); c.fill(); break;
            case 'idea': c.beginPath(); c.arc(0, -6 * s, 2 * s, 0, 7); c.fill(); L([-4, -10, -3, -9]); L([4, -10, 3, -9]); L([0, -12, 0, -11]); break;
            case 'point': L([-4, -4, 2, -9]); L([2, -9, -1, -9]); L([2, -9, 2, -6]); break;
            case 'question': c.beginPath(); c.arc(0, -8.5 * s, 2.5 * s, Math.PI, 0.4 * Math.PI); c.stroke(); L([0.5, -6, 0, -5]); dot(0, -2.5); break;
            case 'thanks': c.beginPath(); c.arc(-1 * s, -5 * s, 3 * s, Math.PI, 2 * Math.PI); c.stroke(); L([-4, -5, 2, -5]); dot(2, -9); break;
            case 'note': dot(-3, -4); dot(3, -6); L([-3, -4, -3, -10, 3, -12, 3, -6]); break;
            case 'sad': c.beginPath(); c.moveTo(-4 * s, -9 * s); c.quadraticCurveTo(0, -11 * s, 3 * s, -4 * s); c.stroke(); break;
            case 'angry': c.fillRect(-4 * s, -10 * s, 8 * s, 2 * s); c.fillRect(-4 * s, -6 * s, 8 * s, 2 * s); break;
            case 'food': c.beginPath(); c.arc(0, -6 * s, 4 * s, 0, Math.PI); c.stroke(); L([-4, -6, 4, -6]); L([-1, -9, -2, -12]); L([2, -9, 1, -12]); break;
            case 'home': L([-5, -5, 0, -11, 5, -5]); L([-3, -5, -3, -2, 3, -2, 3, -5]); break;
            case 'hand': L([-3, -3, -3, -9]); L([-1, -3, -1, -11]); L([1, -3, 1, -11]); L([3, -3, 3, -9]); L([-3, -3, 3, -3]); break;
            case 'sleepy': L([-4, -10, 4, -10]); L([-4, -7, 4, -7]); L([-4, -4, 4, -4]); break;
            case 'oldknot': c.strokeStyle = C.ink[3]; c.lineWidth = 2.5 * s; c.beginPath(); c.arc(0, -7 * s, 3 * s, 0, 7); c.stroke(); L([-5, -2, -2, -5]); L([5, -2, 2, -5]); break;
            case 'fog': for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-4 * s, (-10 + i * 3) * s); c.quadraticCurveTo(-2 * s, (-12 + i * 3) * s, 0, (-10 + i * 3) * s); c.quadraticCurveTo(2 * s, (-8 + i * 3) * s, 4 * s, (-10 + i * 3) * s); c.stroke(); } break;
        }
        c.restore();
    }

    // ---------------- わすれもの ----------------
    const GLOVE = sprite(['..p.p.p.p.....', '..p.p.p.p.....', '..ppppppp.....', '.ppppppppp....', '.pppPpppppp...', '.ppppppppppP..', '.pppppppppP...', '..ppppppppp...', '..CCCCCCCC....', '..CcCcCcCC....', '..CCCCCCCC....', '..............'], { p: C.paper[1], P: C.paper[2], C: C.paper[3], c: C.paper[2] });
    const CUP = sprite(['.kkk.kkkkkk.', '.bBBbBBBBBb.', '.bBBBBBBBBb.', '.bBBBBBBBBb.', '.bBBBBBbBBb.', '.bBBBBBBBBb.', '..bBBBBBBb..', '..bBBBBBBb..', '...bbbbbb...', '...kkkkkk...'], { k: C.blue[3], b: C.blue[2], B: C.blue[1] });
    const KITE = sprite(['......k......', '.....kpk.....', '....kpppk....', '...kpp.ppk...', '..kpppppppk..', '.kppppkppppk.', 'kpppppkpppppk', '.kppppkppppk.', '..kpppppppk..', '...kpppppk...', '....kpppk....', '.....kpk.....', '......k......'], { k: C.straw[3], p: C.paper[1] });
    const FOE_SP = { glove: GLOVE, cup: CUP, kite: KITE };
    function drawFoe(c, sx, sy, s, f, t) {
        c.save(); c.translate(Math.round(sx), Math.round(sy));
        if (f.die > 0) { c.globalAlpha = Math.max(0, 1 - f.die / 0.8); }
        const tel = f.tel > 0;
        if (tel) c.rotate(-0.15 * f.dir * Math.min(1, f.tel * 4));
        if (f.type === 'cup' && f.vx) c.rotate(f.roll || 0);
        if (f.flash > 0) c.filter = 'brightness(2)';
        const sc = f.old ? 1.5 : 1;
        if (!FOE_SP[f.type] && f.type !== 'lint') {
            if (tel) c.filter = (f.flash > 0 ? 'brightness(2) ' : '') + 'drop-shadow(0 0 ' + (s * 1.5) + 'px #ffffff)';
            c.save(); if (f.dir < 0) c.scale(-1, 1); c.scale(sc, sc); drawFoe2(c, s, f, t); c.restore();
        } else if (f.type === 'lint') {
            c.strokeStyle = C.paper[3]; c.lineWidth = s * 1.2;
            for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(Math.sin(t * 3 + i) * s, -6 * s * sc, (4 + i % 3) * s * sc, (3 + (i * 2) % 3) * s * sc, i + t, 0, 7); c.stroke(); }
        } else {
            const sp = FOE_SP[f.type], w = sp.width * s * sc, h = sp.height * s * sc;
            if (tel) { c.globalAlpha *= 1; c.filter = (f.flash > 0 ? 'brightness(2) ' : '') + 'drop-shadow(0 0 ' + (s * 1.5) + 'px #ffffff)'; }
            if (f.dir < 0) c.scale(-1, 1);
            c.drawImage(sp, -w / 2, -h, w, h);
            if (f.dir < 0) c.scale(-1, 1);
            if (f.type === 'kite') { c.strokeStyle = C.paper[2]; c.lineWidth = s; c.beginPath(); c.moveTo(0, 0); for (let i = 1; i <= 6; i++) c.lineTo(Math.sin(t * 5 + i) * 2 * s * (f.tel > 0 ? 0.1 : 1), i * 3 * s); c.stroke(); }
        }
        // ほどけた糸
        c.strokeStyle = f.die > 0 ? C.amber : C.paper[3]; c.lineWidth = Math.max(1, s * 0.7); c.beginPath(); c.moveTo(2 * s, -3 * s); c.quadraticCurveTo(6 * s, -1 * s + Math.sin(t * 4) * s, 9 * s, 0); c.stroke();
        // 攻撃の合図: 朱の点
        if (tel) { c.fillStyle = C.shu; c.fillRect(f.dir * 9 * s * sc - s, -8 * s * sc, 2 * s, 2 * s); }
        if (f.old) { c.fillStyle = C.paper[0]; c.fillRect(-4 * s, -4 * s * sc, 8 * s, 2 * s); }
        c.restore();
    }

    // 2段めのわすれもの（足もとが 0,0・右向き）
    function drawFoe2(c, s, f, t) {
        const r = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x * s, y * s, w * s, h * s); };
        const L = (col, w, pts) => { c.strokeStyle = col; c.lineWidth = w * s; c.beginPath(); c.moveTo(pts[0] * s, pts[1] * s); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * s, pts[i + 1] * s); c.stroke(); };
        switch (f.type) {
            case 'broom': { const a = f.sweep > 0 ? Math.sin(t * 30) * 0.4 : f.tel > 0 ? -0.4 : 0; c.save(); c.rotate(a); L(C.straw[3], 1.5, [0, -24, 0, -9]); c.fillStyle = C.straw[1]; c.beginPath(); c.moveTo(-3 * s, -9 * s); c.lineTo(3 * s, -9 * s); c.lineTo(6 * s, 0); c.lineTo(-6 * s, 0); c.fill(); r(C.straw[3], -3, -8, 6, 1); c.restore(); break; }
            case 'umbrella': if (f.open > 0) { c.fillStyle = C.blue[2]; c.beginPath(); c.arc(4 * s, -16 * s, 10 * s, Math.PI * 1.05, Math.PI * 1.95); c.fill(); L(C.blue[3], 1, [-6, -16, 14, -16]); L(C.ink[1], 1.2, [4, -16, 4, -2, 2, 0]); } else { c.fillStyle = C.blue[2]; c.beginPath(); c.moveTo(0, -25 * s); c.lineTo(3 * s, -8 * s); c.lineTo(-3 * s, -8 * s); c.fill(); L(C.ink[1], 1.2, [0, -8, 0, -1, 2, 0]); } break;
            case 'bell': { const sw = f.ring ? Math.sin(t * 40) * 0.3 : 0; c.save(); c.translate(0, -12 * s); c.rotate(sw); c.fillStyle = '#b37b52'; c.beginPath(); c.moveTo(-6 * s, 10 * s); c.quadraticCurveTo(-5 * s, -2 * s, 0, -2 * s); c.quadraticCurveTo(5 * s, -2 * s, 6 * s, 10 * s); c.fill(); r(C.rust[3], -7, 9, 14, 2); r(C.ink[1], -1, 10, 2, 3); r(C.rust[0], -3, 2, 1, 4); c.restore(); if (f.ring) { L(C.ink[0], 1, [-10, -16, -8, -14]); L(C.ink[0], 1, [10, -16, 8, -14]); } break; }
            case 'sandal': r(C.straw[3], -7, -3, 14, 3); r(C.straw[1], -7, -4, 14, 1); L(C.rust[2], 1.2, [-2, -4, 0, -7, 3, -4]); break;
            case 'boot': r(C.blue[3], -3, -17, 6, 13); r(C.blue[3], -3, -5, 10, 5); r(C.blue[2], -2, -16, 2, 10); r(C.ink[2], -4, -1, 12, 1); break;
            case 'rod': L(C.straw[3], 1.2, [-2, 0, 6, -26]); L(C.paper[2], 0.6, [6, -26, 9, -14]); r(C.ink[1], -3, -6, 3, 3); r(C.ink[1], 8, -15, 2, 2); break;
            case 'bottle': c.fillStyle = 'rgba(195,204,211,0.6)'; c.fillRect(-4 * s, -11 * s, 8 * s, 11 * s); c.fillRect(-2 * s, -16 * s, 4 * s, 5 * s); L(C.paper[0], 0.8, [-4, -11, -4, 0, 4, 0, 4, -11, 2, -12, 2, -16, -2, -16, -2, -12, -4, -11]); if (f.tel > 0) r(C.blue[1], -3, -5, 6, 4); r(C.paper[0], -3, -9, 1, 3); break;
            case 'keys': c.strokeStyle = C.ink[1]; c.lineWidth = 1.2 * s; c.beginPath(); c.arc(0, -10 * s, 4 * s, 0, 7); c.stroke(); if (!(f.fetch > 0)) for (let i = -1; i <= 1; i++) { r('#c8a24a', i * 4 - 0.5, -6, 1.5, 6); r('#c8a24a', i * 4 - 0.5, -1, 3, 1); } break;
            case 'pin': c.fillStyle = C.rust[1]; c.beginPath(); c.arc(0, -4 * s, 8 * s, Math.PI, 0); c.fill(); r(C.rust[3], -8, -4, 16, 4); if (!(f.bare > 0)) for (let i = 0; i < 6; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 6; L(C.paper[1], 0.6, [Math.cos(a) * 7, -4 + Math.sin(a) * 7, Math.cos(a) * 11, -4 + Math.sin(a) * 11]); r(C.amber, Math.cos(a) * 11 - 0.7, -4 + Math.sin(a) * 11 - 0.7, 1.4, 1.4); } break;
            case 'clock': c.fillStyle = C.ink[1]; c.beginPath(); c.arc(0, -12 * s, 9 * s, 0, 7); c.fill(); c.fillStyle = f.tel > 0 ? C.amber : C.paper[0]; c.beginPath(); c.arc(0, -12 * s, 7.5 * s, 0, 7); c.fill(); { const a = (f.cyc || 0) / 5 * Math.PI * 2 - Math.PI / 2; L(C.ink[2], 1.2, [0, -12, Math.cos(a) * 6, -12 + Math.sin(a) * 6]); L(C.ink[2], 1.2, [0, -12, 0, -17]); } r(C.ink[1], -5, -3, 2, 3); r(C.ink[1], 3, -3, 2, 3); break;
            case 'doll': r(C.rust[2], -4, -26, 8, 7); r(C.ink[2], -2, -23, 1, 1); r(C.ink[2], 1, -23, 1, 1); r(C.rust[2], -5, -19, 10, 11); r(C.rust[3], -5, -8, 4, 8); r(C.rust[3], 1, -8, 4, 8); { const a = f.swing > 0 ? 1.4 : f.tel > 0 ? -0.6 : 0.2; c.save(); c.translate(4 * s, -17 * s); c.rotate(a); r(C.rust[1], 0, -1, 9, 3); c.restore(); } r('#c8a24a', -8, -16, 3, 1); r('#c8a24a', -9, -18, 1, 5); break;
            case 'well': L(C.paper[2], 0.8, [0, -16, 0, -76]); r(C.straw[3], -7, -16, 14, 16); r(C.straw[2], -6, -15, 12, 14); r(C.ink[1], -7, -12, 14, 1); r(C.ink[1], -7, -4, 14, 1); break;
            case 'cart': r(C.blue[3], -14, -18, 28, 12); r(C.blue[2], -12, -16, 24, 3); r(C.ink[2], -12, -6, 6, 6); r(C.ink[2], 6, -6, 6, 6); r(C.paper[2], -10, -4, 2, 2); r(C.paper[2], 8, -4, 2, 2); if (f.run) { L(C.paper[1], 1, [-18, -10, -24, -10]); L(C.paper[1], 1, [-18, -14, -22, -14]); } break;
            case 'shade': c.globalAlpha *= 0.75; c.fillStyle = C.ink[2]; c.beginPath(); c.arc(0, -23 * s, 4 * s, 0, 7); c.fill(); c.fillRect(-5 * s, -19 * s, 10 * s, 13 * s); c.fillRect(-4 * s, -6 * s, 3 * s, 6 * s); c.fillRect(1 * s, -6 * s, 3 * s, 6 * s); if (f.grab > 0) r(C.ink[2], 5, -17, 7, 2); break;
            default: if (EXT.foe) EXT.foe(c, s, f, t, r, L);
        }
    }
    // 👑 大わすれ（足もとが 0,0）
    function drawBoss(c, sx, sy, s, f, t) {
        c.save(); c.translate(Math.round(sx), Math.round(sy));
        if (f.die > 0) c.globalAlpha = Math.max(0, 1 - f.die / 1.6);
        if (f.flash > 0) c.filter = 'brightness(1.8)'; else if (f.tel > 0) c.filter = 'drop-shadow(0 0 ' + (s * 2.5) + 'px #ffffff)';
        const S = 16 * s, r = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x * S, y * S, w * S, h * S); };
        const L = (col, w, pts) => { c.strokeStyle = col; c.lineWidth = w * s; c.beginPath(); c.moveTo(pts[0] * S, pts[1] * S); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] * S, pts[i + 1] * S); c.stroke(); };
        if (f.dir < 0) c.scale(-1, 1);
        switch (f.bk) {
            case 'umbrella': {
                const open = f.open > 0 || f.mv === 'drops' || (!f.mv && !f.stun);
                if (open) {
                    c.save(); c.translate(0, -3.6 * S); if (f.mv === 'drops') c.rotate(Math.sin(t * 20) * 0.15);
                    c.fillStyle = C.blue[3]; c.beginPath(); c.arc(0, 0.4 * S, 2.6 * S, Math.PI * 1.02, Math.PI * 1.98); c.fill();
                    c.fillStyle = C.blue[2]; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc((-1.95 + i * 1.3) * S, 0.4 * S, 0.65 * S, Math.PI, 0); c.fill(); }
                    c.restore();
                    L(C.ink[1], 2, [0, -3.4, 0, -0.3, 0.4, 0]);
                    if (!f.mv) { c.fillStyle = 'rgba(149,163,174,0.7)'; for (let i = 0; i < 10; i++) { const x = (-2.2 + (i * 0.47)) * S, y = (-3.0 + ((t * 2 + i * 0.37) % 1) * 3) * S; c.fillRect(x, y, s, 3 * s); } }
                } else { c.fillStyle = C.blue[3]; c.beginPath(); c.moveTo(0, -4.4 * S); c.lineTo(0.7 * S, -0.9 * S); c.lineTo(-0.7 * S, -0.9 * S); c.fill(); L(C.ink[1], 2, [0, -0.9, 0, -0.2, 0.3, 0]); }
                r(C.shu, -0.15, -1.6, 0.3, 0.2);
                break;
            }
            case 'wheel': {
                const R = 1.6, a = f.roll || 0;
                if (!f.rolling) { L(C.straw[3], 3, [-1.6, 0, -0.6, -2, 0.6, -2, 1.6, 0]); r(C.straw[3], -1.8, -0.3, 3.6, 0.3); }
                c.save(); c.translate(0, -R * S - (f.rolling ? 0 : 0.4 * S)); c.rotate(a);
                c.strokeStyle = C.straw[3]; c.lineWidth = 3 * s; c.beginPath(); c.arc(0, 0, R * S, 0, 7); c.stroke();
                for (let i = 0; i < 8; i++) { const b = i * Math.PI / 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * R * S, Math.sin(b) * R * S); c.stroke(); }
                c.fillStyle = C.rust[2]; c.beginPath(); c.arc(0, 0, 0.3 * S, 0, 7); c.fill();
                c.restore();
                c.strokeStyle = f.third ? C.shu : C.paper[1]; c.lineWidth = s; c.beginPath(); c.moveTo(0, -(R * 2 + 0.4) * S); c.lineTo(1.2 * S, -4 * S); c.stroke();
                break;
            }
            case 'ship': {
                c.fillStyle = C.rust[3]; c.beginPath(); c.moveTo(-4 * S, -2.6 * S); c.lineTo(4 * S, -2.6 * S); c.lineTo(3.2 * S, 0); c.lineTo(-3.2 * S, 0); c.closePath(); c.fill();
                r(C.rust[2], -4, -2.6, 8, 0.25); r(C.straw[3], -0.15, -4.4, 0.3, 1.8); r(C.paper[2], -0.1, -4.2, 1.4, 0.9);
                for (let i = -1; i <= 1; i++) { c.fillStyle = f.mv === 'lamp' ? C.amber : C.ink[2]; c.beginPath(); c.arc(i * 1.6 * S, -1.5 * S, 0.35 * S, 0, 7); c.fill(); }
                r(C.ink[3], -0.5, -0.35, 1, 0.35);
                break;
            }
            case 'train': {
                const w = 12;
                r(C.ink[1], -w / 2, -2.6, w, 2.2); r(C.blue[3], -w / 2, -2.6, w, 0.3); r(C.ink[2], -w / 2 + 0.2, -0.5, w - 0.4, 0.2);
                for (let i = 0; i < 5; i++) { r(C.paper[1], -w / 2 + 1 + i * 2, -2.1, 1.2, 0.8); c.fillStyle = 'rgba(22,20,15,0.6)'; c.beginPath(); c.arc((-w / 2 + 1.6 + i * 2) * S, -1.6 * S, 0.25 * S, 0, 7); c.fill(); }
                r(C.ink[2], w / 2 - 1.2, -3.4, 0.6, 0.8);
                for (let i = 0; i < 4; i++) { const k = (t * 1.5 + i * 0.25) % 1; c.fillStyle = f.mv === 'coal' ? `rgba(200,85,61,${0.5 * (1 - k)})` : `rgba(221,211,189,${0.5 * (1 - k)})`; c.beginPath(); c.arc((w / 2 - 0.9 - k * 1.5) * S, (-3.6 - k * 1.5) * S, (0.3 + k * 0.5) * S, 0, 7); c.fill(); }
                for (let i = 0; i < 6; i++) { c.fillStyle = C.ink[2]; c.beginPath(); c.arc((-w / 2 + 1 + i * 2) * S, -0.3 * S, 0.35 * S, 0, 7); c.fill(); }
                if ((f.mv === 'pass' || f.mv === 'back') && f.tel > 0) r(C.amber, w / 2 - 0.4, -1.6, 0.3, 0.4);
                break;
            }
            case 'table': {
                const up = f.mv === 'stomp' && f.tel > 0 ? 0.2 : 0;
                r(C.straw[3], -2.5, -2.2, 5, 0.5); r(C.straw[2], -2.5, -2.2, 5, 0.15);
                for (const x of [-2.2, -1.1, 0.9, 2]) r(C.straw[3], x, -1.7 - up, 0.25, 1.7 + up);
                for (const x of [-1.6, 0, 1.4]) { c.fillStyle = C.paper[0]; c.beginPath(); c.ellipse(x * S, -2.35 * S, 0.5 * S, 0.15 * S, 0, 0, 7); c.fill(); }
                r(C.green[2], -0.2, -2.6, 0.4, 0.25);
                break;
            }
            default: if (EXT.boss) EXT.boss(c, s, f, t, S, r, L);
        }
        c.restore();
    }
    // 飛んでくる物
    function drawShot(c, x, y, s, o, t) {
        c.save(); c.translate(Math.round(x), Math.round(y));
        const a = Math.atan2(o.vy, o.vx), r = (col, a2, b, w, h) => { c.fillStyle = col; c.fillRect(a2 * s, b * s, w * s, h * s); };
        switch (o.kind) {
            case 'leaf': c.rotate(t * 8); c.fillStyle = C.green[1]; c.beginPath(); c.ellipse(0, 0, 3 * s, 1.5 * s, 0, 0, 7); c.fill(); break;
            case 'drop': c.fillStyle = C.blue[1]; c.beginPath(); c.arc(0, 0, 2 * s, 0, 7); c.fill(); r(C.paper[0], -1, -1, 1, 1); break;
            case 'jet': c.rotate(a); r(C.blue[1], -6, -1, 12, 2); r(C.blue[0], -2, -1, 4, 1); break;
            case 'hook': c.rotate(a); c.strokeStyle = C.ink[1]; c.lineWidth = s; c.beginPath(); c.arc(0, 1.5 * s, 2 * s, -Math.PI / 2, Math.PI); c.stroke(); break;
            case 'key': c.rotate(t * 10); r('#c8a24a', -3, -0.5, 6, 1.5); r('#c8a24a', 2, 0, 1, 2); break;
            case 'needle': c.rotate(a); r(C.paper[0], -4, -0.5, 8, 1); r(C.amber, -5, -1, 1.5, 2); break;
            case 'arrow': c.rotate(a); r(C.straw[3], -7, -0.5, 10, 1); r(C.blue[1], 3, -1, 3, 2); r(C.paper[1], -8, -1.5, 2, 3); break;
            case 'anchor': c.strokeStyle = C.ink[2]; c.lineWidth = 2.5 * s; c.beginPath(); c.moveTo(0, -12 * s); c.lineTo(0, 6 * s); c.moveTo(-8 * s, 0); c.quadraticCurveTo(0, 12 * s, 8 * s, 0); c.moveTo(-4 * s, -8 * s); c.lineTo(4 * s, -8 * s); c.stroke(); c.strokeStyle = C.ink[1]; c.lineWidth = s; c.beginPath(); c.moveTo(0, -12 * s); c.lineTo(0, -60 * s); c.stroke(); break;
            case 'light': c.fillStyle = 'rgba(224,163,58,0.85)'; c.beginPath(); c.arc(0, 0, 3 * s, 0, 7); c.fill(); c.fillStyle = 'rgba(224,163,58,0.25)'; c.beginPath(); c.arc(0, 0, 6 * s, 0, 7); c.fill(); break;
            case 'barrel': case 'airbarrel': r(C.straw[3], -5, -6, 10, 12); r(C.straw[2], -4, -5, 8, 10); r(C.ink[1], -5, -3, 10, 1); r(C.ink[1], -5, 2, 10, 1); if (o.air) { c.strokeStyle = C.paper[0]; c.lineWidth = s; c.beginPath(); c.arc(0, -10 * s, 2 * s, 0, 7); c.stroke(); c.beginPath(); c.arc(3 * s, -14 * s, 1.5 * s, 0, 7); c.stroke(); } break;
            case 'coal': c.fillStyle = C.ink[2]; c.beginPath(); c.arc(0, 0, 3 * s, 0, 7); c.fill(); r(C.shu, -1, -1, 2, 2); break;
            case 'plate': c.rotate(t * 12); c.fillStyle = C.paper[0]; c.beginPath(); c.ellipse(0, 0, 4 * s, 1.5 * s, 0, 0, 7); c.fill(); break;
            case 'wave': c.strokeStyle = C.paper[1]; c.lineWidth = 2 * s; c.beginPath(); c.arc(0, 4 * s, 6 * s, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); break;
            default: if (!(EXT.shot && EXT.shot(c, s, o, t, a, r))) { c.fillStyle = C.paper[0]; c.fillRect(-s, -s, 2 * s, 2 * s); }
        }
        c.restore();
    }
    // 🏠 住人（忘れていると、うすくて顔がない）
    const RES_COL = { seller: C.rust[1], smith: C.ink[1], sewer: C.scarf, mapper: C.blue[2], conductor: C.ink[2], gardener: C.green[2], fisher: C.blue[1], teacher: C.straw[3] };
    function drawResident(c, sx, sy, s, k, mem, t) {
        c.save(); c.translate(Math.round(sx), Math.round(sy)); c.globalAlpha = mem ? 1 : 0.55;
        const r = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x * s, y * s, w * s, h * s); };
        const bob = Math.sin(t * 2 + k.length) * 0.5;
        r(C.ink[1], -3, -26 + bob, 6, 6); r(mem ? C.paper[1] : C.paper[2], -2, -25 + bob, 4, 4);
        if (mem) { r(C.ink[2], -1, -24 + bob, 1, 1); r(C.ink[2], 1, -24 + bob, 1, 1); }
        r(RES_COL[k] || C.paper[2], -4, -20 + bob, 8, 12); r(C.straw[3], -3, -8, 2, 8); r(C.straw[3], 1, -8, 2, 8);
        if (k === 'mapper') r(C.blue[3], -5, -28 + bob, 10, 2);
        if (k === 'conductor') { r(C.ink[2], -4, -28 + bob, 8, 2); r('#c8a24a', -1, -28 + bob, 2, 1); }
        if (k === 'smith') r(C.blue[1], 4, -16 + bob, 3, 2);
        if (k === 'seller') r(C.paper[0], -3, -15 + bob, 6, 6);
        if (EXT.res) EXT.res(c, s, k, bob, r);
        c.restore();
        if (!mem) drawMark(c, sx, sy - 28 * s, s * 0.7, 'question', 0.9);
    }

    // ---------------- 空と遠くの景色 ----------------
    const hillCache = new Map();
    function hills(layer, w, h) {
        const key = layer + ':' + w + ':' + h; if (hillCache.has(key)) return hillCache.get(key);
        const c = mk(w * 2, h), x = c.getContext('2d');
        const col = [C.blue[1], C.green[2], C.green[3]][layer], base = h * [0.55, 0.68, 0.8][layer], amp = h * [0.12, 0.08, 0.05][layer];
        x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
        for (let i = 0; i <= w * 2; i += 8) x.lineTo(i, base - Math.abs(Math.sin(i / (90 + layer * 40) + layer)) * amp - Math.sin(i / 37 + layer * 2) * amp * 0.3);
        x.lineTo(w * 2, h); x.fill();
        if (layer === 1) { x.fillStyle = C.green[3]; for (let i = 20; i < w * 2; i += 140) { x.fillRect(i, base - amp * 1.4, 6, amp * 1.4); x.fillRect(i + 30, base - amp, 4, amp); } } // 古い村の跡（石の柵）
        hillCache.set(key, c); return c;
    }

    window.WasureArt = { C, EXT, mk, sprite, tile, back, icon, drawPlayer, drawPal, drawMark, drawFoe, drawBoss, drawShot, drawResident, hills, hash };
})();
