// 麻雀のルールのテスト（ブラウザなし）: 向聴数・点数（有名な手）・CPUどうしで何局も打って、牌がなくならない・点数の合計が合う・必ず終わる
const M = require('../client/mahjong-engine.js');
const { ok } = require('./lib');

// "123m456p11z" のような書き方 → 牌の番号。0m/0p/0s は赤5
function tiles(str) {
    const out = [], used = {};
    const re = /(\d+)([mpsz])/g;
    let x;
    while ((x = re.exec(str))) {
        for (const ch of x[1]) {
            const red = ch === '0';
            const num = red ? 5 : +ch;
            const base = { m: 0, p: 9, s: 18, z: 27 }[x[2]];
            const k = base + num - 1;
            let copy;
            if (red) copy = 0;
            else { used[k] = used[k] || (k === 4 || k === 13 || k === 22 ? 1 : 0); copy = used[k]++; }
            out.push(k * 4 + copy);
        }
    }
    return out;
}
const kinds = str => tiles(str).map(t => t >> 2);

// 点数（子のロン・ツモの合計）
function pts(sc, { dealer = false, tsumo = false } = {}) {
    if (!sc) return 0;
    const c = x => Math.ceil(x / 100) * 100;
    if (!tsumo) return c(sc.base * (dealer ? 6 : 4));
    return dealer ? c(sc.base * 2) * 3 : c(sc.base * 2) + c(sc.base) * 2;
}
function score(hand, win, opt = {}) {
    const all = tiles(hand + win);
    const c = M.countsOf(all);
    return M.scoreHand(Object.assign({ c, melds: opt.melds || [], win: kinds(win)[0], tsumo: false, seatWind: 1, roundWind: 0,
        dora: [], ura: [], red: all.filter(t => M.isRedTile(t, { red: true })).length, kita: 0, n: 4 }, opt));
}

module.exports = function mahjongTest() {
    console.log('■ 麻雀のルール');
    // 向聴数
    ok(M.shanten(M.countsOf(tiles('123m456p789s1122z')), 0) === 0, '向聴数: テンパイは0');
    ok(M.shanten(M.countsOf(tiles('123m456p789s11222z')), 0) === -1, '向聴数: 和了は-1');
    ok(M.shanten(M.countsOf(tiles('1199m1199p1199s1z')), 0) === 0, '向聴数: 七対子のテンパイ');
    ok(M.shanten(M.countsOf(tiles('19m19p19s1234567z')), 0) === 0, '向聴数: 国士無双の13面待ち');
    ok(M.shanten(M.countsOf(tiles('147m258p369s1234z')), 0) === 6, '向聴数: バラバラの手は6');
    ok(JSON.stringify(M.waitsOf(M.countsOf(tiles('1112345678999m')), 0, 4)) === JSON.stringify([0, 1, 2, 3, 4, 5, 6, 7, 8]), '待ち: 九蓮宝燈の9面待ち');
    ok(M.waitsOf(M.countsOf(tiles('1111m')), 3, 4).length === 0, '待ち: 自分で4枚持っている牌は待ちにならない');

    // 点数
    ok(pts(score('23m567m345p678p22s', '4m')) === 2000, '平和・断幺九 ロン 2翻30符 = 2000点');
    ok(pts(score('23m567m345p678p22s', '4m', { tsumo: true }), { tsumo: true }) === 2700, '平和・断幺九・ツモ 3翻20符 = 700/1300（合計2700点）');
    const chii = score('11m33m55p77p99s22z6z', '6z');
    ok(chii && chii.fu === 25 && chii.han === 2 && pts(chii) === 1600, '七対子 ロン 2翻25符 = 1600点');
    ok(pts(score('19m19p19s1234567z', '1m')) === 32000, '国士無双 = 役満32000点');
    ok(pts(score('19m19p19s1234567z', '1m'), { dealer: true }) === 48000, '親の役満 = 48000点');
    const chun = { type: 'pon', tiles: tiles('777z'), from: 0, called: 0 };
    ok(pts(score('234m456p78s11s', '9s', { melds: [chun] })) === 1000, '鳴いて中のみ ロン 1翻30符 = 1000点');
    const chi = { type: 'chi', tiles: tiles('234m'), from: 0, called: 0 };
    ok(score('456p678s33s19m', '1m', { melds: [chi] }) === null, '役がない手は和了れない');
    ok(pts(score('123456789m111z5m', '5m')) === 12000, '混一色・一気通貫・場風 6翻 = 跳満12000点');
    ok(score('111m333p555s777s9m', '9m', { tsumo: true }).yakuman === 1, '四暗刻（単騎ツモ）は役満');
    const sh = score('111m333p555s77s99m', '7s');
    ok(sh && sh.yakuman === 0 && sh.yaku.some(y => y[0] === '三暗刻') && sh.yaku.some(y => y[0] === '対々和'), 'シャンポンのロンは四暗刻にならない（三暗刻・対々和）');
    const dora = score('23m567m345p678p22s', '4m', { dora: [kinds('2s')[0]] });
    ok(dora && dora.han === 4 && pts(dora) === 7700, 'ドラ2つで4翻30符 = 7700点');
    const aka = score('23m067m345p678p22s', '4m');
    ok(aka && aka.yaku.some(y => y[0] === '赤ドラ' && y[1] === 1), '赤ドラを数える');
    ok(score('123m456p789s1122z', '2z', { seatWind: 1 }).yaku.some(y => y[0] === '自風 南'), '自風の刻子は役');
    const ryan = score('223344m556677p8s', '8s');
    ok(ryan && ryan.yaku.some(y => y[0] === '二盃口'), '二盃口');

    // CPUどうしで打つ（2・3・4人、強さいろいろ）＋ときどきランダムに鳴く人
    let games = 0, hands = 0, bad = 0, calls = 0, wins = 0, draws = 0, riichis = 0, kans = 0, kitas = 0;
    // 🀄 フリテンでもツモは上がれる・役のない待ちは「役なし」と出る・そろっても役がないと noYaku（2026-12-05）
    {
        const G = M.newGame({ n: 4 }), H = G.H, s = G.dealer;
        H.hands[s] = tiles('123p456p789s11z78m'); H.discards[s] = [{ t: tiles('9m')[0] }]; H.firstGo = false;
        H.hands[s].push(5 * 4 + 1); H.drawn = 5 * 4 + 1; H.turn = s; M._refresh(G);
        ok(M.view(G, s).options.tsumo === true, '麻雀: フリテンでも、待ちの牌をツモれば上がれる（鳴いていない手）');
        H.hands[s] = tiles('456p789s11z78m'); H.melds[s] = [{ type: 'chi', tiles: tiles('123p'), from: 3, called: tiles('1p')[0] }];
        H.hands[s].push(5 * 4 + 1); H.drawn = 5 * 4 + 1; M._refresh(G);
        const v = M.view(G, s); ok(v.options.tsumo === false && v.noYaku === true, '麻雀: 鳴いて役がない手は、そろってもツモれない（noYaku で知らせる）');
        H.hands[s].pop(); H.drawn = null; const w = M.view(G, s).waitInfo;
        ok(w.length === 2 && w.every(x => !x.ron && !x.tsumo), '麻雀: 待ちごとに、役があるか（ロン・ツモ）がわかる');
    }
    // 🀄 役の候補（2026-12-05）: ねらえそうな役と「あと何枚」・テンパイなら待ちごとの役
    {
        const G = M.newGame({ n: 4 }), H = G.H, s = G.dealer; H.firstGo = false; H.turn = (s + 1) % 4; H.drawn = null;
        const hint = (h, melds) => { H.hands[s] = tiles(h); H.melds[s] = melds || []; return M.view(G, s).yakuHints; };
        const find = (list, name) => list.find(y => y.name === name);
        let y = hint('234m567p345s77z19m');
        ok(find(y, '立直・門前ツモ') && find(y, '役牌 中') && find(y, '役牌 中').need === 1 && !find(y, '断幺九'), '麻雀: 役の候補（立直・役牌はあと1枚・遠い役は出さない） ' + JSON.stringify(y));
        y = hint('234m567p345s66s28m'); ok(find(y, '断幺九') && find(y, '断幺九').need === 0, '麻雀: 役の候補（断幺九ができている）');
        y = hint('456s678m22s58m', [{ type: 'chi', tiles: tiles('234p'), from: 3, called: tiles('2p')[0] }]);
        ok(!find(y, '立直・門前ツモ') && find(y, '断幺九'), '麻雀: 鳴いた手には立直を出さない・鳴いても断幺九');
        y = hint('456s678m22s19m', [{ type: 'chi', tiles: tiles('123p'), from: 3, called: tiles('1p')[0] }]);
        ok(Array.isArray(y) && !find(y, '断幺九') && !find(y, '立直・門前ツモ'), '麻雀: 幺九牌で鳴いたら断幺九は出さない');
        y = hint('123456789m11z55z'); ok(find(y, '混一色（萬子）') && find(y, '一気通貫') && find(y, '一気通貫').need === 0, '麻雀: 役の候補（混一色・一気通貫） ' + JSON.stringify(y));
        H.hands[s] = tiles('234m567p345s66s78m'); H.melds[s] = []; const w = M.view(G, s).waitInfo;
        const w6 = w.find(x => x.k === 5), w9 = w.find(x => x.k === 8);
        ok(w6 && w9 && w6.yaku.includes('断幺九') && !w9.yaku.includes('断幺九') && w9.yaku.includes('平和'), '麻雀: テンパイなら、待ちごとに上がったときの役がわかる ' + JSON.stringify(w));
    }
    const started = Date.now();
    const seed = s => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (const n of [4, 3, 2]) {
        for (let g = 0; g < (n === 4 ? 14 : 8); g++) {
            const rng = seed(1000 + g * 7 + n);
            const G = M.newGame({ n, length: g % 2 ? 'east' : 'south' }, rng);
            const total = n === 3 ? 108 : 136;
            const start = n === 3 ? 35000 : 25000;
            let steps = 0;
            while (!G.over && steps < 20000) {
                steps++;
                const H = G.H;
                // 牌の数の確かめ
                const cnt = H.live.length + H.rinshan.length + H.ind.length + H.ura.length
                    + H.hands.reduce((s, h) => s + h.length, 0) + H.melds.reduce((s, ms) => s + ms.reduce((a, m) => a + m.tiles.length, 0), 0)
                    + H.discards.reduce((s, d) => s + d.filter(x => !x.taken).length, 0) + H.kita.reduce((s, k) => s + k.length, 0);
                if (cnt !== total) { bad++; console.log('  牌の数がおかしい', cnt); break; }
                const sum = G.scores.reduce((a, b) => a + b, 0) + G.kyoutaku * 1000;
                if (sum !== start * n) { bad++; console.log('  点数の合計がおかしい', sum); break; }
                if (H.result) { hands++; if (H.result.type === 'agari') wins++; else draws++; M.nextHand(G); continue; }
                const seats = Object.keys(H.need).map(Number);
                if (!seats.length) { bad++; console.log('  だれも決められない'); break; }
                for (const s of seats) {
                    if (!G.H.need[s]) continue;
                    const o = G.H.need[s];
                    let a;
                    if (s === 1 && rng() < 0.5) {
                        // ランダムに鳴いたりカンしたりする人（いろいろな場面を通すため）
                        if (o.pon && rng() < 0.6) a = { type: 'pon' };
                        else if (o.chi && o.chi.length && rng() < 0.6) a = { type: 'chi', tiles: o.chi[0] };
                        else if (o.kan && rng() < 0.5) a = { type: 'kan' };
                        else if (o.kakan && o.kakan.length) a = { type: 'kakan', tile: o.kakan[0] };
                        else if (o.ankan && o.ankan.length) a = { type: 'ankan', kind: o.ankan[0] };
                    }
                    a = a || M.ai(G, s, 1 + ((s + g) % 3));
                    if (a.type === 'pon' || a.type === 'chi' || a.type === 'kan') calls++;
                    if (a.type === 'riichi') riichis++;
                    if (a.type === 'ankan' || a.type === 'kakan' || a.type === 'kan') kans++;
                    if (a.type === 'kita') kitas++;
                    if (!M.act(G, s, a)) { bad++; console.log('  CPUの行動が通らない', JSON.stringify(a)); break; }
                    if (G.H.result) break;
                }
                if (bad) break;
            }
            if (!G.over) { bad++; console.log('  対局が終わらない', n, steps); }
            if (G.final && G.final.scores.reduce((a, b) => a + b, 0) !== start * n) { bad++; console.log('  最後の点数の合計がおかしい'); }
            games++;
            if (bad) break;
        }
        if (bad) break;
    }
    const sec = (Date.now() - started) / 1000;
    ok(bad === 0, `CPUどうしで${games}半荘・${hands}局（和了${wins}・流局${draws}・鳴き${calls}・立直${riichis}・カン${kans}・北抜き${kitas}）: 牌の数・点数の合計が合い、必ず終わる（${sec.toFixed(1)}秒）`);
    ok(wins > hands * 0.4 && calls > 0 && riichis > 0 && kans > 0 && kitas > 0, '和了・鳴き・立直・カン・北抜きがどれも起きる');
};
