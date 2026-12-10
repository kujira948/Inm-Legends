// =====================================================================
// 🌟 スター・実績（全部の世界）・📅 デイリーミッション・⏱ 遊んだ時間・🏆 ランキングの点
//   スター: 全部の世界で使える共通のお金。実績（難しさ ★1〜★4）とデイリーミッションでもらえる
//           使い道: 🎨 スキン（全部の世界の見た目・skins.js）
//           農園の実績は 🍀実りの葉（農園のスキルツリーで使う・idle.js）がもらえるので、スターは少なめ（FARM_STARS）
//   実績: いなむー（progress.js）・キング（td.js）・農園（idle.js）は、それぞれのファイルの実績に難しさをつける
//         将棋・チェス・麻雀・リバーシ・ブロック・リズムの実績はここ（ACH_NEW）。それぞれ約20個
//   ゲームからは Meta.emit(ゲーム, 出来事, データ) で知らせる → 記録（inamu_gstats）を数えて、実績とミッションを確かめる
//   デイリー: 日本時間で毎日10個（日付で決まる）。1つずつ報酬、全部で🌟ボーナス
//   遊んだ時間: その世界を開いていて、1分半以内に操作したときだけ数える
//   ランキングの点: 遊んだ時間・実績・勝ち・クリアから計算して、サーバーに送る（score_report）
// =====================================================================
(function () {
    'use strict';
    const K = { stars: 'inamu_stars', gs: 'inamu_gstats', daily: 'inamu_daily', weekly: 'inamu_weekly', play: 'inamu_playtime', login: 'inamu_daily_bonus', reward: 'inamu_daily_reward' };
    // 🗓 ログインカレンダー（2026-12-08・前は7日でひとまわりのデイリーボーナス）: 1日1回、はじめて開いたとき、その日のマスの🌟をもらう。休んだ日のマスはもらえないだけで、最初には戻らない
    //   ふつう50・土日100・10日と20日200・月の最後の日300。その月に来た日数（CAL_N）でも もらえる
    const CAL_N = [[5, 100], [10, 200], [15, 300], [20, 400], [25, 500]];
    const calDays = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(), calWd = (ym, d) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1, d)).getUTCDay();
    const calPrize = (ym, d) => d === calDays(ym) ? 300 : d === 10 || d === 20 ? 200 : calWd(ym, d) % 6 === 0 ? 100 : 50;
    // 🎮 あそびのごほうび（2026-12-01）: ゲームを1回遊び終わるたびに 🌟（勝ち・クリアは多め）。1日 150 まで
    const PLAY_REWARD = { play: 3, win: 6 }, PLAY_REWARD_MAX = 150;
    const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
    const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const TIER_STARS = [0, 5, 15, 40, 100];
    const FARM_STARS = [0, 1, 3, 8, 20];
    const starOf = a => (/^farm:/.test(a.key) ? FARM_STARS : TIER_STARS)[a.tier];
    const TIER_SCORE = [0, 10, 30, 80, 200];
    const SCORE_VER = 4; // 2026-12-10 3: √ をやめて、いつも同じだけ増える / 4: 農園は遊んだ時間と実績だけ // 点の計算を変えたら上げる（サーバーは前の版の点を0にもどす）
    const GENRE_GAMES = { inamu: ['king', 'farm', 'colony', 'deep'], table: ['shogi', 'chess', 'mahjong', 'reversi'], block: ['block'], rhythm: ['rhythm'], study: ['study'] }; // サーバーの SCORE_GENRES と同じ。📚 勉強も点になる（2026-12-10） // 🕯 灯の底は いなむー系（2026-12-05） // 🥤 いなむーレジェンズは遊べなくした（2026-12-02・記録は残す）
    const GAME_NAMES = { inamu: '🥤 いなむーレジェンズ', king: '🏰 キングディフェンス', farm: '🌾 いなむー農園', colony: '🏕 いなむ～', shogi: '☗ 将棋', chess: '♟ チェス', mahjong: '🀄 麻雀', reversi: '⚫ リバーシ', block: '🟦 ブロック', rhythm: '🎵 リズム' , deep: '🕯 灯の底' };
    const SCORE_K = 3; // 🏆 もとの点1で3点（1分遊ぶと3点）
    const GAME_ORDER = ['king', 'farm', 'colony', 'deep', 'shogi', 'chess', 'mahjong', 'reversi', 'block', 'rhythm'];
    const SCORE_ORDER = GAME_ORDER.concat('study'); // 🏆 点のある世界（📚 勉強は実績がないので GAME_ORDER には入れない）
    const jstDate = (t) => new Date((t || Date.now()) + 9 * 3600 * 1000);
    const today = () => jstDate().toISOString().slice(0, 10);
    // 週（月曜はじまり・日本時間）
    const weekId = () => { const d = jstDate(); const day = (d.getUTCDay() + 6) % 7; const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)); return m.toISOString().slice(0, 10); };

    // ---------------- 前からある実績の難しさ ----------------
    const TIERS_OLD = {
        inamu: { first_game: 1, first_win: 1, online: 1, online10: 3, merge1: 1, merge100: 2, secret1: 1, secret10: 2, secretAll: 4, final: 3, throw50: 1, kill500: 2, cpu3: 2, cpu5: 3, cpu8: 4, cpu10: 4, streak3: 2, fast: 3, wall: 3, comeback: 3, sudden: 2, many: 2, event: 2, boss5: 3, boss10: 4, mission10: 2 },
        king: { first_wave: 1, wave10: 1, boss1: 2, clear: 2, star3: 3, hard: 3, all_maps: 4, max5: 3, thunder10: 3, wave50: 4, rich: 2 },
        farm: { rice1: 1, rice2: 1, rice3: 2, rice4: 3, rice5: 4, own1: 1, own2: 1, own3: 2, own4: 3, own5: 4, tap1: 1, tap2: 2, tap3: 3, gold1: 1, gold2: 2, gold3: 3, reb1: 2, reb2: 3, seed1: 2, lab: 3, res1: 3, chal1: 2, chal5: 4, ten1: 4 }
    };

    // ---------------- 新しい実績（将棋・チェス・麻雀・リバーシ・ブロック・リズム） ----------------
    // [id, 名前, 説明, ★, 条件(G)]
    const boardAch = (jp, piece) => [
        ['play1', `はじめての${jp}`, '1回対局する（交代で遊ぶ以外）', 1, G => G.played >= 1],
        ['win1', '初勝利', '1回勝つ', 1, G => G.wins >= 1],
        ['cpu1', 'CPU見習い', '「とてもよわい」CPUに勝つ', 1, G => G.cpuBest >= 1],
        ['cpu2', 'CPU修行', '「よわい」CPUに勝つ', 1, G => G.cpuBest >= 2],
        ['cpu3', 'CPUハンター', '「ふつう」CPUに勝つ', 2, G => G.cpuBest >= 3],
        ['cpu4', '強敵撃破', '「つよい」CPUに勝つ', 3, G => G.cpuBest >= 4],
        ['cpu5', `${piece}の頂点`, '「さいきょう」CPUに勝つ', 4, G => G.cpuBest >= 5],
        ['play10', '対局好き', '10回対局する', 1, G => G.played >= 10],
        ['play100', `${jp}の虫`, '100回対局する', 3, G => G.played >= 100],
        ['win10', '10勝', '合わせて10回勝つ', 2, G => G.wins >= 10],
        ['win50', '50勝', '合わせて50回勝つ', 3, G => G.wins >= 50],
        ['win100', '100勝', '合わせて100回勝つ', 4, G => G.wins >= 100],
        ['online1', 'オンライン対局', 'ほかの人と対局する', 1, G => G.online >= 1],
        ['onwin1', 'オンライン初勝利', 'ほかの人に勝つ', 2, G => G.onlineWins >= 1],
        ['onwin10', 'オンラインの強者', 'ほかの人に10回勝つ', 3, G => G.onlineWins >= 10],
        ['multi1', '十字の盤', '3人・4人で対局する', 1, G => G.multiPlayed >= 1],
        ['multiw', '最後の1人', '3人・4人の対局で勝つ', 2, G => G.multiWins >= 1],
        ['streak3', '3連勝', '3回続けて勝つ', 2, G => G.bestStreak >= 3],
        ['streak5', '5連勝', '5回続けて勝つ', 3, G => G.bestStreak >= 5],
        ['fast', '速攻', '2人の対局で、合わせて50手以内に勝つ', 3, G => G.fastWin > 0 && G.fastWin <= 50],
        ['draw', '痛み分け', '引き分けになる', 2, G => G.draws >= 1],
        // 🏅 2026-11-29 に20こ追加
        ['play30', `${jp}の常連`, '30回対局する', 2, G => G.played >= 30],
        ['play300', `${jp}ひとすじ`, '300回対局する', 4, G => G.played >= 300],
        ['win25', '25勝', '合わせて25回勝つ', 2, G => G.wins >= 25],
        ['win200', '200勝', '合わせて200回勝つ', 4, G => G.wins >= 200],
        ['cpuw10', 'CPUキラー', 'CPUに合わせて10回勝つ', 2, G => (G.cpuWins || 0) >= 10],
        ['cpu3x5', '「ふつう」は卒業', '「ふつう」CPUに5回勝つ', 2, G => (G.cpuW3 || 0) >= 5],
        ['cpu4x5', '強敵の天敵', '「つよい」CPUに5回勝つ', 3, G => (G.cpuW4 || 0) >= 5],
        ['cpu5x3', '最強をこえる', '「さいきょう」CPUに3回勝つ', 4, G => (G.cpuW5 || 0) >= 3],
        ['cpu5x10', `真の${piece}`, '「さいきょう」CPUに10回勝つ', 4, G => (G.cpuW5 || 0) >= 10],
        ['cpuall', '全員に勝った', '5つの強さのCPUすべてに勝つ', 3, G => [1, 2, 3, 4, 5].every(l => G['cpuW' + l])],
        ['online10', 'オンラインの常連', 'ほかの人と10回対局する', 2, G => G.online >= 10],
        ['online50', 'オンラインの住人', 'ほかの人と50回対局する', 3, G => G.online >= 50],
        ['onwin30', 'オンラインの王者', 'ほかの人に30回勝つ', 4, G => G.onlineWins >= 30],
        ['multi10', '十字の常連', '3人・4人で10回対局する', 2, G => G.multiPlayed >= 10],
        ['multiw5', '乱戦の勝者', '3人・4人の対局で5回勝つ', 3, G => G.multiWins >= 5],
        ['streak10', '10連勝', '10回続けて勝つ', 4, G => G.bestStreak >= 10],
        ['fast30', '電光石火', '2人の対局で、合わせて30手以内に勝つ', 4, G => G.fastWin > 0 && G.fastWin <= 30],
        ['long150', '粘り勝ち', '2人の対局で、合わせて150手以上かかって勝つ', 3, G => (G.longWin || 0) >= 150],
        ['draw5', '引き分けの名手', '引き分けを5回', 3, G => G.draws >= 5],
        ['lose10', '七転び八起き', '合わせて10回負ける（負けるほど強くなる）', 1, G => (G.losses || 0) >= 10]
    ];
    const SONG5 = ['march', 'cola', 'secret', 'matsuri', 'neon'];
    const ACH_NEW = {
        // 🕯 灯の底（2026-12-05）
        deep: [
            ['play1', '初めての灯', '1回出発する', 1, G => G.played >= 1],
            ['play10', '底へ通う', '10回出発する', 1, G => G.played >= 10],
            ['play50', '灯もりの日々', '50回出発する', 3, G => G.played >= 50],
            ['min3', '三分の灯', '1回で3分耐える', 1, G => G.bestSec >= 180],
            ['min5', '番人の前', '1回で5分耐える', 2, G => G.bestSec >= 300],
            ['boss1', '番人撃破', 'ぬしを1体倒す', 2, G => G.bosses >= 1],
            ['clear1', '夜明け', '底の主を倒して夜明けにたどり着く', 3, G => G.clears >= 1],
            ['clear5', '夜明けの常連', '夜明けに5回たどり着く', 4, G => G.clears >= 5],
            ['parry1', '初めてのパリィ', 'パリィを決める', 1, G => G.parries >= 1],
            ['parry100', '受け流しの達人', 'パリィを合わせて100回', 2, G => G.parries >= 100],
            ['parry1000', '受け流しの神', 'パリィを合わせて1000回', 4, G => G.parries >= 1000],
            ['back1', '不意打ち', '後ろから攻撃する', 1, G => G.backs >= 1],
            ['back300', '影の刃', '不意打ちを合わせて300回', 3, G => G.backs >= 300],
            ['mikiri50', '見切りの達人', '見切りを合わせて50回', 2, G => G.mikiri >= 50],
            ['kill500', '地底の狩人', '敵を合わせて500匹倒す', 1, G => G.kills >= 500],
            ['kill5000', '地底の掃除屋', '敵を合わせて5000匹倒す', 3, G => G.kills >= 5000],
            ['mikiri300', '見切りの名人', '見切りを合わせて300回', 3, G => G.mikiri >= 300],
            ['clear20', '夜明けの守り手', '夜明けに20回たどり着く', 4, G => G.clears >= 20],
            ['parry20', '受け流しの夜', '1回で20回パリィする', 2, G => G.bestParry >= 20],
            ['diff2', '難しい夜明け', '難しさ「難しい」で夜明けにたどり着く', 3, G => G.bestDiff >= 2],
            ['elite100', '強敵ハンター', '強敵を合わせて100体倒す', 3, G => G.elites >= 100],
            ['boss10', 'ぬし狩り', 'ぬしを合わせて10体倒す', 3, G => G.bosses >= 10],
            ['elite30', '強敵狩り', '強敵を合わせて30体倒す', 2, G => G.elites >= 30],
            ['diff3', 'とても難しい夜明け', '難しさ「とても難しい」で夜明けにたどり着く', 4, G => G.bestDiff >= 3],
            ['diff4', '地獄の夜明け', '難しさ「地獄」で夜明けにたどり着く', 4, G => G.bestDiff >= 4]
        ],
        // 🏕 いなむ～（2026-12-02）: bestDays は1つのマップで守りきった夜の多さ。ほかは1つのマップでの数（いちばん多いとき）
        colony: [
            ['night1', 'はじめての夜', '夜を1回守りきる', 1, G => G.bestDays >= 1],
            ['night3', '3日目の朝', '1つのマップで夜を3回守る', 1, G => G.bestDays >= 3],
            ['night5', '5回の夜', '1つのマップで夜を5回守る', 2, G => G.bestDays >= 5],
            ['night10', '10回の夜', '1つのマップで夜を10回守る', 2, G => G.bestDays >= 10],
            ['night15', '15回の夜', '1つのマップで夜を15回守る', 3, G => G.bestDays >= 15],
            ['night20', '20回の夜', '1つのマップで夜を20回守る', 3, G => G.bestDays >= 20],
            ['night30', '30回の夜', '1つのマップで夜を30回守る', 4, G => G.bestDays >= 30],
            ['night50', '50回の夜', '1つのマップで夜を50回守る', 4, G => G.bestDays >= 50],
            ['nights20', '夜の番人', '合わせて20回の夜を守る', 2, G => G.nights >= 20],
            ['nights100', '夜の王', '合わせて100回の夜を守る', 3, G => G.nights >= 100],
            ['ppl5', '5人の村', '5人になる', 1, G => G.maxPpl >= 5],
            ['ppl10', '10人の村', '10人になる', 2, G => G.maxPpl >= 10],
            ['ppl20', '20人の町', '20人になる', 3, G => G.maxPpl >= 20],
            ['ppl30', '30人の都', '30人になる', 4, G => G.maxPpl >= 30],
            ['built20', '大工さん', '1つのマップで20こ建てる', 1, G => G.built >= 20],
            ['built100', '建築家', '1つのマップで100こ建てる', 2, G => G.built >= 100],
            ['built300', '城のような村', '1つのマップで300こ建てる', 3, G => G.built >= 300],
            ['kill50', 'モンスター退治', '1つのマップで50体たおす', 1, G => G.kills >= 50],
            ['kill300', '守りの達人', '1つのマップで300体たおす', 2, G => G.kills >= 300],
            ['kill1000', '最強の村', '1つのマップで1000体たおす', 3, G => G.kills >= 1000],
            ['boss1', 'まおうをたおした', 'まおうをたおす', 3, G => G.boss >= 1],
            ['boss5', 'まおうハンター', '1つのマップで まおうを5回たおす', 4, G => G.boss >= 5],
            ['res3', '研究者', '研究を3つする', 2, G => G.research >= 3],
            ['resAll', '大発明家', '研究を全部する', 3, G => G.research >= 8],
            ['craft5', '武器職人', '武器を5こ作る', 2, G => G.crafted >= 5],
            ['sold1000', '商売上手', '1つのマップで💰1000ぶん売る', 2, G => G.sold >= 1000]
        ],
        shogi: boardAch('将棋', '名人'),
        chess: boardAch('チェス', 'グランドマスター'),
        mahjong: [
            ['play1', 'はじめての麻雀', '最後まで1回遊ぶ（交代で遊ぶ以外）', 1, G => G.played >= 1],
            ['agari1', '初和了', '1回和了る', 1, G => G.agari >= 1],
            ['tsumo', 'ツモ！', 'ツモで和了る', 1, G => G.tsumo >= 1],
            ['riichi', 'リーチ一発…？', 'リーチして和了る', 1, G => G.riichiWin >= 1],
            ['top1', '初トップ', '1位になる', 2, G => G.tops >= 1],
            ['top10', 'トップ常連', '1位に10回なる', 3, G => G.tops >= 10],
            ['top5', '雀聖', '「さいきょう」CPUと遊んで1位になる', 4, G => G.topCpu5 >= 1],
            ['agari100', '和了100回', '合わせて100回和了る', 3, G => G.agari >= 100],
            ['mangan', '満貫', '5翻以上で和了る', 2, G => G.maxHan >= 5],
            ['haneman', '跳満', '6翻以上で和了る', 3, G => G.maxHan >= 6],
            ['baiman', '倍満', '8翻以上で和了る', 3, G => G.maxHan >= 8],
            ['sanbai', '三倍満', '11翻以上で和了る', 4, G => G.maxHan >= 11],
            ['yakuman', '役満！', '役満で和了る', 4, G => G.yakuman >= 1],
            ['chiitoi', '七対子', '七対子で和了る', 2, G => G.y_七対子],
            ['honitsu', '混一色', '混一色で和了る', 2, G => G.y_混一色],
            ['chinitsu', '清一色', '清一色で和了る', 3, G => G.y_清一色],
            ['toitoi', '対々和', '対々和で和了る', 2, G => G.y_対々和],
            ['ittsu', '一気通貫', '一気通貫で和了る', 2, G => G.y_一気通貫],
            ['sanshoku', '三色同順', '三色同順で和了る', 2, G => G.y_三色同順],
            ['sanma', '三人麻雀', '3人で遊ぶ', 1, G => G.sanma >= 1],
            ['online', 'オンライン卓', 'ほかの人と遊ぶ', 1, G => G.online >= 1],
            // 🏅 2026-11-29 に20こ追加
            ['play10', '麻雀好き', '最後まで10回遊ぶ', 1, G => G.played >= 10],
            ['play50', '卓の主', '最後まで50回遊ぶ', 3, G => G.played >= 50],
            ['top3', 'トップ3回', '1位に3回なる', 2, G => G.tops >= 3],
            ['top30', 'トップの帝王', '1位に30回なる', 4, G => G.tops >= 30],
            ['agari10', '和了10回', '合わせて10回和了る', 1, G => G.agari >= 10],
            ['agari300', '和了300回', '合わせて300回和了る', 4, G => G.agari >= 300],
            ['tsumo30', 'ツモの達人', 'ツモで30回和了る', 2, G => G.tsumo >= 30],
            ['ron30', 'ロンの達人', 'ロンで30回和了る', 2, G => G.ron >= 30],
            ['riichi10', 'リーチの鬼', 'リーチして10回和了る', 2, G => G.riichiWin >= 10],
            ['yakuman3', '役満3回', '役満で3回和了る', 4, G => G.yakuman >= 3],
            ['pinfu', '平和', '平和で和了る', 1, G => G.y_平和],
            ['tanyao', '断幺九', '断幺九で和了る', 1, G => G.y_断幺九],
            ['iipeiko', '一盃口', '一盃口で和了る', 1, G => G.y_一盃口],
            ['yakuhai', '役牌', '役牌（白・發・中）で和了る', 1, G => G['y_役牌 白'] || G['y_役牌 發'] || G['y_役牌 中']],
            ['chanta', '混全帯幺九', '混全帯幺九で和了る', 3, G => G.y_混全帯幺九],
            ['junchan', '純全帯幺九', '純全帯幺九で和了る', 3, G => G.y_純全帯幺九],
            ['ryanpeiko', '二盃口', '二盃口で和了る', 4, G => G.y_二盃口],
            ['shosangen', '小三元', '小三元で和了る', 3, G => G.y_小三元],
            ['sananko', '三暗刻', '三暗刻で和了る', 3, G => G.y_三暗刻],
            ['haitei', '海底摸月', '最後の牌をツモって和了る', 3, G => G.y_海底摸月]
        ],
        reversi: [
            ['play1', 'はじめてのリバーシ', '1回対局する（交代で遊ぶ以外）', 1, G => G.played >= 1],
            ['win1', '初勝利', '1回勝つ', 1, G => G.wins >= 1],
            ['cpu1', 'CPU見習い', '「とてもよわい」CPUに勝つ', 1, G => G.cpuBest >= 1],
            ['cpu2', 'CPU修行', '「よわい」CPUに勝つ', 1, G => G.cpuBest >= 2],
            ['cpu3', 'CPUハンター', '「ふつう」CPUに勝つ', 2, G => G.cpuBest >= 3],
            ['cpu4', '強敵撃破', '「つよい」CPUに勝つ', 3, G => G.cpuBest >= 4],
            ['cpu5', '盤上の王', '「さいきょう」CPUに勝つ', 4, G => G.cpuBest >= 5],
            ['play10', 'リバーシ好き', '10回対局する', 1, G => G.played >= 10],
            ['play100', '石の虫', '100回対局する', 3, G => G.played >= 100],
            ['win10', '10勝', '合わせて10回勝つ', 2, G => G.wins >= 10],
            ['win50', '50勝', '合わせて50回勝つ', 3, G => G.wins >= 50],
            ['online1', 'オンライン対局', 'ほかの人と対局する', 1, G => G.online >= 1],
            ['onwin1', 'オンライン初勝利', 'ほかの人に勝つ', 2, G => G.onlineWins >= 1],
            ['perfect', 'パーフェクト', '相手の石を0にして勝つ', 4, G => G.perfect >= 1],
            ['big', '圧勝', '40個以上の差で勝つ', 2, G => G.bigWin >= 1],
            ['close', '接戦', '2個以内の差で勝つ', 2, G => G.closeWin >= 1],
            ['disc50', '石の海', '自分の石を50個以上にして勝つ', 2, G => G.maxDiscs >= 50],
            ['streak3', '3連勝', '3回続けて勝つ', 2, G => G.bestStreak >= 3],
            ['streak5', '5連勝', '5回続けて勝つ', 3, G => G.bestStreak >= 5],
            ['draw', '引き分け', '32対32', 3, G => G.draws >= 1],
            // 🏅 2026-11-29 に20こ追加
            ['play30', 'リバーシの常連', '30回対局する', 2, G => G.played >= 30],
            ['play300', '石ひとすじ', '300回対局する', 4, G => G.played >= 300],
            ['win25', '25勝', '合わせて25回勝つ', 2, G => G.wins >= 25],
            ['win100', '100勝', '合わせて100回勝つ', 3, G => G.wins >= 100],
            ['win200', '200勝', '合わせて200回勝つ', 4, G => G.wins >= 200],
            ['online10', 'オンラインの常連', 'ほかの人と10回対局する', 2, G => G.online >= 10],
            ['onwin10', 'オンラインの強者', 'ほかの人に10回勝つ', 3, G => G.onlineWins >= 10],
            ['onwin30', 'オンラインの王者', 'ほかの人に30回勝つ', 4, G => G.onlineWins >= 30],
            ['cpu3x5', '「ふつう」は卒業', '「ふつう」CPUに5回勝つ', 2, G => (G.cpuW3 || 0) >= 5],
            ['cpu4x5', '強敵の天敵', '「つよい」CPUに5回勝つ', 3, G => (G.cpuW4 || 0) >= 5],
            ['cpu5x3', '最強をこえる', '「さいきょう」CPUに3回勝つ', 4, G => (G.cpuW5 || 0) >= 3],
            ['cpuall', '全員に勝った', '5つの強さのCPUすべてに勝つ', 3, G => [1, 2, 3, 4, 5].every(l => G['cpuW' + l])],
            ['streak10', '10連勝', '10回続けて勝つ', 4, G => G.bestStreak >= 10],
            ['perfect3', 'パーフェクト3回', '相手の石を0にして3回勝つ', 4, G => G.perfect >= 3],
            ['big5', '圧勝の名人', '40個以上の差で5回勝つ', 3, G => G.bigWin >= 5],
            ['close5', '接戦の名人', '2個以内の差で5回勝つ', 3, G => G.closeWin >= 5],
            ['disc60', 'ほとんど自分の色', '自分の石を60個以上にして勝つ', 3, G => G.maxDiscs >= 60],
            ['margin50', '大差', '50個以上の差で勝つ', 3, G => (G.maxMargin || 0) >= 50],
            ['lose10', '七転び八起き', '合わせて10回負ける（負けるほど強くなる）', 1, G => (G.losses || 0) >= 10],
            ['draw3', '引き分け3回', '32対32を3回', 4, G => G.draws >= 3]
        ],
        block: [
            ['l40', 'はじめての40ライン', '40ラインを最後まで', 1, G => G.l40done >= 1],
            ['l40_3', '3分の壁', '40ラインを3分以内', 2, G => G.l40best > 0 && G.l40best <= 180],
            ['l40_2', '2分の壁', '40ラインを2分以内', 3, G => G.l40best > 0 && G.l40best <= 120],
            ['l40_90', '1分半の壁', '40ラインを1分30秒以内', 3, G => G.l40best > 0 && G.l40best <= 90],
            ['l40_1', '1分の壁', '40ラインを1分以内', 4, G => G.l40best > 0 && G.l40best <= 60],
            ['lines100', '100ライン', '合わせて100ライン消す', 1, G => G.lines >= 100],
            ['lines1000', '1000ライン', '合わせて1000ライン消す', 2, G => G.lines >= 1000],
            ['lines10000', '10000ライン', '合わせて10000ライン消す', 4, G => G.lines >= 10000],
            ['quad1', 'クアッド', '4列いっぺんに消す', 1, G => G.quads >= 1],
            ['quad50', 'クアッド職人', 'クアッドを50回', 3, G => G.quads >= 50],
            ['tspin', 'Tスピン', 'Tスピンで消す', 2, G => G.tspins >= 1],
            ['tsd', 'Tスピンダブル', 'Tスピンで2列消す', 3, G => G.tsd >= 1],
            ['tst', 'Tスピントリプル', 'Tスピンで3列消す', 4, G => G.tst >= 1],
            ['pc', '全消し', '盤のブロックを全部消す', 3, G => G.pcs >= 1],
            ['ren5', '5REN', '5回続けて消す', 2, G => G.maxCombo >= 5],
            ['ren10', '10REN', '10回続けて消す', 3, G => G.maxCombo >= 10],
            ['b2b', 'B2B', 'クアッドかTスピンを続けて決める', 2, G => G.b2bs >= 1],
            ['cpu1', 'CPUに勝つ', 'CPUバトルで勝つ', 1, G => G.cpuWins >= 1],
            ['cpu5', '最強を倒す', '「さいきょう」CPUに勝つ', 4, G => G.cpuBest >= 5],
            ['cpu3x', '3対1', 'CPU3体のバトルで勝つ', 3, G => G.multiCpuWin >= 1],
            ['online', 'オンラインの勝者', 'オンラインのバトルで勝つ', 2, G => G.onlineWins >= 1],
            ['end10k', 'エンドレス 1万点', 'エンドレスで10,000点', 2, G => G.endlessBest >= 10000],
            ['end100k', 'エンドレス 10万点', 'エンドレスで100,000点', 4, G => G.endlessBest >= 100000],
            // 🏅 2026-11-29 に20こ追加
            ['l40_10', '40ラインの常連', '40ラインを10回最後まで', 2, G => G.l40done >= 10],
            ['l40_150', '2分30秒の壁', '40ラインを2分30秒以内', 2, G => G.l40best > 0 && G.l40best <= 150],
            ['l40_45', '45秒の壁', '40ラインを45秒以内', 4, G => G.l40best > 0 && G.l40best <= 45],
            ['lines5000', '5000ライン', '合わせて5000ライン消す', 3, G => G.lines >= 5000],
            ['lines30000', '30000ライン', '合わせて30000ライン消す', 4, G => G.lines >= 30000],
            ['quad10', 'クアッド10回', 'クアッドを10回', 2, G => G.quads >= 10],
            ['quad200', 'クアッドの神', 'クアッドを200回', 4, G => G.quads >= 200],
            ['tspin10', 'Tスピン10回', 'Tスピンで10回消す', 2, G => G.tspins >= 10],
            ['tsd10', 'Tスピンダブル職人', 'Tスピンダブルを10回', 3, G => G.tsd >= 10],
            ['tsd50', 'Tスピンダブルの神', 'Tスピンダブルを50回', 4, G => G.tsd >= 50],
            ['tst5', 'Tスピントリプル職人', 'Tスピントリプルを5回', 4, G => G.tst >= 5],
            ['pc5', '全消しの名人', '全消しを5回', 4, G => G.pcs >= 5],
            ['ren15', '15REN', '15回続けて消す', 4, G => G.maxCombo >= 15],
            ['b2b20', 'B2Bの達人', 'B2Bを20回', 3, G => G.b2bs >= 20],
            ['cpu3', 'CPUハンター', '「ふつう」CPUに勝つ', 2, G => G.cpuBest >= 3],
            ['cpu4', '強敵撃破', '「つよい」CPUに勝つ', 3, G => G.cpuBest >= 4],
            ['cpuw10', 'CPUキラー', 'CPUバトルで10回勝つ', 3, G => G.cpuWins >= 10],
            ['online5', 'オンラインの強者', 'オンラインのバトルで5回勝つ', 3, G => G.onlineWins >= 5],
            ['end50k', 'エンドレス 5万点', 'エンドレスで50,000点', 3, G => G.endlessBest >= 50000],
            ['endl200', 'エンドレス 200ライン', 'エンドレスの1回で200ライン消す', 3, G => G.endlessLines >= 200]
        ],
        rhythm: [
            ['play1', 'はじめての1曲', '1曲遊ぶ', 1, G => G.played >= 1],
            ['play10', 'リズム好き', '10曲遊ぶ', 1, G => G.played >= 10],
            ['play100', '音ゲーの虫', '100曲遊ぶ', 3, G => G.played >= 100],
            ['march', '田植えマーチ', '「田植えマーチ」をクリア（70万点以上）', 1, G => G.c_march],
            ['cola', 'コーラのあわ', '「コーラのあわ」をクリア', 1, G => G.c_cola],
            ['secret', 'シークレット・ラッシュ', '「シークレット・ラッシュ」をクリア', 2, G => G.c_secret],
            ['rankA', 'ランクA', 'ランクAを取る', 1, G => G.rankA >= 1],
            ['rankS', 'ランクS', 'ランクSを取る', 2, G => G.rankS >= 1],
            ['fc', 'FULL COMBO', 'ミスなしで最後まで', 2, G => G.fc >= 1],
            ['ap', 'ALL PERFECT', '全部 PERFECT', 3, G => G.ap >= 1],
            ['hard', 'HARD クリア', 'HARD をクリア', 2, G => G.hardClear >= 1],
            ['expert', 'EXPERT クリア', 'EXPERT をクリア', 3, G => G.expertClear >= 1],
            ['expertS', 'EXPERT S', 'EXPERT でランクS', 4, G => G.expertS >= 1],
            ['expertFC', 'EXPERT FULL COMBO', 'EXPERT をミスなし', 4, G => G.expertFC >= 1],
            ['master', 'MASTER クリア', 'MASTER をクリア', 4, G => G.masterClear >= 1],
            ['append', 'APPEND クリア', '6レーンの APPEND をクリア', 4, G => G.appendClear >= 1],
            ['combo100', '100コンボ', '100コンボ以上', 2, G => G.maxCombo >= 100],
            ['combo300', '300コンボ', '300コンボ以上', 3, G => G.maxCombo >= 300],
            ['random5', 'ランダム好き', 'ランダム曲を5回', 1, G => G.randomPlays >= 5],
            ['allS', '3曲ともS', '3曲すべて NORMAL 以上でランクS', 3, G => G.sN_march && G.sN_cola && G.sN_secret],
            ['allFC', '3曲ともFULL COMBO', '3曲すべて FULL COMBO（どの難しさでも）', 4, G => G.fc_march && G.fc_cola && G.fc_secret],
            ['ap3', 'PERFECTの達人', 'ALL PERFECT を3回', 4, G => G.ap >= 3],
            // 🏅 2026-11-29 に20こ追加
            ['matsuri', '稲むら祭り', '「稲むら祭り」をクリア', 1, G => G.c_matsuri],
            ['neon', 'ネオン・チャージ', '「ネオン・チャージ」をクリア', 2, G => G.c_neon],
            ['play300', '音ゲーの神', '300曲遊ぶ', 4, G => G.played >= 300],
            ['clear50', '50曲クリア', '合わせて50回クリア（70万点以上）', 3, G => G.clears >= 50],
            ['rankS10', 'ランクS 10回', 'ランクSを10回取る', 3, G => G.rankS >= 10],
            ['fc10', 'FULL COMBO 10回', 'ミスなしで最後までを10回', 3, G => G.fc >= 10],
            ['ap10', 'ALL PERFECT 10回', '全部 PERFECT を10回', 4, G => G.ap >= 10],
            ['hard10', 'HARD 10回', 'HARD 以上を10回クリア', 3, G => G.hardClear >= 10],
            ['expert10', 'EXPERT 10回', 'EXPERT を10回クリア', 4, G => G.expertClear >= 10],
            ['expertS5', 'EXPERT S 5回', 'EXPERT でランクSを5回', 4, G => G.expertS >= 5],
            ['combo400', '400コンボ', '400コンボ以上', 4, G => G.maxCombo >= 400],
            ['random20', 'ランダムの旅人', 'ランダム曲を20回', 2, G => G.randomPlays >= 20],
            ['all5', '5曲クリア', '5曲すべてクリア', 2, G => SONG5.every(s => G['c_' + s])],
            ['allS5', '5曲ともS', '5曲すべて NORMAL 以上でランクS', 4, G => SONG5.every(s => G['sN_' + s])],
            ['allFC5', '5曲ともFULL COMBO', '5曲すべて FULL COMBO（どの難しさでも）', 4, G => SONG5.every(s => G['fc_' + s])],
            ['hardAll', '5曲ともHARD', '5曲すべて HARD 以上でクリア', 3, G => SONG5.every(s => G['hc_' + s])],
            ['hardFC', 'HARD FULL COMBO', 'HARD 以上をミスなしで最後まで', 3, G => G.hardFC >= 1],
            ['expertAP', 'EXPERT ALL PERFECT', 'EXPERT で全部 PERFECT', 4, G => G.expertAP >= 1],
            ['score990', '99万点', '990,000点以上を取る', 3, G => G.maxScore >= 990000],
            ['failed1', 'くじけない心', '1回失敗（FAILED）する', 1, G => G.failed >= 1]
        ]
    };

    // ---------------- 出来事 → 記録 ----------------
    const inc = (G, k, n) => { G[k] = (G[k] || 0) + (n === undefined ? 1 : n); };
    const mx = (G, k, v) => { if (v > (G[k] || 0)) G[k] = v; };
    const mn = (G, k, v) => { if (!G[k] || v < G[k]) G[k] = v; };
    function boardResult(G, d) {
        if (d.mode === 'local') return;
        inc(G, 'played'); if (d.draw) inc(G, 'draws');
        if (d.mode === 'online') inc(G, 'online');
        if (d.n >= 3) inc(G, 'multiPlayed');
        if (d.win) {
            inc(G, 'wins'); inc(G, 'streak'); mx(G, 'bestStreak', G.streak);
            if (d.mode === 'cpu') { mx(G, 'cpuBest', d.level || 0); inc(G, 'cpuWins'); inc(G, 'cpuW' + (d.level || 0)); }
            if (d.mode === 'online') inc(G, 'onlineWins');
            if (d.n >= 3) inc(G, 'multiWins');
            if (d.n === 2 && d.ply) { mn(G, 'fastWin', d.ply); mx(G, 'longWin', d.ply); }
        } else { G.streak = 0; if (!d.draw) inc(G, 'losses'); }
    }
    const REDUCE = {
        inamu: { result(G, m) { inc(G, 'played'); if (m.win) { inc(G, 'wins'); if (m.mode === 'cpu' && m.level) { G.cpuFast = G.cpuFast || {}; if (!G.cpuFast[m.level] || m.sec < G.cpuFast[m.level]) G.cpuFast[m.level] = Math.round(m.sec); } if (m.mode === 'online') inc(G, 'onlineWins'); } if (m.mode === 'online') inc(G, 'online'); } },
        shogi: { result: boardResult }, chess: { result: boardResult },
        mahjong: {
            hand(G, d) {
                if (!d.win) { if (d.dealtIn) inc(G, 'dealtIn'); return; }
                inc(G, 'agari'); inc(G, d.tsumo ? 'tsumo' : 'ron');
                if ((d.yaku || []).some(y => /立直/.test(y))) inc(G, 'riichiWin');
                if (d.yakuman) { inc(G, 'yakuman'); mx(G, 'maxHan', 13); } else mx(G, 'maxHan', d.han || 0);
                (d.yaku || []).forEach(y => { G['y_' + y] = true; });
            },
            result(G, d) {
                if (d.mode === 'local') return;
                inc(G, 'played'); if (d.n === 3) inc(G, 'sanma'); if (d.mode === 'online') inc(G, 'online');
                if (d.rank === 1) { inc(G, 'tops'); if (d.mode === 'cpu' && d.level >= 5) inc(G, 'topCpu5'); }
            }
        },
        reversi: {
            result(G, d) {
                if (d.mode === 'local') return;
                inc(G, 'played'); if (d.draw) inc(G, 'draws'); if (d.mode === 'online') inc(G, 'online');
                if (d.win) {
                    inc(G, 'wins'); inc(G, 'streak'); mx(G, 'bestStreak', G.streak);
                    if (d.mode === 'cpu') { mx(G, 'cpuBest', d.level || 0); inc(G, 'cpuW' + (d.level || 0)); }
                    if (d.mode === 'online') inc(G, 'onlineWins');
                    mx(G, 'maxMargin', (d.mine || 0) - (d.theirs || 0));
                    if (d.theirs === 0) inc(G, 'perfect');
                    if (d.mine - d.theirs >= 40) inc(G, 'bigWin');
                    if (d.mine - d.theirs <= 2) inc(G, 'closeWin');
                    mx(G, 'maxDiscs', d.mine || 0);
                } else { G.streak = 0; if (!d.draw) inc(G, 'losses'); }
            }
        },
        deep: {
            result(G, d) { inc(G, 'played'); if (d.mode === 'online') inc(G, 'online'); inc(G, 'totalSec', d.sec || 0); inc(G, 'kills', d.kills || 0); inc(G, 'parries', d.parries || 0); inc(G, 'backs', d.backs || 0); inc(G, 'mikiri', d.mikiri || 0); inc(G, 'bosses', d.boss || 0); if (d.clear) inc(G, 'clears'); mx(G, 'bestSec', d.sec || 0); mx(G, 'bestLv', d.lv || 0); mx(G, 'bestParry', d.parries || 0); inc(G, 'elites', d.elites || 0); if (d.clear && d.diff !== undefined) mx(G, 'bestDiff', d.diff); }, // 2026-12-05 深さ → むずかしさ
        },
        colony: {
            result(G, d) { if (d.night) { inc(G, 'nights'); mx(G, 'bestDays', d.days || 0); mx(G, 'maxPpl', d.ppl || 0); } if (d.over) { inc(G, 'games'); mx(G, 'bestDays', d.days || 0); } },
            stat(G, d) { ['ppl', 'built', 'kills', 'research', 'crafted', 'sold', 'boss'].forEach(k => mx(G, k === 'ppl' ? 'maxPpl' : k, d[k] || 0)); }
        },
        block: {
            clear(G, c) {
                inc(G, 'lines', c.n || 0);
                if (c.n >= 4) inc(G, 'quads');
                if (c.tspin && c.n) { inc(G, 'tspins'); if (c.n >= 2 && !c.mini) inc(G, 'tsd'); if (c.n >= 3) inc(G, 'tst'); }
                if (c.pc) inc(G, 'pcs');
                if (c.b2b) inc(G, 'b2bs');
                mx(G, 'maxCombo', c.combo || 0);
            },
            result(G, d) {
                inc(G, 'played');
                if (d.mode === '40l' && d.done) { inc(G, 'l40done'); mn(G, 'l40best', d.time); }
                if (d.mode === 'cpu' && d.win) { inc(G, 'cpuWins'); mx(G, 'cpuBest', d.level || 0); if (d.cpus >= 3) inc(G, 'multiCpuWin'); }
                if (d.mode === 'online' && d.win) inc(G, 'onlineWins');
                if (d.mode === 'ultra' && d.done) { inc(G, 'ultra'); mx(G, 'ultraBest', d.score || 0); }
                if (d.mode === 'endless') { inc(G, 'endless'); mx(G, 'endlessBest', d.score || 0); mx(G, 'endlessLines', d.lines || 0); }
            }
        },
        rhythm: {
            result(G, d) {
                inc(G, 'played');
                if (d.random) inc(G, 'randomPlays');
                if (d.custom) return; // ✏ クリエイト譜面は、実績には数えない（遊んだ回数だけ）
                if (d.failed) { inc(G, 'failed'); return; }
                const clear = d.score >= 700000;
                if (clear && !d.random) G['c_' + d.song] = true;
                if (d.rank === 'S' || d.rank === 'A') inc(G, 'rankA');
                if (d.rank === 'S') { inc(G, 'rankS'); if (d.diff >= 1 && !d.random) G['sN_' + d.song] = true; }
                if (d.fc) { inc(G, 'fc'); if (!d.random) G['fc_' + d.song] = true; }
                if (d.ap) inc(G, 'ap');
                if (clear) { inc(G, 'clears'); if (d.diff >= 2) { inc(G, 'hardClear'); if (!d.random) G['hc_' + d.song] = true; } if (d.diff >= 3) inc(G, 'expertClear'); if (d.diff >= 4) inc(G, 'masterClear'); if (d.diff >= 5) inc(G, 'appendClear'); }
                if (d.diff >= 3 && d.rank === 'S') inc(G, 'expertS');
                if (d.diff >= 3 && d.fc) inc(G, 'expertFC');
                if (d.diff >= 2 && d.fc) inc(G, 'hardFC');
                if (d.diff >= 3 && d.ap) inc(G, 'expertAP');
                mx(G, 'maxScore', d.score || 0);
                mx(G, 'maxCombo', d.maxCombo || 0);
            }
        },
        king: { wave(G) { inc(G, 'waves'); }, clear(G) { inc(G, 'clears'); } },
        farm: { tap(G, d) { inc(G, 'taps', d.n || 1); }, buy(G, d) { inc(G, 'bought', d.n || 1); }, golden(G) { inc(G, 'golden'); }, rebirth(G) { inc(G, 'rebirths'); }, tenchi(G) { inc(G, 'tenchi'); }, sousei(G) { inc(G, 'sousei'); }, cosmos(G) { inc(G, 'cosmos'); }, dim(G) { inc(G, 'dim'); }, sing(G) { inc(G, 'sing'); } }
    };

    // ---------------- 📅 デイリーミッション ----------------
    // on(ゲーム, 出来事, データ, 今日の記録) → 増やす数
    const isResult = (g, t) => t === 'result';
    const MISSIONS = [
        { id: 'st_ok', always: true, text: '📚 勉強で10問正解する', target: 10, reward: 15, on: (g, t, d) => g === 'study' && t === 'answer' && d.ok ? 1 : 0 }, // always: 毎日かならず入る（2026-12-07）
        { id: 'st_vs', text: '📚 勉強の対戦を1回する', target: 1, reward: 15, on: (g, t, d) => g === 'study' && t === 'result' && d.vs ? 1 : 0 },
        { id: 'play3', text: '🌍 どれかの世界で3回遊ぶ（試合・曲・ステージ）', target: 3, reward: 10, on: (g, t) => isResult(g, t) ? 1 : 0 },
        { id: 'games3', text: '🌍 3つの世界で遊ぶ', target: 3, reward: 20, sum: D => Object.keys(D.games || {}).length },
        { id: 'time15', text: '⏳ 合わせて15分遊ぶ', target: 15, reward: 15, sum: D => Math.floor((D.sec || 0) / 60) },
        { id: 'board_cpu', text: '☗♟ 将棋かチェスでCPUに勝つ', target: 1, reward: 20, on: (g, t, d) => (g === 'shogi' || g === 'chess') && t === 'result' && d.win && d.mode === 'cpu' ? 1 : 0 },
        { id: 'mj_agari', text: '🀄 麻雀で3回和了る', target: 3, reward: 20, on: (g, t, d) => g === 'mahjong' && t === 'hand' && d.win ? 1 : 0 },
        { id: 'mj_game', text: '🀄 麻雀を最後まで1回遊ぶ', target: 1, reward: 15, on: (g, t, d) => g === 'mahjong' && t === 'result' && d.mode !== 'local' ? 1 : 0 },
        { id: 'rv_win', text: '⚫ リバーシで1回勝つ', target: 1, reward: 15, on: (g, t, d) => g === 'reversi' && t === 'result' && d.win ? 1 : 0 },
        { id: 'bk_lines', text: '🟦 ブロックで合わせて40ライン消す', target: 40, reward: 15, on: (g, t, d) => g === 'block' && t === 'clear' ? d.n || 0 : 0 },
        { id: 'bk_quad', text: '🟦 ブロックでクアッドかTスピンを決める', target: 1, reward: 20, on: (g, t, d) => g === 'block' && t === 'clear' && (d.n >= 4 || (d.tspin && d.n)) ? 1 : 0 },
        { id: 'rh_play', text: '🎵 リズムを3曲遊ぶ', target: 3, reward: 10, on: (g, t) => g === 'rhythm' && t === 'result' ? 1 : 0 },
        { id: 'rh_a', text: '🎵 リズムでランクA以上を取る', target: 1, reward: 20, on: (g, t, d) => g === 'rhythm' && t === 'result' && (d.rank === 'A' || d.rank === 'S') ? 1 : 0 },
        { id: 'td_wave', text: '🏰 キングで合わせて15ウェーブ守る', target: 15, reward: 15, on: (g, t) => g === 'king' && t === 'wave' ? 1 : 0 },
        { id: 'td_clear', text: '🏰 キングでステージをクリア', target: 1, reward: 25, on: (g, t) => g === 'king' && t === 'clear' ? 1 : 0 },
        { id: 'farm_tap', text: '🌾 農園で200回タップ', target: 200, reward: 10, on: (g, t, d) => g === 'farm' && t === 'tap' ? d.n || 1 : 0 },
        { id: 'farm_buy', text: '🌾 農園で働き手を20人雇う', target: 20, reward: 10, on: (g, t, d) => g === 'farm' && t === 'buy' ? d.n || 1 : 0 },
        { id: 'farm_gold', text: '🌾 シークレットキメラを1回つかまえる', target: 1, reward: 15, on: (g, t) => g === 'farm' && t === 'golden' ? 1 : 0 },
        { id: 'online', text: '🌐 オンラインでだれかと遊ぶ', target: 1, reward: 20, on: (g, t, d) => t === 'result' && d.mode === 'online' ? 1 : 0 },
        { id: 'ach', text: '🏅 実績を1つ解除する', target: 1, reward: 20, on: (g, t) => t === 'ach' ? 1 : 0 },
        { id: 'cl_night', text: '🏕 いなむ～で夜を1回守る', target: 1, reward: 20, on: (g, t, d) => g === 'colony' && t === 'result' && d.night ? 1 : 0 },
        { id: 'dp_play', text: '🕯 灯の底に2回出発する', target: 2, reward: 10, on: (g, t) => g === 'deep' && t === 'result' ? 1 : 0 },
        { id: 'dp_parry', text: '🕯 灯の底で合わせて10回パリィする', target: 10, reward: 20, on: (g, t, d) => g === 'deep' && t === 'result' ? d.parries || 0 : 0 },
        { id: 'bk_ultra', text: '🟦 ブロックのウルトラを最後まで遊ぶ', target: 1, reward: 15, on: (g, t, d) => g === 'block' && t === 'result' && d.mode === 'ultra' && d.done ? 1 : 0 }
    ];
    const DAILY_N = 12, DAILY_BONUS = 150, DAILY_BONUS_COINS = 400; // 2026-12-03: デイリー12＋ウィークリー8＝20こ
    // 📆 ウィークリーミッション（2026-11-29）: 毎週月曜0時（日本時間）に新しい7個。デイリーより大きなめあてと、大きなごほうび
    const WEEKLY = [
        { id: 'w_play20', text: '🌍 どれかの世界で20回遊ぶ（試合・曲・ステージ）', target: 20, reward: 50, on: (g, t) => isResult(g, t) ? 1 : 0 },
        { id: 'w_games6', text: '🌍 6つの世界で遊ぶ', target: 6, reward: 60, sum: D => Object.keys(D.games || {}).length },
        { id: 'w_time120', text: '⏳ 合わせて120分遊ぶ', target: 120, reward: 60, sum: D => Math.floor((D.sec || 0) / 60) },
        { id: 'w_board_cpu', text: '☗♟ 将棋かチェスでCPUに3回勝つ', target: 3, reward: 60, on: (g, t, d) => (g === 'shogi' || g === 'chess') && t === 'result' && d.win && d.mode === 'cpu' ? 1 : 0 },
        { id: 'w_mj_agari', text: '🀄 麻雀で10回和了る', target: 10, reward: 50, on: (g, t, d) => g === 'mahjong' && t === 'hand' && d.win ? 1 : 0 },
        { id: 'w_rv_win', text: '⚫ リバーシで3回勝つ', target: 3, reward: 50, on: (g, t, d) => g === 'reversi' && t === 'result' && d.win ? 1 : 0 },
        { id: 'w_bk_lines', text: '🟦 ブロックで合わせて300ライン消す', target: 300, reward: 50, on: (g, t, d) => g === 'block' && t === 'clear' ? d.n || 0 : 0 },
        { id: 'w_rh_play', text: '🎵 リズムを15曲遊ぶ', target: 15, reward: 50, on: (g, t) => g === 'rhythm' && t === 'result' ? 1 : 0 },
        { id: 'w_rh_s', text: '🎵 リズムでランクSを取る', target: 1, reward: 60, on: (g, t, d) => g === 'rhythm' && t === 'result' && d.rank === 'S' ? 1 : 0 },
        { id: 'w_td_wave', text: '🏰 キングで合わせて100ウェーブ守る', target: 100, reward: 50, on: (g, t) => g === 'king' && t === 'wave' ? 1 : 0 },
        { id: 'w_td_clear', text: '🏰 キングでステージを3回クリア', target: 3, reward: 60, on: (g, t) => g === 'king' && t === 'clear' ? 1 : 0 },
        { id: 'w_farm_reb', text: '🌾 農園で5回転生する', target: 5, reward: 50, on: (g, t) => g === 'farm' && t === 'rebirth' ? 1 : 0 },
        { id: 'w_online', text: '🌐 オンラインでだれかと5回遊ぶ', target: 5, reward: 60, on: (g, t, d) => t === 'result' && d.mode === 'online' ? 1 : 0 },
        { id: 'w_ach', text: '🏅 実績を5つ解除する', target: 5, reward: 60, on: (g, t) => t === 'ach' ? 1 : 0 },
        { id: 'w_cl_night', text: '🏕 いなむ～で夜を5回守る', target: 5, reward: 60, on: (g, t, d) => g === 'colony' && t === 'result' && d.night ? 1 : 0 },
        { id: 'w_dp_boss', text: '🕯 灯の底でぬしを倒す', target: 1, reward: 60, on: (g, t, d) => g === 'deep' && t === 'result' ? d.boss || 0 : 0 },
        { id: 'w_daily3', text: '📅 デイリーミッションを3日、全部クリアする', target: 3, reward: 80, on: (g, t) => t === 'dailyBonus' ? 1 : 0 }
    ];
    const WEEKLY_N = 8, WEEKLY_BONUS = 1000, WEEKLY_BONUS_COINS = 4000; // ウィークリーを全部クリアのごほうびを大きく
    // ミッションの種類（デイリー・ウィークリー）。どちらも同じしくみ
    const MSETS = {
        daily: { key: K.daily, defs: MISSIONS, n: DAILY_N, bonus: DAILY_BONUS, coins: DAILY_BONUS_COINS, period: () => today(), name: 'デイリー', icon: '📅', when: '毎日0時（日本時間）', done: '今日は全部クリア！' },
        weekly: { key: K.weekly, defs: WEEKLY, n: WEEKLY_N, bonus: WEEKLY_BONUS, coins: WEEKLY_BONUS_COINS, period: () => weekId(), name: 'ウィークリー', icon: '📆', when: '毎週月曜0時（日本時間）', done: '今週は全部クリア！' }
    };

    const Meta = {
        TIER_STARS, FARM_STARS, TIERS_OLD, GAME_NAMES, GAME_ORDER, ACH_NEW,
        // ---------------- 🌟 スター ----------------
        wallet() { return Object.assign({ stars: 0, earned: 0, spent: 0, got: {} }, load(K.stars, {})); },
        stars() { return this.wallet().stars; },
        addStars(n, why) {
            if (!n) return;
            const w = this.wallet(); w.stars += n; w.earned += n; save(K.stars, w);
            this.toast(`🌟+${n}${why ? '　' + why : ''}`);
            this.changed();
        },
        // 🌟 送られたスター（id ごとに1回だけ）。はじめてなら true
        gift(id, n) {
            const w = this.wallet(), G = Array.isArray(w.gifts) ? w.gifts : []; if (!id || !(n > 0) || G.includes(id)) return false;
            w.stars += n; w.earned += n; w.gifts = G.concat([id]).slice(-100); save(K.stars, w); this.changed(); return true;
        },
        spend(n) { const w = this.wallet(); if (w.stars < n) return false; w.stars -= n; w.spent += n; save(K.stars, w); this.changed(); return true; },
        // 使ったスターを返す（なくなったスキンの分など）
        refund(n, why) { if (!(n > 0)) return; const w = this.wallet(); w.stars += n; w.spent = Math.max(0, w.spent - n); save(K.stars, w); this.toast(`🌟+${n.toLocaleString()}${why ? '　' + why : ''}`); this.changed(); },
        changed() { clearTimeout(this._ct); this._ct = setTimeout(() => { this.renderBar(); try { if (window.Hub && Hub.renderRecords) Hub.renderRecords(); } catch (e) {} }, 50); },
        toast(t) { try { if (window.Progress && Progress.toast) Progress.toast(t, true); } catch (e) {} },

        // ---------------- 実績（全部の世界） ----------------
        gstats() { return load(K.gs, {}); },
        G(game) { return this.gstats()[game] || {}; },
        // その世界の実績の一覧 [{ key, id, name, desc, tier, got }]
        list(game) {
            if (ACH_NEW[game]) { const G = this.G(game); return ACH_NEW[game].map(([id, name, desc, tier, test]) => { let got = false; try { got = !!test(G); } catch (e) {} return { key: game + ':' + id, id, name, desc, tier, got }; }); }
            const T = TIERS_OLD[game] || {};
            if (game === 'inamu' && typeof ACHIEVEMENTS !== 'undefined' && window.Progress) { const U = Progress.unlocked(); return ACHIEVEMENTS.map(([id, name, desc, , tier]) => ({ key: 'inamu:' + id, id, name, desc, tier: T[id] || tier || 1, got: !!U[id] })); }
            if (game === 'king' && window.TowerDefense && TowerDefense.ACH_LIST) { const U = TowerDefense.ach(); return TowerDefense.ACH_LIST.map(a => ({ key: 'king:' + a.id, id: a.id, name: a.name, desc: a.desc, tier: T[a.id] || a.tier || 1, got: !!U[a.id] })); }
            if (game === 'farm' && window.IdleFarm && IdleFarm.ACH_LIST) { const U = IdleFarm.achUnlocked(); return IdleFarm.ACH_LIST.map(([id, name, desc, , tier]) => ({ key: 'farm:' + id, id, name, desc, tier: T[id] || tier || 1, got: !!U[id] })); }
            return [];
        },
        // 新しく解除した実績にスターをあげる（silent: まとめて1回だけ知らせる）
        scan(silent) {
            const w = this.wallet(); let add = 0; const names = [];
            for (const g of GAME_ORDER) for (const a of this.list(g)) {
                if (!a.got || w.got[a.key]) continue;
                w.got[a.key] = a.tier; add += starOf(a); names.push(a);
            }
            if (!add) return;
            w.stars += add; w.earned += add; save(K.stars, w);
            if (silent || names.length > 3) this.toast(`🌟+${add}　実績 ${names.length}個のごほうび`);
            else names.forEach(a => this.toast(`🏅 ${GAME_NAMES[a.id && a.key.split(':')[0]] || ''}「${a.name}」${'★'.repeat(a.tier)}　🌟+${starOf(a)}`));
            if (!silent) names.forEach(() => this.emit('*', 'ach', {}));
            this.changed();
        },
        // ゲームからの知らせ
        emit(game, type, data) {
            data = data || {};
            if (type === 'result') this.playReward(game, data);
            const R = REDUCE[game] && REDUCE[game][type];
            if (R) { const all = this.gstats(); const G = all[game] || (all[game] = {}); try { R(G, data); } catch (e) { console.error(e); } save(K.gs, all); }
            this.daily(game, type, data); this.daily(game, type, data, 'weekly');
            if (type !== 'tap') this.scan(false);
            else { clearTimeout(this._tapScan); this._tapScan = setTimeout(() => this.scan(false), 2000); }
        },

        // ---------------- 📅 ミッション（デイリー・ウィークリー） ----------------
        //   kind: 'daily'（ふつう）か 'weekly'。前からの呼び方（dailyState・daily・claim・claimBonus・dailyCount）はそのまま使える
        dailyState(kind) {
            const M = MSETS[kind || 'daily'], per = M.period();
            let D = load(M.key, null);
            if (!D || (D.day || D.wk) !== per) {
                let seed = 0; for (const ch of per + (kind && kind !== 'daily' ? kind : '')) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
                const list = M.defs.filter(m => m.always).map(m => ({ id: m.id, prog: 0, done: false, claimed: false })), pool = M.defs.filter(m => !m.always);
                while (list.length < M.n && pool.length) { seed = (seed * 1103515245 + 12345) >>> 0; const p = pool.splice(seed % pool.length, 1)[0]; list.push({ id: p.id, prog: 0, done: false, claimed: false }); }
                D = { day: per, list, games: {}, sec: 0, bonus: false };
                save(M.key, D);
            }
            if (D.list.length < M.n) { const have = new Set(D.list.map(it => it.id)); M.defs.filter(m => !have.has(m.id)).slice(0, M.n - D.list.length).forEach(m => D.list.push({ id: m.id, prog: 0, done: false, claimed: false })); D.bonus = false; save(M.key, D); } // 数がふえたら足す
            // かならず入るミッションが、今日のぶんにまだなければ、手をつけていないものと入れかえる
            M.defs.filter(m => m.always && !D.list.some(it => it.id === m.id)).forEach(m => { const i = D.bonus ? -1 : D.list.findIndex(it => !it.prog && !it.done); if (i >= 0) { D.list[i] = { id: m.id, prog: 0, done: false, claimed: false }; save(M.key, D); } });
            if (D.list.some(it => !M.defs.some(m => m.id === it.id))) { // なくなったミッション（いなむーレジェンズ）を入れかえる
                const have = new Set(D.list.map(it => it.id)), pool = M.defs.filter(m => !have.has(m.id));
                D.list = D.list.map(it => M.defs.some(m => m.id === it.id) || !pool.length ? it : { id: pool.splice(0, 1)[0].id, prog: 0, done: false, claimed: false });
                save(M.key, D);
            }
            return D;
        },
        daily(game, type, data, kind) {
            const M = MSETS[kind || 'daily'], D = this.dailyState(kind);
            if (type === 'result' && game !== '*') D.games[game] = 1;
            let newly = [];
            for (const it of D.list) {
                if (it.done) continue;
                const def = M.defs.find(m => m.id === it.id); if (!def) continue;
                if (def.sum) it.prog = Math.min(def.target, def.sum(D));
                else if (type) { let n = 0; try { n = def.on(game, type, data) || 0; } catch (e) {} it.prog = Math.min(def.target, it.prog + n); }
                if (it.prog >= def.target) { it.done = true; newly.push(def); }
            }
            save(M.key, D);
            newly.forEach(def => this.toast(`${M.icon} ${M.name}達成！「${def.text}」 受け取ってね`));
            if (newly.length) { try { if (window.Progress) Progress.bump('missionsDone', newly.length); } catch (e) {} this.changed(); }
        },
        claim(id, kind) {
            const M = MSETS[kind || 'daily'], D = this.dailyState(kind), it = D.list.find(x => x.id === id), def = M.defs.find(m => m.id === id);
            if (!it || !def || !it.done || it.claimed) return;
            it.claimed = true; save(M.key, D);
            this.addStars(def.reward, `${M.name}「${def.text}」`);
            try { if (window.SoundManager) SoundManager.sfx('ui', 'achieve', { gap: 0 }); } catch (e) {}
            this.renderDaily();
        },
        claimBonus(kind) {
            const M = MSETS[kind || 'daily'], D = this.dailyState(kind);
            if (D.bonus || !D.list.every(x => x.claimed)) return;
            D.bonus = true; save(M.key, D);
            this.addStars(M.bonus, `${M.icon} ${M.name}全部クリア！`);
            try { if (window.TowerDefense && TowerDefense.addCoins) TowerDefense.addCoins(M.coins); this.toast(`👑+${M.coins}（キングのコイン）`); } catch (e) {}
            try { if (window.SoundManager) SoundManager.sfx('ui', 'win', { gap: 0 }); } catch (e) {}
            if ((kind || 'daily') === 'daily') this.daily('*', 'dailyBonus', {}, 'weekly'); // ウィークリーの「デイリーを全部クリア」
            this.renderDaily();
        },
        // 📥 まとめて受け取る（2026-12-02）: デイリー・ウィークリーの、終わっているミッションと「全部クリア」のごほうびを全部
        claimAll() {
            let stars = 0, n = 0;
            for (const kind of ['daily', 'weekly']) {
                const M = MSETS[kind], D = this.dailyState(kind);
                D.list.forEach(it => { const def = M.defs.find(m => m.id === it.id); if (def && it.done && !it.claimed) { it.claimed = true; stars += def.reward; n++; } });
                save(M.key, D);
                if (!D.bonus && D.list.every(x => x.claimed)) {
                    D.bonus = true; save(M.key, D); stars += M.bonus; n++;
                    try { if (window.TowerDefense && TowerDefense.addCoins) TowerDefense.addCoins(M.coins); } catch (e) {}
                    if (kind === 'daily') this.daily('*', 'dailyBonus', {}, 'weekly'); // ウィークリーの「デイリーを全部クリア」が進む → このあとウィークリーも受け取れるかも
                }
            }
            // ウィークリーが今のデイリーのごほうびで終わったときのために、もう1回だけ
            { const M = MSETS.weekly, D = this.dailyState('weekly'); D.list.forEach(it => { const def = M.defs.find(m => m.id === it.id); if (def && it.done && !it.claimed) { it.claimed = true; stars += def.reward; n++; } }); if (!D.bonus && D.list.every(x => x.claimed)) { D.bonus = true; stars += M.bonus; n++; } save(M.key, D); }
            if (stars) { this.addStars(stars, `📥 まとめて受け取り（${n}こ）`); try { if (window.SoundManager) SoundManager.sfx('ui', 'win', { gap: 0 }); } catch (e) {} }
            this.renderDaily();
            return stars;
        },
        // kind をわたさないと、デイリーとウィークリーを合わせた数
        dailyCount(kind) {
            const one = k => { const D = this.dailyState(k); return { done: D.list.filter(x => x.done).length, claimable: D.list.filter(x => x.done && !x.claimed).length + (!D.bonus && D.list.every(x => x.claimed) ? 1 : 0), n: D.list.length }; };
            if (kind) return one(kind);
            const a = one('daily'), b = one('weekly');
            return { done: a.done + b.done, claimable: a.claimable + b.claimable, n: a.n + b.n };
        },

        // ---------------- ⏱ 遊んだ時間 ----------------
        activeGame() {
            try {
                if (typeof Presence === 'undefined') return null;
                const a = Presence.current();
                if (a === 'cpu' || a === 'boss' || a === 'practice' || (a === 'home' && typeof gameState !== 'undefined' && gameState.isPlaying)) return 'inamu';
                // 2026-12-03: ブロック（block-solo など）・リバーシ（reversi-cpu など）も数える。ホームにいる時間は 'home'
                const m = /^(chess|shogi|mahjong|reversi|block|rhythm|colony|deep|wasure|study)/.exec(a); if (m) return m[1];
                if (/^td/.test(a)) return 'king'; if (/^idle/.test(a)) return 'farm';
                return a === 'home' ? 'home' : null;
            } catch (e) { return null; }
        },
        // ⏱ 遊んだ時間（2026-12-05）: タイマーの回数ではなく、時計の差で数える（画面が重くてタイマーがおくれても、少なくならない）
        //   かくれている・90秒なにもしていない・💤 おやすみ中 は数えない。1回に数えるのは5秒まで（スリープ明けなどを入れない）
        //   保存は15秒ごと（オートセーブといっしょ）と、アカウントに送る前（flushPlay）・ページを離れるとき
        tickPlay() {
            const now = Date.now(), dt = this._tickAt ? (now - this._tickAt) / 1000 : 1; this._tickAt = now;
            if (document.hidden || now - (this.lastInput || 0) > 90000 || (window.Afk && Afk.on)) return;
            const g = this.activeGame(); if (!g) return;
            this._acc = (this._acc || 0) + Math.max(0, Math.min(5, dt));
            const n = Math.floor(this._acc); if (n <= 0) return; this._acc -= n;
            const P = this._playBuf || load(K.play, { total: {}, week: {} }), wk = weekId(); // 2026-12-03: 毎秒読み直すと、まだ書いていない9秒ぶんが消えていた
            if (P.wk !== wk) { P.wk = wk; P.week = {}; }
            P.total[g] = (P.total[g] || 0) + n; P.week[g] = (P.week[g] || 0) + n;
            this._playBuf = P;
            if (now - (this._playSavedAt || 0) >= 15000) { save(K.play, P); this._playSavedAt = now; }
            for (const kind of ['daily', 'weekly']) {
                if (g === 'home') continue; // ホームにいる時間は、ミッションの「遊んだ」には入れない
                const D = this.dailyState(kind), before = D.sec || 0; D.sec = before + n; if (D.sec >= 120) D.games[g] = 1;
                save(MSETS[kind].key, D);
                if (Math.floor(D.sec / 30) > Math.floor(before / 30)) this.daily(null, null, null, kind);
            }
        },
        // 💾 いまの分まで計算して保存（オートセーブ・アカウントに送る前・おやすみの前）
        flushPlay() { this.tickPlay(); if (this._playBuf) { save(K.play, this._playBuf); this._playSavedAt = Date.now(); } },
        playTime(g) { const P = this._playBuf || load(K.play, { total: {} }); return g ? (P.total[g] || 0) : Object.entries(P.total || {}).reduce((a, [k, b]) => a + (k === 'home' ? 0 : b), 0); }, // 全部の合計にホームは入れない

        // ---------------- 🏆 ランキングの点 ----------------
        // 🏆 ランキングの点（2026-11-29 作り直し）
        //   世界ごとの「もとの点」= 遊んだ時間（1分で1点・操作しているときだけ）＋ 実績（その世界の実績を全部とると 2000）＋ 勝ち・クリアなど
        //   ゲームの点 = 3 × もとの点（2026-12-10: 前は 30 × √ で、遊ぶほど増えにくかった）。全体 = 世界ごとの点の合計
        //   勝ち・クリアなどは、どの世界も1時間あたり同じくらいになるように
        score() {
            const raw = {};
            const add = (g, v) => { raw[g] = (raw[g] || 0) + (isFinite(v) ? Math.max(0, v) : 0); };
            for (const g of SCORE_ORDER) {
                add(g, this.playTime(g) / 60);
                let got = 0, all = 0;
                for (const a of this.list(g)) { all += TIER_SCORE[a.tier]; if (a.got) got += TIER_SCORE[a.tier]; }
                if (all) add(g, 2000 * got / all);
            }
            const GS = this.gstats(), G = g => GS[g] || {}, n = v => v || 0;
            ['shogi', 'chess', 'reversi'].forEach(g => add(g, n(G(g).wins) * 3));
            add('mahjong', n(G('mahjong').tops) * 10 + n(G('mahjong').agari));
            add('block', n(G('block').lines) / 10 + n(G('block').l40done) * 5 + (n(G('block').cpuWins) + n(G('block').onlineWins)) * 3 + Math.min(200, n(G('block').endlessBest) / 1000) + Math.min(100, n(G('block').ultraBest) / 2000));
            add('rhythm', n(G('rhythm').clears) * 3);
            try { const sd = JSON.parse(localStorage.getItem('inamu_study') || '{}'); let ok = 0; for (const k in sd.rec || {}) ok += +sd.rec[k].c || 0; add('study', ok / 5 + n(sd.vs && sd.vs.w) * 3); } catch (e) {} // 📚 勉強（2026-12-10）: 時間・正解5問で1・対戦の勝ちで3（前に解いた分も入る）
            add('deep', n(G('deep').totalSec) / 60 + n(G('deep').clears) * 10 + n(G('deep').bosses) * 3 + n(G('deep').online) * 3); // 🕯 たえた時間（1分で1）・夜明け・ぬし・みんなで 遊んだ 回数（2026-12-06）
            try { const ts = JSON.parse(localStorage.getItem('inamu_td_save') || '{}'); let st = 0; for (const k in ts.maps || {}) st += ts.maps[k].stars || 0; add('king', st * 5 + n(G('king').waves) / 10); } catch (e) {}
            add('colony', n(G('colony').bestDays) * 6 + n(G('colony').nights) + n(G('colony').maxPpl) * 2 + n(G('colony').kills) / 50);
            // 🌾 農園は遊んだ時間と実績だけ（2026-12-10: 転生などの回数を足していて、400万点などになっていた）
            const parts = {}; let total = 0;
            for (const g of SCORE_ORDER) { const v = Math.round(SCORE_K * (raw[g] || 0)); parts[g] = v; total += v; } // 2026-12-10「後になるほど増えにくい」→ √ をやめて、もとの点の3倍
            return { total, parts, raw };
        },
        // ジャンルの点（inamu / table / other）
        genreScore(genre, sc) { sc = sc || this.score(); return (GENRE_GAMES[genre] || []).reduce((a, g) => a + (sc.parts[g] || 0), 0); },
        // 👤 プロフィールに出す記録（実績の数・もらったスター・世界ごとの遊んだ分・称号）
        profile() {
            let got = 0, all = 0; const play = {};
            for (const g of GAME_ORDER) { for (const a of this.list(g)) { all++; if (a.got) got++; } play[g] = Math.floor(this.playTime(g) / 60); }
            play.study = Math.floor(this.playTime('study') / 60); // 📚 勉強（実績はない）
            play.home = Math.floor(this.playTime('home') / 60); // 🏠 ホームにいた分
            let title = ''; try { title = window.Progress ? Progress.title() : ''; } catch (e) {}
            return { ach: [got, all], stars: this.wallet().earned || 0, play, title };
        },
        // 🏆 点・プロフィールを送る。2026-12-05: サーバーの「受け取った」（score_ok）が来たときだけ「送れた」とする
        //   （前は送っただけで送れたことにしていて、つないだ直後・2秒以内の2回目など、サーバーが受け取らなかった分が送り直されなかった）
        reportScore() {
            const sc = this.score(), prof = this.profile(), key = JSON.stringify([sc.parts, prof]);
            if (key === this._lastSent) return;
            const w = this._scoreWait; if (w && w.key === key && Date.now() - w.t < 10000) return; // 返事を待っている
            if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) {
                const seq = this._seq = (this._seq || 0) + 1;
                const P = this._playBuf || load(K.play, { total: {}, week: {} }), week = P.wk === weekId() ? P.week || {} : {}; // 🔙 版が変わったとき、サーバーが今週の点を作り直すのに使う
                socket.send(JSON.stringify({ type: 'score_report', total: sc.total, parts: sc.parts, ver: SCORE_VER, prof, seq, week }));
                this._scoreWait = { seq, key, t: Date.now() };
            }
        },
        onScoreOk(d) { const w = this._scoreWait; if (w && (d.seq === undefined || d.seq === w.seq)) { this._lastSent = w.key; this._scoreWait = null; } },
        // 🔌 つないだ（つなぎ直した）とき: サーバーが持っている分はわからないので、もう一度送る（名前を受けつけてから）
        onConnect() { this._lastSent = null; this._scoreWait = null; clearTimeout(this._connT); this._connT = setTimeout(() => this.reportScore(), 2500); },

        // ---------------- 右上: 🌟 スター・🏅 実績（2026-11-29: ホームの上の欄をやめて、右上の 👤 のとなりに小さく） ----------------
        //   右上の 👤（account.js の #btn-account）といっしょに #top-right に入れる。👤 が出ているとき（ホーム）だけ出す
        topRight() {
            const acc = document.getElementById('btn-account');
            if (!acc) return;
            let w = document.getElementById('top-right');
            if (!w) {
                w = document.createElement('div'); w.id = 'top-right';
                const st = document.createElement('button'); st.className = 'tr-stars'; st.title = 'スター（実績・ミッションでもらえる。🎨スキンを買うのに使う）'; st.onclick = () => this.openAch();
                const sk = document.createElement('button'); sk.className = 'tr-skin'; sk.textContent = '🎨'; sk.title = '🎨 スキン（🌟スターで買う・全部の世界）'; sk.onclick = () => window.Skins && Skins.open(window.Hub ? Hub.current : null);
                const ac = document.createElement('button'); ac.className = 'tr-ach tr-icon'; ac.textContent = '🏅'; ac.title = '🏅 実績（全部の世界）'; ac.setAttribute('aria-label', '実績'); ac.onclick = () => this.openAch(window.Hub ? Hub.current : 'king');
                const fb = document.createElement('button'); fb.className = 'tr-fb tr-icon'; fb.textContent = '📮'; fb.title = '📮 意見箱（管理する人に直接とどく）'; fb.setAttribute('aria-label', '意見箱'); fb.onclick = () => window.Feedback && Feedback.open();
                w.append(st, sk, ac, fb); document.body.appendChild(w);
            }
            if (acc.parentElement !== w) w.appendChild(acc);
            w.hidden = acc.hidden;
            const t = `🌟 ${this.stars().toLocaleString()}`, st = w.querySelector('.tr-stars');
            if (st.textContent !== t) st.textContent = t;
        },
        // ---------------- 画面: スターの欄・デイリー・実績 ----------------
        bar() {
            const b = document.createElement('div'); b.className = 'meta-bar';
            const st = document.createElement('button'); st.className = 'meta-stars'; st.title = 'スター（実績・ミッションでもらえる。🎨スキンを買うのに使う）';
            const dl = document.createElement('button'); dl.className = 'meta-daily';
            const ac = document.createElement('button'); ac.className = 'meta-ach'; ac.textContent = '🏅 実績';
            st.onclick = () => this.openAch(); dl.onclick = () => this.openDaily(); ac.onclick = () => this.openAch(window.Hub ? Hub.current : 'king');
            b.append(st, dl, ac);
            this.fillBar(b);
            return b;
        },
        fillBar(b) {
            const c = this.dailyCount();
            b.querySelector('.meta-stars').textContent = `🌟 ${this.stars().toLocaleString()}`;
            const dl = b.querySelector('.meta-daily'); dl.textContent = `📅 ミッション ${c.done}/${c.n}`; dl.classList.toggle('has', c.claimable > 0);
        },
        renderBar() {
            this.topRight();
            document.querySelectorAll('.meta-bar').forEach(b => this.fillBar(b));
            const c = this.dailyCount();
            document.querySelectorAll('.hub-daily').forEach(b => { b.textContent = `📅 ミッション ${c.done}/${c.n}`; b.classList.toggle('has', c.claimable > 0); });
            const mb = document.getElementById('btn-missions'); if (mb) { if (mb.textContent !== '📅 ミッション') mb.textContent = '📅 ミッション'; mb.classList.toggle('has', c.claimable > 0); }
        },
        popup(title, node) { if (window.Hub && Hub.popup) return Hub.popup(title, '', node); },
        openDaily(kind) { if (kind) this.missionTab = kind; this.popup('📅 ミッション', this.dailyNode()); this._dailyOpen = true; },
        renderDaily() { const m = document.getElementById('hub-popup'); if (m && !m.classList.contains('hidden') && m.querySelector('.daily-box')) { const b = m.querySelector('.hub-popup-body'); b.innerHTML = ''; b.appendChild(this.dailyNode()); } this.renderBar(); },
        dailyNode() {
            const kind = this.missionTab === 'weekly' ? 'weekly' : 'daily', M = MSETS[kind];
            const D = this.dailyState(kind), box = document.createElement('div'); box.className = 'daily-box';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            // タブ: デイリー・ウィークリー（受け取れるものがあると「!」）
            const tabs = mk('div', 'daily-tabs');
            ['daily', 'weekly'].forEach(k => {
                const c = this.dailyCount(k), b = mk('button', k === kind ? 'on' : '', `${MSETS[k].icon} ${MSETS[k].name} ${c.done}/${c.n}`);
                if (c.claimable) b.appendChild(mk('span', 'daily-dot', '!'));
                b.onclick = () => { this.missionTab = k; this.renderDaily(); };
                tabs.appendChild(b);
            });
            box.appendChild(tabs);
            const ca = this.dailyCount('daily').claimable + this.dailyCount('weekly').claimable;
            if (ca) { const all = mk('button', 'daily-all', `📥 まとめて受け取る（${ca}こ・デイリーとウィークリー）`); all.onclick = () => this.claimAll(); box.appendChild(all); }
            // 🎁 全部クリアのごほうび（2026-12-03: 上に出す・あと何こか見える）
            { const got = D.list.filter(x => x.claimed).length, all = got === D.list.length;
                const card = mk('div', 'daily-gift' + (D.bonus ? ' got' : all ? ' ready' : ''));
                card.append(mk('div', 'daily-gift-ic', D.bonus ? '🎉' : '🎁'));
                const tx = mk('div', 'daily-gift-t'); tx.append(mk('b', '', `${M.name}を全部クリアのごほうび`), mk('span', '', `🌟${M.bonus}＋👑${M.coins}（キングのコイン）`));
                const gb = mk('i', 'daily-bar'); const gf = mk('i'); gf.style.width = Math.round(got / D.list.length * 100) + '%'; gb.appendChild(gf); tx.append(gb, mk('span', 'daily-num', D.bonus ? M.done : `受け取った ${got} / ${D.list.length}${all ? '' : `（あと ${D.list.length - got}こ）`}`));
                card.appendChild(tx);
                if (!D.bonus) { const gbtn = mk('button', 'daily-claim', all ? '受け取る' : '🔒'); gbtn.disabled = !all; gbtn.onclick = () => this.claimBonus(kind); card.appendChild(gbtn); }
                box.appendChild(card); }
            box.appendChild(mk('div', 'daily-note', `${M.when}に新しい${M.n}個。全部の世界で進む。1つクリアで🌟`));
            D.list.forEach(it => {
                const def = M.defs.find(m => m.id === it.id); if (!def) return;
                const row = mk('div', 'daily-row' + (it.claimed ? ' claimed' : it.done ? ' done' : ''));
                const t = mk('div', 'daily-t'); t.append(mk('b', '', def.text));
                const bar = mk('i', 'daily-bar'); const f = mk('i'); f.style.width = Math.round(it.prog / def.target * 100) + '%'; bar.appendChild(f);
                t.append(bar, mk('span', 'daily-num', `${it.prog} / ${def.target}`));
                row.appendChild(t);
                const btn = mk('button', 'daily-claim', it.claimed ? '✅' : `🌟${def.reward}`); btn.disabled = !it.done || it.claimed; btn.onclick = () => this.claim(it.id, kind);
                row.appendChild(btn); box.appendChild(row);
            });
            return box;
        },
        openAch(game) {
            this.achTab = GAME_ORDER.includes(game) ? game : (GAME_ORDER.includes(this.achTab) ? this.achTab : 'king');
            this.popup('🏅 実績（全部の世界）', this.achNode());
        },
        achNode() {
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const box = mk('div', 'ach-box'), w = this.wallet();
            let got = 0, all = 0;
            for (const g of GAME_ORDER) { const L = this.list(g); all += L.length; got += L.filter(a => a.got).length; }
            box.appendChild(mk('div', 'daily-note', `🌟 ${w.stars.toLocaleString()}（これまでに ${w.earned.toLocaleString()}）・実績 ${got}/${all}。★の数で 🌟${TIER_STARS.slice(1).join('・')}${this.achTab === 'farm' ? `（農園は 🌟${FARM_STARS.slice(1).join('・')} と 🍀実りの葉）` : ''}`));
            const tabs = mk('div', 'ach-tabs');
            GAME_ORDER.forEach(g => { const L = this.list(g); const b = mk('button', g === this.achTab ? 'on' : '', `${GAME_NAMES[g].split(' ')[0]} ${L.filter(a => a.got).length}/${L.length}`); b.title = GAME_NAMES[g]; b.onclick = () => { this.achTab = g; this.openAch(g); }; tabs.appendChild(b); });
            box.appendChild(tabs);
            const list = mk('div', 'ach-list');
            this.list(this.achTab).forEach(a => {
                const r = mk('div', 'ach-row' + (a.got ? ' got' : ''));
                const t = mk('div', 'ach-t'); t.append(mk('b', '', (a.got ? '🏅 ' : '🔒 ') + a.name), mk('span', '', a.desc));
                r.append(t, mk('span', 'ach-tier t' + a.tier, '★'.repeat(a.tier)), mk('span', 'ach-rw', /^farm:/.test(a.key) && window.IdleFarm ? `🌟${FARM_STARS[a.tier]} 🍀${IdleFarm.LEAF_TIER[a.tier]}` : `🌟${starOf(a)}`));
                list.appendChild(r);
            });
            box.appendChild(list);
            return box;
        },
        // ---------------- 🗓 ログインカレンダー・🎮 あそびのごほうび ----------------
        // { last: 最後にもらった日, total, ym: 今の月, days: [来た日], got: [もらった日数のごほうび] }
        loginState() {
            const s = Object.assign({ last: '', total: 0, ym: '', days: [], got: [] }, load(K.login, {})), ym = today().slice(0, 7);
            if (s.ym !== ym) {
                const old = !s.ym && s.last.slice(0, 7) === ym ? +s.last.slice(8) : 0, n = Math.min(old, s.streak || 0); // 前の形（続けて来た日数だけ）→ 今月の分を印にする
                s.ym = ym; s.days = Array.from({ length: n }, (q, i) => old - n + 1 + i); s.got = [];
            }
            if (!Array.isArray(s.days)) s.days = []; if (!Array.isArray(s.got)) s.got = []; delete s.streak; return s;
        },
        calPrize, CAL_N,
        // 今日まだもらっていなければ、もらう（画面を出す）。もらったら true
        loginBonus(silent) {
            const s = this.loginState(), d = today(), day = +d.slice(8);
            if (s.last === d) return false;
            const n = calPrize(s.ym, day); s.last = d; if (!s.days.includes(day)) s.days.push(day);
            const ms = CAL_N.filter(([k]) => s.days.length >= k && !s.got.includes(k)), all = n + ms.reduce((q, c) => q + c[1], 0); ms.forEach(c => s.got.push(c[0]));
            s.total += all; save(K.login, s);
            const w = this.wallet(); w.stars += all; w.earned += all; save(K.stars, w); this.changed();
            if (!silent) this.showLogin(n, ms);
            return true;
        },
        // n: 今日もらった🌟（ボタンから開いたときはなし）・ms: いっしょにもらった日数のごほうび
        showLogin(n, ms) {
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const s = this.loginState(), ym = s.ym, now = +today().slice(8), last = calDays(ym), box = mk('div', 'login-box'), cal = mk('div', 'cal-grid');
            if (n) { const h = mk('div', 'login-head', `🌟+${n}`); box.appendChild(h); (ms || []).forEach(([k, v]) => box.appendChild(mk('div', 'login-ms', `今月${k}日来た！ 🌟+${v}`))); }
            box.appendChild(mk('div', 'cal-top', `${+ym.slice(5)}月　来た日 ${s.days.length}日`));
            ['日', '月', '火', '水', '木', '金', '土'].forEach((q, i) => cal.appendChild(mk('b', 'cal-w w' + i, q)));
            for (let i = 0; i < calWd(ym, 1); i++) cal.appendChild(mk('span', 'cal-no'));
            for (let d = 1; d <= last; d++) {
                const got = s.days.includes(d), v = calPrize(ym, d), c = mk('div', 'cal-d w' + calWd(ym, d) + (got ? ' got' : d < now ? ' miss' : '') + (d === now ? ' now' : '') + (v >= 200 ? ' big' : '') + (got && d === now && n ? ' new' : ''));
                c.dataset.d = d; c.append(mk('b', '', String(d)), mk('span', '', `🌟${v}`)); if (got) c.appendChild(mk('i', 'cal-st', '済')); cal.appendChild(c);
            }
            box.appendChild(cal);
            const row = mk('div', 'cal-ms'); CAL_N.forEach(([k, v]) => { const c = mk('div', 'cal-m' + (s.got.includes(k) ? ' got' : '')); c.append(mk('b', '', `${k}日`), mk('span', '', `🌟${v}`)); row.appendChild(c); });
            box.append(mk('div', 'cal-mt', '今月来た日数のごほうび'), row);
            try { const m = window.Hub && Hub.popup('🗓 ログインカレンダー', '', box); if (m) m.dataset.kind = 'login'; } catch (e) {}
            if (n) try { if (window.SoundManager) SoundManager.sfx('ui', 'achieve', { gap: 0, important: true }); } catch (e) {}
        },
        openCal() { if (!(window.Account && Account.info()) || !this.loginBonus()) this.showLogin(0); },
        playReward(game, data) {
            const d = today(), r = Object.assign({ day: '', got: 0 }, load(K.reward, {}));
            if (r.day !== d) { r.day = d; r.got = 0; }
            if (r.got >= PLAY_REWARD_MAX || data.failed || data.custom) return; // クリエイト譜面はもらえない
            const win = !!(data.win || data.clear || data.cleared || (data.rank && /^[SA]/.test(data.rank)) || data.place === 1);
            const n = Math.min(PLAY_REWARD_MAX - r.got, win ? PLAY_REWARD.win : PLAY_REWARD.play);
            r.got += n; save(K.reward, r);
            const w = this.wallet(); w.stars += n; w.earned += n; save(K.stars, w); this.changed();
            this.toast(`🌟+${n}　${game === 'study' ? '勉強' : 'あそび'}のごほうび${win ? '（勝ち）' : ''}　今日 ${r.got}/${PLAY_REWARD_MAX}`);
        },
        init() {
            this._pc = 0;
            // 🎁 アカウントがあって、画面が落ち着いてから（記録の読みこみを待つ）
            const tryLogin = () => { if (window.Account && Account.info() && (!Account.state || Account.state === 'active' || Account.state === 'none')) { this.loginBonus(); return true; } return false; };
            setTimeout(() => { if (!tryLogin()) { const t = setInterval(() => { if (tryLogin()) clearInterval(t); }, 3000); } }, 4000);
            ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { this.lastInput = Date.now(); }, { passive: true, capture: true }));
            setInterval(() => this.tickPlay(), 1000);
            setInterval(() => { if (window.Afk && Afk.on) return; this.scan(false); this.reportScore(); }, 30000);
            window.addEventListener('pagehide', () => this.flushPlay(), true);
            document.addEventListener('visibilitychange', () => { if (document.hidden) this.flushPlay(); else this._tickAt = Date.now(); });
            setTimeout(() => { this.scan(true); this.dailyState(); this.renderBar(); this.reportScore(); }, 2500);
        }
    };
    window.Meta = Meta;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Meta.init()); else Meta.init();
})();
