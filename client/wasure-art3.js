// =====================================================================
// 🪢 わすれ野 3段めの絵（2026-12-11）: 浮かぶ庭・沈んだ町・白い底のマス、新しい持ち物、わすれもの12、大わすれ7、住人3人
//   wasure-art.js の EXT に足す。色は同じ6色。白い底は「影のない白」と墨の線だけ
// =====================================================================
(function () {
    'use strict';
    const A = window.WasureArt, D = window.WasureData, { T, ITEMS } = D, C = A.C, EXT = A.EXT;
    const SILVER = '#b9bec2', RUBY = '#8e2f2a', WHITE = '#f6f2ea';

    // ---------------- マス ----------------
    EXT.tile = (v, x, p, fill, dots, n) => {
        switch (v) {
            case T.STEAM: x.fillStyle = 'rgba(241,234,219,0.28)'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(4 + ((n + i) * 5) % 9, 3 + i * 5, 3.2, 0, 7); x.fill(); } break;
            case T.SKYSTONE: fill('#b8b3a6'); dots('#a29d90', 5, 2); p('#cdc8bb', 0, 0, 16, 1); break;
            case T.BLUEORE: fill(C.blue[2]); dots(C.blue[3], 3, 2); p(C.ai, 3, 4, 4, 2); p(C.ai, 9, 9, 4, 2); p(C.blue[0], 3, 6, 4, 1); p(C.blue[0], 9, 11, 4, 1); p(C.ai, 6, 12, 2, 2); break;
            case T.PFLOWER: p(C.green[2], 7, 8, 1, 8); p(C.ink[1], 4, 3, 8, 6); p(C.paper[0], 5, 4, 6, 4); p(C.paper[2], 7, 4, 1, 4); p(C.shu, 7, 6, 1, 1); break;
            case T.FEATHERG: p(C.green[1], 3, 9, 1, 7); p(C.green[2], 11, 8, 1, 8); x.fillStyle = C.paper[0]; x.beginPath(); x.ellipse(8, 7, 2, 6, 0.3, 0, 7); x.fill(); p(C.paper[2], 8, 2, 1, 11); break;
            case T.SHINGLE: fill(C.ink[1]); for (let r = 0; r < 4; r++) for (let i = -1; i < 4; i++) { x.fillStyle = r % 2 ? C.blue[3] : '#3b4450'; x.beginPath(); x.arc(i * 5 + (r % 2) * 2.5 + 2.5, r * 4 + 4, 2.6, Math.PI, 0); x.fill(); } break;
            case T.MUD: fill('#5f5544'); dots('#4e4537', 6, 2); dots('#6e6350', 3, 1); break;
            case T.COBBLE: fill(C.blue[3]); for (const [a, b, w, h] of [[1, 1, 6, 6], [8, 1, 7, 5], [1, 8, 4, 7], [6, 7, 5, 8], [12, 7, 3, 8]]) { p(C.blue[2], a, b, w, h); p(C.blue[1], a, b, w, 1); } break;
            case T.TOWNWALL: fill(C.rust[2]); p(C.rust[3], 0, 5, 16, 1); p(C.rust[3], 0, 11, 16, 1); p(C.rust[3], 6, 0, 1, 5); p(C.rust[3], 2, 6, 1, 5); p(C.rust[3], 12, 6, 1, 5); p(C.rust[3], 8, 12, 1, 4); p(C.rust[1], 1, 1, 3, 1); break;
            case T.SHELF: p(C.straw[3], 0, 0, 16, 16); p(C.ink[1], 1, 1, 14, 6); p(C.ink[1], 1, 9, 14, 6); { const cs = [C.shu, C.ai, C.green[2], C.straw[1], C.rust[1], C.paper[1]]; for (let i = 0; i < 6; i++) { p(cs[(i + n) % 6], 2 + i * 2, 2 + (i % 2), 2, 5 - (i % 2)); p(cs[(i + n + 3) % 6], 2 + i * 2, 10 + ((i + 1) % 2), 2, 5 - ((i + 1) % 2)); } } break;
            case T.LAMP: p(C.ink[1], 7, 5, 2, 11); p(C.ink[1], 5, 0, 6, 1); p(C.ink[1], 5, 5, 6, 1); p(C.amber, 6, 1, 4, 4); p(C.paper[0], 7, 2, 2, 2); p(C.ink[1], 5, 15, 6, 1); break;
            case T.SILVERORE: fill(C.blue[2]); dots(C.blue[3], 3, 2); p(SILVER, 3, 3, 4, 3); p(SILVER, 9, 8, 5, 3); p(SILVER, 4, 11, 3, 2); p(C.ink[0], 4, 4, 2, 1); p(C.ink[0], 10, 9, 3, 1); p('#e3e6e8', 3, 3, 1, 1); break;
            case T.RUBY: fill(C.blue[2]); dots(C.blue[3], 3, 2); p(RUBY, 4, 5, 3, 3); p(RUBY, 10, 9, 2, 2); p('#c8553d', 4, 5, 1, 1); p('#c8553d', 10, 9, 1, 1); break;
            case T.WHITELINE: fill(C.paper[0]); p(C.ink[1], 0, 3, 16, 1); p(C.ink[1], 0, 8, 16, 1); p(C.ink[1], 0, 13, 16, 1); break;
            case T.WHITE: fill('#ece7dc'); dots('#e2dccf', 3, 2); break;
            case T.WHITESTONE: fill('#ece7dc'); p('#ffffff', 3, 3, 5, 5); p('#ffffff', 9, 8, 4, 5); p('#ffffff', 4, 10, 3, 3); break;
            case T.LINE: p(C.ink[1], 0, 0, 16, 1); p(C.ink[0], 0, 1, 16, 1); p(C.ink[1], 2, 2, 1, 2); p(C.ink[1], 13, 2, 1, 2); break;
            case T.WHITEWALL: fill(WHITE); p(C.ink[1], 0, 0, 16, 1); p(C.ink[1], 0, 0, 1, 16); p(C.paper[1], 4, 7, 8, 1); break;
            case T.SOIL: fill(C.straw[3]); for (let i = 0; i < 4; i++) p(C.rust[3], 0, 3 + i * 4, 16, 1); p(C.straw[2], 0, 0, 16, 1); break;
            case T.CROP: break; // 作物は wasure-life.js がかく（育ち方で変わる）
            case T.POT: p(C.ink[1], 2, 13, 2, 3); p(C.ink[1], 12, 13, 2, 3); p(C.ink[2], 2, 6, 12, 8); p(C.ink[1], 3, 7, 10, 6); p(C.ink[2], 1, 6, 14, 1); p(C.paper[1], 6, 2, 1, 3); p(C.paper[1], 9, 1, 1, 3); p(C.shu, 5, 14, 6, 2); break;
            case T.STEAMF: p(C.blue[3], 1, 3, 14, 13); p(C.ai, 1, 3, 14, 1); p(C.ink[2], 4, 8, 8, 6); p(C.amber, 5, 11, 6, 3); p(C.blue[2], 11, 0, 3, 4); p(C.paper[1], 12, 0, 1, 1); break;
            case T.OLDF: p(C.paper[1], 1, 3, 14, 13); p(WHITE, 1, 3, 14, 1); p(C.ink[1], 1, 3, 1, 13); p(C.ink[1], 14, 3, 1, 13); p(C.ink[2], 4, 8, 8, 6); p('#cfe0c4', 5, 11, 6, 3); break;
            case T.CHAIRF: p(C.straw[3], 3, 2, 2, 14); p(C.straw[3], 3, 9, 10, 2); p(C.straw[3], 11, 11, 2, 5); p(C.straw[2], 3, 9, 10, 1); break;
            case T.TABLEF: p(C.straw[2], 0, 0, 16, 3); p(C.straw[1], 0, 0, 16, 1); p(C.straw[3], 1, 3, 2, 13); p(C.straw[3], 13, 3, 2, 13); break;
            case T.SHELFF: p(C.straw[3], 1, 0, 14, 16); p(C.straw[2], 2, 1, 12, 6); p(C.straw[2], 2, 9, 12, 6); p(C.paper[1], 3, 3, 2, 4); p(C.shu, 6, 2, 2, 5); p(C.green[2], 4, 11, 4, 4); break;
            case T.LAMPF: p(C.ink[1], 7, 0, 1, 6); p(C.ink[1], 4, 6, 8, 2); p(C.amber, 5, 8, 6, 4); p(C.paper[0], 7, 9, 2, 2); p(C.ink[1], 5, 12, 6, 1); break;
            case T.CLOCKF: p(C.straw[3], 4, 0, 8, 16); x.fillStyle = C.paper[0]; x.beginPath(); x.arc(8, 5, 3, 0, 7); x.fill(); p(C.ink[1], 8, 3, 1, 3); p(C.ink[1], 8, 5, 2, 1); p(C.amber, 7, 11, 2, 3); break;
            case T.POTF: p(C.straw[3], 4, 10, 8, 6); p(C.rust[1], 5, 6, 6, 4); p(C.green[2], 7, 1, 1, 6); p(C.shu, 5, 1, 2, 2); p(C.paper[0], 9, 2, 2, 2); break;
            case T.RUGF: p(C.shu, 0, 13, 16, 3); p(C.paper[1], 0, 14, 16, 1); p(C.ai, 3, 13, 1, 3); p(C.ai, 12, 13, 1, 3); break;
            case T.FRAMEF: p(C.straw[3], 2, 3, 12, 10); p(C.blue[0], 3, 4, 10, 8); p(C.green[1], 3, 9, 10, 3); p(C.amber, 10, 5, 2, 2); break;
        }
    };

    // ---------------- 持ち物 ----------------
    EXT.icon = (id, x, p, h) => {
        const I = ITEMS[id] || {};
        if (I.place != null) { x.drawImage(A.tile(I.place, 0), 0, 0); return true; }
        const fish = (col) => { x.fillStyle = C.ink[1]; x.beginPath(); x.ellipse(7, 8, 6, 3.5, 0, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.ellipse(7, 8, 5, 2.5, 0, 0, 7); x.fill(); x.fillStyle = C.ink[1]; x.beginPath(); x.moveTo(11, 8); x.lineTo(15, 4); x.lineTo(15, 12); x.fill(); p(C.ink[2], 4, 7, 1, 1); };
        const dish = (food, col2) => { p(C.ink[1], 2, 9, 12, 5); p(C.paper[0], 3, 10, 10, 3); x.fillStyle = food; x.beginPath(); x.ellipse(8, 9, 4.5, 2.5, 0, 0, 7); x.fill(); if (col2) p(col2, 6, 7, 3, 2); };
        const seed = (col) => { p(C.ink[1], 4, 3, 8, 11); p(C.paper[1], 5, 4, 6, 9); p(col, 6, 8, 4, 3); p(C.ink[0], 5, 4, 6, 1); };
        switch (id) {
            case 'blueore': h.ball(C.blue[2]); p(C.ai, 5, 7, 4, 3); break;
            case 'blueiron': h.bar(C.ai, C.blue[1]); break;
            case 'silverore': h.ball(C.blue[2]); p(SILVER, 5, 7, 4, 3); break;
            case 'silver': h.bar(SILVER, '#e3e6e8'); break;
            case 'ruby': x.fillStyle = C.ink[1]; x.beginPath(); x.moveTo(8, 2); x.lineTo(14, 8); x.lineTo(8, 14); x.lineTo(2, 8); x.fill(); x.fillStyle = RUBY; x.beginPath(); x.moveTo(8, 4); x.lineTo(12, 8); x.lineTo(8, 12); x.lineTo(4, 8); x.fill(); p('#c8553d', 7, 6, 2, 1); break;
            case 'whitestone': h.ball('#ffffff'); break;
            case 'whiteplate': h.bar('#ffffff', WHITE); break;
            case 'whitepow': x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(2, 14); x.quadraticCurveTo(8, 3, 14, 14); x.fill(); p(C.paper[2], 2, 14, 12, 1); break;
            case 'feather': x.fillStyle = C.paper[0]; x.beginPath(); x.ellipse(8, 8, 2.5, 7, 0.6, 0, 7); x.fill(); x.strokeStyle = C.paper[2]; x.lineWidth = 1; x.beginPath(); x.moveTo(3, 14); x.lineTo(12, 2); x.stroke(); break;
            case 'pflower': x.drawImage(A.tile(T.PFLOWER, 0), 0, 0); break;
            case 'oldpaper': p(C.ink[1], 3, 2, 10, 13); p(C.paper[1], 4, 3, 8, 11); p(C.paper[2], 5, 5, 6, 1); p(C.paper[2], 5, 8, 5, 1); p(C.paper[2], 5, 11, 6, 1); break;
            case 'book': p(C.ink[1], 3, 2, 11, 13); p(C.ai, 4, 3, 9, 11); p(C.paper[0], 12, 3, 1, 11); p(C.amber, 6, 6, 4, 1); break;
            case 'ink': p(C.ink[2], 4, 3, 8, 11); p(C.ink[0], 5, 4, 2, 9); p(C.paper[2], 4, 3, 8, 1); break;
            case 'fish': fish(C.blue[1]); break;
            case 'bait': h.ball(C.rust[1]); p(C.rust[3], 6, 8, 4, 1); break;
            case 'wheat': p(C.straw[2], 7, 5, 1, 10); for (let i = 0; i < 4; i++) { p(C.straw[1], 5, 2 + i * 2, 2, 2); p(C.straw[1], 8, 3 + i * 2, 2, 2); } break;
            case 'turnip': x.fillStyle = C.paper[0]; x.beginPath(); x.arc(8, 10, 5, 0, 7); x.fill(); p('#c9a3a0', 4, 9, 8, 2); p(C.green[2], 6, 1, 2, 5); p(C.green[1], 8, 2, 2, 4); break;
            case 'bean': for (let i = 0; i < 3; i++) { x.fillStyle = C.green[2]; x.beginPath(); x.arc(5 + i * 3, 8 + (i % 2) * 2, 2.5, 0, 7); x.fill(); } break;
            case 'redpot': x.fillStyle = C.ink[1]; x.beginPath(); x.ellipse(8, 9, 6, 4, 0.5, 0, 7); x.fill(); x.fillStyle = C.rust[1]; x.beginPath(); x.ellipse(8, 9, 5, 3, 0.5, 0, 7); x.fill(); break;
            case 'wgreen': x.fillStyle = C.green[2]; x.beginPath(); x.ellipse(8, 8, 4, 6, 0, 0, 7); x.fill(); p(C.green[0], 8, 3, 1, 10); p(C.paper[0], 6, 4, 2, 1); break;
            case 'gentian': p(C.green[2], 7, 6, 1, 9); x.fillStyle = C.ai; x.beginPath(); x.moveTo(4, 2); x.lineTo(12, 2); x.lineTo(8, 8); x.fill(); p('#cfe0c4', 7, 3, 2, 1); break;
            case 'nagori': p(C.green[3], 7, 4, 1, 11); p(C.paper[0], 5, 3, 2, 2); p(C.paper[0], 9, 5, 2, 2); p(C.amber, 7, 2, 1, 1); break;
            case 'seed_wheat': seed(C.straw[1]); break; case 'seed_turnip': seed(C.paper[0]); break; case 'seed_bean': seed(C.green[2]); break; case 'seed_redpot': seed(C.rust[1]); break;
            case 'seed_wgreen': seed(C.green[1]); break; case 'seed_cotton': seed(WHITE); break; case 'seed_gentian': seed(C.ai); break; case 'seed_nagori': seed(C.amber); break;
            case 'fishrod': x.strokeStyle = C.straw[3]; x.lineWidth = 1.5; x.beginPath(); x.moveTo(2, 14); x.lineTo(13, 2); x.stroke(); x.strokeStyle = C.paper[2]; x.lineWidth = 0.7; x.beginPath(); x.moveTo(13, 2); x.lineTo(13, 12); x.stroke(); p(C.shu, 12, 11, 2, 2); break;
            case 'hoe': x.save(); x.translate(8, 8); x.rotate(-Math.PI / 4); p(C.straw[3], -1, -6, 2, 14); p(C.ink[1], -1, -8, 6, 3); p(C.blue[1], 0, -7, 4, 1); x.restore(); break;
            case 'arrowW': x.save(); x.translate(8, 8); x.rotate(-Math.PI / 4); p(C.paper[1], -1, -6, 1, 13); p('#ffffff', -2, -8, 3, 3); p(C.paper[0], -2, 5, 3, 2); x.restore(); break;
            case 'ambermask': p(C.ink[1], 3, 4, 10, 8); p(C.amber, 4, 5, 8, 6); p(C.ink[1], 5, 7, 2, 1); p(C.ink[1], 9, 7, 2, 1); break;
            case 'bluemask': p(C.ink[1], 3, 4, 10, 8); p(C.ai, 4, 5, 8, 6); p(C.paper[0], 5, 7, 2, 1); p(C.paper[0], 9, 7, 2, 1); p(C.paper[0], 12, 2, 2, 3); break;
            case 'grillfish': fish(C.rust[1]); p(C.ink[2], 4, 9, 6, 1); break;
            case 'turnipsoup': dish(C.paper[0], C.green[2]); break; case 'pickles': dish('#e4d9c3', C.green[1]); break; case 'beanrice': dish(WHITE, C.green[2]); break;
            case 'mochi': dish(C.green[1]); p(C.green[0], 6, 7, 2, 1); break; case 'redstew': dish(C.rust[1], C.straw[1]); break; case 'fishwrap': dish(C.green[2], C.blue[1]); break;
            case 'sweetpot': dish(C.amber, C.rust[1]); break; case 'wpot': p(C.ink[2], 2, 7, 12, 7); p(C.green[2], 3, 8, 10, 3); p(C.paper[1], 6, 3, 1, 3); break;
            case 'bread': x.fillStyle = C.straw[3]; x.beginPath(); x.ellipse(8, 10, 6, 4, 0, 0, 7); x.fill(); p(C.straw[1], 5, 8, 6, 1); break;
            case 'gentea': p(C.ink[1], 4, 6, 8, 8); p(C.paper[0], 5, 7, 6, 6); p('#cfe0c4', 5, 8, 6, 4); p(C.paper[1], 7, 2, 1, 3); break;
            case 'lunch': p(C.ink[1], 1, 6, 14, 9); p(C.paper[0], 2, 7, 12, 7); p(WHITE, 3, 8, 4, 3); p(C.blue[1], 8, 8, 5, 2); p(C.green[2], 8, 11, 2, 2); p(C.rust[1], 11, 11, 2, 2); break;
            case 'whiteenv': p(C.ink[1], 1, 4, 14, 9); p(WHITE, 2, 5, 12, 7); x.strokeStyle = C.paper[2]; x.lineWidth = 1; x.beginPath(); x.moveTo(2, 5); x.lineTo(8, 9); x.lineTo(14, 5); x.stroke(); break;
            case 'songbook': p(C.ink[1], 2, 2, 12, 13); p(C.shu, 3, 3, 10, 11); p(C.paper[0], 5, 6, 1, 4); p(C.paper[0], 5, 6, 3, 1); p(C.paper[0], 8, 6, 1, 4); break;
            case 'dryvane': p(C.straw[3], 7, 2, 2, 12); p(C.paper[1], 2, 3, 5, 3); p(C.paper[1], 9, 9, 5, 3); break;
            case 'oldscarf': p(C.shu, 2, 5, 12, 3); p(C.shu, 9, 8, 3, 6); p(C.paper[1], 2, 6, 12, 1); break;
            case 'overdue': p(C.ink[1], 3, 2, 11, 13); p(C.green[2], 4, 3, 9, 11); p(C.paper[0], 9, 5, 5, 3); break;
            case 'fork': x.strokeStyle = SILVER; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 15); x.lineTo(8, 8); x.moveTo(5, 2); x.lineTo(5, 8); x.lineTo(11, 8); x.lineTo(11, 2); x.stroke(); break;
            case 'bar': p(C.ink[1], 1, 6, 14, 5); p(C.straw[3], 2, 7, 12, 3); p(C.ink[2], 4, 5, 2, 7); p(C.ink[2], 10, 5, 2, 7); break;
            case 'citykey': p(C.ink[1], 2, 6, 5, 5); p(SILVER, 3, 7, 3, 3); p(SILVER, 7, 8, 7, 1); p(SILVER, 11, 9, 1, 2); p(SILVER, 13, 9, 1, 2); break;
            case 'oldsong': for (let i = 0; i < 3; i++) { p(C.ink[1], 3 + i * 4, 10 - i, 3, 2); p(C.ink[1], 5 + i * 4, 3 - i, 1, 8); } break;
            case 'whiteway': p(C.ink[1], 1, 3, 14, 1); p(C.ink[1], 1, 8, 14, 1); p(C.ink[1], 1, 13, 14, 1); p('#ffffff', 6, 2, 4, 13); break;
            case 'windshoes': p(C.ink[1], 2, 8, 9, 6); p(C.straw[2], 3, 9, 7, 4); p(C.paper[0], 11, 6, 4, 1); p(C.paper[0], 12, 9, 3, 1); break;
            case 'snowball': x.fillStyle = C.ink[1]; x.beginPath(); x.arc(8, 9, 6, 0, 7); x.fill(); x.fillStyle = WHITE; x.beginPath(); x.arc(8, 9, 5, 0, 7); x.fill(); p(C.paper[2], 9, 10, 2, 2); break;
            case 'pagebind': x.strokeStyle = C.shu; x.lineWidth = 1.5; x.beginPath(); x.moveTo(3, 3); for (let i = 0; i < 5; i++) x.lineTo(i % 2 ? 4 : 12, 4 + i * 2.5); x.stroke(); break;
            case 'redumb': p(C.straw[3], 8, 7, 1, 8); x.fillStyle = C.shu; x.beginPath(); x.arc(8, 8, 6, Math.PI, 0); x.fill(); p(C.ink[1], 7, 14, 2, 1); break;
            case 'kidcloth': p(C.ink[1], 3, 3, 10, 11); p(C.paper[1], 4, 4, 8, 9); p(C.paper[1], 1, 4, 3, 4); p(C.paper[1], 12, 4, 3, 4); p(C.green[1], 7, 8, 2, 2); break;
            case 'oneway': p(C.ink[1], 1, 4, 14, 8); p(C.paper[0], 2, 5, 12, 6); p(C.ai, 2, 7, 12, 1); p(C.ink[1], 4, 9, 6, 1); break;
            case 'letterU': p(C.ink[1], 1, 4, 14, 9); p(C.paper[1], 2, 5, 12, 7); p(C.shu, 7, 7, 2, 2); break;
            case 'slate': p(C.straw[3], 1, 2, 14, 12); p(C.ink[2], 2, 3, 12, 10); p(C.paper[1], 4, 5, 3, 1); p(C.paper[1], 9, 7, 3, 1); p(C.paper[1], 5, 9, 1, 2); break;
            default: return false;
        }
        return true;
    };

    // ---------------- わすれもの（足もとが 0,0・右向き。r と L は ドット単位） ----------------
    EXT.foe = (c, s, f, t, r, L) => {
        switch (f.type) {
            case 'paperbird': { const fl = Math.sin(t * (f.swoop ? 22 : 10)) * 4; c.fillStyle = C.paper[0]; c.beginPath(); c.moveTo(-8 * s, -6 * s); c.lineTo(8 * s, -8 * s); c.lineTo(0, -3 * s); c.fill(); c.fillStyle = C.paper[1]; c.beginPath(); c.moveTo(-2 * s, -7 * s); c.lineTo(3 * s, -7 * s); c.lineTo(0, (-14 - fl) * s); c.fill(); L(C.paper[3], 0.6, [-8, -6, 8, -8, 0, -3, -8, -6]); break; }
            case 'pinwheel': { L(C.straw[3], 1.4, [0, 0, 0, -22]); c.save(); c.translate(0, -24 * s); c.rotate(f.spin || 0); const cs = [C.shu, C.ai, C.amber, C.green[2]]; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = cs[i]; c.beginPath(); c.moveTo(0, 0); c.lineTo(8 * s, -2 * s); c.lineTo(6 * s, 4 * s); c.fill(); } c.restore(); break; }
            case 'birdcage': { const o = f.open > 0 ? 1 : 0; c.strokeStyle = C.ink[1]; c.lineWidth = s; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 3 * s, -2 * s); c.quadraticCurveTo(i * 2 * s, -24 * s, 0, -24 * s); c.stroke(); } r(C.straw[3], -9, -2, 18, 2); r(C.ink[1], -1, -27, 2, 3); if (o) r(C.paper[1], 6, -12, 6, 8); else r(C.ink[1], 3, -12, 1, 9); break; }
            case 'lampman': { const lit = f.lit ? 1 : 0; r(C.ink[1], -1, -30, 2, 26); r(C.ink[1], -4, -4, 8, 4); r(C.ink[1], -5, -36, 10, 2); r(lit ? C.amber : C.straw[2], -4, -34, 8, 5); if (lit) { c.fillStyle = 'rgba(224,163,58,0.25)'; c.beginPath(); c.arc(0, -31 * s, 9 * s, 0, 7); c.fill(); } { const a = f.swing > 0 ? -1 : 0.3; c.save(); c.translate(0, -24 * s); c.rotate(a); r(C.ink[1], 0, -1, 10, 2); c.restore(); } break; }
            case 'chalk': { c.save(); c.rotate(f.draw > 0 ? Math.sin(t * 30) * 0.3 : 0.1); r(C.ink[1], -3, -21, 6, 20); r('#ffffff', -2, -20, 4, 18); r(C.paper[2], -2, -3, 4, 2); c.restore(); break; }
            case 'chair': { const k = f.leap ? -2 : 0; r(C.straw[3], -6, -22 + k, 2, 22); r(C.straw[3], -6, -10 + k, 13, 2); r(C.straw[3], 5, -10 + k, 2, 10); r(C.straw[2], -6, -10 + k, 13, 1); r(C.straw[2], -6, -21 + k, 2, 8); r(C.paper[0], -5, -18 + k, 1, 3); break; }
            case 'sign': { r(C.ink[1], -1, -16, 2, 16); r(C.ink[1], -10, -34, 20, 18); r(C.paper[0], -9, -33, 18, 16); const stop = f.stop; c.fillStyle = f.flip > 0 ? C.paper[2] : stop ? C.shu : C.green[2]; c.beginPath(); c.arc(0, -25 * s, 6 * s, 0, 7); c.fill(); if (stop) r(C.paper[0], -4, -26, 8, 2); else { c.strokeStyle = C.paper[0]; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(-3 * s, -25 * s); c.lineTo(3 * s, -25 * s); c.moveTo(1 * s, -28 * s); c.lineTo(4 * s, -25 * s); c.lineTo(1 * s, -22 * s); c.stroke(); } break; }
            case 'shapeless': { c.fillStyle = WHITE; c.strokeStyle = C.ink[1]; c.lineWidth = s; c.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, rr = (8 + Math.sin(t * 4 + i * 1.7) * 2) * s; c.lineTo(Math.cos(a) * rr, -9 * s + Math.sin(a) * rr * 0.8); } c.fill(); c.stroke(); r(C.ink[2], 2, -11, 2, 2); break; }
            case 'linedog': { const g = Math.sin(t * 14) * (Math.abs(f.vx) > 0.5 ? 2 : 0); L(C.ink[1], 1.2, [-9, -9, 6, -9, 9, -13, 11, -11, 8, -8, 6, -9]); L(C.ink[1], 1.2, [-7, -9, -7 + g, 0]); L(C.ink[1], 1.2, [4, -9, 4 - g, 0]); L(C.ink[1], 1.2, [-9, -9, -13, -13]); r(C.ink[2], 9, -12, 1, 1); break; }
            case 'blank': { const k = Math.sin(t * 2) * 1; r(C.ink[1], -11, -22 + k, 22, 22); r(WHITE, -10, -21 + k, 20, 20); r(C.ink[2], -1, -12 + k, 2, 2); break; }
            case 'nameshell': { c.fillStyle = C.paper[1]; c.beginPath(); c.arc(0, -14 * s, 12 * s, Math.PI * 0.9, Math.PI * 2.1); c.fill(); c.strokeStyle = C.ink[1]; c.lineWidth = s; c.beginPath(); for (let i = 0; i < 30; i++) { const a = i * 0.45, rr = 11 - i * 0.33; c.lineTo(Math.cos(a) * rr * s, -14 * s + Math.sin(a) * rr * s); } c.stroke(); r(C.paper[2], -12, -4, 24, 4); break; }
            case 'mote': { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, -6 * s, 5 * s, 0, 7); c.fill(); c.strokeStyle = C.ink[1]; c.lineWidth = s; c.stroke(); break; }
        }
    };

    // ---------------- 大わすれ（S = 1マス・r と L はマス単位） ----------------
    EXT.boss = (c, s, f, t, S, r, L) => {
        switch (f.bk) {
            case 'letter': {
                const n = 26, form = f.form || 'swirl';
                for (let i = 0; i < n; i++) {
                    let x, y; const k = i / n, a = k * Math.PI * 2 + t * 1.2;
                    if (form === 'bird') { const side = i % 2 ? 1 : -1; x = side * (0.3 + (i >> 1) / n * 3.6); y = -1.6 - Math.abs(x) * 0.5 * Math.sin(t * 6); }
                    else if (form === 'wave') { x = -3 + k * 6; y = -0.6 - Math.sin(k * 9 + t * 4) * 0.6; }
                    else if (form === 'hand') { x = (i % 5 - 2) * 0.6; y = -3 - Math.floor(i / 5) * 0.5; }
                    else { x = Math.cos(a) * (1.3 + (i % 3) * 0.4); y = -1.6 + Math.sin(a) * (1 + (i % 3) * 0.3); }
                    c.save(); c.translate(x * S, y * S); c.rotate(a + i); c.fillStyle = i % 4 ? C.paper[0] : C.paper[1]; c.fillRect(-0.25 * S, -0.18 * S, 0.5 * S, 0.36 * S); c.restore();
                }
                const pulse = 0.5 + Math.sin(t * 4) * 0.2; c.fillStyle = `rgba(224,163,58,${pulse})`; c.fillRect(-0.4 * S, -1.85 * S, 0.8 * S, 0.55 * S); r(C.paper[0], -0.33, -1.8, 0.66, 0.45); L(C.ink[1], 1, [-0.25, -1.68, 0.2, -1.68]); L(C.ink[1], 1, [-0.25, -1.55, 0.1, -1.55]);
                break;
            }
            case 'organ': {
                const lo = f.mv === 'low' && f.tel > 0, hi = f.mv === 'high' && f.tel > 0, all = f.mv === 'chord' && f.tel > 0;
                r(C.straw[3], -3, -3, 6, 3); r(C.straw[2], -3, -3, 6, 0.2); r(C.paper[0], -2.6, -2.5, 5.2, 0.5); for (let i = 0; i < 13; i++) r(C.ink[1], -2.6 + i * 0.4, -2.5, 0.05, 0.5);
                for (let i = 0; i < 9; i++) { const h = 1.6 + (i < 4.5 ? 4.5 - Math.abs(i - 4) : 4.5 - Math.abs(i - 4)) * 0.4, x = -2.7 + i * 0.6, on = all || (lo && i < 4) || (hi && i > 4); r(C.ink[1], x - 0.04, -3 - h - 0.04, 0.5, h + 0.04); r(on ? C.amber : SILVER, x, -3 - h, 0.42, h); r(C.ink[2], x + 0.12, -3 - h + 0.3, 0.18, 0.1); }
                break;
            }
            case 'gate': {
                r(C.ink[2], -2.6, -9, 5.2, 9); r(C.rust[3], -2.4, -8.8, 2.3, 8.8); r(C.rust[3], 0.1, -8.8, 2.3, 8.8); for (let i = 1; i < 5; i++) r(C.ink[2], -2.4, -i * 1.8, 4.8, 0.15);
                const eye = f.mv === 'peek' && f.tel > 0; c.fillStyle = eye ? C.amber : C.ink[3]; c.beginPath(); c.arc(0, -4.6 * S, 0.35 * S, 0, 7); c.fill(); r(eye ? C.amber : C.ink[3], -0.12, -4.4, 0.24, 0.6);
                if (f.opening > 0) { c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(-0.15 * S, -8.8 * S, 0.3 * S, 8.8 * S); }
                if (f.mv === 'bolt' && f.tel > 0) r(C.amber, -2.6, -0.15, 5.2, 0.15);
                break;
            }
            case 'nameless': {
                const k = f.phase === 3 ? 0.45 : 1;
                if (f.phase === 3) { c.fillStyle = WHITE; c.strokeStyle = C.ink[1]; c.lineWidth = 1.5 * s; c.beginPath(); c.ellipse(0, -0.7 * S, 0.8 * S, 0.7 * S, 0, 0, 7); c.fill(); c.stroke(); for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * 0.3 * S, -1.5 * S, 0.12 * S, 0.35 * S, sx * 0.35, 0, 7); c.fill(); c.stroke(); } r(C.ink[2], -0.3, -0.85, 0.12, 0.12); r(C.ink[2], 0.18, -0.85, 0.12, 0.12); L(C.ink[1], 1.2, [-0.8, -0.4, -1.4, -0.9, -1.7, -0.6]); break; }
                c.fillStyle = 'rgba(246,242,234,0.92)'; c.strokeStyle = C.ink[1]; c.lineWidth = 1.5 * s; c.beginPath();
                for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2, rr = (2 + Math.sin(t * 2 + i * 1.3) * 0.35) * k; c.lineTo(Math.cos(a) * rr * S, -2 * S * k + Math.sin(a) * rr * S * 0.9); }
                c.fill(); c.stroke();
                if (f.phase === 2) { c.fillStyle = C.paper[1]; c.fillRect(-1.2 * S, -5.3 * S, 2.4 * S, 1.4 * S); c.strokeStyle = C.ink[1]; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-1 * S, (-5 + i * 0.3) * S); c.lineTo(1 * S, (-5 + i * 0.3) * S); c.stroke(); } }
                r(C.ink[2], -0.5, -2.3, 0.18, 0.18); r(C.ink[2], 0.35, -2.3, 0.18, 0.18);
                break;
            }
            case 'windmill': {
                r(C.straw[3], -1.2, -5, 2.4, 5); r(C.straw[2], -1, -4.8, 2, 4.6); c.fillStyle = C.rust[3]; c.beginPath(); c.moveTo(-1.5 * S, -5 * S); c.lineTo(0, -6.2 * S); c.lineTo(1.5 * S, -5 * S); c.fill(); r(C.ink[2], -0.3, -1.4, 0.6, 1.4);
                c.save(); c.translate(0, -4.6 * S); c.rotate(f.spin || 0); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); r(C.straw[3], -0.08, 0, 0.16, 2.8); r(C.paper[1], 0.08, 0.6, 0.6, 2.1); } c.restore();
                break;
            }
            case 'snowman': {
                const ball = (y, rr) => { c.fillStyle = C.ink[1]; c.beginPath(); c.arc(0, y * S, rr * S + s, 0, 7); c.fill(); c.fillStyle = WHITE; c.beginPath(); c.arc(0, y * S, rr * S, 0, 7); c.fill(); };
                ball(-1, 1); ball(-2.5, 0.75); ball(-3.6, 0.5); r(C.shu, -0.6, -3.2, 1.2, 0.2); r(C.shu, 0.3, -3.2, 0.25, 0.8); r(C.ink[2], -0.2, -3.75, 0.12, 0.12); r(C.ink[2], 0.15, -3.75, 0.12, 0.12); r(C.amber, 0.25, -3.62, 0.4, 0.1);
                break;
            }
            case 'bookshelf': {
                r(C.straw[3], -2.5, -6, 5, 6); for (let k = 0; k < 4; k++) { r(C.ink[1], -2.3, -5.8 + k * 1.45, 4.6, 1.2); for (let i = 0; i < 9; i++) if ((i + k * 3 + (f.gone || 0)) % 5) r([C.shu, C.ai, C.green[2], C.straw[1], C.rust[1]][(i + k) % 5], -2.2 + i * 0.5, -5.7 + k * 1.45 + (i % 2) * 0.1, 0.4, 1.05 - (i % 2) * 0.1); }
                const eye = f.tel > 0 ? C.amber : C.paper[0]; r(eye, -1, -5.5, 0.3, 0.2); r(eye, 0.7, -5.5, 0.3, 0.2);
                break;
            }
        }
    };

    // ---------------- 飛んでくる物 ----------------
    EXT.shot = (c, s, o, t, a, r) => {
        switch (o.kind) {
            case 'feather': c.rotate(Math.sin(t * 6 + o.x) * 0.8); c.fillStyle = C.paper[0]; c.beginPath(); c.ellipse(0, 0, 1.5 * s, 4 * s, 0, 0, 7); c.fill(); r(C.paper[2], 0, -4, 0.5, 8); return true;
            case 'gust': c.strokeStyle = 'rgba(241,234,219,0.8)'; c.lineWidth = 1.5 * s; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, (i - 1) * 4 * s, 5 * s, -0.8, 0.8); c.stroke(); } return true;
            case 'chalk': c.fillStyle = '#ffffff'; c.fillRect(-0.5 * s, -8 * s, 1.5 * s, 16 * s); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-2 * s, -8 * s, 4 * s, 16 * s); return true;
            case 'glyph': case 'paper': c.rotate(t * 5); c.fillStyle = C.paper[0]; c.fillRect(-3 * s, -3 * s, 6 * s, 6 * s); c.fillStyle = o.back ? C.amber : C.ink[1]; c.fillRect(-2 * s, -1 * s, 4 * s, 1 * s); c.fillRect(-0.5 * s, -2 * s, 1 * s, 4 * s); return true;
            case 'note': c.fillStyle = C.ink[1]; c.beginPath(); c.ellipse(0, 2 * s, 2.5 * s, 1.8 * s, -0.4, 0, 7); c.fill(); c.fillRect(1.6 * s, -6 * s, s, 8 * s); return true;
            case 'ring': c.strokeStyle = o.col || C.paper[0]; c.lineWidth = 2 * s; c.beginPath(); c.arc(0, 0, (o.rr || 4) * s, 0, 7); c.stroke(); c.strokeStyle = C.ink[1]; c.lineWidth = 0.6 * s; c.stroke(); return true;
            case 'wall': c.fillStyle = 'rgba(224,163,58,0.85)'; c.fillRect(-1.5 * s, -36 * s, 3 * s, 72 * s); c.fillStyle = C.rust[3]; c.fillRect(-4 * s, -36 * s, 3 * s, 72 * s); return true;
            case 'beam': c.rotate(a); c.fillStyle = 'rgba(224,163,58,0.85)'; c.fillRect(-10 * s, -1.5 * s, 20 * s, 3 * s); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(-10 * s, -0.5 * s, 20 * s, 1 * s); return true;
            case 'floorwave': c.strokeStyle = C.paper[0]; c.lineWidth = 2 * s; c.beginPath(); c.arc(0, 6 * s, 8 * s, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.strokeStyle = C.amber; c.lineWidth = s; c.stroke(); return true;
            case 'snow': c.fillStyle = WHITE; c.beginPath(); c.arc(0, 0, 3 * s, 0, 7); c.fill(); c.strokeStyle = C.paper[2]; c.lineWidth = s * 0.6; c.stroke(); return true;
            case 'page': c.rotate(t * 7); r(C.ink[1], -4, -3, 8, 6); r([C.shu, C.ai, C.green[2]][Math.floor(o.x * 3) % 3 + 0 || 0] || C.ai, -3, -2, 6, 4); return true;
            case 'hand': c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(-3 * s, -6 * s, 6 * s, 9 * s); for (let i = 0; i < 4; i++) c.fillRect((-3 + i * 1.6) * s, -10 * s, 1.2 * s, 4 * s); c.strokeStyle = C.ink[1]; c.lineWidth = 0.6 * s; c.strokeRect(-3 * s, -6 * s, 6 * s, 9 * s); return true;
        }
        return false;
    };

    // ---------------- 住人（庭師・釣り人・先生） ----------------
    EXT.res = (c, s, k, bob, r) => {
        if (k === 'gardener') { r(C.straw[1], -6, -27 + bob, 12, 2); r(C.straw[1], -3, -29 + bob, 6, 2); r(C.green[1], 4, -12 + bob, 2, 5); }
        if (k === 'fisher') { r(C.blue[2], -4, -28 + bob, 8, 2); r(C.blue[2], 2, -27 + bob, 4, 1); r(C.straw[3], 5, -26 + bob, 1, 18); }
        if (k === 'teacher') { r(C.ink[1], -3, -24 + bob, 2, 1); r(C.ink[1], 1, -24 + bob, 2, 1); r(C.ink[1], -1, -24 + bob, 2, 0.5); r(C.ink[2], -5, -14 + bob, 3, 4); }
    };
})();
