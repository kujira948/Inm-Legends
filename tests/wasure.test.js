// 🪢 わすれ野のテスト（ブラウザなし）: 土地・霧・忘れる夜・保存・相棒の覚える仕組み
const G = require('../client/wasure-gen.js');
const P = require('../client/wasure-pal.js');
const D = require('../client/wasure-data.js');
const { ok } = require('./lib');
const { T } = D;

module.exports = function wasureTest() {
    console.log('\n■ わすれ野');
    // 🗺 番号100こ: 銅と石炭がある・始めの所からほら穴の部屋まで歩いて行ける・部屋に霧が入らない・同じ番号なら同じ土地
    {
        let copper = 0, coal = 0, walk = 0, safe = 0, same = true, bad = [];
        for (let s = 1; s <= 100; s++) {
            const w = G.gen(s * 7919);
            let cu = 0, co = 0; for (const v of w.t) { if (v === T.COPPER) cu++; if (v === T.COAL) co++; }
            if (cu > 30) copper++; if (co > 30) coal++;
            const r = w.room, goal = { x: r.x0 + 2, y: r.y1 };
            if (G.reach(w, w.spawn, goal)) walk++; else bad.push(s);
            const m = G.fogMask(w); let wet = 0; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) wet += m[G.idx(x, y)];
            if (!wet) safe++;
            if (s <= 5 && G.gen(s * 7919).t.some((v, i) => v !== w.t[i])) same = false;
        }
        ok(copper === 100 && coal === 100 && walk === 100 && safe === 100 && same, '🪢 わすれ野の土地: 番号100こ全部に銅と石炭・ほら穴の部屋まで歩ける・部屋に霧が入らない・同じ番号は同じ土地 ' + JSON.stringify({ copper, coal, walk, safe, same, bad: bad.slice(0, 5) }));
    }
    // 🌫 霧: 閉じた部屋には入らない・空いた穴にはちょうど6マスまで
    {
        const w = G.gen(42), x = 30, s = w.surf[x];
        for (let y = s; y < s + 12; y++) G.setTile(w, x, y, T.AIR, false);
        const m = G.fogMask(w), depth = []; for (let y = s; y < s + 12; y++) depth.push(m[G.idx(x, y)]);
        /* 縦の穴は上に何もないので、全部「外」。横へ掘った横穴で6マスを見る */
        const y0 = s + 10; for (let k = 1; k <= 10; k++) G.setTile(w, x + k, y0, T.AIR, false), G.setTile(w, x + k, y0 - 1, T.AIR, false);
        const m2 = G.fogMask(w), side = []; for (let k = 1; k <= 10; k++) side.push(m2[G.idx(x + k, y0)]);
        const six = side.slice(0, 6).every(v => v === 1) && side.slice(6).every(v => v === 0);
        G.setTile(w, x, s, T.LID, true); const m3 = G.fogMask(w); let wet = 0; for (let y = s + 1; y < s + 12; y++) wet += m3[G.idx(x, y)]; for (let k = 1; k <= 10; k++) wet += m3[G.idx(x + k, y0)];
        ok(depth.every(v => v === 1) && six && wet === 0, '🌫 霧: 空いた穴には6マスまで入る・ふたで閉じると入らない ' + JSON.stringify({ side, wet }));
    }
    // 🌙 忘れる夜: 古い跡から20%もどる・置いた物から6マスの中は1つも変わらない・置いた物は消えない
    {
        const w = G.gen(7), y = w.surf[40] + 3, before = [];
        G.setTile(w, 60, y - 1, T.TORCH, true);
        for (let x = 20; x < 80; x++) G.setTile(w, x, y, T.AIR, false);
        const keep = []; for (let x = 54; x <= 66; x++) keep.push(w.t[G.idx(x, y)]);
        const n0 = w.dug.length, back = G.forget(w, null);
        const keep2 = []; for (let x = 54; x <= 66; x++) keep2.push(w.t[G.idx(x, y)]);
        const torch = w.t[G.idx(60, y - 1)] === T.TORCH;
        let all = 0; for (let k = 0; k < 10; k++) all += G.forget(w, null).length;
        const keep3 = []; for (let x = 54; x <= 66; x++) keep3.push(w.t[G.idx(x, y)]);
        ok(back.length === Math.ceil(n0 * 0.2) && keep.join() === keep2.join() && keep.join() === keep3.join() && torch && all > 0, '🌙 忘れる夜: 古い跡から20%もどる・置いた物から6マスの中は変わらない ' + JSON.stringify({ n0, back: back.length }));
    }
    // 💾 保存して開くと1マスもちがわない・小さい
    {
        const w = G.gen(99), R = G.rng(5);
        for (let k = 0; k < 2500; k++) { const x = Math.floor(R() * G.W), y = 60 + Math.floor(R() * 50); G.setTile(w, x, y, R() < 0.8 ? T.AIR : T.PLANK, R() >= 0.8); }
        const e = G.encode(w), s = JSON.stringify(e), w2 = G.decode(JSON.parse(s));
        const same = w.t.every((v, i) => v === w2.t[i]) && w.placed.size === w2.placed.size && [...w.placed].every(i => w2.placed.has(i));
        ok(same && s.length < 30000, '💾 わすれ野の保存: 開くと1マスもちがわない・30KBより小さい ' + s.length);
    }
    // 🪢 2段めの土地（番号30こ）: 鉄・琥珀・水晶がある・太い根の帯は1マスも欠けない・台と宝箱がある・閉じた部屋から外へ出られない・停留所のまわりはなだらか
    {
        const bad = [];
        for (let s = 1; s <= 30; s++) {
            const w = G.gen(s * 7919), c = {}; for (const v of w.t) c[v] = (c[v] || 0) + 1;
            let thick = 0; for (let x = 0; x < G.W; x++) for (const y of [110, 111]) if (w.t[G.idx(x, y)] === T.THICK) thick++;
            const altars = Object.values(w.sites).every(S => w.t[S.altar] === T.ALTAR), chests = Object.keys(w.loot).length >= 8 && Object.keys(w.loot).every(i => w.t[i] === T.CHEST);
            let shut = true;
            for (const k of ['wheel', 'table', 'ship', 'train']) {
                const a = w.sites[k].a, st = [G.idx(a.x0 + 1, a.y1)], seen = new Set(st);
                while (st.length) { const i = st.pop(), x = i % G.W, y = (i / G.W) | 0; if (x < a.x0 || x > a.x1 || y < a.y0 || y > a.y1) { shut = false; break; } for (const j of [i - 1, i + 1, i - G.W, i + G.W]) { const v = w.t[j]; if (seen.has(j) || G.solid(v) || v === T.DOOR) continue; seen.add(j); st.push(j); } }
            }
            const u = w.sites.umbrella.a; let step = 0; for (let x = u.x0 - 18; x < u.x1 + 18; x++) step = Math.max(step, Math.abs(w.surf[x + 1] - w.surf[x]));
            if (!(c[T.IRON] > 200 && c[T.AMBER] > 60 && c[T.QUARTZ] > 80 && c[T.WATER] > 1500 && thick === G.W * 2 && altars && chests && shut && step <= 2)) bad.push({ s, iron: c[T.IRON], amber: c[T.AMBER], thick, altars, chests, shut, step });
        }
        ok(!bad.length, '🪢 2段めの土地: 鉄・琥珀・水晶・湖がある・太い根の帯は欠けない・台と宝箱・閉じた部屋から出られない・停留所のまわりはなだらか ' + JSON.stringify(bad.slice(0, 3)));
    }
    // 🪢 3段めの土地（番号20こ）: 高さ240・台が7つ・瓦の屋根と白い線は1マスも欠けない・銀と紅玉と蒼鉄と白石がある
    //   湯気から手紙の台へ歩ける・街路から町の3つの台へ歩ける・掘れば風車と雪だるまへ行ける・名前のないものは町の鍵と白い道がないと行けない
    {
        const bad = [];
        for (let s = 1; s <= 20; s++) {
            const w = G.gen(s * 7919), L = G.LAYER, c = {}; for (const v of w.t) c[v] = (c[v] || 0) + 1;
            const altars = ['letter', 'windmill', 'snowman', 'bookshelf', 'organ', 'gate', 'nameless'].every(k => w.sites[k] && w.t[w.sites[k].altar] === T.ALTAR);
            const at = k => { const i = w.sites[k].altar; return { x: i % G.W - 1, y: Math.floor(i / G.W) }; };
            let roof = 0, line = 0; for (let x = 0; x < G.W; x++) { if (w.t[G.idx(x, L.ROOF)] === T.SHINGLE && w.t[G.idx(x, L.ROOF + 1)] === T.SHINGLE) roof++; if (w.t[G.idx(x, L.LINE_Y)] === T.WHITELINE) line++; }
            const sx = L.STEAM_X[0], town = { x: L.SHAFTS[1] + 0.5, y: L.STREETS[0] };
            const walk = { letter: G.reach(w, { x: sx + 0.5, y: w.surf[sx] }, at('letter')), windmill: G.reachDig(w, w.spawn, at('windmill'), {}), snowman: G.reachDig(w, w.spawn, at('snowman'), {}) };
            for (const k of ['bookshelf', 'organ', 'gate']) walk[k] = G.reach(w, town, at(k));
            const dig = { all: G.reachDig(w, w.spawn, at('nameless'), { citykey: 1, whiteway: 1, scissors: 1 }), noWhite: !G.reachDig(w, w.spawn, at('nameless'), { citykey: 1, scissors: 1 }), noCity: !G.reachDig(w, w.spawn, at('organ'), { scissors: 1 }) };
            if (!(G.H === 240 && altars && roof === G.W && line === G.W && c[T.SILVERORE] > 100 && c[T.RUBY] > 8 && c[T.BLUEORE] > 20 && c[T.WHITESTONE] > 50 && Object.values(walk).every(Boolean) && Object.values(dig).every(Boolean))) bad.push({ s, altars, roof, line, silver: c[T.SILVERORE], ruby: c[T.RUBY], walk, dig });
        }
        ok(!bad.length, '🪢 3段めの土地: 高さ240・台7つ・瓦の屋根と白い線は欠けない・銀と紅玉・湯気から手紙へ・街路から町の台へ・掘れば風車と雪だるま・鍵と白い道がないと名前のないものへ行けない ' + JSON.stringify(bad.slice(0, 3)));
    }
    // 🌾 3段めの品: 種は全部ある作物から・料理は力がつく・思い出は5つで、名前のないものの台に置く
    {
        const { ITEMS, CROPS, MEMS, BOSSES } = D, bad = [];
        for (const id in ITEMS) { const it = ITEMS[id]; if (it.seed && !CROPS[it.seed]) bad.push('seed ' + id); if (it.buff && !(it.buff.k && it.buff.sec > 0)) bad.push('buff ' + id); }
        for (const k in CROPS) { if (!ITEMS['seed_' + k]) bad.push('noseed ' + k); if (!ITEMS[CROPS[k].out]) bad.push('out ' + k); }
        if (!(MEMS.length === 5 && MEMS.every(id => ITEMS[id] && ITEMS[id].mem) && BOSSES.nameless.summons.join() === MEMS.join())) bad.push('mems');
        for (const k in BOSSES) { const B = BOSSES[k]; for (const id of Object.keys(B.reward || {})) if (!ITEMS[id]) bad.push('reward ' + k + ' ' + id); if (B.summon && !ITEMS[B.summon]) bad.push('summon ' + k); }
        const txt = Object.values(ITEMS).map(it => it.name + (it.mem || '') + (it.text || '')).join('');
        ok(!bad.length && !/[（）()]/.test(txt), '🌾 3段めの品: 種と作物・料理の力・思い出5つ・ごほうびと呼ぶ品がある・（）を使わない ' + JSON.stringify(bad.slice(0, 5)));
    }
    // 🧠 相棒: 決めた数でちょうど覚える・やり方を変えると変わる・同時に3つ・10分で1つめ
    {
        const s = P.create();
        for (let i = 0; i < 11; i++) P.note(s, 'ore', { ore: 'coal' }, i);
        const n11 = P.check(s);
        P.note(s, 'ore', { ore: 'coal' }, 12); const n12 = P.check(s);
        const ore = !n11 && n12 && n12.key === 'ore:coal' && n12.lv === 1;
        for (let i = 0; i < 20; i++) P.note(s, 'torch', { gap: i % 2 ? 7 : 7 }, 20 + i);
        const tk = P.check(s), torch = tk && tk.key === 'torch' && tk.gap === 7;
        for (let i = 0; i < 3; i++) P.note(s, 'foe', { type: 'lint' }, 50);
        const fo = P.check(s), foe = fo && fo.key === 'foe:lint' && fo.on === true;
        for (let i = 0; i < 30; i++) P.note(s, 'fight', { dist: 1.5 }, 60);
        const fi = P.check(s), fight = fi && fi.key === 'fight' && fi.near === true && fi.on === false; /* 4つめは「休む」から */
        for (let i = 0; i < 8; i++) P.note(s, 'heal', { f: 0.3 }, 70);
        const he = P.check(s), heal = he && he.key === 'heal' && Math.abs(he.at - 0.35) < 1e-9;
        const slots = s.knots.filter(k => k.on).length === 3 && P.setOn(s, 'heal', true) === false && P.setOn(s, 'ore:coal', false) && P.setOn(s, 'heal', true);
        const lines = s.knots.map(P.line);
        /* 仕事: 掘るが40%をこえて10分 */
        const j = P.create(); let got = null; for (let m = 0; m < 12 && !got; m++) { P.note(j, 'job', { k: 'dig', sec: 50 }); P.note(j, 'job', { k: 'walk', sec: 10 }); got = P.tick(j, 60); }
        const job = got && got.key === 'job:dig' && Math.round(j.play / 60) === 10;
        /* 10分で1つめ */
        const f = P.create(); for (let i = 0; i < 3; i++) P.note(f, 'torch', { gap: 6 }, i); let first = null; for (let m = 0; m < 10 && !first; m++) first = P.tick(f, 60);
        const ten = first && first.key === 'torch' && Math.round(f.play / 60) === 10;
        /* うすめる: しなくなると数がへる・ほめると増える */
        const d = P.create(); for (let i = 0; i < 10; i++) P.note(d, 'ore', { ore: 'cuore' }, 0); P.decay(d, 60); const thin = d.c.ore.cuore < 4.2;
        const pr = P.create(); for (let i = 0; i < 10; i++) P.note(pr, 'ore', { ore: 'coal' }, 100); P.praise(pr, 105, true); const up = pr.c.ore.coal > 11; P.praise(pr, 200, false); const late = pr.c.ore.coal > 11;
        ok(ore && torch && foe && fight && heal && slots && job && ten && thin && up && late && lines.every(l => l && !/[（）()]/.test(l)), '🧠 相棒: ちょうどの数で覚える・同時に3つ・仕事は10分・10分で1つめ・うすめる・ほめる ' + JSON.stringify({ ore, torch, foe, fight, heal, slots, job, ten, thin, up, late, lines }));
    }
};
