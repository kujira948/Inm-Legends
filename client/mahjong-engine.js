// =====================================================================
// 🀄 麻雀のルール（2人・3人・4人のリーチ麻雀）
//   ブラウザ（window.MahjongEngine）とサーバー（require）の両方で使う
//   - 牌: 0〜135（種類 = 牌 >> 2。種類 0-8 萬子1-9, 9-17 筒子, 18-26 索子, 27-30 東南西北, 31-33 白發中）
//     赤ドラ: 5萬・5筒・5索の1枚目（牌 & 3 === 0）
//   - 4人: 136枚・25000点 / 3人: 萬子の2〜8をぬいた108枚・35000点・チーなし・北抜き・ツモ損 /
//     2人: 136枚・25000点・チーあり（ツモ和了は相手がロンと同じ点を払う）
//   - 席: 0〜n-1。順番は 0 → 1 → … （次の人 = (席+1) % n）。親は1局ごとに次の席へ
//   - G = newGame(rules, rng) で始め、need（いま決める人と選べること）を見て act(G, 席, 行動) で進める
// =====================================================================
(function (root) {
    'use strict';

    // ---------------- 牌 ----------------
    const KIND_NAME = ['一萬', '二萬', '三萬', '四萬', '五萬', '六萬', '七萬', '八萬', '九萬',
        '一筒', '二筒', '三筒', '四筒', '五筒', '六筒', '七筒', '八筒', '九筒',
        '一索', '二索', '三索', '四索', '五索', '六索', '七索', '八索', '九索',
        '東', '南', '西', '北', '白', '發', '中'];
    const WIND_JP = ['東', '南', '西', '北'];
    const kindOf = t => t >> 2;
    const isHonor = k => k >= 27;
    const isTerminal = k => k < 27 && (k % 9 === 0 || k % 9 === 8);
    const isYaochu = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
    const isDragon = k => k >= 31;
    const suitOf = k => k < 27 ? Math.floor(k / 9) : 3;
    const RED_KINDS = [4, 13, 22];
    const isRedTile = (t, rules) => !!(rules && rules.red) && (t & 3) === 0 && RED_KINDS.includes(t >> 2);
    const NORTH = 30;
    const SANMA_SKIP = k => k >= 1 && k <= 7; // 3人: 萬子2〜8はない
    const GREEN = new Set([19, 20, 21, 23, 25, 32]); // 緑一色: 2・3・4・6・8索と發

    function tileName(t, rules) { return (isRedTile(t, rules) ? '赤' : '') + KIND_NAME[kindOf(t)]; }

    // ドラ表示牌の次（3人は 1萬の次が9萬、9萬の次が1萬）
    function doraNext(k, n) {
        if (k < 27) {
            if (n === 3 && k < 9) return k === 0 ? 8 : 0;
            return k % 9 === 8 ? k - 8 : k + 1;
        }
        if (k <= 30) return k === 30 ? 27 : k + 1;
        return k === 33 ? 31 : k + 1;
    }

    function countsOf(tiles) { const c = new Array(34).fill(0); for (const t of tiles) c[t >> 2]++; return c; }

    // ---------------- 向聴数（あと何枚でテンパイか。-1 = 和了） ----------------
    const suitMemo = new Map();
    // 1種類（萬・筒・索、または字牌）の中で取れる (面子, 塔子, 雀頭) の組み合わせ
    function groupOptions(c, honor) {
        const key = c.join('') + (honor ? 'h' : '');
        let r = suitMemo.get(key);
        if (r) return r;
        const found = new Set();
        const a = c.slice();
        const dfs = (i, m, t, p) => {
            while (i < a.length && a[i] === 0) i++;
            if (i >= a.length) { found.add(m * 100 + t * 10 + p); return; }
            if (a[i] >= 3) { a[i] -= 3; dfs(i, m + 1, t, p); a[i] += 3; }
            if (!honor && i + 2 < a.length && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; dfs(i, m + 1, t, p); a[i]++; a[i + 1]++; a[i + 2]++; }
            if (a[i] >= 2) {
                a[i] -= 2;
                if (!p) dfs(i, m, t, 1);
                dfs(i, m, t + 1, p);
                a[i] += 2;
            }
            if (!honor && i + 1 < a.length && a[i + 1]) { a[i]--; a[i + 1]--; dfs(i, m, t + 1, p); a[i]++; a[i + 1]++; }
            if (!honor && i + 2 < a.length && a[i + 2]) { a[i]--; a[i + 2]--; dfs(i, m, t + 1, p); a[i]++; a[i + 2]++; }
            a[i]--; dfs(i, m, t, p); a[i]++;
        };
        dfs(0, 0, 0, 0);
        r = prune([...found].map(v => [Math.floor(v / 100), Math.floor(v / 10) % 10, v % 10]));
        suitMemo.set(key, r);
        return r;
    }
    // 負けているもの（面子も塔子も少ない）を消す
    function prune(list) {
        const out = [];
        for (const x of list) {
            if (x[1] > 4) x[1] = 4;
            if (list.some(y => y !== x && y[2] === x[2] && y[0] >= x[0] && Math.min(y[1], 4) >= x[1] && (y[0] > x[0] || Math.min(y[1], 4) > x[1]))) continue;
            if (!out.some(y => y[0] === x[0] && y[1] === x[1] && y[2] === x[2])) out.push(x);
        }
        return out;
    }
    function shantenRegular(c, melds) {
        let states = [[0, 0, 0]];
        const groups = [c.slice(0, 9), c.slice(9, 18), c.slice(18, 27)];
        for (const g of groups) {
            if (!g.some(v => v)) continue;
            const opts = groupOptions(g, false), next = [];
            for (const s of states) for (const o of opts) if (!(s[2] && o[2])) next.push([s[0] + o[0], Math.min(4, s[1] + o[1]), s[2] | o[2]]);
            states = prune(next);
        }
        const h = c.slice(27);
        if (h.some(v => v)) {
            const opts = groupOptions(h, true), next = [];
            for (const s of states) for (const o of opts) if (!(s[2] && o[2])) next.push([s[0] + o[0], Math.min(4, s[1] + o[1]), s[2] | o[2]]);
            states = prune(next);
        }
        let best = 8;
        for (const [m0, t, p] of states) {
            const m = m0 + melds;
            const tt = Math.min(t, 4 - m);
            best = Math.min(best, 8 - 2 * m - tt - p);
        }
        return best;
    }
    function shantenChiitoi(c) {
        let pairs = 0, kinds = 0;
        for (let k = 0; k < 34; k++) if (c[k]) { kinds++; if (c[k] >= 2) pairs++; }
        return 6 - pairs + Math.max(0, 7 - kinds);
    }
    function shantenKokushi(c) {
        let kinds = 0, pair = 0;
        for (let k = 0; k < 34; k++) if (isYaochu(k) && c[k]) { kinds++; if (c[k] >= 2) pair = 1; }
        return 13 - kinds - pair;
    }
    // c: 手の中の牌の種類ごとの枚数、melds: 鳴いた・カンした面子の数
    function shanten(c, melds) {
        let s = shantenRegular(c, melds || 0);
        if (!melds) s = Math.min(s, shantenChiitoi(c), shantenKokushi(c));
        return s;
    }
    // テンパイのときの待ち（自分で4枚持っている種類は待ちにならない）
    function waitsOf(c, melds, n) {
        const out = [];
        for (let k = 0; k < 34; k++) {
            if (n === 3 && SANMA_SKIP(k)) continue;
            if (c[k] >= 4) continue;
            c[k]++;
            if (shanten(c, melds) === -1) out.push(k);
            c[k]--;
        }
        return out;
    }

    // ---------------- 役と点数 ----------------
    // 手の形を全部の分け方で調べる（雀頭＋面子）。sets: { t: 's'(順子) | 'k'(刻子) , k }
    function decompositions(c) {
        const out = [];
        const a = c.slice();
        const rec = (i, sets) => {
            while (i < 34 && a[i] === 0) i++;
            if (i === 34) { out.push(sets.slice()); return; }
            if (a[i] >= 3) { a[i] -= 3; sets.push({ t: 'k', k: i }); rec(i, sets); sets.pop(); a[i] += 3; }
            if (i < 27 && i % 9 <= 6 && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; sets.push({ t: 's', k: i }); rec(i, sets); sets.pop(); a[i]++; a[i + 1]++; a[i + 2]++; }
        };
        for (let h = 0; h < 34; h++) {
            if (a[h] < 2) continue;
            a[h] -= 2;
            const before = out.length;
            rec(0, []);
            for (let i = before; i < out.length; i++) out[i] = { head: h, sets: out[i] };
            a[h] += 2;
        }
        return out;
    }

    // 点数の計算。ctx = { c(手の中＋和了牌), melds, win(和了牌の種類), tsumo, seatWind, roundWind, riichi, double, ippatsu,
    //   haitei, houtei, rinshan, chankan, tenhou, chiihou, dora: [種類], ura: [種類], red, kita, n }
    // 返り値: { han, fu, yaku: [[名前, 翻]], yakuman, base } （役がないときは null）
    function scoreHand(ctx) {
        const results = [];
        const openMelds = ctx.melds.filter(m => m.type !== 'ankan');
        const menzen = openMelds.length === 0;
        const meldSets = ctx.melds.map(m => ({ t: m.type === 'chi' ? 's' : 'k', k: Math.min(...m.tiles.map(kindOf)), open: m.type !== 'ankan', kan: m.type === 'minkan' || m.type === 'kakan' || m.type === 'ankan' }));
        const allKinds = ctx.c.slice();
        for (const m of ctx.melds) for (const t of m.tiles) allKinds[kindOf(t)]++;
        const doraCount = () => {
            let d = 0;
            for (const k of ctx.dora) d += allKinds[k] + (ctx.kitaKinds ? ctx.kitaKinds[k] || 0 : 0);
            return d;
        };
        const uraCount = () => { let d = 0; if (ctx.riichi) for (const k of ctx.ura) d += allKinds[k] + (ctx.kitaKinds ? ctx.kitaKinds[k] || 0 : 0); return d; };
        const yakumanCommon = [];
        if (ctx.tenhou) yakumanCommon.push(['天和', 1]);
        if (ctx.chiihou) yakumanCommon.push(['地和', 1]);
        const situational = [];
        if (ctx.double) situational.push(['ダブル立直', 2]); else if (ctx.riichi) situational.push(['立直', 1]);
        if (ctx.ippatsu) situational.push(['一発', 1]);
        if (menzen && ctx.tsumo) situational.push(['門前清自摸和', 1]);
        if (ctx.haitei) situational.push(['海底摸月', 1]);
        if (ctx.houtei) situational.push(['河底撈魚', 1]);
        if (ctx.rinshan) situational.push(['嶺上開花', 1]);
        if (ctx.chankan) situational.push(['槍槓', 1]);

        const finish = (yaku, yakuman, fu) => {
            if (yakuman.length) {
                const ym = yakuman.reduce((s, y) => s + y[1], 0);
                results.push({ han: 0, fu: 0, yaku: yakuman.map(y => [y[0], '役満' + (y[1] > 1 ? '×' + y[1] : '')]), yakuman: ym, base: 8000 * ym });
                return;
            }
            if (!yaku.length) return;
            let han = yaku.reduce((s, y) => s + y[1], 0);
            const d = doraCount(), u = uraCount(), r = ctx.red || 0, kt = ctx.kita || 0;
            const ys = yaku.slice();
            if (d) ys.push(['ドラ', d]);
            if (u) ys.push(['裏ドラ', u]);
            if (r) ys.push(['赤ドラ', r]);
            if (kt) ys.push(['抜きドラ', kt]);
            han += d + u + r + kt;
            let base;
            if (han >= 13) base = 8000; else if (han >= 11) base = 6000; else if (han >= 8) base = 4000; else if (han >= 6) base = 3000;
            else if (han >= 5) base = 2000; else base = Math.min(2000, fu * Math.pow(2, han + 2));
            results.push({ han, fu, yaku: ys, yakuman: 0, base });
        };

        // 国士無双
        if (menzen && shantenKokushi(ctx.c) === -1 && ctx.melds.length === 0) {
            finish([], yakumanCommon.concat([['国士無双', 1]]), 0);
        }
        // 七対子
        if (ctx.melds.length === 0 && ctx.c.every(v => v === 0 || v === 2) && ctx.c.filter(v => v === 2).length === 7) {
            const yaku = situational.slice(), ym = yakumanCommon.slice();
            const kinds = []; for (let k = 0; k < 34; k++) if (ctx.c[k]) kinds.push(k);
            if (kinds.every(k => k >= 27)) ym.push(['字一色', 1]);
            yaku.push(['七対子', 2]);
            if (kinds.every(k => !isYaochu(k))) yaku.push(['断幺九', 1]);
            if (kinds.every(isYaochu)) yaku.push(['混老頭', 2]);
            const suits = new Set(kinds.filter(k => k < 27).map(suitOf));
            if (suits.size === 1) yaku.push(kinds.some(isHonor) ? ['混一色', 3] : ['清一色', 6]);
            finish(yaku, ym, 25);
        }
        // ふつうの形（雀頭＋4面子）
        for (const d of decompositions(ctx.c)) {
            if (d.sets.length + ctx.melds.length !== 4) continue;
            // 和了牌がどの面子・雀頭に入ったか（待ちの形）
            const assigns = [];
            if (d.head === ctx.win) assigns.push({ wait: 'tanki', idx: -1 });
            d.sets.forEach((s, i) => {
                if (s.t === 'k' && s.k === ctx.win) assigns.push({ wait: 'shanpon', idx: i });
                if (s.t === 's' && ctx.win >= s.k && ctx.win <= s.k + 2) {
                    const p = ctx.win - s.k, num = s.k % 9;
                    let wait = 'ryanmen';
                    if (p === 1) wait = 'kanchan';
                    else if (p === 0 && num === 6) wait = 'penchan';
                    else if (p === 2 && num === 0) wait = 'penchan';
                    assigns.push({ wait, idx: i });
                }
            });
            for (const as of assigns) {
                const sets = d.sets.map((s, i) => ({ t: s.t, k: s.k, open: !ctx.tsumo && as.wait === 'shanpon' && i === as.idx, kan: false }))
                    .concat(meldSets);
                evalRegular(d.head, sets, as.wait);
            }
        }
        function evalRegular(head, sets, wait) {
            const yaku = situational.slice(), ym = yakumanCommon.slice();
            const shun = sets.filter(s => s.t === 's'), kou = sets.filter(s => s.t === 'k');
            const seatW = 27 + ctx.seatWind, roundW = 27 + ctx.roundWind;
            const isYakuhaiKind = k => isDragon(k) || k === seatW || k === roundW;
            const tilesOfSet = s => s.t === 's' ? [s.k, s.k + 1, s.k + 2] : [s.k];
            const allSetKinds = sets.flatMap(tilesOfSet).concat([head]);
            const concealedKou = kou.filter(s => !s.open).length;
            // 役満
            const dragonKou = kou.filter(s => isDragon(s.k)).length;
            const windKou = kou.filter(s => s.k >= 27 && s.k <= 30).length;
            if (dragonKou === 3) ym.push(['大三元', 1]);
            if (windKou === 4) ym.push(['大四喜', 1]);
            else if (windKou === 3 && head >= 27 && head <= 30) ym.push(['小四喜', 1]);
            if (allSetKinds.every(k => k >= 27)) ym.push(['字一色', 1]);
            if (allSetKinds.every(isTerminal)) ym.push(['清老頭', 1]);
            if (allSetKinds.every(k => GREEN.has(k))) ym.push(['緑一色', 1]);
            if (concealedKou === 4) ym.push(['四暗刻', 1]);
            if (sets.filter(s => s.kan).length === 4) ym.push(['四槓子', 1]);
            if (menzen && ctx.melds.length === 0) {
                const s0 = suitOf(ctx.win);
                if (s0 < 3 && ctx.c.every((v, k) => v === 0 || suitOf(k) === s0)) {
                    const base9 = [3, 1, 1, 1, 1, 1, 1, 1, 3], cc = ctx.c.slice(s0 * 9, s0 * 9 + 9);
                    if (cc.every((v, i) => v >= base9[i])) ym.push(['九蓮宝燈', 1]);
                }
            }
            if (ym.length) { finish([], ym, 0); return; }
            // ふつうの役
            const pinfu = menzen && shun.length === 4 && !isYakuhaiKind(head) && wait === 'ryanmen';
            if (pinfu) yaku.push(['平和', 1]);
            if (allSetKinds.every(k => !isYaochu(k))) yaku.push(['断幺九', 1]);
            if (menzen) {
                const cnt = {}; shun.forEach(s => { cnt[s.k] = (cnt[s.k] || 0) + 1; });
                const pairs = Object.values(cnt).reduce((s, v) => s + Math.floor(v / 2), 0);
                if (pairs >= 2) yaku.push(['二盃口', 3]); else if (pairs === 1) yaku.push(['一盃口', 1]);
            }
            for (const s of kou) {
                if (s.k === 31) yaku.push(['役牌 白', 1]);
                if (s.k === 32) yaku.push(['役牌 發', 1]);
                if (s.k === 33) yaku.push(['役牌 中', 1]);
                if (s.k === seatW) yaku.push(['自風 ' + WIND_JP[ctx.seatWind], 1]);
                if (s.k === roundW) yaku.push(['場風 ' + WIND_JP[ctx.roundWind], 1]);
            }
            const open1 = (name, closedHan) => yaku.push([name, menzen ? closedHan : closedHan - 1]);
            for (let n = 0; n < 7; n++) if ([0, 1, 2].every(su => shun.some(s => s.k === su * 9 + n))) { open1('三色同順', 2); break; }
            for (let su = 0; su < 3; su++) if ([0, 3, 6].every(o => shun.some(s => s.k === su * 9 + o))) { open1('一気通貫', 2); break; }
            const setHasYaochu = s => tilesOfSet(s).some(isYaochu);
            const setHasTerm = s => tilesOfSet(s).some(isTerminal);
            const hasHonor = allSetKinds.some(isHonor);
            if (shun.length && sets.every(setHasTerm) && isTerminal(head)) open1('純全帯幺九', 3);
            else if (shun.length && sets.every(setHasYaochu) && isYaochu(head) && hasHonor) open1('混全帯幺九', 2);
            if (kou.length === 4) yaku.push(['対々和', 2]);
            if (concealedKou === 3) yaku.push(['三暗刻', 2]);
            for (let n = 0; n < 9; n++) if ([0, 1, 2].every(su => kou.some(s => s.k === su * 9 + n))) { yaku.push(['三色同刻', 2]); break; }
            if (sets.filter(s => s.kan).length === 3) yaku.push(['三槓子', 2]);
            if (dragonKou === 2 && isDragon(head)) yaku.push(['小三元', 2]);
            if (allSetKinds.every(isYaochu)) yaku.push(['混老頭', 2]);
            const suits = new Set(allSetKinds.filter(k => k < 27).map(suitOf));
            if (suits.size === 1) { if (hasHonor) open1('混一色', 3); else open1('清一色', 6); }
            // 符
            let fu;
            if (pinfu) fu = ctx.tsumo ? 20 : 30;
            else {
                fu = 20;
                if (menzen && !ctx.tsumo) fu += 10;
                if (ctx.tsumo) fu += 2;
                for (const s of kou) {
                    let f = 2;
                    if (isYaochu(s.k)) f *= 2;
                    if (!s.open) f *= 2;
                    if (s.kan) f *= 4;
                    fu += f;
                }
                if (isDragon(head)) fu += 2;
                if (head === seatW) fu += 2;
                if (head === roundW) fu += 2;
                if (wait === 'kanchan' || wait === 'penchan' || wait === 'tanki') fu += 2;
                if (fu === 20) fu = 30; // 鳴いた平和の形のロン
                fu = Math.ceil(fu / 10) * 10;
            }
            finish(yaku, [], fu);
        }
        if (!results.length) return null;
        results.sort((a, b) => b.base - a.base || b.han - a.han || b.fu - a.fu);
        return results[0];
    }

    // ---------------- 対局 ----------------
    function defaultRules(r) {
        const n = [2, 3, 4].includes(+(r && r.n)) ? +r.n : 4;
        return { n, length: r && r.length === 'east' ? 'east' : 'south', red: !(r && r.red === false), start: n === 3 ? 35000 : 25000 };
    }
    function newGame(rules, rng) {
        rules = defaultRules(rules);
        const G = {
            rules, n: rules.n, rng: rng || Math.random,
            scores: new Array(rules.n).fill(rules.start),
            wind: 0, handIdx: 0, dealer: 0, honba: 0, kyoutaku: 0,
            over: false, final: null, H: null, events: [], seq: 0
        };
        startHand(G);
        return G;
    }
    function ev(G, e) { e.q = ++G.seq; G.events.push(e); if (G.events.length > 300) G.events.splice(0, G.events.length - 300); }

    function buildWall(G) {
        const tiles = [];
        for (let t = 0; t < 136; t++) if (!(G.n === 3 && SANMA_SKIP(t >> 2))) tiles.push(t);
        for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(G.rng() * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; }
        return tiles;
    }
    function startHand(G) {
        const n = G.n;
        const wall = buildWall(G);
        const dead = wall.splice(wall.length - 14, 14);
        const H = G.H = {
            live: wall,
            rinshan: dead.slice(0, 4), ind: dead.slice(4, 9), ura: dead.slice(9, 14), doraCount: 1,
            hands: [], melds: [], discards: [], kita: [],
            riichi: [], furitenTemp: new Array(n).fill(false), furitenRiichi: new Array(n).fill(false),
            turn: G.dealer, drawn: null, kuikae: [], afterKan: false,
            firstGo: true, discardCount: 0, kanBy: [], pendingRiichi: -1, lastDiscard: null,
            need: {}, react: null, result: null
        };
        for (let s = 0; s < n; s++) {
            H.hands.push(H.live.splice(H.live.length - 13, 13));
            H.melds.push([]); H.discards.push([]); H.kita.push([]);
            H.riichi.push({ on: false, double: false, ippatsu: false });
        }
        ev(G, { e: 'start', wind: G.wind, handIdx: G.handIdx, dealer: G.dealer, honba: G.honba });
        drawFor(G, G.dealer, false);
    }

    // 牌をひく（rinshan: カン・北抜きのあと）
    function drawFor(G, seat, rinshan) {
        const H = G.H;
        if (!rinshan && H.live.length === 0) { exhaustiveDraw(G); return; }
        let t;
        if (rinshan) { t = H.rinshan.shift(); if (H.live.length) H.rinshan.push(H.live.shift()); }
        else t = H.live.pop();
        H.hands[seat].push(t);
        H.turn = seat;
        H.drawn = t;
        H.afterKan = !!rinshan;
        H.kuikae = [];
        H.furitenTemp[seat] = false; // 自分の番が来たら、見のがしのフリテンは終わり
        ev(G, { e: 'draw', seat, t, rinshan: !!rinshan });
        setActNeed(G);
    }

    const openCount = (H, s) => H.melds[s].filter(m => m.type !== 'ankan').length;
    const meldCount = (H, s) => H.melds[s].length;
    function seatWind(G, s) { return (s - G.dealer + G.n) % G.n; }
    function doraKinds(G) { const H = G.H; return H.ind.slice(0, H.doraCount).map(t => doraNext(kindOf(t), G.n)); }
    function uraKinds(G) { const H = G.H; return H.ura.slice(0, H.doraCount).map(t => doraNext(kindOf(t), G.n)); }
    function handWaits(G, s, tiles) { const H = G.H; return waitsOf(countsOf(tiles || H.hands[s]), meldCount(H, s), G.n); }

    // 和了の点数（winTile: 和了牌、from: ロンなら放銃した席）
    function evalWin(G, s, winTile, opt) {
        const H = G.H;
        const tiles = opt.tsumo ? H.hands[s] : H.hands[s].concat([winTile]);
        const c = countsOf(tiles);
        if (shanten(c, meldCount(H, s)) !== -1) return null;
        const all = tiles.concat(H.melds[s].flatMap(m => m.tiles));
        const kitaKinds = {}; H.kita[s].forEach(t => { kitaKinds[kindOf(t)] = (kitaKinds[kindOf(t)] || 0) + 1; });
        const r = H.riichi[s];
        const noCalls = H.firstGo;
        return scoreHand({
            c, melds: H.melds[s], win: kindOf(winTile), tsumo: !!opt.tsumo,
            seatWind: seatWind(G, s), roundWind: G.wind,
            riichi: r.on, double: r.double, ippatsu: r.on && r.ippatsu,
            haitei: !!opt.tsumo && H.live.length === 0 && !H.afterKan, houtei: !opt.tsumo && !opt.chankan && H.live.length === 0,
            rinshan: !!opt.tsumo && H.afterKan, chankan: !!opt.chankan,
            tenhou: !!opt.tsumo && noCalls && s === G.dealer && H.discards[s].length === 0,
            chiihou: !!opt.tsumo && noCalls && s !== G.dealer && H.discards[s].length === 0,
            dora: doraKinds(G), ura: uraKinds(G),
            red: all.filter(t => isRedTile(t, G.rules)).length, kita: H.kita[s].length, kitaKinds, n: G.n
        });
    }
    // 🀄 待ちごとに、ロン・ツモで上がれるか（役があるか）（2026-12-05: 役のない待ちも「待ち」と出ていて、ツモっても上がれないのがわからなかった）
    function waitInfo(G, s) {
        const H = G.H, out = [];
        for (const k of handWaits(G, s)) {
            const fake = k * 4 + 3; // 赤ではない牌
            const ronR = evalWin(G, s, fake, { tsumo: false });
            H.hands[s].push(fake); let tsR = null; try { tsR = evalWin(G, s, fake, { tsumo: true }); } finally { H.hands[s].pop(); }
            const r = ronR || tsR; // その待ちで上がったときの役（ドラはのぞく）
            out.push({ k, ron: !!ronR, tsumo: !!tsR, yaku: r ? r.yaku.map(y => y[0]).filter(n => !/ドラ$/.test(n)) : [] });
        }
        return out;
    }
    // 🀄 役の候補（2026-12-05）: 今の手から ねらえそうな役と「あと何枚」（かんたんな見方。テンパイしたら、待ちごとの役は waitInfo）
    //   need: 0 = もう できている形・1〜3 = あと何枚 入れかえるか。note: 「鳴かなければ」など
    function yakuHints(G, s) {
        const H = G.H, melds = H.melds[s], closed = melds.every(m => m.type === 'ankan');
        const hand = H.hands[s].map(kindOf), hc = countsOf(H.hands[s]);
        const extra = hand.length % 3 === 2 ? 1 : 0; // 14枚のときは1枚捨てられる
        const mk = melds.map(m => ({ chi: m.type === 'chi', ks: m.tiles.map(kindOf) }));
        const mAll = [].concat(...mk.map(m => m.ks));
        const out = [], add = (name, need, note) => { need = Math.max(0, need); if (need <= 3) out.push({ name, need, note: note || '' }); };
        // 立直・門前ツモ
        if (H.riichi[s].on) out.push({ name: '立直', need: 0, note: 'リーチ中' });
        else if (closed) out.push({ name: '立直・門前ツモ', need: -1, note: '鳴かなければ' });
        // 役牌（三元牌・自風・場風）
        const sw = 27 + seatWind(G, s), rw = 27 + G.wind;
        [31, 32, 33, sw, rw].filter((k, i, a) => a.indexOf(k) === i).forEach(k => {
            const nm = k >= 31 ? '役牌 ' + KIND_NAME[k] : (k === sw && k === rw ? '自風・場風 ' : k === sw ? '自風 ' : '場風 ') + KIND_NAME[k];
            const have = mk.some(m => !m.chi && m.ks[0] === k) ? 3 : hc[k];
            if (have >= 2) add(nm, 3 - Math.min(3, have));
        });
        // 断幺九（鳴いてもよい）
        if (!mAll.some(isYaochu)) add('断幺九', hand.filter(isYaochu).length - extra);
        // 混一色・清一色
        const suitN = ['萬子', '筒子', '索子'];
        let best = null;
        for (let su = 0; su < 3; su++) {
            if (G.n === 3 && su === 0) continue; // 3人では萬子は 一・九だけ
            if (mAll.some(k => k < 27 && suitOf(k) !== su)) continue;
            const other = hand.filter(k => k < 27 && suitOf(k) !== su).length;
            const it = { su, hon: other - extra, chin: mAll.some(isHonor) ? 99 : other + hand.filter(isHonor).length - extra };
            if (!best || it.hon < best.hon) best = it;
        }
        if (best) { if (best.chin <= 3) add('清一色（' + suitN[best.su] + '）', best.chin); else add('混一色（' + suitN[best.su] + '）', best.hon); }
        // 対々和（チーしていないとき）
        if (!mk.some(m => m.chi)) {
            let sets = mk.length, pairs = 0;
            for (let k = 0; k < 34; k++) { if (hc[k] >= 3) sets++; else if (hc[k] === 2) pairs++; }
            const r = Math.max(0, 4 - sets);
            const need = pairs >= r + 1 ? r : pairs === 0 ? 2 * r + 1 : (pairs - 1) + 2 * (r - pairs + 1);
            if (sets + pairs >= 4) add('対々和', need - extra);
        }
        // 七対子（鳴かないとき）
        if (!melds.length) { let pairs = 0; for (let k = 0; k < 34; k++) if (hc[k] >= 2) pairs++; if (pairs >= 4) add('七対子', 7 - pairs); }
        // 一気通貫・三色同順（チーした牌も数える）
        const runK = new Set(hand.concat([].concat(...mk.filter(m => m.chi).map(m => m.ks))));
        if (!mk.some(m => !m.chi)) {
            let it = 9; for (let su = (G.n === 3 ? 1 : 0); su < 3; su++) { let h = 0; for (let i = 0; i < 9; i++) if (runK.has(su * 9 + i)) h++; it = Math.min(it, 9 - h); }
            if (it <= 2) add('一気通貫', it);
            if (G.n !== 3) { let sa = 9; for (let n = 0; n < 7; n++) { let h = 0; for (let su = 0; su < 3; su++) for (let i = 0; i < 3; i++) if (runK.has(su * 9 + n + i)) h++; sa = Math.min(sa, 9 - h); } if (sa <= 2) add('三色同順', sa); }
        }
        return out.sort((a, b) => a.need - b.need).slice(0, 6);
    }
    function isFuriten(G, s) {
        const H = G.H;
        if (H.furitenTemp[s] || H.furitenRiichi[s]) return true;
        const w = handWaits(G, s);
        return H.discards[s].some(d => w.includes(kindOf(d.t)));
    }

    // 自分の番で選べること
    function setActNeed(G) {
        const H = G.H, s = H.turn, hand = H.hands[s], c = countsOf(hand), r = H.riichi[s];
        const o = { discard: [], riichi: [], tsumo: false, ankan: [], kakan: [], kita: false, kyuushu: false };
        if (r.on) o.discard = H.drawn !== null ? [H.drawn] : [hand[hand.length - 1]];
        else o.discard = hand.filter(t => !H.kuikae.includes(kindOf(t)));
        if (H.drawn !== null) {
            if (evalWin(G, s, H.drawn, { tsumo: true })) o.tsumo = true;
            const kanOk = H.live.length > 0 && H.kanBy.length < 4;
            for (let k = 0; k < 34; k++) {
                if (c[k] !== 4 || !kanOk) continue;
                if (r.on) {
                    if (kindOf(H.drawn) !== k) continue;
                    const before = handWaits(G, s, hand.filter(t => t !== H.drawn)).join(',');
                    const rest = hand.filter(t => kindOf(t) !== k);
                    const after = waitsOf(countsOf(rest), meldCount(H, s) + 1, G.n).join(',');
                    if (before !== after || !before) continue;
                }
                o.ankan.push(k);
            }
            if (!r.on && kanOk) for (const m of H.melds[s]) if (m.type === 'pon') { const t = hand.find(x => kindOf(x) === kindOf(m.tiles[0])); if (t !== undefined) o.kakan.push(t); }
            if (G.n === 3 && c[NORTH] > 0 && H.live.length > 0 && (!r.on || kindOf(H.drawn) === NORTH)) o.kita = true;
            if (H.firstGo && H.discards[s].length === 0) { let y = 0; for (let k = 0; k < 34; k++) if (isYaochu(k) && c[k]) y++; if (y >= 9) o.kyuushu = true; }
            // 立直: 門前・1000点以上・山が人数ぶん以上・切ってテンパイ
            if (!r.on && openCount(H, s) === 0 && G.scores[s] >= 1000 && H.live.length >= G.n) {
                const seen = new Set();
                for (const t of hand) {
                    const k = kindOf(t);
                    if (seen.has(t)) continue;
                    c[k]--;
                    if (shanten(c, meldCount(H, s)) === 0 && waitsOf(c, meldCount(H, s), G.n).length) o.riichi.push(t);
                    c[k]++;
                    seen.add(t);
                }
            }
        }
        H.need = { [s]: o };
        H.react = null;
    }

    // 捨て牌に対して、ほかの人が選べること
    function setReactNeed(G, from, t, chankan) {
        const H = G.H, k = kindOf(t);
        const need = {};
        for (let s = 0; s < G.n; s++) {
            if (s === from) continue;
            const o = { ron: false, pon: null, kan: false, chi: [] };
            const w = handWaits(G, s);
            if (w.includes(k) && !isFuriten(G, s) && evalWin(G, s, t, { tsumo: false, chankan })) o.ron = true;
            const r = H.riichi[s];
            if (!chankan && !r.on && H.live.length > 0) {
                const hand = H.hands[s];
                const same = hand.filter(x => kindOf(x) === k);
                // 鳴いたあとに捨てられる牌が残るか（喰い替えの禁止）
                const canDiscardAfter = (used, banned) => hand.filter(x => !used.includes(x) && !banned.includes(kindOf(x))).length > 0;
                if (same.length >= 2 && canDiscardAfter(same.slice(0, 2), [k])) o.pon = same.slice(0, 2);
                if (same.length >= 3 && H.kanBy.length < 4) o.kan = true;
                if (G.n !== 3 && s === (from + 1) % G.n && k < 27) {
                    const num = k % 9;
                    for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
                        if (num + a < 0 || num + b > 8) continue;
                        const ta = hand.find(x => kindOf(x) === k + a), tb = hand.find(x => kindOf(x) === k + b);
                        if (ta === undefined || tb === undefined) continue;
                        const banned = [k];
                        if (a === 1 && num + 3 <= 8) banned.push(k + 3);          // 3を鳴いて45 → 6も切れない
                        if (b === -1 && num - 3 >= 0) banned.push(k - 3);         // 6を鳴いて45 → 3も切れない
                        if (canDiscardAfter([ta, tb], banned)) o.chi.push([ta, tb]);
                    }
                }
            }
            if (o.ron || o.pon || o.kan || o.chi.length) need[s] = o;
        }
        H.need = need;
        H.react = { from, t, chankan: !!chankan, answers: {} };
    }

    // ---------------- 行動 ----------------
    // 行動: { type: 'discard'|'riichi', tile } / 'tsumo' / { type:'ankan', kind } / { type:'kakan', tile } / 'kita' / 'kyuushu'
    //       鳴き: 'ron' / { type:'pon' } / 'kan' / { type:'chi', tiles:[a,b] } / 'pass'
    function act(G, seat, a) {
        if (G.over || !G.H || G.H.result) return false;
        const H = G.H, o = H.need[seat];
        if (!o || !a || typeof a.type !== 'string') return false;
        if (H.react) return react(G, seat, a, o);
        switch (a.type) {
            case 'discard': case 'riichi': {
                const list = a.type === 'riichi' ? o.riichi : o.discard;
                if (!list.includes(a.tile)) return false;
                doDiscard(G, seat, a.tile, a.type === 'riichi');
                return true;
            }
            case 'tsumo': if (!o.tsumo) return false; winTsumo(G, seat); return true;
            case 'ankan': if (!o.ankan.includes(a.kind)) return false; doAnkan(G, seat, a.kind); return true;
            case 'kakan': if (!o.kakan.includes(a.tile)) return false; doKakan(G, seat, a.tile); return true;
            case 'kita': if (!o.kita) return false; doKita(G, seat); return true;
            case 'kyuushu': if (!o.kyuushu) return false; abortive(G, '九種九牌'); return true;
        }
        return false;
    }

    function doDiscard(G, seat, t, riichi) {
        const H = G.H, r = H.riichi[seat];
        const hand = H.hands[seat];
        hand.splice(hand.indexOf(t), 1);
        const tsumogiri = t === H.drawn;
        if (r.on) r.ippatsu = false; // 立直したあと、1回切ったら一発は消える（宣言の牌は下で付け直す）
        if (riichi) {
            r.on = true; r.double = H.firstGo && H.discards[seat].length === 0; r.ippatsu = true;
            H.pendingRiichi = seat;
        }
        H.discards[seat].push({ t, tsumogiri, riichi: !!riichi, taken: false });
        H.discardCount++;
        H.drawn = null;
        H.afterKan = false;
        H.lastDiscard = { seat, t };
        ev(G, { e: 'discard', seat, t, riichi: !!riichi, tsumogiri });
        setReactNeed(G, seat, t, false);
        if (!Object.keys(H.need).length) afterReact(G);
    }

    function react(G, seat, a, o) {
        const H = G.H, R = H.react;
        if (R.answers[seat]) return false;
        let ans = null;
        if (a.type === 'pass') ans = { type: 'pass' };
        else if (a.type === 'ron' && o.ron) ans = { type: 'ron' };
        else if (a.type === 'pon' && o.pon) ans = { type: 'pon' };
        else if (a.type === 'kan' && o.kan) ans = { type: 'kan' };
        else if (a.type === 'chi' && Array.isArray(a.tiles)) {
            const m = o.chi.find(p => p.length === 2 && p.every(x => a.tiles.includes(x)));
            if (m) ans = { type: 'chi', tiles: m };
        }
        if (!ans) return false;
        R.answers[seat] = ans;
        if (Object.keys(H.need).every(s => R.answers[s])) resolveReact(G);
        return true;
    }

    function resolveReact(G) {
        const H = G.H, R = H.react;
        const order = [];
        for (let i = 1; i < G.n; i++) order.push((R.from + i) % G.n);
        const ronSeats = order.filter(s => R.answers[s] && R.answers[s].type === 'ron');
        // 見のがし: 待ちの牌を見のがした人はフリテン（立直中はずっと）
        for (const s of order) {
            if (ronSeats.includes(s)) continue;
            if (handWaits(G, s).includes(kindOf(R.t))) { if (H.riichi[s].on) H.furitenRiichi[s] = true; else H.furitenTemp[s] = true; }
        }
        if (ronSeats.length) {
            if (G.n === 4 && ronSeats.length === 3) { abortive(G, '三家和'); return; }
            winRon(G, ronSeats, R.from, R.t, R.chankan);
            return;
        }
        H.need = {};
        H.react = null;
        if (R.chankan) { finishKakan(G, R.from); return; }
        const caller = order.find(s => R.answers[s] && (R.answers[s].type === 'pon' || R.answers[s].type === 'kan'))
            ?? order.find(s => R.answers[s] && R.answers[s].type === 'chi');
        if (caller === undefined) { afterReact(G); return; }
        if (confirmRiichi(G)) return;
        const ans = R.answers[caller];
        doCall(G, caller, R.from, R.t, ans);
    }

    // 立直の宣言牌が通った → 1000点を出す
    function confirmRiichi(G) {
        const H = G.H;
        if (H.pendingRiichi < 0) return;
        const s = H.pendingRiichi;
        H.pendingRiichi = -1;
        G.scores[s] -= 1000; G.kyoutaku++;
        ev(G, { e: 'riichi', seat: s });
        if (G.n === 4 && H.riichi.every(r => r.on)) { abortive(G, '四家立直'); return true; }
        return false;
    }

    function afterReact(G) {
        const H = G.H;
        H.need = {}; H.react = null;
        if (confirmRiichi(G)) return;
        if (H.result) return;
        // 四風連打: 4人とも1巡目に同じ風を捨てた
        if (G.n === 4 && H.firstGo && H.discardCount === 4) {
            const k = kindOf(H.discards[0][0].t);
            if (k >= 27 && k <= 30 && H.discards.every(d => d.length === 1 && kindOf(d[0].t) === k)) { abortive(G, '四風連打'); return; }
        }
        // 四開槓: 2人以上で合わせて4回カン
        if (H.kanBy.length === 4 && new Set(H.kanBy).size > 1) { abortive(G, '四槓散了'); return; }
        if (H.discardCount >= G.n) H.firstGo = false;
        drawFor(G, (H.lastDiscard.seat + 1) % G.n, false);
    }

    function clearIppatsu(G) { G.H.riichi.forEach(r => { r.ippatsu = false; }); G.H.firstGo = false; }

    function doCall(G, seat, from, t, ans) {
        const H = G.H, hand = H.hands[seat], k = kindOf(t);
        clearIppatsu(G);
        H.discards[from][H.discards[from].length - 1].taken = true;
        let tiles, type;
        if (ans.type === 'chi') { tiles = ans.tiles.slice(); type = 'chi'; }
        else if (ans.type === 'pon') { tiles = hand.filter(x => kindOf(x) === k).slice(0, 2); type = 'pon'; }
        else { tiles = hand.filter(x => kindOf(x) === k).slice(0, 3); type = 'minkan'; }
        tiles.forEach(x => hand.splice(hand.indexOf(x), 1));
        H.melds[seat].push({ type, tiles: tiles.concat([t]), from, called: t });
        ev(G, { e: 'call', seat, call: type, tiles: tiles.concat([t]), from });
        H.turn = seat;
        if (type === 'minkan') { addKan(G, seat); drawFor(G, seat, true); return; }
        // 喰い替えの禁止
        H.kuikae = [k];
        if (type === 'chi') {
            const ks = tiles.map(kindOf).sort((a, b) => a - b);
            if (k < ks[0] && k % 9 + 3 <= 8) H.kuikae.push(k + 3);
            if (k > ks[1] && k % 9 - 3 >= 0) H.kuikae.push(k - 3);
        }
        H.drawn = null;
        H.afterKan = false;
        setActNeed(G);
    }
    function addKan(G, seat) {
        const H = G.H;
        H.kanBy.push(seat);
        if (H.doraCount < 5) { H.doraCount++; ev(G, { e: 'dora', ind: H.ind[H.doraCount - 1] }); }
    }
    function doAnkan(G, seat, k) {
        const H = G.H, hand = H.hands[seat];
        const tiles = hand.filter(x => kindOf(x) === k);
        tiles.forEach(x => hand.splice(hand.indexOf(x), 1));
        H.melds[seat].push({ type: 'ankan', tiles, from: seat });
        clearIppatsu(G);
        ev(G, { e: 'call', seat, call: 'ankan', tiles });
        addKan(G, seat);
        drawFor(G, seat, true);
    }
    function doKakan(G, seat, t) {
        const H = G.H, hand = H.hands[seat];
        hand.splice(hand.indexOf(t), 1);
        const m = H.melds[seat].find(x => x.type === 'pon' && kindOf(x.tiles[0]) === kindOf(t));
        m.type = 'kakan'; m.tiles.push(t);
        ev(G, { e: 'call', seat, call: 'kakan', tiles: m.tiles.slice() });
        H.drawn = null;
        // 槍槓: ほかの人がこの牌でロンできる
        setReactNeed(G, seat, t, true);
        if (!Object.keys(H.need).length) finishKakan(G, seat);
    }
    function finishKakan(G, seat) {
        clearIppatsu(G);
        addKan(G, seat);
        drawFor(G, seat, true);
    }
    function doKita(G, seat) {
        const H = G.H, hand = H.hands[seat];
        const t = hand.find(x => kindOf(x) === NORTH);
        hand.splice(hand.indexOf(t), 1);
        H.kita[seat].push(t);
        ev(G, { e: 'call', seat, call: 'kita', tiles: [t] });
        drawFor(G, seat, true);
    }

    // ---------------- 局の終わり ----------------
    const ceil100 = x => Math.ceil(x / 100) * 100;
    function revealHands(G) { return G.H.hands.map(h => h.slice().sort((a, b) => a - b)); }

    function winTsumo(G, seat) {
        const H = G.H, sc = evalWin(G, seat, H.drawn, { tsumo: true });
        const deltas = new Array(G.n).fill(0);
        const dealerWin = seat === G.dealer;
        const b = sc.base;
        if (G.n === 2) {
            const amt = ceil100(b * (dealerWin ? 6 : 4)) + G.honba * 300;
            deltas[1 - seat] -= amt; deltas[seat] += amt;
        } else {
            for (let s = 0; s < G.n; s++) {
                if (s === seat) continue;
                const amt = (dealerWin || s === G.dealer ? ceil100(b * 2) : ceil100(b)) + G.honba * 100;
                deltas[s] -= amt; deltas[seat] += amt;
            }
        }
        deltas[seat] += G.kyoutaku * 1000;
        const win = { seat, from: null, tsumo: true, winTile: H.drawn, ...pickScore(sc), points: deltas[seat] };
        endHand(G, { type: 'agari', wins: [win], deltas, renchan: dealerWin });
    }
    function winRon(G, seats, from, t, chankan) {
        const H = G.H;
        const deltas = new Array(G.n).fill(0);
        const wins = [];
        // 立直の宣言牌でロンされたら、立直は成立しない（1000点は出さない）
        if (H.pendingRiichi === from) { H.pendingRiichi = -1; }
        seats.forEach((s, i) => {
            const sc = evalWin(G, s, t, { tsumo: false, chankan });
            const dealerWin = s === G.dealer;
            let amt = ceil100(sc.base * (dealerWin ? 6 : 4));
            if (i === 0) amt += G.honba * 300;
            deltas[from] -= amt; deltas[s] += amt;
            if (i === 0) deltas[s] += G.kyoutaku * 1000;
            wins.push({ seat: s, from, tsumo: false, winTile: t, ...pickScore(sc), points: deltas[s] });
        });
        endHand(G, { type: 'agari', wins, deltas, renchan: seats.includes(G.dealer) });
    }
    function pickScore(sc) { return { han: sc.han, fu: sc.fu, yaku: sc.yaku, yakuman: sc.yakuman, base: sc.base }; }

    function exhaustiveDraw(G) {
        const H = G.H, n = G.n;
        const tenpai = [];
        for (let s = 0; s < n; s++) if (shanten(countsOf(H.hands[s]), meldCount(H, s)) === 0 && handWaits(G, s).length) tenpai.push(s);
        const deltas = new Array(n).fill(0);
        // 流し満貫: 捨て牌がすべて么九牌で、だれにも鳴かれていない
        const nagashi = [];
        for (let s = 0; s < n; s++) { const d = H.discards[s]; if (d.length && d.every(x => isYaochu(kindOf(x.t)) && !x.taken)) nagashi.push(s); }
        if (nagashi.length) {
            for (const s of nagashi) for (let o = 0; o < n; o++) {
                if (o === s) continue;
                const amt = n === 2 ? (s === G.dealer ? 12000 : 8000) : (s === G.dealer || o === G.dealer ? 4000 : 2000);
                deltas[o] -= amt; deltas[s] += amt;
            }
        } else if (tenpai.length && tenpai.length < n) {
            const total = 1000 * (n - 1);
            const get = total / tenpai.length, pay = total / (n - tenpai.length);
            for (let s = 0; s < n; s++) deltas[s] += tenpai.includes(s) ? get : -pay;
        }
        endHand(G, { type: 'ryuukyoku', reason: '流局', tenpai, nagashi, deltas, renchan: tenpai.includes(G.dealer), honbaUp: true });
    }
    function abortive(G, reason) {
        if (G.H.pendingRiichi >= 0 && reason !== '四家立直') G.H.pendingRiichi = -1;
        endHand(G, { type: 'ryuukyoku', reason, tenpai: [], nagashi: [], deltas: new Array(G.n).fill(0), renchan: true, honbaUp: true, abortive: true });
    }
    function endHand(G, res) {
        const H = G.H;
        H.need = {}; H.react = null;
        for (let s = 0; s < G.n; s++) G.scores[s] += res.deltas[s];
        if (res.type === 'agari') G.kyoutaku = 0;
        res.hands = revealHands(G);
        res.ura = H.riichi.some(r => r.on) ? H.ura.slice(0, H.doraCount) : [];
        res.doraInd = H.ind.slice(0, H.doraCount);
        res.scores = G.scores.slice();
        // 次の局
        const lastWind = G.rules.length === 'east' ? 0 : 1;
        const isAllLast = G.wind === lastWind && G.handIdx === G.n - 1;
        let over = G.scores.some(v => v < 0);
        if (!over && isAllLast) {
            if (!res.renchan) over = true;
            else if (rankOf(G)[0] === G.dealer && !res.abortive) over = true; // オーラスの親がトップなら終わり
        }
        res.next = over ? null : nextHandInfo(G, res);
        H.result = res;
        ev(G, { e: 'end', type: res.type });
        if (over) finishGame(G);
    }
    function nextHandInfo(G, res) {
        let { wind, handIdx, dealer, honba } = G;
        if (res.renchan) honba++;
        else { honba = res.honbaUp ? honba + 1 : 0; dealer = (dealer + 1) % G.n; handIdx++; if (handIdx >= G.n) { handIdx = 0; wind++; } }
        return { wind, handIdx, dealer, honba };
    }
    // 順位（同点は親から近い席＝席番号の小さいほうが上）
    function rankOf(G) { return [...Array(G.n).keys()].sort((a, b) => G.scores[b] - G.scores[a] || a - b); }
    function finishGame(G) {
        const rank = rankOf(G);
        if (G.kyoutaku) { G.scores[rank[0]] += G.kyoutaku * 1000; G.kyoutaku = 0; }
        G.over = true;
        G.final = { rank: rankOf(G), scores: G.scores.slice() };
        ev(G, { e: 'gameover' });
    }
    // 結果を見終わったら次の局へ
    function nextHand(G) {
        if (G.over || !G.H || !G.H.result || !G.H.result.next) return false;
        Object.assign(G, G.H.result.next);
        startHand(G);
        return true;
    }

    // まだ決めていない人（鳴きの返事をした人は入らない）
    function pendingSeats(G) {
        const H = G.H;
        if (!H || H.result) return [];
        return Object.keys(H.need).map(Number).filter(s => !(H.react && H.react.answers[s]));
    }

    // ---------------- 見せる情報（その席の人に見えるものだけ） ----------------
    function view(G, seat) {
        const H = G.H, n = G.n;
        const pend = pendingSeats(G);
        const shown = !!H.result;
        return {
            rules: G.rules, n, seat, scores: G.scores.slice(), wind: G.wind, handIdx: G.handIdx, dealer: G.dealer, honba: G.honba, kyoutaku: G.kyoutaku,
            wallLeft: H.live.length, doraInd: H.ind.slice(0, H.doraCount), turn: H.turn, drawn: H.turn === seat ? H.drawn : null,
            hands: H.hands.map((h, s) => s === seat || shown ? h.slice() : h.length),
            melds: H.melds.map(m => m.map(x => ({ type: x.type, tiles: x.tiles.slice(), from: x.from, called: x.called }))),
            discards: H.discards.map(d => d.map(x => ({ ...x }))), kita: H.kita.map(k => k.slice()),
            riichi: H.riichi.map(r => r.on), waitingFor: pend,
            options: pend.includes(seat) ? JSON.parse(JSON.stringify(H.need[seat])) : null, react: H.react ? { from: H.react.from, t: H.react.t, chankan: H.react.chankan } : null,
            result: H.result ? JSON.parse(JSON.stringify(H.result)) : null,
            over: G.over, final: G.final ? JSON.parse(JSON.stringify(G.final)) : null,
            furiten: !H.result && H.hands[seat].length % 3 === 1 && handWaits(G, seat).length > 0 && isFuriten(G, seat),
            myWaits: H.result ? [] : (H.hands[seat].length % 3 === 1 ? handWaits(G, seat) : []),
            waitInfo: H.result || H.hands[seat].length % 3 !== 1 ? [] : waitInfo(G, seat),
            yakuHints: H.result ? [] : yakuHints(G, seat),
            // そろったのに役がない（ツモれない）
            noYaku: !H.result && H.turn === seat && H.drawn !== null && H.hands[seat].length % 3 === 2 && shanten(countsOf(H.hands[seat]), meldCount(H, seat)) === -1 && !(H.need[seat] && H.need[seat].tsumo)
        };
    }

    // ---------------- CPU ----------------
    // 見えている牌（自分の手・全員の捨て牌・鳴き・ドラ表示・抜き北）
    function visibleCounts(G, seat) {
        const H = G.H, c = countsOf(H.hands[seat]);
        for (let s = 0; s < G.n; s++) {
            for (const d of H.discards[s]) if (!d.taken) c[kindOf(d.t)]++;
            for (const m of H.melds[s]) for (const t of m.tiles) c[kindOf(t)]++;
            for (const t of H.kita[s]) c[kindOf(t)]++;
        }
        for (const t of H.ind.slice(0, H.doraCount)) c[kindOf(t)]++;
        return c;
    }
    function ukeire(c, melds, seen, n) {
        const s0 = shanten(c, melds);
        let total = 0;
        for (let k = 0; k < 34; k++) {
            if (n === 3 && SANMA_SKIP(k)) continue;
            const left = 4 - seen[k];
            if (left <= 0) continue;
            c[k]++;
            if (shanten(c, melds) < s0) total += left;
            c[k]--;
        }
        return total;
    }
    // 危ない度（ロンされやすさ）。riichiSeats: 立直している人
    function danger(G, seat, k, threats, seen) {
        const H = G.H;
        let d = 0;
        for (const o of threats) {
            const genbutsu = H.discards[o].some(x => kindOf(x.t) === k);
            let after = false;
            if (H.riichi[o].on) {
                const ri = H.discards[o].findIndex(x => x.riichi);
                // 立直のあとに、だれかが捨てて通った牌（同じ巡目のずれは気にしない、かんたんな見方）
                for (let s = 0; s < G.n; s++) if (H.discards[s].slice(s === o ? ri : Math.max(0, ri)).some(x => kindOf(x.t) === k)) after = true;
            }
            if (genbutsu || after) continue;
            if (k >= 27) { d += [0.6, 0.45, 0.15, 0.03, 0][Math.min(4, seen[k])]; continue; }
            const num = k % 9, base = k - num;
            const disc = x => H.discards[o].some(y => kindOf(y.t) === base + x);
            let suji = false;
            if (num <= 2) suji = disc(num + 3);
            else if (num >= 6) suji = disc(num - 3);
            else suji = disc(num - 3) && disc(num + 3);
            let v = num === 0 || num === 8 ? 0.55 : num === 1 || num === 7 ? 0.75 : 1;
            if (suji) v *= 0.35;
            if (seen[k] >= 3) v *= 0.5;
            d += v;
        }
        return d;
    }
    function tileValue(G, seat, t) {
        const H = G.H, k = kindOf(t);
        let v = 0;
        if (doraKinds(G).includes(k)) v += 1.2;
        if (isRedTile(t, G.rules)) v += 1;
        if (k >= 27) {
            const yakuhai = isDragon(k) || k === 27 + seatWind(G, seat) || k === 27 + G.wind;
            const cnt = H.hands[seat].filter(x => kindOf(x) === k).length;
            if (yakuhai && cnt >= 2) v += 1.5;
            else if (!yakuhai) v -= 0.4;
        } else if (k % 9 === 0 || k % 9 === 8) v -= 0.2;
        return v;
    }
    function hasYakuPath(G, seat, extraMeld) {
        // 鳴いても役があるか（役牌の刻子・断幺九・混一色／清一色）。かんたんな見方
        const H = G.H;
        const melds = H.melds[seat].concat(extraMeld ? [extraMeld] : []);
        const hand = H.hands[seat].filter(t => !(extraMeld && extraMeld.used.includes(t)));
        const sw = 27 + seatWind(G, seat), rw = 27 + G.wind;
        const yh = k => isDragon(k) || k === sw || k === rw;
        if (melds.some(m => m.type !== 'chi' && yh(kindOf(m.tiles[0])))) return true;
        const hc = countsOf(hand);
        for (let k = 27; k < 34; k++) if (yh(k) && hc[k] >= 2) return true;
        const all = hand.map(kindOf).concat(melds.flatMap(m => m.tiles.map(kindOf)));
        if (all.filter(isYaochu).length <= 1 && melds.every(m => m.tiles.every(t => !isYaochu(kindOf(t))))) return true;
        for (let su = 0; su < 3; su++) { const inSuit = all.filter(k => k >= 27 || suitOf(k) === su).length; if (inSuit >= all.length - 1 && melds.every(m => m.tiles.every(t => kindOf(t) >= 27 || suitOf(kindOf(t)) === su))) return true; }
        return false;
    }
    // level: 1 よわい / 2 ふつう / 3 つよい
    function ai(G, seat, level) {
        const H = G.H, o = H.need[seat];
        if (!o) return null;
        const L5 = Math.max(1, Math.min(5, level || 3));
        level = [0, 1, 1, 2, 3, 3][L5];
        const rnd = G.rng;
        if (H.react) {
            if (o.ron) return { type: 'ron' };
            const k = kindOf(H.react.t);
            const myMelds = meldCount(H, seat);
            const c = countsOf(H.hands[seat]);
            const sh = shanten(c, myMelds);
            const threats = [...Array(G.n).keys()].filter(s => s !== seat && H.riichi[s].on);
            if (threats.length && sh >= 1) return { type: 'pass' };
            const sw = 27 + seatWind(G, seat), rw = 27 + G.wind;
            const yakuhai = isDragon(k) || k === sw || k === rw;
            if (o.pon) {
                if (yakuhai && (level >= 2 || rnd() < 0.7)) return { type: 'pon' };
                if (level >= 2 && openCount(H, seat) + (sh <= 2 ? 1 : 0) > 0) {
                    const c2 = c.slice(); c2[k] -= 2;
                    const best = bestAfterCall(c2, myMelds + 1);
                    if (best < sh && hasYakuPath(G, seat, { type: 'pon', tiles: o.pon.concat([H.react.t]), used: o.pon })) return { type: 'pon' };
                }
            }
            if (o.chi.length && level >= 2 && (openCount(H, seat) > 0 || sh <= 2)) {
                for (const p of o.chi) {
                    const c2 = c.slice(); p.forEach(t => c2[kindOf(t)]--);
                    if (bestAfterCall(c2, myMelds + 1) < sh && hasYakuPath(G, seat, { type: 'chi', tiles: p.concat([H.react.t]), used: p })) return { type: 'chi', tiles: p };
                }
            }
            return { type: 'pass' };
        }
        // 自分の番
        if (o.tsumo) return { type: 'tsumo' };
        if (o.kyuushu) {
            const c = countsOf(H.hands[seat]); let y = 0; for (let k = 0; k < 34; k++) if (isYaochu(k) && c[k]) y++;
            if (y < 11 || level === 1) return { type: 'kyuushu' };
        }
        if (o.kita) return { type: 'kita' };
        const hand = H.hands[seat], melds = meldCount(H, seat);
        if (o.ankan.length && (level >= 2 || rnd() < 0.5)) {
            const k = o.ankan[0], c = countsOf(hand);
            const sh0 = Math.min(...o.discard.map(t => { c[kindOf(t)]--; const v = shanten(c, melds); c[kindOf(t)]++; return v; }));
            const c2 = c.slice(); c2[k] = 0;
            if (shanten(c2, melds + 1) <= sh0 || H.riichi[seat].on) return { type: 'ankan', kind: k };
        }
        if (o.kakan.length && level >= 2 && !H.riichi.some((r, s) => s !== seat && r.on)) return { type: 'kakan', tile: o.kakan[0] };
        if (H.riichi[seat].on) return { type: 'discard', tile: o.discard[0] };
        const seen = visibleCounts(G, seat);
        const c = countsOf(hand);
        const cands = [];
        const doneKind = new Set();
        for (const t of o.discard) {
            const k = kindOf(t);
            const key = k * 2 + (isRedTile(t, G.rules) ? 1 : 0);
            if (doneKind.has(key)) continue;
            doneKind.add(key);
            c[k]--;
            const sh = shanten(c, melds);
            const uk = level >= 2 ? ukeire(c, melds, seen, G.n) : 0;
            c[k]++;
            cands.push({ t, k, sh, uk });
        }
        const minSh = Math.min(...cands.map(x => x.sh));
        const threats = [...Array(G.n).keys()].filter(s => s !== seat && (H.riichi[s].on || (level >= 3 && openCount(H, s) >= 3)));
        // 守る: だれかが立直していて、自分はまだ遠い
        const defend = level >= 2 && threats.length && (minSh >= 2 || (level >= 3 && minSh >= 1 && H.live.length < (L5 === 5 ? 45 : 30)));
        // とてもよわい: ときどき、でたらめに切る
        if (L5 === 1 && !o.riichi.length && rnd() < 0.35) return { type: 'discard', tile: o.discard[Math.floor(rnd() * o.discard.length)] };
        let best = null, bestScore = -Infinity;
        for (const x of cands) {
            let score;
            if (defend) score = -danger(G, seat, x.k, threats, seen) * 100 - x.sh * 3 + x.uk * 0.05;
            else {
                score = -x.sh * 1000 + x.uk * (level >= 2 ? 1 : 0) - tileValue(G, seat, x.t) * (level >= 3 ? 3 : 1.5);
                if (level >= 3 && threats.length) score -= danger(G, seat, x.k, threats, seen) * (minSh === 0 ? 4 : 12);
                if (level === 1) score += rnd() * 2;
            }
            if (score > bestScore) { bestScore = score; best = x; }
        }
        // 立直できるなら立直（つよい: 待ちが少なく点が高いときは黙ってもよいが、かんたんに常に立直）
        if (o.riichi.length && !defend) {
            const r = o.riichi.find(t => t === best.t) ?? (level >= 2 ? o.riichi.slice().sort((a, b) => {
                const ua = (() => { c[kindOf(a)]--; const v = waitsCount(c, melds, seen, G.n); c[kindOf(a)]++; return v; })();
                const ub = (() => { c[kindOf(b)]--; const v = waitsCount(c, melds, seen, G.n); c[kindOf(b)]++; return v; })();
                return ub - ua;
            })[0] : undefined);
            if (r !== undefined) return { type: 'riichi', tile: r };
        }
        return { type: 'discard', tile: best.t };
    }
    function bestAfterCall(c, melds) {
        let best = 9;
        for (let k = 0; k < 34; k++) if (c[k]) { c[k]--; best = Math.min(best, shanten(c, melds)); c[k]++; }
        return best;
    }
    function waitsCount(c, melds, seen, n) { return waitsOf(c, melds, n).reduce((s, k) => s + Math.max(0, 4 - seen[k]), 0); }

    const api = {
        KIND_NAME, WIND_JP, kindOf, isRedTile, isYaochu, tileName, doraNext, countsOf,
        shanten, waitsOf, scoreHand, decompositions, yakuHints,
        newGame, act, nextHand, view, ai, rankOf, defaultRules, seatWind, pendingSeats,
        _refresh: G => setActNeed(G) // テスト用: 手を書きかえたあと、今の番の人の選べることを作り直す
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.MahjongEngine = api;
})(typeof window !== 'undefined' ? window : this);
