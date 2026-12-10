// =====================================================================
// 🕯 灯の底（あかりのそこ・2026-12-05）: 暗い地下の国を、細い剣ひとつで進む。横から見たアクション
//   ・さす（Z / J）: 前を細い剣でさす（弾は消えない。2026-12-07）。おしつづけてはなすと「溜め突き」（前へとびこむ・×2.5・つらぬく）
//   ・パリィ（X / K）: 敵の攻撃（やり・はさみ・弾）が当たる瞬間に合わせると、はじいて敵に「すき」ができる（すきの敵には ×2）。弾ははね返る
//   ・回避（C / L / Shift）: すばやく走りぬける。その間は当たらない。ぎりぎりでよけると「見切り」（次のさす ×2）
//   ・ふいうち: 敵の後ろからさすと ×3。敵はふり向くのがおそいので、回避で後ろへまわる。こうらむしは前からはほとんど効かない
//   ・いやす（V / Q をおしつづける）: 敵を倒すと落ちる「灯の欠片」を HEAL_COST 個使って、灯（体力）を1つもどす（2026-12-07。前は さすと たまる油）
//   ・2026-12-05: たましい・Lv・🎁 宝箱・🔓 ひらく は なくした。強くなる 道具は なく、うでだけで たたかう。⚖ むずかしさは 5つ
//   ・3つの場所: 苔の洞（0分）→ 結晶の坑（3分20秒）→ 灰の都（6分40秒）。5分で「大あごの番人」、10分で「底の主」（たおすと夜明け）
//   記録: localStorage 'inamu_deep'（アカウントにも送る）。Meta.emit('deep', 'result', ...) で実績・ミッション・ランキング
//   🎨 2026-12-05 作りこみ: 灯もりと むしに 体の動き（走る・とぶ・さす・パリィ・回避・いやす・やられる・たおれる）。場所ごとの景色
// =====================================================================
(function () {
    'use strict';
    const SAVE = 'inamu_deep';
    const GROUND = 440, WORLD_W = 1360, GRAV = 1900, RUN_SEC = 600, BOSS1_AT = 300;
    const PLATS = [[130, 335, 165], [465, 315, 150], [755, 345, 175], [1060, 310, 160]]; // [x, y, 幅]（地面から 95〜130・ジャンプは 136 まで）。2026-12-07 マップを 1600 → 1360 に
    let LO = 0, HI = WORLD_W; // 🧱 今 動ける はば（大きな壁が立つと、まん中までに せまくなる。setWall が変える）
    let MUTE = 0; // 🤖 CPU の 動きでは 音を 出さない
    const sfx = (k, o) => { if (MUTE) return; try { if (window.SoundManager) SoundManager.sfx('dp', k, o || { gap: 40 }); } catch (e) {} };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    // ⚡ 2026-12-06 軽く: 色の 文字は おぼえておく（毎フレーム 同じ 色を 作りなおさない）
    const HEXC = new Map(), COLC = new Map();
    const hex = h => { let v = HEXC.get(h); if (!v) { v = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; HEXC.set(h, v); } return v; };
    const memo = (key, make) => { let v = COLC.get(key); if (v === undefined) { if (COLC.size > 3000) COLC.clear(); v = make(); COLC.set(key, v); } return v; };
    const mix = (a, b, k) => memo(a + b + (Math.round(k * 1000) / 1000), () => { const A = hex(a), B = hex(b); return `rgb(${Math.round(lerp(A[0], B[0], k))},${Math.round(lerp(A[1], B[1], k))},${Math.round(lerp(A[2], B[2], k))})`; });
    const rgba = (h, a) => { a = Math.round(a * 1000) / 1000; return memo(h + '/' + a, () => { const A = hex(h); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; }); };

    // ---------------- 力（2026-12-05: 宝箱を なくしたので、ふつうは ふえない。テストや これからのために のこす） ----------------
    const PASSIVES = {
        might: { icon: '💪', name: '力の石', desc: '攻撃力 +15%' },
        vigor: { icon: '🕯', name: '灯の器', desc: '灯の最大数 +1・1つ回復' },
        reach: { icon: '📏', name: '長い剣', desc: '剣の届く距離 +12%' },
        swift: { icon: '🪶', name: '風の羽', desc: '走る速さ +8%' },
        oilup: { icon: '🫙', name: '欠片の器', desc: '強敵が落とす灯の欠片 +1' },
        parry: { icon: '🛡', name: '受け流しの心得', desc: 'パリィの受付 +0.04秒・ひるむ時間が長くなる' },
        guard: { icon: '🪨', name: '盾の心得', desc: 'パリィの待ち時間 −15%' },
        shadow: { icon: '🌑', name: '影の心得', desc: '不意打ちの倍率 +0.6' },
        step: { icon: '💨', name: '風の足', desc: '回避の待ち時間 −12%' },
        haste: { icon: '⏩', name: '速い手', desc: '攻撃の待ち時間 −10%' }
    };
    // 👤 灯もり（ひらくと選べる）
    //   2026-12-07「デメリットを消して・他のキャラの能力も突出させて」: 弱い所は なし。1人に1つ、はっきりした 強み
    //   hp 灯 +・spd 走る速さ ×・back 不意打ちの倍 +・parry 受付 +秒・parK パリィの攻撃 ×・atk 攻撃 ×・ctr 影返し ×・mik 見切りの受付 +秒・reach 剣の長さ ×・lunge 溜め突き ×・chg 溜める時間 ×
    //   sta 回避のスタミナ ×・air 空中で跳べる回数・cut 回避で通りぬけると斬る ×・cost 回復に使う欠片・healN 回復する灯・heal 回復の時間 ×・raise おこす時間 ×・share 回復すると近くの仲間も +
    const CHARS = {
        akari: { name: '灯もり', icon: '🕯', desc: '影返し ×2・見切りやすい・攻撃力 ×1.2', hp: 0, spd: 1, back: 0, parry: 0, atk: 1.2, ctr: 1.7, mik: 0.05, cloak: '#26324f', trim: '#8aa2c8', lamp: '#ffcf6b' },
        kage: { name: '影ぬい', icon: '🌑', desc: '不意打ち ×4・足が速い', hp: 0, spd: 1.15, back: 1, parry: 0, cloak: '#2b2140', trim: '#b48cff', lamp: '#c9a4ff' },
        tate: { name: '盾もち', icon: '🛡', desc: 'パリィの攻撃力 ×4・パリィしやすい・灯 +2', hp: 2, spd: 1, back: 0, parry: 0.1, parK: 4, cloak: '#3b3023', trim: '#ffd98a', lamp: '#ffb070' },
        yari: { name: '槍もち', icon: '🔱', desc: '剣の届く距離 ×1.6・溜め突き ×1.8・溜めが早い', hp: 0, spd: 1, back: 0, parry: 0, reach: 1.6, lunge: 1.8, chg: 0.6, cloak: '#24382f', trim: '#8fd6a8', lamp: '#c8f0a8' },
        kaze: { name: '風きり', icon: '🍃', desc: '回避で敵を斬る・三段ジャンプ・回避を続けて使える', hp: 0, spd: 1.12, back: 0, parry: 0, sta: 0.4, air: 2, cut: 2.2, cloak: '#1f3340', trim: '#8fd8ff', lamp: '#bfe8ff' },
        iya: { name: '癒し手', icon: '🌿', desc: '回復量が2倍・欠片2つで回復・近くの仲間も回復', hp: 0, spd: 1, back: 0, parry: 0, atk: 1.1, heal: 0.5, healN: 2, cost: 2, share: 1, raise: 0.4, cloak: '#3a2a33', trim: '#ffb3c8', lamp: '#ffd0dc' }
    };
    // ⚖ むずかしさ（2026-12-05: 「難易度を複数用意して」「ひらくを無くして プレイスキルで戦う」→ 深さと ひらくを やめて、はじめから 5つ 選べる）
    //   hp: むしの体力 ×・wind: かまえの長さ ×・cd: わざの あいだ ×・life: 灯の最大（2026-12-07「回復しにくくする代わりに 難易度ごとに最大HPを」前は 7・5・5・4・3）
    const DIFFS = [
        { name: 'やさしい', hp: 0.6, wind: 1.3, cd: 1.4, life: 9 },
        { name: 'ふつう', hp: 1, wind: 1, cd: 1, life: 7 },
        { name: '難しい', hp: 1.4, wind: 0.85, cd: 0.8, life: 6 },
        { name: 'とても難しい', hp: 1.9, wind: 0.74, cd: 0.65, life: 5 },
        { name: '地獄', hp: 2.6, wind: 0.64, cd: 0.5, life: 4 }
    ];
    const KS = 0.8; // 灯もりの大きさ（2026-12-05 背を小さく）
    const SHEATH_A = Math.PI - 0.62; // 腰の さやの向き（うしろ下）
    const DUEL_REST = 8, BOSS_REST = 10; // ⏳ 強いむし・ぬしを たおしてから 次が 来るまで（2026-12-06 3 → 8・3.5 → 10）
    const SMALL_FX = new Set(['dot', 'ink', 'shard', 'spark', 'rise', 'ghost']); // 🖥 画質 中・低で へらす 小さな粒
    const REJOIN_KEY = 'inamu_dp_rejoin'; // ↩ 切れたあと もどるため（部屋・席・key）
    const CDK = { stT: 1, stun: 1, brk: 1, iv: 1 }, POS = { x: 1, y: 1, vx: 1, vy: 1 }; // 👥 へっていくだけの時間・場所と速さ（snap）
    const EMOTES = ['👋', '👍', '❗', '❓', '🙏', '😊', '😢', '💤'], EMO_SEC = 2.5; // 💬 エモート（2026-12-10）: 頭の上に出す。数字キー 1〜8 か 上の 💬
    const ME_NO = new Set('anim sq sqV lampA lampV blinkT hoodX hoodVX hoodY hoodVY lastFace calmT sheath idleT walk jumpBuf coyote atkBuf atkCD parryCD parryCDMax dodgeCD staWait staFlash dx0 dy0 wardAt rallyAt shadeAt hitN mothN mrN rallyN mikiriShown emo'.split(' ')); // 👥 ほかの人の画面に いらないもの（dp_me）
    const RAISE_SEC = 2, RAISE_R = 70, MATE_EV = ['nPar', 'nMik', 'nHurt', 'nCtr', 'nHeal', 'nAtk', 'nRaise']; // 👥 たおれた なかまの そばで 🫙 を 長おしすると おこせる（2026-12-06）
    const ATK = 14, CTR_K = 1.17, SLOW = { t: 0.75, k: 0.12 }, PARRY_SLOW = { t: 0.3, k: 0.05 }; // 🗡 さす強さ（前は 12）・影返しの倍率（前は 1.6）・見切りと影返しのスロー・パリィのスロー（本当の秒, 速さ）
    const ATK_ST = new Set(['act', 'land', 'quake', 'sweep', 'charge', 'nova', 'slash', 'jump']); // ⚔ 攻撃を出している形
    const BOSS_AOE = 240, BOSS_NOVA = 200, DODGE_SEC = 0.2, MIKIRI_WIN = 0.12; // 💨 回避の長さ・見切りは 回避の はじめ〜まんなか MIKIRI_WIN 秒だけ。その間に、回避を始めた場所へ攻撃が届いたときだけ（wouldHit）
    const STA_H = 18; // 🟢 スタミナの バーの 高さ（HUD）
    const MOB_MAX = 4, SUMMON_MAX = 5; // 🐛 ざこの 上限（2026-12-06）: 自然に出る ざこ・ぬしが よぶ ざこ（べつべつに 数える）
    const STA_MAX = 100, DODGE_STA = 30, STA_REGEN = 55, STA_WAIT = 0.45; // 🟢 スタミナ（2026-12-06）: 回避で へる・少し まつと もどる
   
    // 🌋 番人の 地ならし・✴ 底の主の 光の輪 の 広さ
    const MAXLV = 5, BUF = 220, REACH = 128, HEAL_COST = 3, SHARD_MAX = 12, HEAL_SEC = 0.9, CHARGE_SEC = 0.45, ORB_K = 1.6, PLAT_HP = 1.4; // REACH: 剣の長さ（2026-12-06 112 → 128）・BUF: 先行入力のミリ秒・ORB_K: 弾の速さ ×・PLAT_HP: 足場が たえる秒
    // 🗺 場所（時間で変わる）
    const AREAS = [
        { at: 0, name: '苔の洞', sky: ['#050d0c', '#0b1f1c', '#11322b'], far: '#0e2622', mid: '#153530', ground: '#08120f', edge: '#4fa57c', glow: '#86ffc8', prop: 'moss' },
        { at: 200, name: '結晶の坑', sky: ['#090614', '#150e2b', '#231840'], far: '#1b1433', mid: '#261d48', ground: '#0c0916', edge: '#9a7ae8', glow: '#dcc0ff', prop: 'crystal' },
        { at: 400, name: '灰の都', sky: ['#100706', '#241009', '#38190e'], far: '#26140e', mid: '#371e14', ground: '#120906', edge: '#e08a52', glow: '#ffb47a', prop: 'ruin' }
    ];
    const LORE = window.DeepLore || { story: [], world: [], areas: [], foes: {}, chars: {}, ending: [], endChar: {} }, lore = t => LORE.foes[t] || {}; // 📜 世界の文（deep-lore.js）
    const areaAt = t => t >= AREAS[2].at ? 2 : t >= AREAS[1].at ? 1 : 0;

    // ---------------- 地底のむし ----------------
    //   atk: 近くでかまえて（wind）→ 攻撃（act・パリィできる）→ すき（rec）。shoot: 弾（パリィではね返る）
    const FOES = {
        crawl: { name: 'はいむし', hp: 20, spd: 75, r: 16, xp: 1, col: '#7fa9b8', turn: 0.55, atk: { range: 80, wind: 0.5, act: 0.16, rec: 0.55, reach: 34 } }, // 2026-12-05 かみつく
        hop: { name: 'とびむし', hp: 28, spd: 125, r: 14, xp: 2, col: '#9bb57a', turn: 0.4, hop: true },
        lance: { name: 'やりむし', hp: 45, spd: 95, r: 17, xp: 3, col: '#c99470', turn: 0.6, atk: { range: 120, wind: 0.6, act: 0.22, rec: 0.75, reach: 78 } },
        wing: { name: 'はねむし', hp: 18, spd: 140, r: 13, xp: 2, col: '#a991c4', turn: 0.2, fly: true, shoot: { cd: 1.8, wind: 0.5 }, dive: { wind: 0.55, act: 0.42, rec: 0.5 } }, // 弾と つっこみ
        shell: { name: 'こうらむし', hp: 70, spd: 55, r: 21, xp: 4, col: '#c8ad6a', turn: 0.8, shield: true, atk: { range: 85, wind: 0.75, act: 0.2, rec: 0.85, reach: 62 } },
        boss1: { name: '大あごの番人', hp: 1400, spd: 155, r: 46, xp: 60, col: '#c07465', turn: 0.7, boss: 1 },
        boss2: { name: '底の主', hp: 1700, spd: 180, r: 40, xp: 150, col: '#93a2c8', turn: 0.35, boss: 2, fly: true, oc: 5 },
        boss3: { name: '晶を背負うもの', hp: 1500, spd: 95, r: 48, xp: 90, col: '#a48ad8', turn: 0.7, boss: 3, oc: 4 }, // 💎 結晶の坑のぬし（わざは全部 MOVES）
        // ⚔ 強いむし（1体ずつ・わざは MOVES）
        mantis: { name: 'かまきり騎士', hp: 340, spd: 145, r: 22, xp: 40, col: '#a7b46f', turn: 0.3, duel: 1, oc: 1 },
        rhino: { name: 'いわかぶと', hp: 480, spd: 105, r: 28, xp: 50, col: '#b08a64', turn: 0.5, duel: 1, shield: true, oc: 2 },
        spider: { name: 'かげぐも', hp: 300, spd: 190, r: 22, xp: 45, col: '#9a86b8', turn: 0.2, duel: 1, fly: true, hang: true },
        hornet: { name: 'はりばち', hp: 280, spd: 210, r: 20, xp: 45, col: '#b39a5c', turn: 0.2, duel: 1, fly: true, hover: true, oc: 2 },
        scorpion: { name: 'よろいさそり', hp: 420, spd: 125, r: 26, xp: 50, col: '#a07a62', turn: 0.4, duel: 1, oc: 7 },
        // ⚔ 強いむし その2: 骨組み（体の形の動き）は body と同じ。見た目は deep-art.js で1つずつ別
        blademantis: { name: 'やいばかまきり', hp: 380, spd: 170, r: 25, xp: 55, col: '#b07a5a', turn: 0.25, duel: 1, body: 'mantis', oc: 2 },
        steelbeetle: { name: 'はがねかぶと', hp: 560, spd: 120, r: 31, xp: 60, col: '#7f8ea0', turn: 0.45, duel: 1, shield: true, body: 'rhino', oc: 2 },
        poisonspider: { name: 'どくぐも', hp: 360, spd: 210, r: 24, xp: 55, col: '#8aa66a', turn: 0.2, duel: 1, fly: true, hang: true, body: 'spider', oc: 3 },
        queenbee: { name: '女王ばち', hp: 420, spd: 230, r: 24, xp: 60, col: '#c08a5a', turn: 0.2, duel: 1, fly: true, hover: true, body: 'hornet', oc: 2 },
        sandking: { name: '砂の王さそり', hp: 620, spd: 135, r: 32, xp: 65, col: '#c8b088', turn: 0.4, duel: 1, body: 'scorpion', oc: 7 },
        // ⚔ 強いむし その3（2026-12-07）: 体も わざも 新しい
        moth: { name: '灯喰い蛾', hp: 300, spd: 200, r: 22, xp: 45, col: '#b9a3c0', turn: 0.2, duel: 1, fly: true, hover: true, oc: 2 },
        centi: { name: '鎖むかで', hp: 460, spd: 150, r: 24, xp: 55, col: '#b0664e', turn: 0.35, duel: 1, oc: 2, box: 22 },
        hollow: { name: '灯をなくした者', hp: 520, spd: 165, r: 21, xp: 65, col: '#9a86d0', turn: 0.22, duel: 1, oc: 6 }
    };
    // ⚔ 新しい強敵とぬし（2026-12-11）: 体の形と動きは body と同じ。名前・色・わざ・強さ（ROSTER の LV）がちがう
    const NEWF = {
        kirimantis: ['mantis', '霧かまきり', 360, 160, '#a9b8b0', 4], lavarhino: ['rhino', '熔岩かぶと', 520, 110, '#c8704a', 2], glassspider: ['spider', '硝子ぐも', 320, 200, '#9fc8d8', 5], thunderbee: ['hornet', '雷ばち', 300, 225, '#d8c860', 2], ashmoth: ['moth', '灰の大蛾', 330, 205, '#a8a098', 6],
        frostmantis: ['mantis', '氷のかまきり', 380, 165, '#a8d0e0', 5], ironcenti: ['centi', '鉄むかで', 500, 155, '#8a8f98', 7], nightspider: ['spider', '夜ぐも', 340, 215, '#5a5a90', 4], crystalscorp: ['scorpion', '晶さそり', 470, 130, '#b8a0e0', 4], ghostbee: ['hornet', 'まぼろしばち', 310, 235, '#c8c0e8', 0], shadowhollow: ['hollow', '影を連れた者', 540, 170, '#6a6a90', 6],
        firemantis: ['mantis', '炎のかまきり', 400, 170, '#e07a4a', 2], goldrhino: ['rhino', '金のかぶと', 600, 115, '#e0c060', 7], stormmoth: ['moth', '嵐の蛾', 360, 215, '#8ab0c8', 5], bonecenti: ['centi', '骨むかで', 520, 160, '#e0d8c0', 7], blackscorp: ['scorpion', '黒さそり', 500, 135, '#4a4048', 3], lasthollow: ['hollow', '最後の灯もり', 560, 175, '#d8b070', 2],
        moonmaw: ['boss2', '月を呑むもの', 1700, 180, '#c8c8a0', 7], rustjaw: ['boss1', '錆びた大あご', 1500, 160, '#a8704a', 2], ashking: ['boss2', '灰の王', 1750, 185, '#9a9088', 6],
        frostmother: ['boss3', '凍った晶の母', 1600, 100, '#a8d0f0', 5], nightweaver: ['boss2', '夜を編むもの', 1800, 190, '#6a6aa8', 4], burninggate: ['boss1', '燃える門', 1600, 165, '#e0603a', 2], deepest: ['boss3', '底より深いもの', 1900, 105, '#40405a', 6]
    };
    for (const [t, [b, name, hp, spd, col, oc]] of Object.entries(NEWF)) FOES[t] = Object.assign({}, FOES[b], { name, hp, spd, col, body: b, oc, xp: FOES[b].xp + 10 });
    // 💥 攻撃が当たった瞬間の 絵（2026-12-07「ボスの攻撃にあまりインパクトがない」）: [明るい色, 暗い色, 形 r 岩 / b 刃 / c 結晶 / f 火]
    const MAT = { mantis: ['#eaf6c4', '#5f7a3a', 'b'], blademantis: ['#ffe0c4', '#9a4632', 'b'], rhino: ['#f0d2a4', '#6d4f34', 'r'], steelbeetle: ['#e8f2ff', '#4f6075', 'c'], spider: ['#ece4ff', '#5a4a78', 'b'], poisonspider: ['#dcf59a', '#4d6a35', 'f'], hornet: ['#ffeab0', '#8a6a2c', 'b'], queenbee: ['#ffe0a0', '#a0622c', 'b'], scorpion: ['#f4dfae', '#7a5a3a', 'r'], sandking: ['#fff0c0', '#9a7a48', 'r'], moth: ['#ffe0b0', '#a0603a', 'f'], centi: ['#ffc8a8', '#7a3a2c', 'r'], hollow: ['#dcc8ff', '#4a3480', 'f'], boss1: ['#ffc890', '#7a2f20', 'r'], boss2: ['#dfe6ff', '#39406e', 'f'], boss3: ['#f0e6ff', '#5d4796', 'c'] };
    const ORBC = ['#d59bff', '#b8d98a', '#ffc27a', '#b9e86a', '#cdb4ff', '#9fc0ff', '#a98cf0', '#e8cf96']; // 🔮 弾の色（FOES.oc）

    // ---------------- ⚔ 強いむし（2026-12-05: 「回避がメイン・しっかりした敵を1体ずつ」と言われた） ----------------
    //   1体ずつ出てくる。わざ（MOVES）は「かまえ wind → 攻撃 act → すき rec」。act の zone が当たる所（かまえの間も 同じ所が 赤く光る）
    //   hit があれば 当たりは hit（とっしんの体など）、なければ zone。land: 地面におりたら次へ。tick: 毎回よぶ。init: はじめに1回
    const HANG = GROUND - 235; // かげぐもが ぶらさがる高さ（二段ジャンプで とどく）
    const frontZ = (e, a, b, h) => ({ k: 'rect', x1: e.face > 0 ? e.x + a : e.x - b, x2: e.face > 0 ? e.x + b : e.x - a, y1: e.y - h, y2: e.y });
    const bodyZ = (e, pad, h) => ({ k: 'rect', x1: e.x - e.r - pad, x2: e.x + e.r + pad, y1: e.y - h, y2: e.y });
    // 🏃 走りぬける わざの範囲（2026-12-07 点検）: 速さ × 時間 + 体の大きさ。走っている間は 今いる所から先だけ
    const runZ = (vx, d, pad, h) => e => { const f = e.face, q = e.r + pad, end = e.x0 + f * (vx * d * (e.spdK || 1) + q), st = (e.st === 'act' ? e.x : e.x0) - f * q, H = h || e.r * 2; return [{ k: 'rect', x1: clamp(Math.min(st, end), 0, WORLD_W), x2: clamp(Math.max(st, end), 0, WORLD_W), y1: GROUND - H, y2: GROUND }]; };
    const atWall = e => (e.face < 0 && e.x <= LO + 40) || (e.face > 0 && e.x >= HI - 40); // 壁へ向かって走っているときだけ止まる（前は 壁ぎわで ふり向いて走る2回目が すぐ終わった）
    // 🌙 弧を描く わざ（ax,ay → bx,by・まんなかが ah 高い）
    const arcAt = (e, u) => [lerp(e.ax, e.bx, u), lerp(e.ay, e.by, u) - 4 * e.ah * u * (1 - u)];
    const arcU = e => e.st === 'act' ? clamp(1 - e.stT / (e.stD || 1), 0, 1) : 0;
    const arcZ = e => [{ k: 'arc', ax: e.ax, ay: e.ay, bx: e.bx, by: e.by, ah: e.ah, up: e.r, r: e.r + 22, u0: arcU(e) }];
    const arcHit = e => [{ k: 'circ', x: e.x, y: e.y - e.r, r: e.r + 22 }];
    const arcGo = (W, e) => { const [x, y] = arcAt(e, arcU(e)); e.vx = 0; e.vy = 0; e.x = x; e.y = y; };
    const CLIMB = { name: 'のぼる', steps: [{ st: 'move', d: 0.8, pose: 'climb', tick: (W, e, p, dt) => { e.vx = 0; e.y += (HANG - e.y) * Math.min(1, dt * 4.5); } }] };
    const HOVER = GROUND - 165; // はりばちが うかぶ高さ
    const RISE = { name: '戻る', steps: [{ st: 'move', d: 0.6, pose: 'walk', tick: (W, e, p, dt) => { e.vx *= 0.9; e.y += (HOVER - e.y) * Math.min(1, dt * 5); } }] };
    const jabZ = e => ({ k: 'rect', x1: e.face > 0 ? e.x - 6 : e.x - e.r - 80, x2: e.face > 0 ? e.x + e.r + 80 : e.x + 6, y1: e.y - e.r * 2.2, y2: GROUND });
    const aimDive = (e, p) => { e.x0 = e.x; e.y0 = e.y - e.r; const tx = p.x, ty = p.y - 16; e.dang = Math.atan2(ty - e.y0, tx - e.x0); e.dlen = Math.hypot(tx - e.x0, ty - e.y0) + 70; };
    // 強くなるたびに 名前の前に つく（2026-12-05: 「どんどん強く・同じのが出てきて面白くない」）
    const TIER_NAME = ['', '赤目の ', '古き ', '影の ', '底なしの '];
    const MOVES = {
        mantis: [
            { name: '二連斬り', w: 3, max: 200, steps: [
                { st: 'wind', d: 0.5, pose: 'raise', track: 1 },
                { st: 'act', d: 0.13, pose: 'slash', vx: 260, dmg: 1, arc: 1, zone: e => [frontZ(e, -12, e.r + 100, 84)] },
                { st: 'wind', d: 0.24, pose: 'raise2', track: 1 },
                { st: 'act', d: 0.15, pose: 'slash2', vx: 360, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + 128, 84)] },
                { st: 'rec', d: 0.7, pose: 'rec' }] },
            { name: 'とびかかり', w: 2, min: 110, steps: [
                { st: 'wind', d: 0.6, pose: 'crouch', track: 1, tick: (W, e, p) => { if (e.stT > 0.14) e.tx = clamp(p.x + p.vx * 0.15, 60, WORLD_W - 60); } },
                { st: 'air', d: 1.4, pose: 'leap', land: 1, init: (W, e) => { const T = 2 * 820 / GRAV; e.vy = -820; e.vx = (e.tx - e.x) / T; e.face = e.tx >= e.x ? 1 : -1; } },
                { st: 'act', d: 0.12, pose: 'slam', dmg: 1, init: (W, e) => { e.vx = 0; W.g.shake = Math.max(W.g.shake, 9); W.puff(e.x, GROUND - 4, 14, '#7d7058'); sfx('boom'); }, zone: e => [{ k: 'rect', x1: e.tx - 82, x2: e.tx + 82, y1: GROUND - 58, y2: GROUND }] },
                { st: 'rec', d: 0.9, pose: 'stuck' }] },
            { name: '突き進み', w: 2, min: 150, max: 430, steps: [
                { st: 'move', d: 0.22, pose: 'back', vx: -300 },
                { st: 'wind', d: 0.5, pose: 'aim', track: 1, tick: (W, e) => { e.x0 = e.x; } },
                { st: 'act', d: 0.34, pose: 'dash', vx: 1050, dmg: 1, zone: runZ(1050, 0.34, 12, 60), hit: e => [bodyZ(e, 12, 60)], tick: (W, e) => { if (Math.random() < 0.6) W.puff(e.x - e.face * e.r, GROUND - 4, 1, '#6d6450'); } },
                { st: 'rec', d: 0.6, pose: 'rec' }] },
            { name: '三連斬り', w: 3, max: 220, tier: 3, steps: [
                { st: 'wind', d: 0.46, pose: 'raise', track: 1 },
                { st: 'act', d: 0.12, pose: 'slash', vx: 260, dmg: 1, arc: 1, zone: e => [frontZ(e, -12, e.r + 100, 84)] },
                { st: 'wind', d: 0.22, pose: 'raise2', track: 1 },
                { st: 'act', d: 0.13, pose: 'slash2', vx: 340, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + 120, 84)] },
                { st: 'wind', d: 0.3, pose: 'raise', track: 1 },
                { st: 'act', d: 0.16, pose: 'slash2', vx: 460, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + 150, 84)] },
                { st: 'rec', d: 0.85, pose: 'rec' }] }
        ],
        rhino: [
            { name: '角はね', w: 3, max: 180, steps: [
                { st: 'wind', d: 0.65, pose: 'lower', track: 1 },
                { st: 'act', d: 0.2, pose: 'toss', vx: 180, dmg: 1, zone: e => [frontZ(e, 0, e.r + 95, 118)] },
                { st: 'rec', d: 0.65, pose: 'rec' }] },
            { name: '転がり', w: 2, min: 90, steps: [
                { st: 'wind', d: 0.85, pose: 'curl', track: 1, tick: (W, e) => { e.x0 = e.x; } },
                { st: 'act', d: 1.15, pose: 'roll', vx: 700, dmg: 1, zone: runZ(700, 1.15, 4), hit: e => [bodyZ(e, 4, e.r * 2)], tick: (W, e) => { if (Math.random() < 0.5) W.puff(e.x - e.face * e.r, GROUND - 3, 1, '#6d5a4a'); if (atWall(e)) { W.g.shake = Math.max(W.g.shake, 10); sfx('boom'); e.stT = 0; } } },
                { st: 'rec', d: 1.0, pose: 'dizzy' }] },
            { name: '地ならし', w: 2, steps: [
                { st: 'wind', d: 0.75, pose: 'rear' },
                { st: 'act', d: 0.12, pose: 'stomp', dmg: 1, init: (W, e) => { [-1, 1].forEach(dir => W.g.waves.push({ x: e.x + dir * (e.r + 6), dir, life: 1.2, hit: false, src: e })); W.g.shake = Math.max(W.g.shake, 11); sfx('boom'); W.puff(e.x, GROUND - 4, 16, '#7d7058'); }, aim: e => [{ k: 'rect', x1: e.x - e.r - 510, x2: e.x + e.r + 510, y1: GROUND - 26, y2: GROUND }, bodyZ(e, 34, 44)], zone: e => [bodyZ(e, 34, 44)] },
                { st: 'rec', d: 0.65, pose: 'rec' }] },
            { name: '二度転がり', w: 2, min: 90, tier: 3, steps: [
                { st: 'wind', d: 0.8, pose: 'curl', track: 1, tick: (W, e) => { e.x0 = e.x; } },
                { st: 'act', d: 0.9, pose: 'roll', vx: 720, dmg: 1, zone: runZ(720, 0.9, 4), hit: e => [bodyZ(e, 4, e.r * 2)], tick: (W, e) => { if (atWall(e)) e.stT = 0; } },
                { st: 'wind', d: 0.38, pose: 'curl', track: 1, tick: (W, e) => { e.x0 = e.x; } },
                { st: 'act', d: 0.9, pose: 'roll', vx: 760, dmg: 1, zone: runZ(760, 0.9, 4), hit: e => [bodyZ(e, 4, e.r * 2)], tick: (W, e) => { if (atWall(e)) { W.g.shake = Math.max(W.g.shake, 10); e.stT = 0; } } },
                { st: 'rec', d: 1.1, pose: 'dizzy' }] }
        ],
        spider: [
            { name: '落下', w: 3, steps: [
                { st: 'wind', d: 0.7, pose: 'spread', tick: (W, e, p) => { e.vx = e.stT > 0.2 ? clamp(p.x - e.x, -1, 1) * Math.min(480, Math.abs(p.x - e.x) * 7) : 0; } },
                { st: 'act', d: 1.2, pose: 'drop', land: 1, dmg: 1, init: (W, e) => { e.vy = 200; e.vx = 0; }, tick: (W, e, p, dt) => { e.vx = 0; e.vy += 3200 * dt; e.y = Math.min(GROUND, e.y + e.vy * dt); if (e.y >= GROUND && e.vy > 0) { W.g.shake = Math.max(W.g.shake, 8); W.puff(e.x, GROUND - 4, 12, '#6d6480'); sfx('boom'); e.vy = 0; e.sq = 0.3; } }, zone: e => [{ k: 'rect', x1: e.x - 36, x2: e.x + 36, y1: e.y - e.r * 2, y2: GROUND }], hit: e => [bodyZ(e, 6, e.r * 2)] },
                { st: 'rec', d: 1.0, pose: 'land' },
                CLIMB.steps[0]] },
            { name: '糸うち', w: 2, steps: [
                { st: 'wind', d: 0.55, pose: 'aimweb', tick: (W, e, p) => { e.aim = Math.atan2(p.y - 18 - (e.y - e.r), p.x - e.x); e.vx *= 0.9; } },
                { st: 'act', d: 0.12, pose: 'shoot', init: (W, e) => { for (let i = -1; i <= 1; i++) { const a = e.aim + i * 0.28; W.g.orbs.push({ x: e.x, y: e.y - e.r, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 8, foe: true, life: 4, src: e, oc: FOES[e.t].oc }); } sfx('shoot'); }, aim: e => [-1, 0, 1].map(i => ({ k: 'ray', x: e.x, y: e.y - e.r, ang: e.aim + i * 0.28, len: 600 })) },
                { st: 'rec', d: 0.5, pose: 'hang' }] },
            { name: '子ぐも', w: 1, cond: W => W.g.foes.filter(f => !f.dead && !FOES[f.t].duel && !FOES[f.t].boss).length < 4, steps: [
                { st: 'wind', d: 0.6, pose: 'brood' },
                { st: 'act', d: 0.12, pose: 'brood', init: (W, e) => { for (const dx of [-50, 50]) { const m = W.summon('crawl', e.x + dx); if (m) m.y = e.y; } sfx('wind'); } },
                { st: 'rec', d: 0.5, pose: 'hang' }] }
        ],
        hornet: [
            { name: 'ひと刺し', w: 3, steps: [
                { st: 'wind', d: 0.62, pose: 'aim', track: 1, init: (W, e, p) => aimDive(e, p), tick: (W, e, p) => { e.vx *= 0.85; if (e.stT > 0.12) aimDive(e, p); } },
                { st: 'act', d: 0.42, pose: 'dive', dmg: 1, init: (W, e) => { e.face = Math.cos(e.dang) >= 0 ? 1 : -1; e.thud = 0; sfx('wind'); }, tick: (W, e, p, dt) => { const sp = Math.max(980, e.dlen / 0.4); e.vx = Math.cos(e.dang) * sp; e.y = clamp(e.y + Math.sin(e.dang) * sp * dt, HANG - 40, GROUND); if (Math.hypot(e.x - e.x0, e.y - e.r - e.y0) > e.dlen - 14) e.vx = 0, e.stT = Math.min(e.stT, 0.02); if (e.y >= GROUND) { e.vx = 0; if (!e.thud) { e.thud = 1; W.g.shake = Math.max(W.g.shake, 6); W.puff(e.x, GROUND - 3, 8, '#7d7058'); } } }, zone: e => [{ k: 'ray', x: e.x0, y: e.y0, ang: e.dang, len: e.dlen + e.r, hw: e.r + 14 }], hit: e => [bodyZ(e, 6, e.r * 2)] },
                { st: 'rec', d: 0.55, pose: 'rec', init: (W, e) => { e.vx *= 0.3; } },
                RISE.steps[0]] },
            { name: '三連刺し', w: 2, max: 280, steps: [
                { st: 'move', d: 0.4, pose: 'walk', tick: (W, e, p, dt) => { const tx = p.x - e.face * 55; e.vx = clamp(tx - e.x, -1, 1) * Math.min(700, Math.abs(tx - e.x) * 8); e.y += (GROUND - 62 - e.y) * Math.min(1, dt * 7); } },
                { st: 'wind', d: 0.34, pose: 'jab0', track: 1, tick: (W, e, p, dt) => { e.y += (GROUND - 62 - e.y) * Math.min(1, dt * 7); } },
                { st: 'act', d: 0.1, pose: 'jab', vx: 260, dmg: 1, zone: e => [jabZ(e)] },
                { st: 'wind', d: 0.2, pose: 'jab0', track: 1 },
                { st: 'act', d: 0.1, pose: 'jab', vx: 300, dmg: 1, zone: e => [jabZ(e)] },
                { st: 'wind', d: 0.2, pose: 'jab0', track: 1 },
                { st: 'act', d: 0.12, pose: 'jab', vx: 360, dmg: 1, zone: e => [jabZ(e)] },
                { st: 'rec', d: 0.6, pose: 'rec' },
                RISE.steps[0]] },
            { name: '針の雨', w: 1, steps: [
                { st: 'wind', d: 0.5, pose: 'rain', tick: (W, e, p) => { e.aim = Math.atan2(p.y - 16 - (e.y - e.r), p.x - e.x); e.vx *= 0.9; } },
                { st: 'act', d: 0.1, pose: 'rain', init: (W, e) => { for (let i = -2; i <= 2; i++) { const a = e.aim + i * 0.2; W.g.orbs.push({ x: e.x, y: e.y - e.r, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, r: 5, foe: true, life: 3.5, src: e, oc: FOES[e.t].oc }); } sfx('shoot'); }, aim: e => [-2, -1, 0, 1, 2].map(i => ({ k: 'ray', x: e.x, y: e.y - e.r, ang: e.aim + i * 0.2, len: 520 })) },
                { st: 'rec', d: 0.45, pose: 'walk' }] }
        ],
        scorpion: [
            { name: '尾の一撃', w: 3, min: 80, max: 330, steps: [
                { st: 'wind', d: 0.72, pose: 'raise', track: 1, init: (W, e, p) => { e.reach = clamp(Math.abs(p.x - e.x), 90, 250); }, tick: (W, e, p) => { e.vx = 0; if (e.stT > 0.15) e.reach = clamp(Math.abs(p.x - e.x), 90, 250); } },
                { st: 'act', d: 0.14, pose: 'sting', dmg: 1, init: (W, e) => { W.g.shake = Math.max(W.g.shake, 7); W.puff(e.x + e.face * e.reach, GROUND - 3, 10, '#7d7058'); sfx('boom'); }, zone: e => [{ k: 'rect', x1: e.x + e.face * e.reach - 42, x2: e.x + e.face * e.reach + 42, y1: GROUND - 120, y2: GROUND }] },
                { st: 'rec', d: 0.8, pose: 'stuck' }] },
            { name: 'はさみ二連', w: 3, max: 170, steps: [
                { st: 'wind', d: 0.45, pose: 'pinch0', track: 1 },
                { st: 'act', d: 0.12, pose: 'pinch', vx: 240, dmg: 1, zone: e => [frontZ(e, -6, e.r + 72, 64)] },
                { st: 'wind', d: 0.22, pose: 'pinch0', track: 1 },
                { st: 'act', d: 0.14, pose: 'pinch', vx: 320, dmg: 1, zone: e => [frontZ(e, -6, e.r + 90, 64)] },
                { st: 'rec', d: 0.6, pose: 'rec' }] },
            { name: '砂もぐり', w: 2, min: 110, steps: [
                { st: 'wind', d: 0.5, pose: 'dig', tick: (W, e) => { e.vx = 0; if (Math.random() < 0.4) W.puff(e.x, GROUND - 3, 1, '#7d7058'); } },
                { st: 'move', d: 0.9, pose: 'under', init: (W, e) => { e.hide = true; W.puff(e.x, GROUND - 3, 12, '#7d7058'); }, tick: (W, e, p) => { const dx = p.x - e.x; e.vx = Math.sign(dx) * Math.min(620, Math.abs(dx) * 6); if (Math.random() < 0.5) W.puff(e.x, GROUND - 2, 1, '#6d6050'); } },
                { st: 'wind', d: 0.48, pose: 'under', init: (W, e) => { e.hide = false; e.vx = 0; }, tick: (W, e) => { e.vx = 0; if (Math.random() < 0.5) W.puff(e.x + rnd(-30, 30), GROUND - 3, 1, '#7d7058'); } },
                { st: 'act', d: 0.18, pose: 'burst', dmg: 1, init: (W, e) => { W.g.shake = Math.max(W.g.shake, 9); W.puff(e.x, GROUND - 4, 16, '#7d7058'); sfx('boom'); e.sq = 0.3; }, zone: e => [{ k: 'rect', x1: e.x - 55, x2: e.x + 55, y1: GROUND - 130, y2: GROUND }] },
                { st: 'rec', d: 0.7, pose: 'rec' }] }
        ]
    };
    // 体の形（ポーズごと）。animFoe で なめらかに近づける
    const DPOSE = {
        mantis: { walk: { a: 1.0, fold: -2.5, lean: 0.05, cr: 0 }, raise: { a: -2.1, fold: -0.5, lean: -0.15, cr: 3 }, slash: { a: 0.35, fold: 0.25, lean: 0.3, cr: 2 }, raise2: { a: -1.7, fold: -0.6, lean: -0.05, cr: 3 }, slash2: { a: 0.15, fold: 0.15, lean: 0.42, cr: 4 }, crouch: { a: -2.3, fold: -0.4, lean: 0.1, cr: 11 }, leap: { a: -2.0, fold: -0.9, lean: -0.2, cr: -4 }, slam: { a: 1.2, fold: 0.2, lean: 0.55, cr: 12 }, stuck: { a: 1.35, fold: 0.35, lean: 0.5, cr: 10 }, back: { a: 0.9, fold: -2.4, lean: -0.3, cr: 0 }, aim: { a: -0.05, fold: 0.05, lean: 0.05, cr: 6 }, dash: { a: -0.1, fold: 0.1, lean: 0.75, cr: 10 }, rec: { a: 1.2, fold: -0.4, lean: 0.25, cr: 4 }, stun: { a: 1.6, fold: 0.6, lean: -0.35, cr: 4 } },
        rhino: { walk: { h: 0, lean: 0, cr: 0, c: 0 }, lower: { h: 0.45, lean: 0.12, cr: 6, c: 0 }, toss: { h: -0.8, lean: -0.25, cr: 0, c: 0 }, curl: { h: 0, lean: 0, cr: 0, c: 1 }, roll: { h: 0, lean: 0, cr: 0, c: 1 }, dizzy: { h: 0.3, lean: 0.05, cr: 3, c: 0 }, rear: { h: -0.3, lean: -0.5, cr: -4, c: 0 }, stomp: { h: 0.2, lean: 0.18, cr: 8, c: 0 }, rec: { h: 0.2, lean: 0.05, cr: 3, c: 0 }, stun: { h: 0.35, lean: 0.1, cr: 4, c: 0 } },
        spider: { walk: { s: 0.4, tilt: 0, cr: 0, g: 0 }, hang: { s: 0.4, tilt: 0, cr: 0, g: 0 }, spread: { s: 1.1, tilt: 0.1, cr: -3, g: 0 }, drop: { s: -0.3, tilt: 0, cr: 0, g: 0 }, land: { s: 1.2, tilt: 0, cr: 8, g: 1 }, climb: { s: 0.6, tilt: 0, cr: 0, g: 0 }, aimweb: { s: 0.7, tilt: -0.5, cr: 0, g: 0 }, shoot: { s: 0.8, tilt: -0.6, cr: 0, g: 0 }, brood: { s: 0.5, tilt: 0.3, cr: 0, g: 0 }, stun: { s: 1.2, tilt: 0, cr: 6, g: 1 } }
    };
    DPOSE.hornet = { walk: { ab: 0.1, lean: 0 }, aim: { ab: 0.9, lean: -0.35 }, dive: { ab: 1.3, lean: 0.55 }, jab0: { ab: 0.5, lean: -0.2 }, jab: { ab: 1.45, lean: 0.35 }, rec: { ab: 0.6, lean: 0.1 }, rain: { ab: 1.1, lean: -0.1 }, stun: { ab: 0.3, lean: 0.5 } };
    DPOSE.scorpion = { walk: { tail: 0, cl: 0, cr: 0, lean: 0, und: 0 }, raise: { tail: 1, cl: -0.2, cr: 3, lean: -0.08, und: 0 }, sting: { tail: 2.2, cl: 0, cr: 6, lean: 0.15, und: 0 }, stuck: { tail: 2.1, cl: 0.1, cr: 6, lean: 0.12, und: 0 }, pinch0: { tail: 0.4, cl: -0.7, cr: 4, lean: -0.1, und: 0 }, pinch: { tail: 0.3, cl: 1, cr: 2, lean: 0.25, und: 0 }, dig: { tail: 0.5, cl: 0.3, cr: 10, lean: 0.3, und: 0.4 }, under: { tail: 0.8, cl: 0, cr: 0, lean: 0, und: 1 }, burst: { tail: 1.6, cl: 1, cr: -6, lean: -0.35, und: 0 }, rec: { tail: 0.2, cl: 0.2, cr: 3, lean: 0.05, und: 0 }, stun: { tail: 0, cl: 0.4, cr: 5, lean: 0, und: 0 } };
    // 🎨 新しい体とぬしの形（2026-12-07 ぬしも わざごとに体が動く）
    DPOSE.moth = { walk: { w: 0.1, sp: 0, lean: 0.05, gl: 0.1 }, spread: { w: 0.9, sp: 1, lean: -0.25, gl: 0.6 }, flap: { w: -0.5, sp: 0.8, lean: 0.2, gl: 0.3 }, fold: { w: 1.2, sp: -0.3, lean: -0.4, gl: 0.4 }, dive: { w: 0.5, sp: 0.2, lean: 0.5, gl: 0.6 }, glow: { w: 0.4, sp: 0.8, lean: -0.1, gl: 1 }, rec: { w: -0.6, sp: 0, lean: 0.15, gl: 0 }, stun: { w: -0.9, sp: -0.2, lean: 0.45, gl: 0 } };
    DPOSE.centi = { walk: { h: 0, op: 0.22, und: 0 }, raise: { h: -0.75, op: 0.8, und: 0 }, slam: { h: 0.25, op: 0.02, und: 0 }, aim: { h: 0.1, op: 0.7, und: 0 }, dash: { h: 0.05, op: 0.35, und: 0 }, dig: { h: 0.8, op: 0.3, und: 0.45 }, under: { h: 0.4, op: 0.3, und: 1 }, leap: { h: -0.3, op: 0.6, und: 0 }, roar: { h: -0.5, op: 0.95, und: 0 }, coil: { h: 0.5, op: 0.1, und: 0 }, rec: { h: 0.35, op: 0.4, und: 0 }, stun: { h: 0.5, op: 0.6, und: 0 } };
    DPOSE.hollow = { walk: { a: 1.25, s: -0.35, lean: 0.06, cr: 0, st: 0, gd: 0 }, raise: { a: -2.2, s: -0.5, lean: -0.16, cr: 3, st: 0.5, gd: 0 }, slash: { a: 0.35, s: 0.2, lean: 0.28, cr: 4, st: 0.9, gd: 0 }, raise2: { a: 2.5, s: 0.5, lean: 0.05, cr: 5, st: 0.6, gd: 0 }, slash2: { a: -0.45, s: -0.15, lean: 0.25, cr: 3, st: 1, gd: 0 }, slam: { a: 0.75, s: 0.15, lean: 0.5, cr: 9, st: 1.1, gd: 0 }, back: { a: 1.7, s: 0.6, lean: -0.22, cr: 4, st: 0.4, gd: 0 }, aim: { a: 2.9, s: 3.35, lean: 0.12, cr: 8, st: 0.9, gd: 0 }, dash: { a: 0.02, s: 0, lean: 0.62, cr: 10, st: 1.2, gd: 0 }, guard: { a: -0.15, s: -1.45, lean: -0.04, cr: 5, st: 0.7, gd: 1 }, cast: { a: 1.5, s: 0.3, lean: -0.12, cr: 1, st: 0.2, gd: 1 }, rec: { a: 1.35, s: 0.15, lean: 0.3, cr: 7, st: 0.5, gd: 0 }, stun: { a: 1.6, s: 0.4, lean: -0.3, cr: 8, st: 0.3, gd: 0 } };
    DPOSE.boss1 = { walk: { op: 0.22, lean: 0, cr: 0, hd: 0 }, cwind: { op: 0.6, lean: 0.12, cr: 9, hd: 0.12 }, charge: { op: 0.4, lean: 0.16, cr: 6, hd: 0.18 }, jwind: { op: 0.3, lean: -0.05, cr: 18, hd: -0.1 }, jump: { op: 0.7, lean: -0.28, cr: -6, hd: -0.3 }, land: { op: 0.2, lean: 0.1, cr: 16, hd: 0.25 }, swind: { op: 1.0, lean: -0.16, cr: 4, hd: -0.22 }, sweep: { op: 0.0, lean: 0.2, cr: 7, hd: 0.08 }, qwind: { op: 0.7, lean: -0.5, cr: -8, hd: -0.15 }, quake: { op: 0.3, lean: 0.13, cr: 13, hd: 0.2 }, roar: { op: 1.05, lean: -0.22, cr: 0, hd: -0.5 }, cov: { op: 0.05, lean: 0.06, cr: 22, hd: 0.55 }, rec: { op: 0.35, lean: 0.07, cr: 9, hd: 0.3 }, stun: { op: 0.55, lean: 0.1, cr: 14, hd: 0.42 } };
    DPOSE.boss2 = { walk: { a: 0.75, b: 1.0, k: 0.1, sp: 0, hd: 0, gl: 0.15 }, fwind: { a: -0.35, b: -2.9, k: 0.25, sp: 0.15, hd: -0.12, gl: 0.6 }, nwind: { a: 1.3, b: 2.2, k: -0.05, sp: -0.25, hd: 0.25, gl: 1 }, nova: { a: -0.6, b: -2.5, k: 0.35, sp: 0.8, hd: -0.2, gl: 1.1 }, bwind: { a: -1.0, b: 2.2, k: -1.15, sp: 0.1, hd: -0.15, gl: 0.3 }, slash: { a: 0.45, b: 2.6, k: 1.75, sp: 0.35, hd: 0.2, gl: 0.3 }, call: { a: -0.75, b: -2.4, k: 0.05, sp: 0.4, hd: -0.3, gl: 0.7 }, rec: { a: 1.2, b: 1.9, k: 0.45, sp: -0.1, hd: 0.3, gl: 0.1 }, stun: { a: 1.4, b: 2.0, k: 0.9, sp: -0.15, hd: 0.45, gl: 0.9 } };
    DPOSE.boss3 = { walk: { cl: 0.1, lean: 0, cr: 0, sh: 0, gl: 0.1 }, raise: { cl: 1, lean: -0.12, cr: -2, sh: 0, gl: 0.3 }, slam: { cl: -1, lean: 0.12, cr: 8, sh: 0, gl: 0.4 }, low: { cl: 0.35, lean: 0.08, cr: 10, sh: 0.15, gl: 0.3 }, push: { cl: -0.4, lean: 0.12, cr: 6, sh: 0.1, gl: 0.2 }, glow: { cl: 0.45, lean: -0.06, cr: 4, sh: 0.2, gl: 1 }, cov: { cl: 0.2, lean: 0, cr: 14, sh: 1, gl: 0.8 }, rec: { cl: -0.35, lean: 0.06, cr: 9, sh: 0, gl: 0 }, stun: { cl: -0.5, lean: -0.1, cr: 12, sh: 0, gl: 0 } };
    const DUEL_POOL = [['mantis', 'spider', 'hornet'], ['mantis', 'rhino', 'spider', 'hornet', 'scorpion'], ['mantis', 'rhino', 'spider', 'hornet', 'scorpion']];
    // ---------------- ⚔ 強いむし その2（2026-12-05: 「敵を大量に作って」）: 体は 5しゅるいの どれか（FOES.body）・色ちがい（FOES.fx）・わざは じぶんの ----------------
    const noTier = m => Object.assign({}, m, { tier: undefined });
    MOVES.blademantis = [MOVES.mantis[0], MOVES.mantis[1],
        { name: '居合い', w: 3, min: 120, steps: [
            { st: 'move', d: 0.2, pose: 'back', vx: -320 },
            { st: 'wind', d: 0.55, pose: 'aim', track: 1, tick: (W, e) => { e.x0 = e.x; } },
            { st: 'act', d: 0.3, pose: 'dash', vx: 1350, dmg: 1, zone: runZ(1350, 0.3, 14, 70), hit: e => [bodyZ(e, 14, 70)], tick: (W, e) => { if (Math.random() < 0.6) W.puff(e.x - e.face * e.r, GROUND - 4, 1, '#6d6450'); } },
            { st: 'wind', d: 0.16, pose: 'raise2', track: 1 },
            { st: 'act', d: 0.14, pose: 'slash2', vx: 300, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + 120, 84)] },
            { st: 'rec', d: 0.6, pose: 'rec' }] },
        { name: '回転斬り', w: 2, max: 210, steps: [
            { st: 'wind', d: 0.5, pose: 'raise' },
            { st: 'act', d: 0.12, pose: 'slash', dmg: 1, arc: 1, zone: e => [bodyZ(e, 95, 84)] },
            { st: 'act', d: 0.12, pose: 'slash2', dmg: 1, arc: 2, init: (W, e) => { e.face = -e.face; }, zone: e => [bodyZ(e, 95, 84)] },
            { st: 'rec', d: 0.7, pose: 'rec' }] }];
    MOVES.steelbeetle = [MOVES.rhino[0], noTier(MOVES.rhino[3]),
        { name: '二度ふみ', w: 2, steps: [
            { st: 'wind', d: 0.7, pose: 'rear' }, MOVES.rhino[2].steps[1],
            { st: 'wind', d: 0.34, pose: 'rear' }, MOVES.rhino[2].steps[1],
            { st: 'rec', d: 0.75, pose: 'rec' }] }];
    MOVES.poisonspider = [MOVES.spider[0],
        { name: '二度落下', w: 2, steps: [MOVES.spider[0].steps[0], MOVES.spider[0].steps[1], { st: 'rec', d: 0.3, pose: 'land' }, CLIMB.steps[0], Object.assign({}, MOVES.spider[0].steps[0], { d: 0.5 }), MOVES.spider[0].steps[1], { st: 'rec', d: 1.0, pose: 'land' }, CLIMB.steps[0]] },
        { name: '糸の五本うち', w: 2, steps: [
            { st: 'wind', d: 0.5, pose: 'aimweb', tick: (W, e, p) => { e.aim = Math.atan2(p.y - 18 - (e.y - e.r), p.x - e.x); e.vx *= 0.9; } },
            { st: 'act', d: 0.12, pose: 'shoot', init: (W, e) => { for (let i = -2; i <= 2; i++) { const a = e.aim + i * 0.24; W.g.orbs.push({ x: e.x, y: e.y - e.r, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 7, foe: true, life: 4, src: e, oc: FOES[e.t].oc }); } sfx('shoot'); }, aim: e => [-2, -1, 0, 1, 2].map(i => ({ k: 'ray', x: e.x, y: e.y - e.r, ang: e.aim + i * 0.24, len: 600 })) },
            { st: 'rec', d: 0.45, pose: 'hang' }] },
        { name: '子ぐもの群れ', w: 1, cond: W => W.g.foes.filter(f => !f.dead && !FOES[f.t].duel && !FOES[f.t].boss).length < 4, steps: [
            { st: 'wind', d: 0.55, pose: 'brood' },
            { st: 'act', d: 0.12, pose: 'brood', init: (W, e) => { for (const dx of [-70, 0, 70]) { const m = W.summon('crawl', clamp(e.x + dx, 30, WORLD_W - 30)); if (m) m.y = e.y; } sfx('wind'); } },
            { st: 'rec', d: 0.5, pose: 'hang' }] }];
    MOVES.queenbee = [MOVES.hornet[0], MOVES.hornet[1],
        { name: '二度刺し', w: 2, steps: [MOVES.hornet[0].steps[0], MOVES.hornet[0].steps[1], { st: 'rec', d: 0.28, pose: 'rec' }, Object.assign({}, MOVES.hornet[0].steps[0], { d: 0.42 }), MOVES.hornet[0].steps[1], { st: 'rec', d: 0.6, pose: 'rec' }, RISE.steps[0]] },
        { name: '兵隊よび', w: 1, cond: W => W.g.foes.filter(f => !f.dead && !FOES[f.t].duel && !FOES[f.t].boss).length < 4, steps: [
            { st: 'wind', d: 0.5, pose: 'rain' },
            { st: 'act', d: 0.12, pose: 'rain', init: (W, e) => { for (const dx of [-60, 60]) { const m = W.summon('wing', clamp(e.x + dx, 30, WORLD_W - 30)); if (m) m.y = e.y; } sfx('wind'); } },
            { st: 'rec', d: 0.4, pose: 'walk' }] }];
    MOVES.sandking = [MOVES.scorpion[1], MOVES.scorpion[2],
        { name: '尾の三連', w: 3, min: 80, max: 330, steps: [MOVES.scorpion[0].steps[0], MOVES.scorpion[0].steps[1],
            Object.assign({}, MOVES.scorpion[0].steps[0], { d: 0.34 }), MOVES.scorpion[0].steps[1],
            Object.assign({}, MOVES.scorpion[0].steps[0], { d: 0.34 }), MOVES.scorpion[0].steps[1],
            { st: 'rec', d: 0.9, pose: 'stuck' }] }];
    // 🌋 地ゆれ（2026-12-06「範囲攻撃を追加して」）: 地面にいる 強いむしは みんな つかう。まわり e.r + 150 の 地面の近く（とべば よけられる）
    const quake = P => ({ name: '地ゆれ', w: 2, max: 320, cond: (W, e) => e.y >= GROUND - 4, steps: [
        { st: 'wind', d: 0.7, pose: P.up, tick: (W, e) => { e.vx = 0; if (Math.random() < 0.3) W.puff(e.x + rnd(-e.r - 120, e.r + 120), GROUND - 3, 1, '#7d7058'); } },
        { st: 'act', d: 0.2, pose: P.hit, dmg: 1, init: (W, e) => { W.g.shake = Math.max(W.g.shake, 10); W.puff(e.x, GROUND - 4, 18, '#7d7058'); W.g.fx.push({ k: 'boom', x: e.x, y: GROUND - 10, r: e.r + 150, life: 0.35, max: 0.35 }); sfx('boom'); }, zone: e => [{ k: 'rect', x1: e.x - e.r - 150, x2: e.x + e.r + 150, y1: GROUND - 70, y2: GROUND }] },
        { st: 'rec', d: 0.5, pose: P.rec }] });
    const BODY = t => (FOES[t] && FOES[t].body) || t;
    // ---------------- 💥 わざを ふやす（2026-12-07「5は欲しい・全体攻撃・弾幕・無敵・無差別」）: わざの 型（M.◯◯）に 体ごとの ポーズと 数を 入れて 作る ----------------
    //   ・みんなで のとき ほかの人の 画面でも zone を 計算する → zone は e の 数だけで 決める（でたらめは init で e.sd に 入れて sdr で 使う）
    //   ・np: パリィ できない（紫）。かならず にげ道が ある（とぶ・地面に いる・すきま・光の 中・回避で すりぬける）
    //   ・big: 体力が 7わりより へってから・14秒に 1回・名前が 出る。all: ざこにも 当たる（無差別）。pull: 灯もりを 引きよせる 速さ
    //   ・e.iv: 無敵の のこり秒。パリィ・はね返した 弾・影返し で われて 大きな すき（breakIv）
    //   ・弾の nb: 弾幕（赤い帯を みじかく）・hm: 追う 秒・gv: 落ちる 強さ・bn: はねる 回数
    const BOSS_MV = 0.7, ORB_MAX = 80, BIG_GAP = 14, BOSS_GAP = 10, BIG_HP = 0.7, IV_STUN = 1.8; // BOSS_MV: ぬしが ふえた わざを えらぶ 割合
    const sdr = (e, i) => { const v = Math.sin((e.sd || 0) * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    const seed = (W, e) => { e.sd = Math.floor(Math.random() * 1000); };
    const midY = e => FOES[e.t].boss === 2 ? e.y : e.y - e.r;
    const shoot = (W, e, a, sp, o) => { if (W.g.orbs.length < ORB_MAX) W.g.orbs.push(Object.assign({ x: e.x, y: midY(e), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7, foe: true, life: 4, src: e, oc: FOES[e.t].oc }, o)); };
    const aimAt = (e, p) => Math.atan2(p.y - 18 - midY(e), p.x - e.x);
    const boomFx = (W, e, zs) => { W.g.shake = Math.max(W.g.shake, 10); sfx('boom'); for (const z of zs) if (z.k === 'rect') W.puff((clamp(z.x1, 0, WORLD_W) + clamp(z.x2, 0, WORLD_W)) / 2, Math.min(GROUND - 4, z.y2), 6, '#8d7f9a'); else if (z.k === 'circ') W.g.fx.push({ k: 'boom', x: z.x, y: z.y, r: z.r, life: 0.35, max: 0.35 }); };
    const still = (W, e) => { e.vx = 0; };
    const PZ = { // 体ごとの ポーズ: up かまえ・hit 当てる・rec すき・cast うつ・cov まもる
        mantis: { up: 'raise', hit: 'slash', rec: 'rec', cast: 'aim', cov: 'crouch' }, rhino: { up: 'rear', hit: 'stomp', rec: 'dizzy', cast: 'lower', cov: 'curl' }, spider: { up: 'spread', hit: 'shoot', rec: 'hang', cast: 'aimweb', cov: 'brood' },
        hornet: { up: 'aim', hit: 'rain', rec: 'rec', cast: 'rain', cov: 'jab0' }, scorpion: { up: 'raise', hit: 'sting', rec: 'rec', cast: 'pinch0', cov: 'dig' },
        moth: { up: 'spread', hit: 'flap', rec: 'rec', cast: 'glow', cov: 'fold' }, centi: { up: 'raise', hit: 'slam', rec: 'rec', cast: 'roar', cov: 'coil' }, hollow: { up: 'raise', hit: 'slam', rec: 'rec', cast: 'cast', cov: 'guard' },
        boss1: { up: 'qwind', hit: 'quake', rec: 'rec', cast: 'roar', cov: 'cov' }, boss2: { up: 'call', hit: 'nova', rec: 'rec', cast: 'fwind', cov: 'nwind' }, boss3: { up: 'raise', hit: 'slam', rec: 'rec', cast: 'glow', cov: 'cov' }
    };
    const bandZ = (e, a, b, h) => a <= 0 ? [{ k: 'rect', x1: e.x - b, x2: e.x + b, y1: GROUND - h, y2: GROUND }] : [{ k: 'rect', x1: e.x - b, x2: e.x - a, y1: GROUND - h, y2: GROUND }, { k: 'rect', x1: e.x + a, x2: e.x + b, y1: GROUND - h, y2: GROUND }];
    const COL_GAP = 210, COL_W = 96;
    const colZ = (e, half) => { const out = [], o = Math.floor(sdr(e, 1) * COL_GAP) + (half ? COL_GAP / 2 : 0); for (let x = o - COL_GAP; x < WORLD_W + COL_GAP; x += COL_GAP) out.push({ k: 'rect', x1: x, x2: x + COL_W, y1: GROUND - 460, y2: GROUND }); return out; };
    const floorZ = () => [{ k: 'rect', x1: 0, x2: WORLD_W, y1: GROUND - 44, y2: GROUND }], skyZ = () => [{ k: 'rect', x1: 0, x2: WORLD_W, y1: GROUND - 460, y2: GROUND - 64 }];
    const M = {
        // 🌊 近い → 中 → 遠い と 広がる（はじめの あと 中へ 入る）
        spread: (P, name, h) => ({ name, w: 2, max: 520, steps: [
            { st: 'wind', d: 0.7, pose: P.up, tick: still }, ...[[0, 130], [130, 290], [290, 470]].flatMap(([a, b], i) => [
                { st: 'act', d: 0.15, pose: P.hit, dmg: 1, all: 1, tick: still, init: (W, e) => boomFx(W, e, bandZ(e, a, b, h)), zone: e => bandZ(e, a, b, h) },
                i < 2 ? { st: 'wind', d: 0.32, pose: P.up, tick: still } : { st: 'rec', d: 0.8, pose: P.rec }])] }),
        // 🏛 マップ全体: 上から 柱が すきまを あけて 落ちる → 次は そのすきまに
        pillars: (P, name) => ({ name, w: 3, big: 1, steps: [
            { st: 'wind', d: 1.1, pose: P.up, init: seed, tick: still },
            { st: 'act', d: 0.22, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, init: (W, e) => boomFx(W, e, colZ(e, 0)), zone: e => colZ(e, 0) },
            { st: 'wind', d: 0.75, pose: P.up, tick: still },
            { st: 'act', d: 0.22, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, init: (W, e) => boomFx(W, e, colZ(e, 1)), zone: e => colZ(e, 1) },
            { st: 'rec', d: 1.1, pose: P.rec }] }),
        // 🟪 マップ全体: 下（とぶ）と 上（地面に いる）。seq = 'd' 下 / 'u' 上 の ならび
        layers: (P, name, seq) => ({ name, w: 3, big: 1, steps: [...seq].flatMap((s, i) => [
            { st: 'wind', d: i ? 0.8 : 1.1, pose: P.up, tick: still },
            { st: 'act', d: 0.2, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, init: (W, e) => boomFx(W, e, s === 'd' ? floorZ() : skyZ()), zone: s === 'd' ? floorZ : skyZ }]).concat({ st: 'rec', d: 1.1, pose: P.rec }) }),
        // 🌑 マップ全体: 光の 帯の 中だけ 安全
        dark: (P, name) => ({ name, w: 3, big: 1, steps: [
            { st: 'wind', d: 1.6, pose: P.up, init: (W, e, p) => { const s = Math.random() < 0.5 ? -1 : 1, d = rnd(140, 230); e.sx = p.x + s * d; if (e.sx < LO + 110 || e.sx > HI - 110) e.sx = p.x - s * d; }, tick: still },
            { st: 'act', d: 0.2, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, init: (W, e) => { W.g.shake = Math.max(W.g.shake, 12); W.g.flash = Math.max(W.g.flash, 0.35); sfx('boom'); }, zone: e => [{ k: 'out', x: e.sx, r: 105 }] },
            { st: 'rec', d: 1.2, pose: P.rec }] }),
        // 🔥 無差別: あたりの 地面が でたらめに ふき出す（2回・ずれる）
        mines: (P, name) => { const z = h => e => [0, 1, 2, 3, 4].map(i => ({ k: 'circ', x: e.sx + (i * 2 + h - 4.5) * 92 + (sdr(e, i + h * 9) - 0.5) * 30, y: GROUND - 24, r: 58 })); return { name, w: 2, steps: [
            { st: 'wind', d: 0.85, pose: P.up, init: (W, e, p) => { seed(W, e); e.sx = p.x; }, tick: still },
            { st: 'act', d: 0.16, pose: P.hit, dmg: 1, all: 1, tick: still, init: (W, e) => boomFx(W, e, z(0)(e)), zone: z(0) },
            { st: 'wind', d: 0.5, pose: P.up, tick: still },
            { st: 'act', d: 0.16, pose: P.hit, dmg: 1, all: 1, tick: still, init: (W, e) => boomFx(W, e, z(1)(e)), zone: z(1) },
            { st: 'rec', d: 0.75, pose: P.rec }] }; },
        // ✴ 弾幕: 輪に うつ（2回・すきまに ずらす）
        ring: (P, name, n) => { const fire = h => (W, e) => { for (let i = 0; i < n; i++) shoot(W, e, (i + h * 0.5) / n * Math.PI * 2, 115, { nb: 1, r: 7, life: 4.5 }); sfx('shoot'); }; return { name, w: 2, steps: [
            { st: 'wind', d: 0.7, pose: P.cast, tick: still }, { st: 'act', d: 0.12, pose: P.hit, init: fire(0), tick: still, aim: e => [{ k: 'circ', x: e.x, y: midY(e), r: e.r + 26 }] },
            { st: 'move', d: 0.45, pose: P.cast, tick: still }, { st: 'act', d: 0.12, pose: P.hit, init: fire(1), tick: still },
            { st: 'rec', d: 0.8, pose: P.rec }] }; },
        // 🌀 弾幕: うずを まいて うちつづける（その間は 動かない → 近づける）
        spiral: (P, name, arms, gap) => ({ name, w: 2, steps: [
            { st: 'wind', d: 0.75, pose: P.cast, init: (W, e) => { e.em = 0; e.ea = Math.random() * 6.28; e.ed = Math.random() < 0.5 ? -1 : 1; }, tick: still },
            { st: 'act', d: 2.3, pose: P.hit, aim: e => [{ k: 'circ', x: e.x, y: midY(e), r: e.r + 26 }], tick: (W, e, p, dt) => { e.vx = 0; e.ea += e.ed * dt * 2.1; e.em -= dt; if (e.em <= 0) { e.em = gap; for (let i = 0; i < arms; i++) shoot(W, e, e.ea + i / arms * Math.PI * 2, 100, { nb: 1, r: 6, life: 4.2 }); sfx('shoot', { gap: 160 }); } } },
            { st: 'rec', d: 1.1, pose: P.rec }] }),
        // ☔ 弾幕: 上から ふる
        rain: (P, name, gap) => ({ name, w: 2, steps: [
            { st: 'wind', d: 0.7, pose: P.cast, init: (W, e) => { e.em = 0; }, tick: still },
            { st: 'act', d: 2.2, pose: P.hit, aim: (e, p) => [{ k: 'rect', x1: p.x - 330, x2: p.x + 330, y1: GROUND - 440, y2: GROUND - 412 }], tick: (W, e, p, dt) => { e.vx *= 0.9; e.em -= dt; if (e.em <= 0) { e.em = gap; shoot(W, e, Math.PI / 2, 165, { x: clamp(p.x + rnd(-330, 330), 10, WORLD_W - 10), y: GROUND - 425, nb: 1, r: 6, life: 3 }); sfx('shoot', { gap: 200 }); } } },
            { st: 'rec', d: 0.8, pose: P.rec }] }),
        // 🧱 弾幕: すきまの ある 弾の かべ（n まい）
        wall: (P, name, n) => ({ name, w: 2, min: 120, steps: [...Array(n).keys()].flatMap(q => [
            { st: 'wind', d: q ? 0.5 : 0.65, pose: P.cast, track: 1, init: seed, tick: still },
            { st: 'act', d: 0.12, pose: P.hit, tick: still, aim: e => [{ k: 'rect', x1: e.face > 0 ? e.x + e.r : e.x - e.r - 40, x2: e.face > 0 ? e.x + e.r + 40 : e.x - e.r, y1: GROUND - 250, y2: GROUND }], init: (W, e) => { const hole = Math.floor(sdr(e, 3) * 4); for (let i = 0; i < 8; i++) if (i < hole || i > hole + 2) shoot(W, e, e.face > 0 ? 0 : Math.PI, 165, { x: e.x + e.face * e.r, y: GROUND - 14 - i * 33, nb: 1, r: 8, life: 4 }); sfx('shoot'); } }]).concat({ st: 'rec', d: 0.75, pose: P.rec }) }),
        // 🔮 追う 弾（剣で 消せる・はね返せる）
        homing: (P, name, n) => ({ name, w: 2, steps: [
            { st: 'wind', d: 0.65, pose: P.cast, tick: still },
            { st: 'act', d: 0.14, pose: P.hit, tick: still, aim: e => [{ k: 'circ', x: e.x, y: midY(e), r: e.r + 22 }], init: (W, e) => { for (let i = 0; i < n; i++) shoot(W, e, -Math.PI / 2 + (i - (n - 1) / 2) * 0.7, 125, { hm: 2.4, nb: 1, r: 9, life: 4.5 }); sfx('shoot'); } },
            { st: 'rec', d: 0.7, pose: P.rec }] }),
        // 🪨 はねる 岩
        rocks: (P, name, n) => ({ name, w: 2, min: 90, steps: [
            { st: 'wind', d: 0.7, pose: P.up, track: 1, tick: still },
            { st: 'act', d: 0.14, pose: P.hit, tick: still, aim: e => [{ k: 'circ', x: e.x, y: midY(e), r: e.r + 24 }], init: (W, e) => { for (let i = 0; i < n; i++) shoot(W, e, 0, 0, { vx: e.face * (95 + i * 62), vy: i % 3 ? -235 - (i % 2) * 70 : -105, gv: 430, bn: i % 3 ? 3 : 8, nb: 1, r: 11, life: 4.5 }); W.g.shake = Math.max(W.g.shake, 7); sfx('boom'); } },
            { st: 'rec', d: 0.75, pose: P.rec }] }),
        // 🛡 無敵: 光る からに こもって うつ。パリィ・はね返した弾・影返し で われる
        shell: (P, name) => ({ name, w: 1.5, cond: (W, e) => !(W.g.t < (e.ivAt || 0)), steps: [
            { st: 'wind', d: 0.6, pose: P.cov, tick: still },
            { st: 'move', d: 4, pose: P.cov, init: (W, e) => { e.iv = 4; e.ivAt = W.g.t + 18; e.em = 0.35; sfx('guard'); }, tick: (W, e, p, dt) => { e.vx = 0; e.em -= dt; if (e.em <= 0) { e.em = 0.95; const a = aimAt(e, p); for (let i = -1; i <= 1; i++) shoot(W, e, a + i * 0.3, 135, { r: 8 }); sfx('shoot'); } } },
            { st: 'rec', d: 1.1, pose: P.rec, init: (W, e) => { e.iv = 0; } }] }),
        // 🌪 すいこんで はじける
        pull: (P, name, r) => ({ name, w: 2, max: 520, steps: [
            { st: 'wind', d: 1.25, pose: P.cov, pull: 165, tick: (W, e) => { e.vx = 0; if (Math.random() < 0.5) { const a = rnd(0, 6.28); W.g.fx.push({ k: 'dot', x: e.x + Math.cos(a) * 170, y: midY(e) + Math.sin(a) * 120, vx: -Math.cos(a) * 330, vy: -Math.sin(a) * 240, col: '#b9a6d8', life: 0.45, max: 0.7 }); } } },
            { st: 'act', d: 0.2, pose: P.hit, dmg: 1, all: 1, tick: still, init: (W, e) => boomFx(W, e, [{ k: 'circ', x: e.x, y: midY(e), r }]), zone: e => [{ k: 'circ', x: e.x, y: midY(e), r }] },
            { st: 'rec', d: 0.95, pose: P.rec }] }),
        // 🔆 なぎはらう 光（上から 地面を はしから はしへ）
        beam: (P, name) => ({ name, w: 2, steps: [
            { st: 'wind', d: 0.9, pose: P.cast, init: (W, e, p) => { e.ed = p.x >= e.x ? 1 : -1; }, tick: still },
            { st: 'act', d: 1.15, pose: P.hit, dmg: 1, tick: still, init: () => sfx('shoot'), aim: e => { const a = Math.PI / 2 + e.ed * 0.95, y0 = midY(e), h = GROUND - y0, x1 = e.x + Math.cos(a) * h / Math.sin(a), b = Math.PI / 2 - e.ed * 1.15, x2 = e.x + Math.cos(b) * h / Math.sin(b); return [{ k: 'ray', x: e.x, y: y0, ang: a, len: h / Math.sin(a), beam: 1 }, { k: 'rect', x1: clamp(Math.min(x1, x2), 0, WORLD_W), x2: clamp(Math.max(x1, x2), 0, WORLD_W), y1: GROUND - 14, y2: GROUND }]; }, zone: e => { const k = e.st === 'act' ? clamp(1 - e.stT / (e.stD || 1), 0, 1) : 0, a = Math.PI / 2 + e.ed * (0.95 - k * 2.1); return [{ k: 'ray', x: e.x, y: midY(e), ang: a, len: Math.min(900, (GROUND - midY(e)) / Math.max(0.08, Math.sin(a))), beam: 1 }]; } },
            { st: 'rec', d: 0.9, pose: P.rec }] }),
        // 👤 影わたり: 消えて 横に あらわれ 走りぬける（n 回）
        shade: (P, name, n) => ({ name, w: 2, steps: [...Array(n).keys()].flatMap(() => [
            { st: 'move', d: 0.28, pose: 'back', init: (W, e) => { W.puff(e.x, e.y - e.r, 10, '#6b6488'); e.hide = true; }, tick: still },
            { st: 'wind', d: 0.5, pose: 'aim', init: (W, e, p) => { e.hide = false; const s = Math.random() < 0.5 ? -1 : 1; let x = p.x + s * 240; if (x < LO + 40 || x > HI - 40) x = p.x - s * 240; x = clamp(x, LO + 40, HI - 40); e.x = e.x0 = x; e.face = p.x >= x ? 1 : -1; W.puff(x, e.y - e.r, 10, '#6b6488'); }, tick: (W, e) => { e.vx = 0; e.x0 = e.x; } },
            { st: 'act', d: 0.34, pose: 'dash', vx: 1120, dmg: 1, zone: runZ(1120, 0.34, 12, 62), hit: e => [bodyZ(e, 12, 62)] }]).concat({ st: 'rec', d: 1.0, pose: P.rec }) }),
        // ⏸ ひと呼吸: かまえの 長さが 毎回 ちがう
        delay: (P, name) => ({ name, w: 2, max: 240, steps: [
            { st: 'wind', d: 0.6, pose: P.up, track: 1, init: (W, e) => { e.stT = e.stD = e.stD * rnd(0.75, 1.9); }, tick: still },
            { st: 'act', d: 0.16, pose: 'slash2', vx: 420, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + 150, 88)] },
            { st: 'rec', d: 0.85, pose: P.rec }] }),
        // 🌊 マップ全体: 高い波が端から端まで走る（とびこえる・足場・回避ですりぬける）。n 回・左右交互
        sweep: (P, name, n) => { const z = q => e => { const dir = (e.ed || 1) * (q % 2 ? -1 : 1), k = e.st === 'act' ? clamp(1 - e.stT / (e.stD || 1), 0, 1) : 0, x = dir > 0 ? -240 + k * (WORLD_W + 280) : WORLD_W + 240 - k * (WORLD_W + 280); return [{ k: 'rect', x1: x - 32, x2: x + 32, y1: GROUND - 78, y2: GROUND }]; }; return { name, w: 3, big: 1, steps: [...Array(n).keys()].flatMap(q => [
            { st: 'wind', d: q ? 0.8 : 1.2, pose: P.up, tick: still, init: (W, e, p) => { if (!q) e.ed = p.x < (LO + HI) / 2 ? -1 : 1; } },
            { st: 'act', d: 2.4, pose: P.hit, dmg: 1, np: 1, all: 1, zone: z(q), aim: e => { const dir = (e.ed || 1) * (q % 2 ? -1 : 1); return [{ k: 'rect', x1: 0, x2: WORLD_W, y1: GROUND - 12, y2: GROUND }, { k: 'rect', x1: dir > 0 ? 0 : WORLD_W - 46, x2: dir > 0 ? 46 : WORLD_W, y1: GROUND - 78, y2: GROUND }]; }, init: W => { W.g.shake = Math.max(W.g.shake, 12); sfx('boom'); }, tick: (W, e) => { e.vx = 0; const a = z(q)(e)[0]; if (Math.random() < 0.6) W.puff((a.x1 + a.x2) / 2, GROUND - rnd(4, 70), 1, '#8d7f9a'); } }]).concat({ st: 'rec', d: 1.0, pose: P.rec }) }; },
        // ☄ マップ全体: 星や岩が間をあけて落ちる（n 回・前の間に次が落ちる）
        meteor: (P, name, n) => { const G = 210, z = q => e => { const out = [], o = Math.floor(sdr(e, 2) * G) + (q % 2 ? G / 2 : 0); for (let i = -1; i * G + o < WORLD_W + 60; i++) out.push({ k: 'circ', x: i * G + o + (sdr(e, i + 40 + q * 17) - 0.5) * 28, y: GROUND - 28, r: 60 }); return out; }; return { name, w: 3, big: 1, steps: [...Array(n).keys()].flatMap(q => [
            { st: 'wind', d: q ? 0.75 : 1.1, pose: P.cast, tick: still, init: q ? null : seed },
            { st: 'act', d: 0.18, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, zone: z(q), init: (W, e) => { const L = z(q)(e); for (const a of L) W.g.fx.push({ k: 'streak', x: a.x - 70, y: GROUND - 400, x2: a.x, y2: GROUND - 14, life: 0.28, max: 0.28 }); boomFx(W, e, L); } }]).concat({ st: 'rec', d: 1.0, pose: P.rec }) }; },
        // 🌋 地形: 床のところどころが変わる（k 0 溶岩 / 1 奈落）。乗ると灯 −1 で、はね上がる
        floor: (P, name, k, sec) => ({ name, w: 3, big: 1, steps: [
            { st: 'wind', d: 1.4, pose: P.up, tick: still, init: (W, e) => { seed(W, e); const G = 340, o = Math.floor(sdr(e, 5) * G) - G, segs = []; for (let x = o; x < WORLD_W; x += G) if (x + 200 > 0) segs.push([Math.max(0, x), Math.min(WORLD_W, x + 200)]); W.setTer(e, k, segs, [], sec); } },
            { st: 'act', d: 0.2, pose: P.hit, tick: still, init: W => { W.g.shake = Math.max(W.g.shake, 12); sfx('boom'); } },
            { st: 'rec', d: 0.8, pose: P.rec }] }),
        // 🏝 地形: 床が全部変わり、足場がせり上がる。isle: もとの足場も落ちて、別の並びになる
        sea: (P, name, k, sec, isle) => ({ name, w: 3, big: 1, steps: [
            { st: 'wind', d: 2.4, pose: P.up, tick: still, init: (W, e) => { seed(W, e); const pl = []; if (isle) for (let i = 0; i < 5; i++) pl.push([25 + Math.round(i * (WORLD_W - 230) / 4 + sdr(e, i) * 30), i % 2 ? 320 : 345, 150]); else for (let i = 0; i < 5; i++) pl.push([Math.round(25 + i * (WORLD_W - 170) / 4), 350, 120]); W.setTer(e, k, [[0, WORLD_W]], pl, sec, isle); } },
            { st: 'act', d: 0.2, pose: P.hit, tick: still, init: W => { W.g.shake = Math.max(W.g.shake, 14); W.g.flash = Math.max(W.g.flash, 0.3); sfx('boom'); } },
            { st: 'rec', d: 0.8, pose: P.rec }] })
    };
    // ---------------- 🪨 地上の敵の わざ（2026-12-07「足場を落とすか、空中への攻撃を増やす・逆に足場を生やす・真ん中に大きな壁」） ----------------
    //   air: 1 = 相手が足場の上や空中にいると 出やすい（pickMove）。地形を変えるもの（TERK）は 同時に1つだけ
    const isUp = p => p.y < GROUND - 60;
    const platZ = () => PLATS.map(([x, y, w]) => ({ k: 'rect', x1: x - 6, x2: x + w + 6, y1: y - 46, y2: GROUND }));
    // 足場を全部落とす: 上に乗っていても 下にいても 当たる
    M.drop = (P, name) => ({ name, w: 2, air: 1, cond: W => !W.g.ter && !PLATS.some((q, i) => W.platDown(i)), steps: [
        { st: 'wind', d: 1.0, pose: P.up, tick: (W, e) => { still(W, e); const q = PLATS[Math.floor(Math.random() * PLATS.length)]; if (Math.random() < 0.5) W.puff(q[0] + rnd(6, q[2] - 6), q[1] + 18, 1, '#7d7058'); for (const S of W.g.platSt || []) S.hit = Math.max(S.hit, PLAT_HP * 0.9 * (1 - e.stT / (e.stD || 1))); } },
        { st: 'act', d: 0.24, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, zone: platZ, init: W => W.dropPlats(6) },
        { st: 'rec', d: 0.9, pose: P.rec }] });
    // 相手の足もとから 空まで 突き上げる（n 回・毎回ねらい直す）
    const upZ = e => [{ k: 'rect', x1: e.sx - 46, x2: e.sx + 46, y1: GROUND - 460, y2: GROUND }];
    M.geyser = (P, name, n) => ({ name, w: 2, air: 1, steps: [...Array(n).keys()].flatMap(i => [
        { st: 'wind', d: i ? 0.5 : 0.8, pose: P.cast, init: (W, e, p) => { e.sx = p.x; }, tick: (W, e, p) => { still(W, e); if (e.stT > e.stD * 0.45) e.sx = p.x; if (Math.random() < 0.5) W.puff(e.sx + rnd(-40, 40), GROUND - 3, 1, '#b99a6a'); } },
        { st: 'act', d: 0.2, pose: P.hit, dmg: 1, all: 1, tick: still, zone: upZ }]).concat({ st: 'rec', d: 0.8, pose: P.rec }) });
    // 空にいる相手を 通る弧で とびかかる
    M.skyleap = (P, name, pose) => ({ name, w: 2, air: 1, min: 70, max: 620, steps: [
        { st: 'wind', d: 0.6, pose: P.cov, track: 1, init: (W, e) => { e.ax = e.bx = e.x; e.ay = e.by = GROUND; e.ah = 60; }, tick: (W, e, p) => { still(W, e); e.ax = e.x; if (e.stT > 0.16) { const s = p.x >= e.x ? 1 : -1; e.face = s; e.bx = clamp(e.x + s * clamp(Math.abs(p.x - e.x) * 2, 200, 760), LO + 30, HI - 30); const u = clamp((p.x - e.x) / ((e.bx - e.x) || 1), 0.2, 0.8); e.ah = clamp((GROUND - p.y + 8) / (4 * u * (1 - u)), 70, 330); } } },
        { st: 'act', d: 0.62, pose, dmg: 1, arc: 2, init: () => sfx('wind'), tick: arcGo, zone: arcZ, hit: arcHit },
        { st: 'act', d: 0.18, pose: P.hit, dmg: 1, tick: still, zone: e => [{ k: 'rect', x1: e.x - e.r - 70, x2: e.x + e.r + 70, y1: GROUND - 60, y2: GROUND }] },
        { st: 'rec', d: 0.8, pose: P.rec }] });
    // 足場が生えて、地面が2回 はじける（上がってよける・とんでもよける）
    M.grow = (P, name, sec) => ({ name, w: 3, big: 1, steps: [
        { st: 'wind', d: 1.5, pose: P.up, tick: still, init: (W, e) => { seed(W, e); const pl = []; for (const [i, x] of [[0, 310], [1, 630], [2, 945]]) pl.push([x + Math.round((sdr(e, i) - 0.5) * 24), 338 - Math.round(sdr(e, i + 4) * 14), 120]); W.setTer(e, 3, [], pl, sec); } },
        { st: 'act', d: 0.22, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, zone: floorZ },
        { st: 'wind', d: 1.0, pose: P.up, tick: still },
        { st: 'act', d: 0.22, pose: P.hit, dmg: 1, np: 1, all: 1, tick: still, zone: floorZ },
        { st: 'rec', d: 0.9, pose: P.rec }] });
    // 🧱 まん中に大きな壁。敵のいる側だけに せまくなる（反対側にいた人は 引きこまれる）
    M.gate = (P, name, sec) => ({ name, w: 3, big: 1, steps: [
        { st: 'wind', d: 1.4, pose: P.up, init: (W, e) => W.setWall(e, sec), tick: (W, e) => { still(W, e); if (Math.random() < 0.7) W.puff(WORLD_W / 2 + rnd(-34, 34), GROUND - 3, 1, '#9a8a72'); } },
        { st: 'act', d: 0.25, pose: P.hit, dmg: 1, np: 1, tick: still, zone: () => [{ k: 'rect', x1: WORLD_W / 2 - 44, x2: WORLD_W / 2 + 44, y1: GROUND - 460, y2: GROUND }] },
        { st: 'rec', d: 0.6, pose: P.rec }] });
    const TERK = new Set(['floor', 'sea', 'grow', 'gate']);
    // 💎 地面から結晶が順に突き出る（前へ n 本）。warn = まだ出ていない所
    const CRY = 84, cryZ = (e, i) => ({ k: 'rect', x1: e.x + e.face * (e.r + 50 + i * CRY) - 40, x2: e.x + e.face * (e.r + 50 + i * CRY) + 40, y1: GROUND - 120, y2: GROUND });
    M.spikes = (P, name, n) => ({ name, w: 3, steps: [{ st: 'wind', d: 0.85, pose: P.up, track: 1, tick: still }, ...[...Array(n).keys()].map(i => (
        { st: 'act', d: 0.1, pose: P.hit, dmg: 1, tick: still, zone: e => [cryZ(e, i)], aim: i ? null : e => [...Array(n).keys()].map(j => cryZ(e, j)), warn: e => [...Array(n - 1 - i).keys()].map(j => cryZ(e, i + 1 + j)), init: (W, e) => { const z = cryZ(e, i), x = (z.x1 + z.x2) / 2; if (x > 0 && x < WORLD_W) { W.g.fx.push({ k: 'cry', x, h: 120, life: 0.6, max: 0.6, s: i }); W.puff(x, GROUND - 4, 6, '#b9a0f0'); } W.g.shake = Math.max(W.g.shake, 7); sfx('boom', { gap: 60 }); } })),
        { st: 'rec', d: 0.9, pose: P.rec }] });
    // 🔆 結晶から光が何本も出る（2回・すき間がずれる）
    const rayZ = h => e => { const y0 = e.y - e.r * 2.1, out = []; for (let i = -3; i <= 3; i++) { const a = Math.PI / 2 + (i + (h ? 0.5 : 0) + (sdr(e, 4) - 0.5) * 0.4) * 0.46; if (Math.abs(a - Math.PI / 2) > 1.5) continue; out.push({ k: 'ray', x: e.x, y: y0, ang: a, len: Math.min(1300, (GROUND - y0) / Math.max(0.04, Math.sin(a))), beam: 1 }); } for (let i = -1; i <= 1; i++) out.push({ k: 'ray', x: e.x, y: y0, ang: -Math.PI / 2 + (i + (h ? 0.5 : 0)) * 0.8, len: 420, beam: 1 }); return out; };
    M.rays = (P, name) => ({ name, w: 2, steps: [
        { st: 'wind', d: 1.0, pose: P.cast, init: seed, tick: still }, { st: 'act', d: 0.28, pose: P.hit, dmg: 1, np: 1, tick: still, init: () => sfx('shoot'), zone: rayZ(0) },
        { st: 'wind', d: 0.7, pose: P.cast, tick: still }, { st: 'act', d: 0.28, pose: P.hit, dmg: 1, np: 1, tick: still, init: () => sfx('shoot'), zone: rayZ(1) },
        { st: 'rec', d: 1.0, pose: P.rec }] });
    MOVES.mantis.push(quake(PZ.mantis)); MOVES.rhino.push(quake(PZ.rhino)); MOVES.scorpion.push(quake(PZ.scorpion)); MOVES.blademantis.push(quake(PZ.mantis)); MOVES.steelbeetle.push(quake(PZ.rhino)); MOVES.sandking.push(quake(PZ.scorpion)); // 空をとぶ敵は使わない（前は 入っていたのに 出なかった）
    // ---------------- ⚔ 新しい強敵のわざ（2026-12-07） ----------------
    // 🦋 灯喰い蛾: 弧を描いて舞い下りる・羽であおぐ
    const swoop = d => [
        { st: 'wind', d, pose: 'fold', init: (W, e) => { e.ax = e.x; e.ay = e.y; e.bx = e.x; e.by = HOVER; e.ah = 0; }, tick: (W, e, p) => { e.vx = 0; e.ax = e.x; e.ay = e.y; if (e.stT > 0.14) { const s = p.x >= e.x ? 1 : -1; e.face = s; e.bx = clamp(e.x + s * clamp(Math.abs(p.x - e.x) * 2, 260, 700), LO + 40, HI - 40); e.ah = e.ay - (GROUND - 2); } } },
        { st: 'act', d: 0.72, pose: 'dive', dmg: 1, init: () => sfx('wind'), tick: (W, e) => { arcGo(W, e); if (Math.random() < 0.7) W.g.fx.push({ k: 'dot', x: e.x, y: e.y - e.r, vx: rnd(-30, 30), vy: rnd(-40, 20), col: '#ffcf8a', life: 0.5, max: 0.7 }); }, zone: arcZ, hit: arcHit }];
    MOVES.moth = [
        { name: '舞い下り', w: 3, steps: [...swoop(0.7), { st: 'rec', d: 0.6, pose: 'rec' }, RISE.steps[0]] },
        { name: '舞い戻り', w: 2, tier: 2, steps: [...swoop(0.62), ...swoop(0.42), { st: 'rec', d: 0.8, pose: 'rec' }, RISE.steps[0]] },
        { name: '羽の風', w: 2, max: 420, steps: [
            { st: 'wind', d: 0.65, pose: 'spread', track: 1, tick: still },
            { st: 'act', d: 1.5, pose: 'flap', pull: -150, init: (W, e) => { e.em = 0; }, aim: e => [{ k: 'rect', x1: e.face > 0 ? e.x + e.r : e.x - e.r - 60, x2: e.face > 0 ? e.x + e.r + 60 : e.x - e.r, y1: GROUND - 230, y2: GROUND }], tick: (W, e, p, dt) => { e.vx = 0; e.em -= dt; if (e.em <= 0) { e.em = 0.17; shoot(W, e, e.face > 0 ? 0 : Math.PI, 150, { x: e.x + e.face * e.r, y: GROUND - rnd(14, 215), nb: 1, r: 6, life: 4 }); sfx('shoot', { gap: 200 }); } } },
            { st: 'rec', d: 0.7, pose: 'rec' }] }];
    // ⛓ 鎖むかで: 地をはう突進・地面から弧を描いてとび出す（ねらいは下りる所。弧の下をくぐると当たらない）
    const burrow = () => [
        { st: 'move', d: 0.75, pose: 'under', init: (W, e, p) => { e.hide = true; e.ed = p.x < LO + 360 ? -1 : p.x > HI - 360 ? 1 : Math.random() < 0.5 ? -1 : 1; W.puff(e.x, GROUND - 3, 14, '#7d6a68'); }, tick: (W, e, p) => { const tx = clamp(p.x - e.ed * 310, LO + 40, HI - 40), dx = tx - e.x; e.vx = Math.sign(dx) * Math.min(1000, Math.abs(dx) * 9); if (Math.random() < 0.6) W.puff(e.x, GROUND - 2, 1, '#6d5a58'); } },
        { st: 'wind', d: 0.6, pose: 'under', init: (W, e) => { e.hide = false; e.vx = 0; e.face = e.ed; e.ax = e.x; e.bx = e.x + e.ed * 300; e.ay = e.by = GROUND; e.ah = 175; }, tick: (W, e, p) => { e.vx = 0; if (e.stT > 0.16) e.bx = clamp(e.x + e.ed * clamp((p.x - e.x) * e.ed, 170, 460), LO + 30, HI - 30); if (Math.random() < 0.5) W.puff(e.x + rnd(-24, 24), GROUND - 3, 1, '#7d6a68'); } },
        { st: 'act', d: 0.82, pose: 'leap', dmg: 1, init: (W, e) => { W.puff(e.x, GROUND - 4, 18, '#7d6a68'); W.g.shake = Math.max(W.g.shake, 8); sfx('boom'); }, tick: arcGo, zone: arcZ, hit: arcHit }];
    const BITE = (d, vx, len) => [{ st: 'wind', d, pose: 'raise', track: 1 }, { st: 'act', d: 0.13, pose: 'slam', vx, dmg: 1, zone: e => [frontZ(e, -10, e.r + len, 92)] }];
    MOVES.centi = [
        { name: '地をはう牙', w: 3, min: 120, max: 520, steps: [
            { st: 'wind', d: 0.7, pose: 'aim', track: 1, tick: (W, e) => { e.vx = 0; e.x0 = e.x; } },
            { st: 'act', d: 0.85, pose: 'dash', vx: 660, dmg: 1, zone: runZ(660, 0.85, 8, 44), hit: e => [bodyZ(e, 8, 44)], tick: (W, e) => { if (Math.random() < 0.6) W.puff(e.x - e.face * e.r, GROUND - 3, 1, '#7d6a68'); if (atWall(e)) e.stT = 0; } },
            { st: 'rec', d: 0.8, pose: 'rec' }] },
        { name: '二連の牙', w: 3, max: 190, steps: [...BITE(0.48, 260, 70), ...BITE(0.26, 340, 85), { st: 'rec', d: 0.65, pose: 'rec' }] },
        { name: '弧を描く鎖', w: 3, steps: [{ st: 'wind', d: 0.45, pose: 'dig', tick: still }, ...burrow(), { st: 'rec', d: 0.85, pose: 'rec' }] },
        { name: '二つの弧', w: 2, tier: 3, steps: [{ st: 'wind', d: 0.4, pose: 'dig', tick: still }, ...burrow(), ...burrow(), { st: 'rec', d: 1.0, pose: 'rec' }] },
        quake(PZ.centi)];
    // 🏮 灯をなくした者: 灯もりと同じように動く。受けの構えの間に正面から斬ると、斬り返してくる（溜め突き・影返し・後ろからなら通る）
    const CUT = (d, pose, vx, len, w) => [{ st: 'wind', d, pose: w || 'raise', track: 1 }, { st: 'act', d: 0.14, pose, vx, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + len, 88)] }];
    MOVES.hollow = [
        { name: '三つの太刀', w: 3, max: 220, steps: [...CUT(0.48, 'slash', 280, 92), ...CUT(0.22, 'slash2', 340, 105, 'raise2'), ...CUT(0.52, 'slam', 420, 125), { st: 'rec', d: 0.85, pose: 'rec' }] },
        { name: '背を取る', w: 3, max: 340, steps: [
            { st: 'wind', d: 0.3, pose: 'back', tick: still },
            { st: 'move', d: 0.2, pose: 'dash', init: (W, e, p) => { e.tx = clamp(p.x + (p.x >= e.x ? 1 : -1) * 95, LO + 30, HI - 30); e.face = p.x >= e.x ? 1 : -1; W.puff(e.x, e.y - e.r, 10, '#6b6488'); }, tick: (W, e) => { e.vx = clamp((e.tx - e.x) / Math.max(0.03, e.stT), -2400, 2400); W.g.fx.push({ k: 'ghost', x: e.x, y: e.y, face: e.face, life: 0.22, max: 0.22, col: '#5d4f86' }); } },
            { st: 'wind', d: 0.36, pose: 'raise2', init: (W, e, p) => { e.vx = 0; e.face = p.x >= e.x ? 1 : -1; } },
            { st: 'act', d: 0.14, pose: 'slash2', vx: 260, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + 110, 88)] },
            { st: 'rec', d: 0.7, pose: 'rec' }] },
        { name: '受けの構え', w: 2, max: 260, steps: [
            { st: 'move', d: 0.25, pose: 'guard', tick: still },
            { st: 'move', d: 1.4, pose: 'guard', track: 1, init: (W, e) => { e.par = 1.4; sfx('guard'); }, tick: (W, e, p, dt) => { e.vx = e.face * 45; e.par = Math.max(0.01, e.par - dt); } },
            { st: 'rec', d: 0.45, pose: 'rec', init: (W, e) => { e.par = 0; } }] },
        { name: '斬り返し', w: 1, cond: () => false, steps: [{ st: 'wind', d: 0.3, pose: 'raise2', track: 1, init: (W, e) => { e.par = 0; } }, { st: 'act', d: 0.15, pose: 'slash2', vx: 480, dmg: 1, arc: 2, zone: e => [frontZ(e, -12, e.r + 135, 88)] }, { st: 'rec', d: 0.8, pose: 'rec' }] },
        { name: '残り火の突き', w: 2, min: 140, max: 440, steps: [
            { st: 'move', d: 0.18, pose: 'back', vx: -300 },
            { st: 'wind', d: 0.5, pose: 'aim', track: 1, tick: (W, e) => { e.x0 = e.x; } },
            { st: 'act', d: 0.3, pose: 'dash', vx: 1250, dmg: 1, zone: runZ(1250, 0.3, 12, 62), hit: e => [bodyZ(e, 12, 62)], tick: (W, e) => { if (Math.random() < 0.8) W.puff(e.x, e.y - rnd(10, 40), 1, '#8a6ad8'); } },
            { st: 'rec', d: 0.65, pose: 'rec' }] }];
    const RETORT = MOVES.hollow[3];
    // 💎 晶を背負うもの
    MOVES.boss3 = [
        { name: '大ばさみ', w: 4, max: 230, steps: [
            { st: 'wind', d: 0.72, pose: 'raise', track: 1 }, { st: 'act', d: 0.17, pose: 'slam', vx: 210, dmg: 2, init: (W, e) => { W.g.shake = Math.max(W.g.shake, 9); sfx('boom'); }, zone: e => [frontZ(e, -10, e.r + 120, 125)] },
            { st: 'wind', d: 0.42, pose: 'raise', track: 1 }, { st: 'act', d: 0.17, pose: 'slam', vx: 300, dmg: 1, init: (W, e) => { W.g.shake = Math.max(W.g.shake, 9); sfx('boom'); }, zone: e => [frontZ(e, -10, e.r + 130, 125)] },
            { st: 'rec', d: 0.9, pose: 'rec' }] },
        { name: '坑を押す突進', w: 2, min: 160, steps: [
            { st: 'wind', d: 0.85, pose: 'low', track: 1, tick: (W, e) => { e.vx = 0; e.x0 = e.x; } },
            { st: 'act', d: 1.0, pose: 'push', vx: 520, dmg: 1, zone: runZ(520, 1.0, 10, 100), hit: e => [bodyZ(e, 10, 100)], tick: (W, e) => { if (Math.random() < 0.6) W.puff(e.x - e.face * e.r, GROUND - 4, 1, '#7d6a88'); if (atWall(e)) { W.g.shake = Math.max(W.g.shake, 12); sfx('boom'); e.stT = 0; } } },
            { st: 'rec', d: 1.1, pose: 'rec' }] }];
    const addMoves = (t, L) => { const P = PZ[t] || PZ[BODY(t)]; (MOVES[t] = MOVES[t] || []).push(...L.map(([k, name, ...a]) => Object.assign(M[k](P, name, ...a), { kind: k }))); };
    addMoves('mantis', [['shade', '影わたり', 2], ['wall', '風の刃', 1], ['delay', 'ひと呼吸'], ['spread', '広がる斬撃', 80], ['pillars', '千の刃']]);
    addMoves('rhino', [['rocks', '岩投げ', 3], ['shell', '岩ごもり'], ['spread', '地割れ', 80], ['layers', '大地の叫び', 'dd']]);
    addMoves('spider', [['rain', '糸の雨', 0.12], ['shell', '糸の繭'], ['pull', '糸の引き寄せ', 260], ['ring', '糸の輪', 14], ['dark', '巣の闇']]);
    addMoves('hornet', [['spiral', '針の渦', 2, 0.16], ['homing', '追い針', 3], ['beam', '光の針'], ['rain', '針の大雨', 0.1], ['pillars', '針の柱']]);
    addMoves('scorpion', [['homing', '毒の玉', 3], ['mines', '砂の噴出'], ['pull', '砂地獄', 190], ['layers', '砂嵐', 'ud']]);
    addMoves('blademantis', [['shade', '影の三連撃', 3], ['wall', '二枚の刃', 2], ['delay', '長い呼吸'], ['layers', '上下の太刀', 'du']]);
    addMoves('steelbeetle', [['shell', '鋼の殻'], ['rocks', '鉄の玉', 4], ['spread', '鉄の地割れ', 90], ['layers', '大踏みつけ', 'ddu']]);
    addMoves('poisonspider', [['spiral', '毒の渦', 3, 0.2], ['homing', '追う毒', 4], ['rain', '毒の雨', 0.09], ['shell', '毒の繭'], ['dark', '毒の霧']]);
    addMoves('queenbee', [['spiral', '花の渦', 4, 0.26], ['beam', '女王の光'], ['wall', '兵の列', 2], ['shell', '蜜の殻'], ['pillars', '女王の槍']]);
    addMoves('sandking', [['pull', '大砂地獄', 210], ['mines', '砂の爆発'], ['spread', '砂の大波', 90], ['ring', '砂の輪', 16], ['layers', '王の砂嵐', 'udu']]);
    addMoves('boss1', [['spread', '番人の地割れ', 95], ['rocks', '岩崩し', 5], ['shell', '番人の甲羅'], ['mines', '火柱'], ['layers', '大地の怒り', 'dd'], ['pillars', '天井崩し'], ['floor', '溶岩の床', 0, 8], ['sea', '溶岩の海', 0, 5], ['sweep', '大地の波', 2]]);
    addMoves('boss2', [['spiral', '星の渦', 4, 0.22], ['rain', '星の雨', 0.08], ['beam', '夜の光'], ['shell', '夜の殻'], ['pull', '底なし', 240], ['homing', '迷い火', 4], ['dark', '夜のとばり'], ['layers', '天と地', 'udu'], ['pillars', '夜の柱'], ['floor', '奈落', 1, 9], ['sea', '浮き島', 1, 6, 1], ['meteor', '流星群', 4]]);
    addMoves('moth', [['ring', '灯の粉の輪', 14], ['homing', '迷い蛾火', 3], ['spiral', '灯の粉の渦', 3, 0.2], ['rain', '灯の粉の雨', 0.12], ['dark', '灯喰い']]);
    addMoves('centi', [['spread', '鎖の大波', 80], ['mines', '地の底の足音'], ['shell', 'とぐろ'], ['pull', '鎖の渦', 200], ['rocks', '鎖の玉', 3], ['layers', '坑ゆらし', 'dud'], ['pillars', '落ちる鎖']]);
    addMoves('hollow', [['shade', '影の歩み', 2], ['homing', '迷う残り火', 3], ['delay', '消えた呼吸'], ['wall', '灰の刃', 2], ['dark', '失った灯'], ['pillars', '折れた剣の雨']]);
    addMoves('boss3', [['spikes', '突き出る結晶', 7], ['rays', '晶の乱反射'], ['rocks', '坑の落石', 5], ['mines', '晶の芽吹き'], ['shell', '晶ごもり'], ['pull', '坑の吸う風', 230], ['spread', '坑の大ゆれ', 95], ['layers', '坑道の崩れ', 'dud'], ['pillars', '落盤'], ['meteor', '結晶の雨', 3], ['floor', '晶のとげ床', 2, 9], ['sweep', '晶の大波', 2]]);
    // 🪨 地上の敵（2026-12-07）: 足場の上・空中にいる相手にも とどく わざと、地形を変える わざ
    addMoves('mantis', [['skyleap', '空を裂く跳び', 'leap'], ['drop', '足場斬り']]);
    addMoves('blademantis', [['skyleap', '燕落とし', 'leap'], ['geyser', '昇る刃', 2], ['gate', '刃の壁', 10]]);
    addMoves('rhino', [['drop', '岩ゆらし'], ['geyser', '突き上げる岩', 2], ['gate', '大岩の壁', 10]]);
    addMoves('steelbeetle', [['drop', '鉄の地鳴り'], ['geyser', '昇る鉄杭', 3], ['gate', '鉄の壁', 11]]);
    addMoves('scorpion', [['geyser', '砂の柱', 2], ['drop', '砂くずし'], ['grow', '砂の段', 9]]);
    addMoves('sandking', [['geyser', '王の砂柱', 3], ['drop', '砂にのむ'], ['grow', '砂の城', 10]]);
    addMoves('centi', [['skyleap', '天への鎖', 'leap'], ['drop', '坑木くずし'], ['gate', '鎖の壁', 10]]);
    addMoves('hollow', [['skyleap', '灰の燕', 'slash2'], ['geyser', '昇る残り火', 2], ['drop', '落ちる灰']]);
    addMoves('boss1', [['drop', '足場砕き'], ['geyser', '噴き上げる岩', 3], ['grow', 'せり上がる大地', 10], ['gate', '大岩の門', 12]]);
    addMoves('boss3', [['drop', '坑木折り'], ['geyser', '天を突く晶', 3], ['grow', '晶の段', 10], ['gate', '晶の大壁', 12]]);
    // ⚔ 新しい強敵とぬしの わざ: 体の わざ全部 + 速い・よけにくい・広い わざ（2026-12-11「体力を上げすぎず、攻撃が速い・よけづらい・すごい範囲攻撃に」）
    const NEWM = {
        kirimantis: [['dark', '霧の帳'], ['ring', '霧の輪', 14], ['layers', '霧の太刀', 'du']],
        lavarhino: [['mines', '噴き出す熔岩'], ['pillars', '熔岩の雨'], ['spread', '熔岩の波', 90]],
        glassspider: [['spiral', '硝子の渦', 3, 0.18], ['homing', '硝子の針', 4], ['pillars', '割れる天井']],
        thunderbee: [['beam', '雷の針'], ['rain', '雷雨', 0.08], ['ring', '雷の輪', 16]],
        ashmoth: [['mines', '灰の芽'], ['layers', '灰の嵐', 'udu'], ['pillars', '灰の柱']],
        frostmantis: [['ring', '氷の輪', 16], ['rain', 'つらら', 0.09], ['layers', '氷の太刀', 'dud'], ['wall', '氷の刃', 3]],
        ironcenti: [['spiral', '鉄の渦', 3, 0.18], ['homing', '鉄の玉', 4], ['spread', '鉄の波', 95]],
        nightspider: [['spiral', '夜の渦', 4, 0.2], ['pillars', '夜の糸'], ['layers', '夜の網', 'udu']],
        crystalscorp: [['ring', '晶の輪', 16], ['pillars', '晶の柱'], ['spiral', '晶の渦', 3, 0.2]],
        ghostbee: [['dark', 'まぼろしの闇'], ['ring', 'まぼろしの輪', 16], ['layers', '針の嵐', 'dud']],
        shadowhollow: [['spiral', '影の渦', 4, 0.2], ['ring', '影の輪', 16], ['rain', '影の雨', 0.09], ['layers', '影の太刀', 'udu']],
        firemantis: [['spiral', '炎の渦', 4, 0.18], ['rain', '火の粉', 0.07], ['ring', '炎の輪', 18], ['layers', '炎の太刀', 'udu']],
        goldrhino: [['spiral', '金の渦', 4, 0.2], ['pillars', '金の柱'], ['ring', '金の輪', 18], ['homing', '金の玉', 5]],
        stormmoth: [['spread', '嵐の波', 95], ['pillars', '落雷'], ['layers', '大嵐', 'dud']],
        bonecenti: [['spiral', '骨の渦', 4, 0.2], ['ring', '骨の輪', 18], ['rain', '骨の雨', 0.08], ['homing', '迷う骨', 5]],
        blackscorp: [['spiral', '黒い渦', 4, 0.18], ['ring', '黒い輪', 18], ['rain', '毒の大雨', 0.07], ['pillars', '黒い柱']],
        lasthollow: [['spiral', '灯の渦', 5, 0.2], ['rain', '灯の雨', 0.07], ['ring', '灯の輪', 18], ['layers', '最後の型', 'udu']],
        moonmaw: [['ring', '月の輪', 16], ['wall', '月の刃', 2]],
        rustjaw: [['spiral', '錆の渦', 4, 0.22], ['meteor', '錆の雨', 4]],
        ashking: [['sweep', '灰の大波', 2], ['ring', '灰の輪', 18]],
        frostmother: [['spiral', '氷の渦', 5, 0.22], ['ring', '氷の輪', 18], ['rain', 'つららの雨', 0.07]],
        nightweaver: [['ring', '夜の輪', 18], ['sweep', '夜の波', 3], ['wall', '夜の刃', 3]],
        burninggate: [['spiral', '炎の渦', 5, 0.2], ['rain', '火の雨', 0.06], ['ring', '炎の輪', 20]],
        deepest: [['spiral', '底の渦', 5, 0.2], ['sea', '底の海', 1, 6, 1], ['ring', '底の輪', 20], ['rain', '底の雨', 0.06]]
    };
    for (const t in NEWM) { MOVES[t] = MOVES[BODY(t)].slice(); addMoves(t, NEWM[t]); }
    // ---------------- 🔖 しるし（2026-12-07）: 強いむしを たおすと もらえる・3つまで つける。うまく 動けた ときだけ 出る（弱点は なし・そのぶん ひかえめ） ----------------
    const MARK_N = 4;
    const MARKS = {
        mantis: { icon: '🦗', name: 'かまきり', desc: '見切り後の攻撃が、もう一度当たる' },
        rhino: { icon: '🪲', name: 'いわかぶと', desc: 'パリィすると、次の攻撃を1回防ぐ。10秒ごと' },
        spider: { icon: '🕷', name: 'かげぐも', desc: '不意打ちした敵が少し遅くなる' },
        hornet: { icon: '🐝', name: 'はりばち', desc: '空中で見切ると、もう一度跳べる' },
        scorpion: { icon: '🦂', name: 'よろいさそり', desc: '溜め突きで敵の甲羅を5秒割る' },
        blademantis: { icon: '🗡', name: 'やいばかまきり', desc: 'ジャストパリィの後、2秒間攻撃が速くなる' },
        steelbeetle: { icon: '🔩', name: 'はがねかぶと', desc: '回避しても溜めが消えない' },
        poisonspider: { icon: '🕸', name: 'どくぐも', desc: '攻撃を受けた後、すぐ3回攻撃を当てると灯 +1。15秒ごと' },
        queenbee: { icon: '👑', name: '女王ばち', desc: 'はね返した弾が3つになる' },
        sandking: { icon: '🏜', name: '砂の王', desc: '影返しで近くの弾が消え、ざこがひるむ' },
        moth: { icon: '🦋', name: '灯喰い蛾', desc: '見切り5回ごとに灯の欠片 +1' },
        centi: { icon: '⛓', name: '鎖むかで', desc: '回避で敵をすり抜けるとスタミナが戻る' },
        hollow: { icon: '🏮', name: '灯をなくした者', desc: '灯が残り1つの時、攻撃力 +20%' },
        // 🤫 ひみつのしるし（rare・2026-12-07）: めったに起きない出来事（EVENTS）を のりこえた時だけ。手に入れるまで どこにも出さない（🔒 も出さない・お知らせにも書かない）
        x_twin: { rare: 1, icon: '👥', name: '重なる影', desc: '攻撃を当てるたび、影が遅れてもう一度斬る' },
        x_swarm: { rare: 1, icon: '✨', name: '群れの光', desc: '4回攻撃を当てると、光る虫が3匹飛んで敵を追う' },
        x_wings: { rare: 1, icon: '🕊', name: '果てない羽', desc: '空中で何度でも跳べる。長押しでゆっくり降りる' },
        x_march: { rare: 1, icon: '🐢', name: '百の甲羅', desc: '攻撃を受けても3回に1回は防ぎ、周りの敵をひるませる' },
        x_clash: { rare: 1, icon: '🔨', name: '番人の槌', desc: '高く跳んで着地すると、衝撃で周りの敵を打つ' },
        x_gold: { rare: 1, icon: '🌟', name: '金のむし', desc: '灯の欠片が2倍落ちる。歩きながら回復できる' },
        x_trio: { rare: 1, icon: '🌀', name: '三つの牙', desc: 'パリィ・見切り・不意打ちを全て決めると、12秒間攻撃力が2倍' },
        x_queen: { rare: 1, icon: '🏹', name: '女王の槍', desc: '溜め突きと同時に、全てを貫く光の槍が飛ぶ' },
        x_night: { rare: 1, icon: '🌘', name: '灯のない夜', desc: '回避した後の攻撃が必ず不意打ちになる。3秒ごと' },
        x_abyss: { rare: 1, icon: '🌅', name: '底の灯', desc: '灯が尽きても一度だけ、全ての灯を取り戻して立ち上がる' }
    };
    // 🤫 めったに起きない出来事（2026-12-07）: 出発ごとに1回だけ くじを引く（p は %・合わせて 10.7%）。起きる時は、順番の敵とは別に1つ はさまる
    //   at: 何体目のあと・big: 同時に出る強敵とぬし・hp: その体力 ×・n: 小さなむしの数・cap: 同時に出る数・pool: むしの種類・gap: 出る間の秒・col: 画面のふちの色
    const EVENTS = {
        twin: { p: 2, at: [1, 3], hp: 0.7, big: A => A.slice(0, 2), name: '重なる足音', sub: '同じ方から、二つの影が近づいてくる', col: '#8f7ad8' },
        swarm: { p: 2, at: [1, 4], n: 44, cap: 13, gap: 0.24, pool: ['crawl', 'crawl', 'hop'], name: '地の底がざわめく', sub: '数えきれない足音が、こちらへ向かっている', col: '#7fb58a' },
        wings: { p: 1.5, at: [1, 4], n: 26, cap: 8, gap: 0.4, pool: ['wing'], name: '羽音の嵐', sub: '灯をめがけて、空が埋まっていく', col: '#b3a0d8' },
        march: { p: 1.5, at: [1, 4], n: 20, cap: 7, gap: 0.6, pool: ['shell', 'lance'], name: '甲羅の行軍', sub: '古い軍の列が、まだ歩き続けている', col: '#d0b070' },
        clash: { p: 1, at: [2, 3], hp: 0.6, big: (A, R, Q) => [R.mid, Q.mid], name: '門と坑のぬし', sub: '出会うはずのない二体が、同じ灯を見つけた', col: '#e08a6a' },
        gold: { p: 1, at: [1, 4], flee: 26, name: '金色の光', sub: '逃げ足の速いむしが、目の前を横切った', col: '#ffd76a' },
        trio: { p: 0.8, at: [2, 4], hp: 0.5, big: A => A.slice(0, 3), name: '三つの牙', sub: '囲まれている', col: '#d86a6a' },
        queen: { p: 0.5, at: [2, 4], hp: 0.9, big: (A, R) => [R.tiers[2].find(t => BODY(t) === 'hornet') || R.tiers[2][0]], n: 18, cap: 5, gap: 1.1, pool: ['wing', 'wing', 'hop'], name: '女王の行列', sub: '道をあけない者を、女王は許さない', col: '#f0b060' },
        night: { p: 0.3, at: [2, 4], hp: 0.7, big: (A, R) => { const t = R.tiers.flat().find(q => BODY(q) === 'hollow') || R.tiers[2][1]; return [t, t]; }, dark: 1, name: '灯のない夜', sub: '同じ顔をした者たちが、暗がりで待っている', col: '#4a3a88' },
        abyss: { p: 0.1, at: [3, 4], hp: 0.5, big: (A, R, Q) => [R.mid, Q.mid, R.last], name: '底が開く', sub: '三つの灯を奪ったものが、ここにそろった', col: '#c03a5a' }
    };
    const SUP = '影'; // しるしの力で当てた しるし（受けの構えに ひっかからない）
    // ---------------- 🔖 しるし 150（2026-12-11 作り直し） ----------------
    //   強敵・ぬし40体と、めったに起きない出来事10こが、それぞれ3つずつ持っている。倒すと 75% / 22% / 3% のどれか1つ（持っていなければ手に入る）
    //   出来事の しるしは、難しさが高いほど まれな方が出やすい（EV_ODDS）。上位互換は作らない: 同じ「いつ・その時の様子・起きること」は1つだけ（テストで見る）
    //   on = いつ（parry just mik back lunge ctr hit kill hurt guard dodge pass heal djump land refl shard start tick）・if = その時の様子・n = 何回ごと・cd = 何秒ごと・every = tick の秒
    //   fx = 起きること（mfx）・st = いつもの力（msum / mmul）・when = その時だけ
    //   つながり: 燃える（burn）・遅い（slow）・甲羅割れ（brk）・ひるみ（stun）・守り（ward）・速い攻撃（haste）を作る しるし と、それを生かす しるし がある
    const MK2 = [
        // やさしい
        ['m_togi', '🦗', '研いだ鎌', '見切ると、3秒間攻撃力+25%', { on: 'mik', fx: [['pow', 3, 0.25]] }],
        ['m_senkama', '⚔', '千の鎌', '影返しのあと、周りの敵もまとめて斬る', { on: 'ctr', fx: [['nova', 150, 1.2]] }],
        ['m_ito', '🕸', '糸の罠', '回避すると、近くの敵が1.5秒遅くなる。4秒ごと', { on: 'dodge', cd: 4, fx: [['slowall', 200, 1.5]] }],
        ['m_su', '🕷', '巣の主', '遅くなった敵への攻撃力+25%', { st: { atk: 0.25 }, when: 'slow' }],
        ['m_iwa', '🪨', '岩の背', '守りがついている間、攻撃力+15%', { st: { atk: 0.15 }, when: 'ward' }],
        ['m_iwakudaki', '💥', '割れない岩', '守りが攻撃を防ぐと、周りの敵を打ってひるませる', { on: 'guard', fx: [['nova', 160, 1.5, 0.8]] }],
        ['m_dokuo', '🦂', '毒の尾', '溜め突きを当てた敵が燃える', { on: 'lunge', fx: [['burn', 0.6]] }],
        ['m_kudaku', '🔨', '砕く尾', '甲羅が割れた敵への攻撃力+30%', { st: { atk: 0.3 }, when: 'brk' }],
        ['m_soranohari', '🐝', '空の針', '空中にいる間、攻撃力+15%', { st: { atk: 0.15 }, when: 'air' }],
        ['m_hariame', '🌧', '針の雨', '二段ジャンプすると、光る虫が2匹飛ぶ。2秒ごと', { on: 'djump', cd: 2, fx: [['bugs', 2]] }],
        ['m_kona', '✨', '灯の粉', '回復すると、近くの敵が燃える', { on: 'heal', fx: [['burnall', 240, 0.5]] }],
        ['m_atsumaru', '🕯', '光に集まる', '灯の欠片を拾うと、2秒間攻撃が速くなる', { on: 'shard', fx: [['haste', 2]] }],
        ['m_kiba', '🦷', '番人の牙', 'パリィ3回ごとに、周りの敵を打つ', { on: 'parry', n: 3, fx: [['nova', 130, 0.8]] }],
        ['m_koke', '🌿', '苔の甲羅', '灯が1つ増える', { st: { maxHp: 1 } }],
        ['m_ooago', '🦖', '大あご', 'パリィのダメージが2倍', { st: { par: 1 } }],
        ['m_hoshi', '⭐', '底の星', '強敵とぬしが現れると、灯の欠片+2', { on: 'start', fx: [['shard', 2]] }],
        ['m_tobari', '🌌', '夜のとばり', '見切りの受けつけが少し長い', { st: { mikW: 0.04 } }],
        ['m_nagare', '🌠', '流れ星', '見切ると、相手に星が落ちる。4秒ごと', { on: 'mik', cd: 4, fx: [['smite', 2.5]] }],
        // ふつう
        ['m_mai', '🗡', '刃の舞', '攻撃が速い間、攻撃力+20%', { st: { atk: 0.2 }, when: 'haste' }],
        ['m_tsubame', '🪶', '燕返し', 'ジャストパリィで回避の待ちが消え、次の攻撃が不意打ちになる', { on: 'just', fx: [['cdr'], ['shade', 1.5]] }],
        ['m_hyakuashi', '🐛', '百の足', '回避の待ち時間が短い', { st: { dodgeCD: 0.8 } }],
        ['m_kusarinowa', '⛓', '鎖の輪', '回避すると、鎖が周りの敵を打つ。3秒ごと', { on: 'dodge', cd: 3, fx: [['nova', 110, 0.6]] }],
        ['m_hagane', '🔩', '鋼の溜め', '溜め突きが早く溜まる', { st: { chg: 0.8 } }],
        ['m_tekkui', '⚒', '鉄の一撃', '溜め突きを当てた敵がひるむ', { on: 'lunge', fx: [['stun', 0.6]] }],
        ['m_dokuito', '🧪', '毒の糸', '5回当てるごとに、その敵が燃える', { on: 'hit', n: 5, fx: [['burn', 0.4]] }],
        ['m_dokunosu', '☠', '毒の巣', '燃えている敵への攻撃力+25%', { st: { atk: 0.25 }, when: 'burn' }],
        ['m_mitsu', '🍯', '蜜の盾', 'はね返した弾が当たると、守りがつく。8秒ごと', { on: 'refl', cd: 8, fx: [['ward']] }],
        ['m_joou', '🌼', '女王の命', 'はね返した弾のダメージが2倍', { st: { refl: 1 } }],
        ['m_sunanokoromo', '🌪', '砂の衣', '攻撃を受けると、近くの弾が消える', { on: 'hurt', fx: [['clear', 320]] }],
        ['m_ounosuna', '🏺', '王の砂', '影返しで敵の甲羅が6秒割れる', { on: 'ctr', fx: [['brk', 6]] }],
        ['m_shou', '💎', '晶のかけら', 'ざこを4匹倒すごとに、灯の欠片+1', { on: 'kill', if: 'mob', n: 4, fx: [['shard', 1]] }],
        ['m_kagami', '🪞', '晶の鏡', 'パリィの受けつけが少し長い', { st: { parW: 0.03 } }],
        ['m_ranhan', '🔮', '乱反射', 'ジャストパリィで、光る虫が3匹飛ぶ', { on: 'just', fx: [['bugs', 3]] }],
        ['m_mangetsu', '🌕', '満ちた月', '灯が全部ある間、攻撃力+12%', { st: { atk: 0.12 }, when: 'full' }],
        ['m_tsukifune', '🛶', '月の舟', '歩くのが速い', { st: { spd: 1.12 } }],
        ['m_shingetsu', '🌑', '新月', '20秒ごとに、次の攻撃が不意打ちになる', { on: 'tick', every: 20, fx: [['shade', 3]] }],
        // 難しい
        ['m_nokoribi', '🔥', '残り火', '攻撃を受けると、3秒間攻撃が速くなる', { on: 'hurt', fx: [['haste', 3]] }],
        ['m_kienai', '🏮', '消えない灯', '灯が残り2つ以下で攻撃を受けると、2秒無敵になり4秒間攻撃力が2倍。30秒ごと', { on: 'hurt', if: 'low', cd: 30, fx: [['inv', 2], ['fury', 4]] }],
        ['m_kirinoashi', '🌫', '霧の足', '回避の無敵が少し長い', { st: { iframe: 0.08 } }],
        ['m_kirigama', '🌁', '霧の鎌', '不意打ちすると、0.4秒無敵', { on: 'back', fx: [['inv', 0.4]] }],
        ['m_kirinonaka', '👤', '霧の中', '見切ると、次の攻撃が不意打ちになる', { on: 'mik', fx: [['shade', 1.5]] }],
        ['m_yougan', '🌋', '熔けた殻', 'パリィした敵が燃える', { on: 'parry', fx: [['burn', 0.4]] }],
        ['m_atsuimamori', '♨', '熱い守り', '守りが攻撃を防ぐと、周りの敵が燃える', { on: 'guard', fx: [['burnall', 220, 0.6]] }],
        ['m_kazan', '🗻', '火山', '高い所から着地すると、周りの敵が燃える', { on: 'land', fx: [['burnall', 240, 0.8]] }],
        ['m_garasu', '🔷', '硝子の糸', '不意打ちした敵の甲羅が3秒割れる', { on: 'back', fx: [['brk', 3]] }],
        ['m_hibi', '💠', 'ひび', '甲羅が割れた敵に3回当てるごとに、ひるませる', { on: 'hit', if: 'brk', n: 3, fx: [['stun', 0.3]] }],
        ['m_kudakechiru', '🎇', '砕け散る', '敵を倒すと、破片が周りの敵に当たる', { on: 'kill', fx: [['nova', 160, 1]] }],
        ['m_raiu', '⚡', '雷の羽', '二段ジャンプでスタミナが戻る', { on: 'djump', fx: [['sta', 20]] }],
        ['m_hashiru', '🌩', '走る雷', 'スタミナの戻りが速い', { st: { staReg: 1.25 } }],
        ['m_rakurai', '⛈', '落雷', '8回当てるごとに、雷が落ちる', { on: 'hit', n: 8, fx: [['smite', 2]] }],
        ['m_hainohane', '🦋', '灰の羽', '見切った相手が燃える', { on: 'mik', fx: [['burn', 0.4]] }],
        ['m_hainoame', '🌫', '灰の雨', '12秒ごとに、近くの敵が燃える', { on: 'tick', every: 12, fx: [['burnall', 280, 0.3]] }],
        ['m_yomigaeru', '🐦', '灰からよみがえる', '燃えている敵を倒すと、灯+1。8秒ごと', { on: 'kill', if: 'burn', cd: 8, fx: [['heal', 1]] }],
        ['m_sabi', '🛡', '錆びた鎧', '攻撃を受けると、灯の欠片+1', { on: 'hurt', fx: [['shard', 1]] }],
        ['m_omoi', '🪨', '重い一撃', '溜め突きのダメージ+80%', { st: { lunge: 0.8 } }],
        ['m_jinari', '🌀', '地鳴り', '回復すると、周りの敵がひるむ', { on: 'heal', fx: [['nova', 190, 0, 1]] }],
        ['m_kanmuri', '👑', '王の冠', '不意打ちのダメージが上がる', { st: { back: 0.6 } }],
        ['m_kuraime', '👁', '暗い眼', '不意打ち2回ごとに、灯の欠片+1', { on: 'back', n: 2, fx: [['shard', 1]] }],
        ['m_ounohi', '🔥', '王の火', '影返しで、周りの敵が燃える', { on: 'ctr', fx: [['burnall', 280, 0.8]] }],
        // とても難しい
        ['m_koorudo', '❄', '凍る刃', '4回当てるごとに、その敵が遅くなる', { on: 'hit', n: 4, fx: [['slow', 1.5]] }],
        ['m_hyouketsu', '🧊', '氷結', 'ジャストパリィで、周りの敵がひるむ', { on: 'just', fx: [['nova', 150, 0, 0.8]] }],
        ['m_hyouga', '🏔', '氷の大鎌', 'ひるんだ敵への攻撃力+30%', { st: { atk: 0.3 }, when: 'stun' }],
        ['m_tetsunofushi', '⚙', '鉄の節', '回避のスタミナが少ない', { st: { staCost: 0.85 } }],
        ['m_hikukusari', '🪝', '鎖を引く', '回避ですり抜けた敵が遅くなる', { on: 'pass', fx: [['slow', 2]] }],
        ['m_tetsunowa', '🔗', '鉄の輪', '回避で敵をすり抜けると、周りの敵を打つ', { on: 'pass', fx: [['nova', 130, 1]] }],
        ['m_yorunoito', '🌙', '夜の糸', '強敵とぬしが現れると、次の攻撃が不意打ちになる', { on: 'start', fx: [['shade', 3]] }],
        ['m_yamiuchi', '🗡', '闇討ち', '不意打ちのあと、影がもう一度斬る', { on: 'back', fx: [['echo', 0.5]] }],
        ['m_yorunosu', '🕸', '夜の巣', '遅くなった敵に不意打ちすると、ひるませる', { on: 'back', if: 'slow', fx: [['stun', 1]] }],
        ['m_shounokara', '💎', '晶の殻', '守りが攻撃を防ぐと、灯の欠片+2', { on: 'guard', fx: [['shard', 2]] }],
        ['m_shounohari', '🔹', '晶の針', '溜め突きで、光る虫が2匹飛ぶ', { on: 'lunge', fx: [['bugs', 2]] }],
        ['m_kesshou', '🔶', '結晶化', '甲羅が割れた敵に溜め突きを当てると、結晶がはじける', { on: 'lunge', if: 'brk', fx: [['smite', 2]] }],
        ['m_maboroshi', '👻', 'まぼろし', '見切ると、0.6秒無敵', { on: 'mik', fx: [['inv', 0.6]] }],
        ['m_bunshin', '🫥', '分身', '見切り2回ごとに、光る虫が1匹飛ぶ', { on: 'mik', n: 2, fx: [['bugs', 1]] }],
        ['m_yumenohari', '💭', '夢の針', '二段ジャンプすると、次の攻撃が不意打ちになる', { on: 'djump', fx: [['shade', 1.5]] }],
        ['m_tsureta', '👥', '連れた影', '6秒ごとに、光る虫が1匹飛ぶ', { on: 'tick', every: 6, fx: [['bugs', 1]] }],
        ['m_kagefumi', '👣', '影ふみ', '影返しのあと、次の攻撃も不意打ちになる', { on: 'ctr', fx: [['shade', 2]] }],
        ['m_futari', '🌗', '二人の灯もり', '影返しのダメージが2倍', { st: { ctr: 1 } }],
        ['m_haha', '🫧', '晶の母', '回復すると、灯の欠片が1つ戻る', { on: 'heal', fx: [['shard', 1]] }],
        ['m_tojikomeru', '🧊', '閉じこめる', 'パリィした敵が遅くなる', { on: 'parry', fx: [['slow', 2]] }],
        ['m_kootta', '🕰', '凍った時', 'ジャストパリィで、近くの弾が消えて敵が遅くなる。12秒ごと', { on: 'just', cd: 12, fx: [['clear', 600], ['slowall', 400, 2]] }],
        ['m_amime', '🧶', '編み目', 'ざこを倒すと、近くの敵が遅くなる', { on: 'kill', if: 'mob', fx: [['slowall', 260, 1.5]] }],
        ['m_yoruami', '🌌', '夜の網', '敵を遅くする時間が長い', { st: { slowK: 1.5 } }],
        ['m_yoakemae', '🌄', '夜明け前', '灯が残り2つ以下の時、回復が速い', { st: { healSec: 0.5 }, when: 'low' }],
        // 地獄
        ['m_honoonokama', '🔥', '炎の鎌', '不意打ちした敵が燃える', { on: 'back', fx: [['burn', 0.6]] }],
        ['m_moeruha', '🗡', '燃える刃', '燃えている敵に4回当てるごとに、2秒間攻撃が速くなる', { on: 'hit', if: 'burn', n: 4, fx: [['haste', 2]] }],
        ['m_gouka', '🌋', '業火', '見切ると、近くの敵がまとめて燃える', { on: 'mik', fx: [['burnall', 280, 1]] }],
        ['m_kinnokara', '🪙', '金の殻', '強敵とぬしが落とす灯の欠片+1', { st: { shardN: 1 } }],
        ['m_kinnokabe', '🛡', '金の壁', '強敵とぬしが現れると、守りがつく', { on: 'start', fx: [['ward']] }],
        ['m_ougon', '🌟', '黄金の守り', '守りが攻撃を防ぐと、4秒間攻撃が速く、攻撃力+30%', { on: 'guard', fx: [['haste', 4], ['pow', 4, 0.3]] }],
        ['m_arashinohane', '🌪', '嵐の羽', '二段ジャンプで、近くの弾が消える', { on: 'djump', fx: [['clear', 260]] }],
        ['m_toppuu', '💨', '突風', '回復すると、3秒間攻撃が速くなる', { on: 'heal', fx: [['haste', 3]] }],
        ['m_tatsumaki', '🌀', '竜巻', '8秒ごとに、風が周りの敵を打つ', { on: 'tick', every: 8, fx: [['nova', 150, 0.8]] }],
        ['m_honenoyoroi', '🦴', '骨の鎧', '攻撃を受けると、スタミナが戻る', { on: 'hurt', fx: [['sta', 60]] }],
        ['m_honenokusari', '⛓', '骨の鎖', '攻撃が少し遠くまで届く', { st: { reach: 1.15 } }],
        ['m_shinanai', '💀', '死なない骨', '灯が残り2つ以下で攻撃を受けると、灯+1。40秒ごと', { on: 'hurt', if: 'low', cd: 40, fx: [['heal', 1]] }],
        ['m_kuroidoku', '☠', '黒い毒', '影返しした敵が燃える', { on: 'ctr', fx: [['burn', 0.8]] }],
        ['m_kuroihari', '🖤', '黒い針', '燃えている敵に溜め突きを当てると、周りにはじける', { on: 'lunge', if: 'burn', fx: [['nova', 170, 1.2]] }],
        ['m_shinokage', '🌑', '死の影', '強敵とぬしへの攻撃力+15%', { st: { atk: 0.15 }, when: 'boss' }],
        ['m_saigonohi', '🕯', '最後の灯', '強敵とぬしが現れると、灯+1', { on: 'start', fx: [['heal', 1]] }],
        ['m_tsunagu', '🔗', '灯をつなぐ', '回復に使う灯の欠片が1つ少ない', { st: { healCost: 1 } }],
        ['m_uketsugu', '🤲', '受けつぐ', '強敵とぬしを倒すと、灯+2と灯の欠片+3', { on: 'kill', if: 'boss', fx: [['heal', 2], ['shard', 3]] }],
        ['m_monnohi', '🚪', '門の火', 'ざこを倒すと、近くの敵が燃える', { on: 'kill', if: 'mob', fx: [['burnall', 220, 0.5]] }],
        ['m_kaennokabe', '🧱', '火炎の壁', '回避すると、近くの敵が燃える。2秒ごと', { on: 'dodge', cd: 2, fx: [['burnall', 160, 0.5]] }],
        ['m_yakiharau', '🔥', '焼き払う', '燃えた敵へのダメージが2倍', { st: { burnK: 2 } }],
        ['m_hajimarinohi', '🔆', 'はじまりの火', '攻撃力+8%', { st: { atk: 0.08 } }],
        ['m_hinokokoro', '❤', '灯の心', '30秒ごとに、灯+1', { on: 'tick', every: 30, fx: [['heal', 1]] }],
        ['m_hinosoko', '🌅', '灯の底', 'ジャストパリィで、3秒間攻撃力が2倍', { on: 'just', fx: [['fury', 3]] }],
        // めったに起きない出来事（まれな方は、前からの ひみつのしるし）
        ['e_ashioto', '👣', '重なる足音', '回避で敵をすり抜けると、2秒間攻撃が速くなる', { on: 'pass', fx: [['haste', 2]] }],
        ['e_kasanegiri', '⚔', '重ね斬り', '影返しのあと、影がもう一度斬る', { on: 'ctr', fx: [['echo', 0.6]] }],
        ['e_zawameki', '🐜', 'ざわめき', 'ざこを倒すと、スタミナが戻る', { on: 'kill', if: 'mob', fx: [['sta', 30]] }],
        ['e_murechirashi', '💢', '群れを散らす', 'ざこへの攻撃力+20%', { st: { atk: 0.2 }, when: 'mob' }],
        ['e_haoto', '🪽', '羽音', '二段ジャンプすると、0.3秒無敵', { on: 'djump', fx: [['inv', 0.3]] }],
        ['e_tsubasa', '🕊', '翼の影', '空中で見切ると、灯+1。20秒ごと', { on: 'mik', if: 'air', cd: 20, fx: [['heal', 1]] }],
        ['e_gyougun', '🐢', '行軍', '守りが攻撃を防ぐと、スタミナが戻る', { on: 'guard', fx: [['sta', 50]] }],
        ['e_kouranoretsu', '🛡', '甲羅の列', 'パリィすると、スタミナが戻る', { on: 'parry', fx: [['sta', 25]] }],
        ['e_tsuchioto', '🔔', '槌の音', '高い所から着地すると、スタミナが戻る', { on: 'land', fx: [['sta', 30]] }],
        ['e_jiyure', '🌐', '地ゆれ', '高い所から着地すると、近くの敵が遅くなる', { on: 'land', fx: [['slowall', 260, 2]] }],
        ['e_kinnokona', '✨', '金の粉', '灯の欠片を拾うと、スタミナが戻る', { on: 'shard', fx: [['sta', 20]] }],
        ['e_kinnoashi', '🥇', '金の足', '回復が速い', { st: { healSec: 0.75 } }],
        ['e_mitsunotsume', '🐾', '三つの爪', '3回当てるごとに、スタミナが戻る', { on: 'hit', n: 3, fx: [['sta', 15]] }],
        ['e_kibawomuku', '🐺', '牙をむく', '不意打ちすると、3秒間攻撃力+30%', { on: 'back', fx: [['pow', 3, 0.3]] }],
        ['e_retsu', '🐝', '女王の列', 'はね返した弾が当たると、灯の欠片+1', { on: 'refl', fx: [['shard', 1]] }],
        ['e_yarinokamae', '🏹', '槍の構え', '溜め突きのあと、0.5秒無敵', { on: 'lunge', fx: [['inv', 0.5]] }],
        ['e_yaminare', '🌘', '闇に慣れる', '不意打ちすると、スタミナが戻る', { on: 'back', fx: [['sta', 30]] }],
        ['e_tsukikage', '🌙', '月の影', '攻撃を受けると、次の攻撃が不意打ちになる', { on: 'hurt', fx: [['shade', 2]] }],
        ['e_sokokara', '🕳', '底から', '灯が残り2つ以下で攻撃を受けると、灯の欠片+2', { on: 'hurt', if: 'low', fx: [['shard', 2]] }],
        ['e_akatsuki', '🌄', '暁', '強敵とぬしが現れると、5秒間攻撃が速くなる', { on: 'start', fx: [['haste', 5]] }]
    ];
    MK2.forEach(([id, icon, name, desc, def]) => { MARKS[id] = Object.assign({ icon, name, desc }, def); });
    // 前からの しるしの手直し（効果がせまい・つながりがないもの）
    MARKS.mantis.desc = '見切り後の攻撃が、同じ強さでもう一度当たる';
    MARKS.moth.desc = '見切り3回ごとに灯の欠片 +1';
    MARKS.hollow.desc = '灯が減っているほど攻撃力が上がる。1つにつき+6%';
    MARKS.scorpion.desc = '溜め突きで敵の甲羅を5秒割る。割れた甲羅には+20%';
    // 🎲 落とす しるし: [75%, 22%, 3%]
    const DROPS = {
        mantis: ['mantis', 'm_togi', 'm_senkama'], spider: ['spider', 'm_ito', 'm_su'], rhino: ['rhino', 'm_iwa', 'm_iwakudaki'], scorpion: ['scorpion', 'm_dokuo', 'm_kudaku'],
        hornet: ['hornet', 'm_soranohari', 'm_hariame'], moth: ['moth', 'm_kona', 'm_atsumaru'], boss1: ['m_kiba', 'm_koke', 'm_ooago'], boss2: ['m_hoshi', 'm_tobari', 'm_nagare'],
        blademantis: ['blademantis', 'm_mai', 'm_tsubame'], centi: ['centi', 'm_hyakuashi', 'm_kusarinowa'], steelbeetle: ['steelbeetle', 'm_hagane', 'm_tekkui'], poisonspider: ['poisonspider', 'm_dokuito', 'm_dokunosu'],
        queenbee: ['queenbee', 'm_mitsu', 'm_joou'], sandking: ['sandking', 'm_sunanokoromo', 'm_ounosuna'], boss3: ['m_shou', 'm_kagami', 'm_ranhan'], moonmaw: ['m_mangetsu', 'm_tsukifune', 'm_shingetsu'],
        hollow: ['hollow', 'm_nokoribi', 'm_kienai'], kirimantis: ['m_kirinoashi', 'm_kirigama', 'm_kirinonaka'], lavarhino: ['m_yougan', 'm_atsuimamori', 'm_kazan'], glassspider: ['m_garasu', 'm_hibi', 'm_kudakechiru'],
        thunderbee: ['m_raiu', 'm_hashiru', 'm_rakurai'], ashmoth: ['m_hainohane', 'm_hainoame', 'm_yomigaeru'], rustjaw: ['m_sabi', 'm_omoi', 'm_jinari'], ashking: ['m_kanmuri', 'm_kuraime', 'm_ounohi'],
        frostmantis: ['m_koorudo', 'm_hyouketsu', 'm_hyouga'], ironcenti: ['m_tetsunofushi', 'm_hikukusari', 'm_tetsunowa'], nightspider: ['m_yorunoito', 'm_yamiuchi', 'm_yorunosu'], crystalscorp: ['m_shounokara', 'm_shounohari', 'm_kesshou'],
        ghostbee: ['m_maboroshi', 'm_bunshin', 'm_yumenohari'], shadowhollow: ['m_tsureta', 'm_kagefumi', 'm_futari'], frostmother: ['m_haha', 'm_tojikomeru', 'm_kootta'], nightweaver: ['m_amime', 'm_yoruami', 'm_yoakemae'],
        firemantis: ['m_honoonokama', 'm_moeruha', 'm_gouka'], goldrhino: ['m_kinnokara', 'm_kinnokabe', 'm_ougon'], stormmoth: ['m_arashinohane', 'm_toppuu', 'm_tatsumaki'], bonecenti: ['m_honenoyoroi', 'm_honenokusari', 'm_shinanai'],
        blackscorp: ['m_kuroidoku', 'm_kuroihari', 'm_shinokage'], lasthollow: ['m_saigonohi', 'm_tsunagu', 'm_uketsugu'], burninggate: ['m_monnohi', 'm_kaennokabe', 'm_yakiharau'], deepest: ['m_hajimarinohi', 'm_hinokokoro', 'm_hinosoko']
    };
    const EV_DROPS = { twin: ['e_ashioto', 'e_kasanegiri', 'x_twin'], swarm: ['e_zawameki', 'e_murechirashi', 'x_swarm'], wings: ['e_haoto', 'e_tsubasa', 'x_wings'], march: ['e_gyougun', 'e_kouranoretsu', 'x_march'], clash: ['e_tsuchioto', 'e_jiyure', 'x_clash'],
        gold: ['e_kinnokona', 'e_kinnoashi', 'x_gold'], trio: ['e_mitsunotsume', 'e_kibawomuku', 'x_trio'], queen: ['e_retsu', 'e_yarinokamae', 'x_queen'], night: ['e_yaminare', 'e_tsukikage', 'x_night'], abyss: ['e_sokokara', 'e_akatsuki', 'x_abyss'] };
    const DROP_P = [75, 22, 3], EV_ODDS = [[75, 22, 3], [70, 25, 5], [62, 30, 8], [55, 33, 12], [45, 37, 18]]; // 出来事: 難しさごと
    // ⚔ 難しさごとの 強敵とぬし（2026-12-11「難易度を変えてもボスの強さは変わらない・難易度ごとに出てくるボスを変える」）
    //   tiers = 場所ごとの強敵2体（1体出る）・mid = とちゅうのぬし・last = さいごのぬし（倒すと夜明け）
    const ROSTER = [
        { tiers: [['mantis', 'spider'], ['rhino', 'scorpion'], ['hornet', 'moth']], mid: 'boss1', last: 'boss2' },
        { tiers: [['blademantis', 'centi'], ['steelbeetle', 'poisonspider'], ['queenbee', 'sandking']], mid: 'boss3', last: 'moonmaw' },
        { tiers: [['hollow', 'kirimantis'], ['lavarhino', 'glassspider'], ['thunderbee', 'ashmoth']], mid: 'rustjaw', last: 'ashking' },
        { tiers: [['frostmantis', 'ironcenti'], ['nightspider', 'crystalscorp'], ['ghostbee', 'shadowhollow']], mid: 'frostmother', last: 'nightweaver' },
        { tiers: [['firemantis', 'goldrhino'], ['stormmoth', 'bonecenti'], ['blackscorp', 'lasthollow']], mid: 'burninggate', last: 'deepest' }
    ];
    // 強さ（そのボスが出る難しさで決まる）: 体力は少しだけ・かまえが短く・次の わざまでが短い
    const LV = [{ hp: 0.7, wind: 1.3, cd: 1.4 }, { hp: 1, wind: 1, cd: 1 }, { hp: 1.1, wind: 0.82, cd: 0.75 }, { hp: 1.2, wind: 0.7, cd: 0.6 }, { hp: 1.3, wind: 0.6, cd: 0.45 }];
    ROSTER.forEach((R, lv) => R.tiers.flat().concat(R.mid, R.last).forEach(t => { const F = FOES[t]; F.lv = lv; F.hp = Math.round(F.hp * LV[lv].hp); if (t === R.last) F.fin = 1; if (!MAT[t]) MAT[t] = MAT[BODY(t)]; }));
    // ⚔ たたかう じゅん（2026-12-05: 「時間制ではなく、ボスを順番に出して ラスボスを倒したら終わり」）。場所ごとに まぜる
    //   2026-12-07「一試合のボスの数を5体に」（前は10体）: 場所ごとに強敵1体 + とちゅうのぬし（苔の洞の番人か、結晶の坑の晶を背負うもの。どちらか1体） + 底の主 = 5体
    const LADDER = [['mantis', 'spider', 'hornet', 'moth'], ['rhino', 'scorpion', 'blademantis', 'steelbeetle', 'centi'], ['poisonspider', 'queenbee', 'sandking', 'hollow']];
    const LADDER_PICK = [1, 1, 1], LADDER_BOSS = ['boss1', 'boss3', 'boss2'];
    const LADDER_N = LADDER_PICK.reduce((a, n) => a + n, 0) + 2, STEP = 2; // STEP: 数が半分になった分、1体ごとに2段ずつ強くなる

    const k0 = W => W.dpr || Math.min(1.5, window.devicePixelRatio || 1);
    const DW = {
        el: {}, raf: 0, g: null, keys: {}, press: {}, last: 0,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        activityKey() { return 'deep'; },
        // ---------------- 記録 ----------------
        data() {
            if (this._d) return this._d;
            let d = null; try { d = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) {}
            d = Object.assign({ runs: 0, best: 0, clears: 0, kills: 0, bosses: 0, char: 'akari', diff: 1 }, d || {});
            if (!CHARS[d.char]) d.char = 'akari'; if (!DIFFS[d.diff]) d.diff = 1; if (d.ladder !== LADDER_N) { if (d.bestStage) d.bestStage = d.clears ? LADDER_N : Math.min(LADDER_N - 1, Math.ceil(d.bestStage / 2)); d.ladder = LADDER_N; } // 前は10体だった
            return (this._d = d);
        },
        saveData() { try { localStorage.setItem(SAVE, JSON.stringify(this.data())); } catch (e) {} },
        unlocked(id) { return !!PASSIVES[id]; }, // 2026-12-05 ひらく を やめた: 力も 灯もりも はじめから 全部
        hasChar(id) { return !!CHARS[id]; },
        dif() { return DIFFS[this.g ? this.g.diff : this.data().diff] || DIFFS[1]; },
        hasSave() { return this.data().runs > 0; },
        homeRecords() {
            const d = this.data();
            return [['出発', `${d.runs}回`], ['最高到達', d.bestStage ? `⚔ ${d.bestStage} / ${LADDER_N}` : 'まだ'], ['夜明け', `${d.clears}回`], ['倒した敵', `${d.kills.toLocaleString()}匹`], ['難しさ', DIFFS[d.diff].name]].concat(d.bestDiff !== undefined ? [['夜明けの最短記録', DIFFS[d.bestDiff].name]] : []);
        },

        // ---------------- 画面 ----------------
        init() {
            const root = document.createElement('div');
            root.id = 'dp-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div id="dp-menu" class="bg-panel dp-panel"><!-- 2026-12-07 ほかの準備画面と同じ形: 左に選ぶ物・右に出発 -->
                    <div class="ws-head"><h2>🕯 灯の底</h2><button id="dp-close" class="bg-back">🏠 ホーム</button></div>
                    <div class="dp-side dp-side-top">
                        <canvas id="dp-hero" width="300" height="150"></canvas>
                        <div class="dp-rec" id="dp-rec"></div>
                    </div>
                    <div class="dp-mainpick">
                        <div class="dp-pickrow" id="dp-depths"></div>
                        <div class="dp-pickhead">👤 灯もり</div>
                        <div class="dp-pickrow dp-chars" id="dp-chars"></div>
                        <button id="dp-markb"></button>
                    </div>
                    <div class="dp-side dp-side-bot">
                        <div id="dp-team" class="dp-team" hidden></div>
                        <button id="dp-go" class="bg-big">▶ 出発する</button>
                        <div class="bg-choice"><button id="dp-tutgo">📘 チュートリアル</button><button id="dp-pracgo">🎯 練習場</button><button id="dp-howto">📖 戦い方</button><button id="dp-room">👥 みんなで</button><button id="dp-bookb">📜 灯の書</button></div>
                    </div>
                </div>
                <div id="dp-game" hidden>
                    <canvas id="dp-canvas"></canvas>
                    <div class="dp-top"><button id="dp-emo" title="エモート 1〜8">💬</button><button id="dp-pause" title="一時停止">⏸</button><div id="dp-emos" hidden>${EMOTES.map((e, i) => `<button data-i="${i}" title="${i + 1}">${e}</button>`).join('')}</div></div>
                    <div id="dp-tut" hidden><div class="dp-tut-step"></div><b class="dp-tut-title"></b><p class="dp-tut-text"></p><div class="dp-tut-btns"><button id="dp-tut-skip">⏭ 飛ばす</button><button id="dp-tut-quit">🚪 チュートリアルをやめる</button></div></div>
                    <div id="dp-pad">
                        <div class="dp-pad-l"><button data-k="left">◀</button><button data-k="down" class="dp-b-down">▼</button><button data-k="right">▶</button></div>
                        <div class="dp-pad-r"><button data-k="heal" class="dp-b-heal">🫙<small>いやす</small></button><button data-k="dodge" class="dp-b-dodge">💨<small>回避</small></button><button data-k="parry" class="dp-b-parry">🛡<small>パリィ</small></button><button data-k="attack" class="dp-b-atk">🗡<small>さす</small></button><button data-k="jump" class="dp-b-jump">⤒<small>とぶ</small></button></div>
                    </div>
                </div>
                <div id="dp-dialog" hidden><div class="bg-panel dp-panel" id="dp-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, menu: $('dp-menu'), game: $('dp-game'), canvas: $('dp-canvas'), dialog: $('dp-dialog'), body: $('dp-dialog-body'), rec: $('dp-rec'), pad: $('dp-pad'), chars: $('dp-chars'), depths: $('dp-depths'), hero: $('dp-hero'), tut: $('dp-tut'), tutgo: $('dp-tutgo'), pracgo: $('dp-pracgo'), markB: $('dp-markb'), team: $('dp-team'), go: $('dp-go'), room: $('dp-room'), closeB: $('dp-close') };
            this.ctx = this.el.canvas.getContext('2d');
            $('dp-go').onclick = () => { if (this.teamGo()) return; const d = this.data(); if (!d.tut && !d.runs) this.dialog('📘 初めてですか？', `<div class="dp-story">${LORE.story.map(q => `<p>${q}</p>`).join('')}</div>` + '<p>まずはチュートリアルがおすすめです。3分ほどで終わります。</p>', [['📘 チュートリアルを始める', () => this.startTutorial(), 'bg-big'], ['▶ そのまま出発', () => this.start()]]); else this.start(); };
            $('dp-tutgo').onclick = () => this.startTutorial();
            $('dp-pracgo').onclick = () => this.openPrac();
            $('dp-markb').onclick = () => this.openMarks();
            $('dp-tut-skip').onclick = () => { const g = this.g; if (g && g.tut && !g.over) { sfx('pickc', { gap: 0 }); this.tutNext(); } };
            $('dp-tut-quit').onclick = () => { if (this.g && this.g.tut) { this.g.over = true; this.toMenu(); } };
            $('dp-howto').onclick = () => this.openHowto(); $('dp-bookb').onclick = () => this.openBook();
            $('dp-room').onclick = () => { this.close(); if (window.RoomsUI) RoomsUI.openFor('deep'); };
            $('dp-close').onclick = () => { if (this.net && !this.g) { this.leaveNet(); this.toMenu(); return; } this.close(); };
            $('dp-pause').onclick = () => this.pause();
            $('dp-emo').onclick = () => { $('dp-emos').hidden = !$('dp-emos').hidden; };
            $('dp-emos').querySelectorAll('button').forEach(b => { b.onclick = () => { this.emote(+b.dataset.i); $('dp-emos').hidden = true; }; });
            // ⌨ キー
            const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'down', KeyS: 'down', KeyZ: 'attack', KeyJ: 'attack', KeyX: 'parry', KeyK: 'attack', KeyE: 'parry', KeyC: 'dodge', KeyL: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyV: 'heal', KeyQ: 'heal' };
            window.addEventListener('keydown', e => {
                if (!this.isOpen() || !this.g || this.g.over) return;
                if (e.code === 'Escape' || e.code === 'KeyP') { if (this.g.paused) this.resume(); else this.pause(); e.preventDefault(); return; }
                const en = /^(Digit|Numpad)([1-8])$/.exec(e.code); if (en) { e.preventDefault(); this.emote(+en[2] - 1); return; }
                const k = KEYMAP[e.code]; if (!k) return;
                e.preventDefault(); if (!this.keys[k]) this.press[k] = performance.now(); this.keys[k] = true;
            });
            window.addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) this.keys[k] = false; });
            window.addEventListener('blur', () => { this.keys = {}; });
            // 📱 画面のボタン（何本の指でも）
            this.el.pad.querySelectorAll('button').forEach(b => {
                const k = b.dataset.k;
                const on = e => { e.preventDefault(); if (!this.keys[k]) this.press[k] = performance.now(); this.keys[k] = true; b.classList.add('on'); };
                const off = e => { e.preventDefault(); this.keys[k] = false; b.classList.remove('on'); };
                b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
            });
            // 🖱 画面をクリック（タップ）= さす・右クリック = パリィ（2026-12-05）
            const cv = this.el.canvas, ptr = {};
            cv.addEventListener('pointerdown', e => { if (!this.g || this.g.over || this.g.paused || this.g.choose) return; e.preventDefault(); if (this.g.spec) { this._drag = { id: e.pointerId, x: e.clientX, d: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} return; } const k = e.button === 2 ? 'parry' : 'attack'; ptr[e.pointerId] = k; if (!this.keys[k]) this.press[k] = performance.now(); this.keys[k] = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
            cv.addEventListener('pointermove', e => { const D = this._drag, g = this.g; if (!D || D.id !== e.pointerId || !g || !g.spec) return; const dx = e.clientX - D.x; D.x = e.clientX; D.d += Math.abs(dx); if (D.d > 6) { g.spec.free = true; g.spec.x -= dx * (cv.width / Math.max(1, cv.clientWidth)) / this.view.s; } }); // 👁 なぞって 見る所を動かす
            const up = e => { const D = this._drag; if (D && D.id === e.pointerId) { this._drag = null; if (D.d <= 6) this.press.attack = performance.now(); } const k = ptr[e.pointerId]; if (k) { delete ptr[e.pointerId]; this.keys[k] = false; } };
            cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
            cv.addEventListener('contextmenu', e => e.preventDefault());
            window.addEventListener('resize', () => { if (this.isOpen()) this.layout(); });
            document.addEventListener('visibilitychange', () => { if (document.hidden && this.g && !this.g.over && !this.g.paused && !this.g.choose) this.pause(); });
            this.bgs = AREAS.map((A, i) => this.makeBg(i));
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.el.root.hidden = false;
            this.toMenu();
        },
        close() {
            if (this.g && !this.g.over) this.finish(false, true);
            if (this.net) this.leaveNet();
            this.stop(); this.g = null; cancelAnimationFrame(this.heroRaf); this.heroRaf = 0;
            if (this.el.root) this.el.root.hidden = true;
        },
        stop() { cancelAnimationFrame(this.raf); this.raf = 0; },
        toMenu() {
            if (this.net) this.leaveNet();
            this.stop(); this.g = null;
            this.el.game.hidden = true; this.el.dialog.hidden = true; this.el.menu.hidden = false; this.el.tut.hidden = true; this.el.pad.querySelectorAll('button').forEach(b => b.classList.remove('hint'));
            this.renderRec(); this.heroLoop();
        },
        renderRec() {
            const r = this.el.rec, d = this.data(); r.innerHTML = '';
            this.homeRecords().filter(x => x[0] !== '難しさ').forEach(([a, b]) => { const s = document.createElement('span'), v = document.createElement('b'); v.textContent = b; s.append(a + ' ', v); r.appendChild(s); });
            this.el.tutgo.classList.toggle('dp-new', !d.tut); this.el.tutgo.textContent = d.tut ? '📘 チュートリアル' : '📘 初めての人はチュートリアル';
            // 👤 灯もりを選ぶ
            const C = this.el.chars; C.innerHTML = '';
            for (const [id, CH] of Object.entries(CHARS)) {
                const have = this.hasChar(id), b = document.createElement('button');
                b.className = 'dp-pick' + (d.char === id ? ' on' : '') + (have ? '' : ' lock'); b.dataset.char = id;
                b.innerHTML = `<canvas width="160" height="96"></canvas><span></span><small></small>`; b.querySelector('span').textContent = `${CH.icon} ${CH.name}`; b.querySelector('small').textContent = CH.desc;
                this.drawCard(b.querySelector('canvas'), id); // 2026-12-06 えらぶ ふだにも 灯もりの すがた
                b.onclick = () => { d.char = id; this.saveData(); this.renderRec(); sfx('pickc', { gap: 0 }); };
                C.appendChild(b);
            }
            // ⚖ むずかしさ（はじめから 全部 選べる）
            const D = this.el.depths; D.innerHTML = ''; D.hidden = false;
            const lab = document.createElement('div'); lab.className = 'dp-pickhead'; lab.textContent = '⚖ 難しさ'; D.appendChild(lab);
            const N = this.net && !this.g ? this.net : null, dv = N ? N.diff : d.diff; // 👥 みんなでの じゅんび: むずかしさは 部屋で 決めたもの
            DIFFS.forEach((X, i) => { const b = document.createElement('button'); b.className = 'dp-depth' + (dv === i ? ' on' : ''); b.dataset.diff = i; b.textContent = X.name; { const s = document.createElement('small'); s.textContent = `🕯 ${X.life}`; b.appendChild(s); } b.disabled = !!N; b.onclick = () => { d.diff = i; this.saveData(); this.renderRec(); sfx('pickc', { gap: 0 }); }; D.appendChild(b); });
            this.renderMarkBtn();
            this.renderTeam(N);
        },
        // 👥 みんなでの じゅんび（2026-12-06「チームのところでも編成画面に一回飛ばせるように」）: 部屋が はじまると まず この画面。
        //   灯もりを 選んで「じゅんびOK」。部屋を作った人が「みんなで 出発」を おすと みんな 始まる（dp_ready / dp_go）
        renderTeam(N) {
            const E = this.el; E.menu.classList.toggle('dp-team-on', !!N); E.team.hidden = !N; E.tutgo.hidden = !!N; E.pracgo.hidden = !!N; E.room.hidden = !!N;
            E.closeB.textContent = N ? '🚪 抜ける' : '🏠 ホーム'; E.go.disabled = false;
            if (!N) { E.go.textContent = '▶ 出発する'; return; }
            E.team.innerHTML = ''; const h = document.createElement('b'); h.textContent = `👥 みんなで ${N.n}人・⚖ ${DIFFS[N.diff].name}`; E.team.appendChild(h);
            const row = document.createElement('div'); row.className = 'dp-team-row';
            for (let i = 0; i < N.n; i++) { const sp = document.createElement('span'); sp.dataset.seat = i; const bot = (N.bots || []).includes(i), st = N.left[i] ? '🚪' : bot ? '🤖' : i === 0 ? '👑' : N.ready[i] ? '✅' : '⌛'; sp.textContent = `${st} ${N.names[i] || ''}`; sp.className = N.ready[i] || i === 0 || N.left[i] ? 'ok' : ''; row.appendChild(sp); }
            E.team.appendChild(row);
            const wait = this.teamWait(); // 2026-12-06「全員が準備完了しないとはじめられない」
            if (N.host) { E.go.textContent = wait ? `⌛ 準備を待っています・あと${wait}人` : '▶ みんなで出発'; E.go.disabled = !!wait; }
            else if (N.ready[N.seat]) { E.go.textContent = '⌛ 出発を待っています'; E.go.disabled = true; }
            else E.go.textContent = '✅ 準備OK';
        },
        teamWait() { const N = this.net; if (!N) return 0; let w = 0; for (let i = 1; i < N.n; i++) if (!N.ready[i] && !N.left[i] && !(N.bots || []).includes(i)) w++; return w; },
        teamGo() {
            const N = this.net; if (!N || this.g) return false;
            if (N.host && this.teamWait()) return false;
            if (N.host) { this.netSend({ type: 'dp_go' }); this.start(N.diff); }
            else if (!N.ready[N.seat]) { N.ready[N.seat] = 1; this.netSend({ type: 'dp_ready' }); sfx('pickc', { gap: 0 }); this.renderRec(); }
            return true;
        },
        // 灯もり選びの ふだに、その灯もりを 1回だけ かく
        drawCard(cv, id) {
            try {
                const c = cv.getContext('2d'), CH = CHARS[id], p = this.newPlayer(id); p.x = 80; p.y = 86; p.face = 1; p.char = id;
                for (let i = 0; i < 30; i++) { p.anim = i / 60; this.stepCosmetic(p, 1 / 60, 0); }
                const gl = c.createRadialGradient(80, 60, 3, 80, 60, 70); gl.addColorStop(0, rgba(CH.lamp, 0.22)); gl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gl; c.fillRect(0, 0, 160, 96);
                c.strokeStyle = '#3d5478'; c.beginPath(); c.moveTo(10, 86.5); c.lineTo(150, 86.5); c.stroke();
                c.save(); c.translate(80, 86); c.scale(1.35, 1.35); c.translate(-80, -86); this.drawKnight(c, p, CH, 1); c.restore();
            } catch (e) {}
        },
        // メニューの上で、灯もりが立っている（動き）
        heroLoop() {
            cancelAnimationFrame(this.heroRaf);
            const cv = this.el.hero, c = cv.getContext('2d'), d = this.data();
            const p = this.newPlayer(this.data().char); p.x = 150; p.y = 128;
            const tick = now => {
                if (!this.isOpen() || this.el.menu.hidden) { this.heroRaf = 0; return; }
                this.heroRaf = requestAnimationFrame(tick);
                const t = now / 1000, CH = CHARS[d.char] || CHARS.akari;
                c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
                const gl = c.createRadialGradient(150, 95, 4, 150, 95, 120); gl.addColorStop(0, rgba(CH.lamp, 0.25)); gl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gl; c.fillRect(0, 0, 300, 150);
                c.fillStyle = '#0b1020'; c.fillRect(0, 128, 300, 22); c.strokeStyle = '#3d5478'; c.beginPath(); c.moveTo(0, 128.5); c.lineTo(300, 128.5); c.stroke();
                p.char = d.char; p.anim = t; p.face = 1; this.stepCosmetic(p, 1 / 60, 0);
                c.save(); c.translate(150, 128); c.scale(2.1, 2.1); c.translate(-150, -128); this.drawKnight(c, p, CH, 1); c.restore();
            };
            this.heroRaf = requestAnimationFrame(tick);
        },
        dialog(title, html, buttons) {
            const B = this.el.body; B.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title; B.appendChild(h);
            if (html) { const p = document.createElement('div'); p.className = 'dp-dtext'; if (typeof html === 'string') p.innerHTML = html; else p.appendChild(html); B.appendChild(p); }
            const row = document.createElement('div'); row.className = 'bg-choice dp-drow';
            (buttons || []).forEach(([t, fn, cls]) => { const b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.onclick = fn; row.appendChild(b); });
            B.appendChild(row);
            this.el.dialog.hidden = false;
        },
        openHowto() {
            const L = this.keyLabel(), row = (ic, name, key, note) => `<div class="dp-hrow"><b>${ic} ${name}</b><span class="dp-key">${key}</span><small>${note}</small></div>`;
            this.dialog('📖 戦い方', `
                <div class="dp-howto">
                ${row('💨', '回避', L.dodge, 'スタミナを使って攻撃をすり抜ける。当たる寸前によけると見切りになる')}
                ${row('⚔', '影返し', '見切り → ' + L.attack, '敵の背後に回って強力な一撃。遠くからでも届く')}
                ${row('🏃', '動く', L.move, '')}
                ${row('⤒', 'ジャンプ', L.jump, '空中でもう1回押すと二段ジャンプ。' + L.down + ' で足場から下りる')}
                ${row('🗡', '攻撃', L.attack, '長押しして離すと溜め突き ×2.5')}
                ${row('🛡', 'パリィ', L.parry, '当たる瞬間に押す。ぴったりなほど敵が長くひるむ')}
                ${row('🫙', '回復', L.heal + ' 長押し', `敵が落とす灯の欠片を${HEAL_COST}つ使って灯 +1`)}
                ${row('👥', '起こす', L.heal + ' 長押し', '倒れた仲間のそばで2秒')}
                </div>
                <div class="dp-howto">
                ${row('🟥', '赤い範囲', '攻撃が当たる範囲', '赤が濃いほど、もうすぐ来る')}
                ${row('🟪', '紫の範囲', 'パリィできない', 'ジャンプ・すき間への移動・回避でかわす')}
                ${row('🌋', '地形変化', '溶岩や奈落は灯 −1', '足場か、安全な床へ逃げる。大きな壁が立つと戦う場所が狭くなる')}
                ${row('🛡', '光る殻', '剣が効かない', 'パリィ・はね返した弾・影返しで割れる')}
                ${row('🔖', 'しるし', '強敵とぬしを倒すと、ときどき手に入る', MARK_N + 'つまで付けられる')}
                ${row('🏮', '受けの構え', '正面から斬ると斬り返される', '溜め突き・影返し・後ろからの攻撃なら通る')}
                ${row('🪲', '強敵', '1体ずつ順番に現れる', '途中でざこも時々現れる')}
                ${row('🌑', '不意打ち', '後ろから攻撃', 'ダメージ ×3。甲羅のある敵は前からだとほぼ効かない')}
                </div>
                <p>強敵とぬしが順番に${LADDER_N}体現れる。強敵の顔ぶれは毎回変わる。最後の底の主を倒すと夜明け。</p>`, [['閉じる', () => { this.el.dialog.hidden = true; }]]);
        },
        layout() {
            const c = this.el.canvas, w = window.innerWidth, h = window.innerHeight, dpr = this.dpr = window.Gfx ? Gfx.dpr(1.5) : Math.min(1.5, window.devicePixelRatio || 1); // ⚡ 2026-12-06 軽く（2 → 1.5）・画質で へる
            c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
            this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
            this.el.pad.hidden = !this.touch;
            // 見える広さ（世界の単位）: 横 1150 くらい（2026-12-05 遠目に）。たて長の画面でも横 760 はかならず見える
            const s = Math.min(w / 760, Math.max(w / 1150, h / 640)) * dpr;
            this.view = { s, w: c.width / s, h: c.height / s, pad: (this.touch ? 165 : 40) * dpr / s };
        },

        // ---------------- 1回の出発 ----------------
        newPlayer(char) {
            const CH = CHARS[char] || CHARS.akari;
            return { x: 300, y: GROUND, vx: 0, vy: 0, face: 1, onGround: true, hp: 0, maxHp: 0, inv: 0, atkT: 0, atkCD: 0, atkHit: new Set(), parryT: 0, parryCD: 0, parryOK: false, parryFx: 0, dodgeT: 0, dodgeCD: 0, dodgeDir: 1, mikiri: 0, mikiriShown: false, jumpBuf: 0, coyote: 0, walk: 0,
                oil: 0, healT: 0, charge: 0, hold: false, atkBuf: 0, airJ: 1, flipT: 0, skidT: 0, ctrT: 0, landT: 0, atkVar: 0, mikiriSrc: null, sta: STA_MAX, staWait: 0, staFlash: 0, dx0: null, dy0: null, nPar: 0, nMik: 0, nHurt: 0, nCtr: 0, nHeal: 0, nAtk: 0, nRaise: 0, raiseTo: -1, lungeT: 0, lungeHit: new Set(), hurtT: 0, sq: 0, sqV: 0, lampA: 0, lampV: 0, cape: null, blinkT: 2, anim: 0, char, ch: CH, wasGround: true };
        },
        start(netDiff) {
            const d = this.data(), CH = CHARS[d.char] || CHARS.akari, dfi = this.net && DIFFS[netDiff] ? netDiff : d.diff, DF = DIFFS[dfi] || DIFFS[1];
            const p = this.newPlayer(d.char), maxHp = DF.life + CH.hp + this.markHp(this.myMarks().eqM); p.hp = p.maxHp = maxHp;
            this.g = {
                t: 0, over: false, paused: false, choose: null, stop: 0, shake: 0, flash: 0, char: d.char in CHARS ? d.char : 'akari', diff: DIFFS[dfi] ? dfi : 1,
                p, foes: [], orbs: [], gems: [], fx: [], texts: [], waves: [], dead: [],
                kills: 0, parries: 0, backs: 0, mikiris: 0, dodges: 0, eliteKills: 0, eliteAt: 60,
                passives: {}, spawnT: 1, boss1: false, boss2: false, boss3: false, bossKills: 0, clear: false, swarm: {}, areaI: 0, stage: 0, stageArea: 0, ladder: null, areaStart: 0, duelRest: 2, mobT: 14, cam: null, zoom: 0, slowT: 0, slowK: 1, tint: 0, counters: 0, marks: this.myMarks().eqM.slice(), areaT: 4, areaText: AREAS[0].name
            };
            this.bounds(); this.keys = {}; this.press = {};
            if (this.net) { const N = this.net; Object.assign(this.g, { mates: {}, fid: 0, oid: 0, rev: 0, online: N.n || 2 }); p.seat = N.seat; p.name = N.names[N.seat]; this._snapT = 0; this._meT = 0; this._last = new WeakMap();
                if (N.host) for (let i = 1; i < N.n; i++) if ((N.bots || []).includes(i) || N.left[i]) this.makeBot(i); } // 🤖 空いた席・ぬけた人は CPU
            cancelAnimationFrame(this.heroRaf); this.heroRaf = 0;
            this.el.menu.hidden = true; this.el.dialog.hidden = true; this.el.game.hidden = false;
            this.layout(); this.motes = null; this.el.tut.hidden = true; this.el.pad.querySelectorAll('button').forEach(b => b.classList.remove('hint'));
            sfx('start', { gap: 0 });
            this.last = performance.now(); this.stop(); this.raf = requestAnimationFrame(t => this.frame(t));
        },
        pl(id) { return (this.g && this.g.passives[id]) || 0; },
        // 🔖 しるし: つけているか（自分の 灯もりだけ・CPU には きかない）
        markHp(L) { return L.reduce((a, t) => a + ((MARKS[t] && MARKS[t].st && MARKS[t].st.maxHp) || 0), 0); },
        mk(id) { const g = this.g; return !!(g && g.marks && !g.p.bot && g.marks.includes(id)); },
        myMarks() { const d = this.data(); d.marks = (Array.isArray(d.marks) ? d.marks : []).filter(t => MARKS[t]); d.eqM = (Array.isArray(d.eqM) ? d.eqM : []).filter(t => d.marks.includes(t)).slice(0, MARK_N); return d; },
        gainMark(t) {
            const g = this.g; if (!g || g.tut || g.prac || !MARKS[t]) return false;
            const d = this.myMarks(); if (d.marks.includes(t)) return false;
            d.marks.push(t); if (d.eqM.length < MARK_N) { d.eqM.push(t); if (g.marks && g.marks.length < MARK_N) g.marks.push(t); } // あいていれば すぐ つける
            this.saveData(); return true;
        },
        // 🔖 しるしの仕組み（2026-12-11）: 自分の灯もりだけ（CPU・ほかの人には きかない）
        mme() { const g = this.g; return !!(g && g.marks && g.marks.length && !g.p.bot && !g.p.mate); },
        mif(k, e, c) {
            const g = this.g, p = g.p, F = e && FOES[e.t];
            switch (k) {
                case 'air': return !p.onGround; case 'full': return p.hp >= p.maxHp; case 'low': return p.hp <= 2 && p.hp > 0;
                case 'slow': return !!e && e.slowT > 0; case 'brk': return !!e && e.brk > 0; case 'burn': return !!e && this.burning(e); case 'stun': return !!e && e.stun > 0;
                case 'haste': return p.hasteT > 0; case 'ward': return !!p.ward; case 'boss': return !!F && !!(F.duel || F.boss); case 'mob': return !!F && !F.duel && !F.boss;
            }
            return false;
        },
        // いつもの力: 足す（atk par back lunge ctr refl mikW parW iframe maxHp shardN healCost）・かける（dodgeCD chg staCost healSec slowK reach spd staReg burnK）
        msum(k, e) { if (!this.mme()) return 0; let v = 0; for (const id of this.g.marks) { const K = MARKS[id], S = K && K.st; if (S && S[k] != null && (!K.when || this.mif(K.when, e))) v += S[k]; } return v; },
        mmul(k, e) { if (!this.mme()) return 1; let v = 1; for (const id of this.g.marks) { const K = MARKS[id], S = K && K.st; if (S && S[k] != null && (!K.when || this.mif(K.when, e))) v *= S[k]; } return v; },
        mhas(ev) { return this.mme() && this.g.marks.some(id => MARKS[id] && MARKS[id].on === ev); },
        mev(ev, c) {
            if (!this.mme()) return; const g = this.g, p = g.p; c = c || {}; const s = p.mks || (p.mks = {});
            for (const id of g.marks) {
                const K = MARKS[id]; if (!K || K.on !== ev || !K.fx) continue;
                if (K.if && !this.mif(K.if, c.e, c)) continue;
                if (K.n && (s[id] = (s[id] || 0) + 1) % K.n) continue;
                if (K.cd) { if (g.t < (s['cd' + id] || 0)) continue; s['cd' + id] = g.t + K.cd; }
                for (const f of K.fx) this.mfx(f, c);
                g.texts.push({ x: p.x + rnd(-18, 18), y: p.y - 84, text: K.icon, col: '#ffe9a8', life: 0.7, size: 18 });
            }
        },
        mfx([k, a, b, s2], c) {
            const g = this.g, p = g.p, e = c.e && !c.e.dead && g.foes.includes(c.e) ? c.e : null, near = R => g.foes.filter(q => !q.dead && !q.hide && Math.abs(q.x - p.x) < R + q.r && Math.abs(q.y - p.y) < R + 40);
            switch (k) {
                case 'heal': if (p.hp > 0 && p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + a); sfx('heal', { gap: 0 }); g.texts.push({ x: p.x, y: p.y - 64, text: '🕯 +' + a, col: '#ffcf6b', life: 0.9, size: 17 }); } break;
                case 'shard': this.gainShard(p, a); break;
                case 'sta': p.sta = Math.min(STA_MAX, (p.sta || 0) + a); break;
                case 'haste': p.hasteT = Math.max(p.hasteT || 0, a); break;
                case 'pow': p.powK = p.powT > 0 ? Math.max(p.powK || 0, b) : b; p.powT = Math.max(p.powT || 0, a); break;
                case 'fury': p.fury = Math.max(p.fury || 0, a); g.flash = Math.max(g.flash, 0.3); break;
                case 'ward': p.ward = true; break;
                case 'shade': p.shade = Math.max(p.shade || 0, a); break;
                case 'inv': p.inv = Math.max(p.inv, a); break;
                case 'cdr': p.dodgeCD = 0; p.parryCD = 0; break;
                case 'slow': if (e) this.slowFoe(e, a); break;
                case 'brk': if (e) { e.brk = Math.max(e.brk || 0, a); this.netEv({ k: 'brk', id: e.id, t: a }); } break;
                case 'burn': if (e) this.burnFoe(e, a); break;
                case 'stun': if (e) this.stunFoe(e, a); break;
                case 'smite': if (e) { this.hurtFoe(e, ATK * a * this.might(), SUP, '#ffe27f'); g.fx.push({ k: 'sw', x: e.x, y: midY(e), r: e.r + 40, hi: '#fff6c8', lo: '#a08030', sh: 'c', sd: 3, life: 0.35, max: 0.35 }); sfx('thud', { gap: 40 }); } break;
                case 'echo': if (e && c.m) this.addMine({ k: 'echo', e, dmg: c.m * a, life: 0.2 }); break;
                case 'bugs': for (let i = 0; i < a; i++) this.addMine({ k: 'bug', x: p.x, y: p.y - 34, a: -Math.PI / 2 + (i - (a - 1) / 2) * 0.9, vx: 0, vy: 0, dmg: ATK * 0.8 * this.might(), life: 2.6 }); break;
                case 'nova': this.aroundHit(a, b ? ATK * b * this.might() : 0, s2 || 0, '#ffe9a8'); g.fx.push({ k: 'sw', x: p.x, y: p.y - 22, r: a, hi: '#fff0c8', lo: '#8a6a3a', sh: 'r', sd: 5, life: 0.4, max: 0.4 }); sfx('thud', { gap: 60 }); break;
                case 'slowall': near(a).forEach(q => this.slowFoe(q, b)); g.fx.push({ k: 'ring', x: p.x, y: p.y - 20, life: 0.35, max: 0.35, col: '#9fdcff' }); break;
                case 'burnall': near(a).forEach(q => this.burnFoe(q, b)); g.fx.push({ k: 'ring', x: p.x, y: p.y - 20, life: 0.35, max: 0.35, col: '#ffb070' }); break;
                case 'clear': { let n = 0; for (const o of g.orbs) if (o.foe && !o.dead && n < 30 && Math.hypot(o.x - p.x, o.y - p.y) < a) { o.dead = true; n++; this.puff(o.x, o.y, 2, '#e8e0c8'); this.netCut(o); } break; }
            }
        },
        slowFoe(e, t) { const F = FOES[e.t]; t *= this.mmul('slowK') * (F.boss ? 0.5 : 1); e.slowT = Math.max(e.slowT || 0, t); this.netEv({ k: 'slow', id: e.id, t }); },
        stunFoe(e, t) { const F = FOES[e.t]; if (e.dead) return; t *= F.boss || F.duel ? 0.4 : 1; e.stun = Math.max(e.stun || 0, t); e.st = 'stun'; e.mv = null; this.netStun(e); },
        // 🔥 燃える: 4秒・0.5秒ごとに少しずつ（g.mine の burn）
        burnFoe(e, k) {
            const g = this.g, dps = ATK * k * this.might() * this.mmul('burnK'), o = (g.mine || []).find(m => m.k === 'burn' && m.e === e);
            if (o) { o.life = 4; o.dps = Math.max(o.dps, dps); } else this.addMine({ k: 'burn', e, dps, life: 4, tk: 0.5 });
        },
        burning(e) { return (this.g.mine || []).some(o => o.k === 'burn' && o.e === e && o.life > 0); },
        // 毎コマ: 強敵とぬしが現れた・時間ごと・攻撃力の上がる時間
        updateMarks(dt) {
            const g = this.g, p = g.p; if (p.powT > 0) p.powT -= dt;
            if (!this.mme() || p.hp <= 0) return;
            const seen = g.bigSeen || (g.bigSeen = {});
            for (const e of g.foes) if (!e.dead && !seen[e.id] && (FOES[e.t].duel || FOES[e.t].boss)) { seen[e.id] = 1; if (g.t >= (g.startAt || 0)) { g.startAt = g.t + 3; this.mev('start', { e }); } }
            const s = p.mks || (p.mks = {});
            for (const id of g.marks) { const K = MARKS[id]; if (!K || K.on !== 'tick') continue; if ((s['t' + id] = (s['t' + id] || 0) + dt) >= K.every) { s['t' + id] = 0; for (const f of K.fx) this.mfx(f, {}); g.texts.push({ x: p.x, y: p.y - 84, text: K.icon, col: '#ffe9a8', life: 0.7, size: 18 }); } }
        },
        // 🎲 落とす しるし（75% / 22% / 3%）。出来事は 難しさで まれな方が出やすい
        rollDrop(t, r) { const L = DROPS[t]; if (!L) return null; r = r == null ? Math.random() * 100 : r; return r < DROP_P[0] ? L[0] : r < DROP_P[0] + DROP_P[1] ? L[1] : L[2]; },
        rollEv(id, r) { const L = EV_DROPS[id]; if (!L) return null; const O = EV_ODDS[this.g ? this.g.diff : 1] || EV_ODDS[1]; r = r == null ? Math.random() * 100 : r; return r < O[0] ? L[0] : r < O[0] + O[1] ? L[1] : L[2]; },
        roster() { return ROSTER[this.g ? this.g.diff : this.data().diff] || ROSTER[1]; },
        bk(e) { const F = e && FOES[e.t]; return F && F.lv != null ? LV[F.lv] : this.dif(); }, // 強敵・ぬしは そのボスの強さ。ざこは 難しさ
        // 🔖 えらぶ ふだ: own = 持っている もの・eq = つけている もの（中身を かえて cb）
        markCards(own, eq, cb) {
            const box = document.createElement('div'); box.className = 'dp-marks';
            const draw = () => { box.innerHTML = ''; for (const [id, K] of Object.entries(MARKS)) { if (!own.includes(id)) continue; const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('small'); b.className = 'dp-mark' + (eq.includes(id) ? ' on' : '') + (K.rare ? ' rare' : ''); b.dataset.mark = id; n.textContent = `${K.icon} ${K.name}`; t.textContent = K.desc; b.append(n, t);
                b.onclick = () => { const i = eq.indexOf(id); if (i >= 0) eq.splice(i, 1); else { if (eq.length >= MARK_N) { sfx('clank'); return; } eq.push(id); } sfx('pickc', { gap: 0 }); cb(); draw(); }; box.appendChild(b); } };
            draw(); return box;
        },
        openMarks() {
            const d = this.myMarks(), box = document.createElement('div'), p = document.createElement('p'); p.textContent = `強敵とぬしを倒すと、ときどき手に入る。${MARK_N}つまで付けられる。集めた数 ${d.marks.length} / ${Object.keys(MARKS).length}`;
            const eq = d.eqM.slice();
            box.append(p, this.markCards(d.marks, eq, () => { d.eqM = eq.slice(); this.saveData(); this.renderMarkBtn(); }));
            this.dialog('🔖 しるし', box, [['閉じる', () => { this.el.dialog.hidden = true; }, 'bg-big']]);
        },
        // ---------------- 📜 灯の書（2026-12-07）: 世界・場所・敵・灯もり。敵は 1回倒すと読める ----------------
        noteFoe(t) { const g = this.g; if (!g || g.tut || g.prac || !FOES[t]) return; const d = this.data(); (d.slain || (d.slain = {}))[t] = (d.slain[t] || 0) + 1; },
        // 敵の絵を1まい（まだ倒していない敵は 影だけ）
        portrait(cv, t, known) {
            try {
                const c = cv.getContext('2d'), F = FOES[t], bd = BODY(t), w = cv.width, h = cv.height, tall = { mantis: 3.7, hollow: 3.8, boss2: 4.9, boss3: 3.7, boss1: 2.9, scorpion: 3.6, moth: 3.9, spider: 2.6, hornet: 3.1, centi: 2.3, rhino: 2.7 }[bd] || 2.8, wide = { centi: 10.5, scorpion: 4.4, boss1: 4.8, boss3: 4.2, moth: 4.2, mantis: 4, hollow: 4.4, boss2: 4.2, spider: 4.4, lance: 5 }[bd] || 4, s = Math.min((h - 22) / (F.r * tall), (w - 10) / (F.r * wide)), up = bd === 'boss2' ? F.r * 1.7 : F.fly ? F.r * 0.35 : 0;
                const e = { t, x: 500, y: GROUND - up, r: F.r, face: 1, anim: 1.2, wp: 0.8, st: 'walk', hp: 1, max: 1, flash: 0, stun: 0, sq: 0, cd: 1, ya: 0, pa: DPOSE[bd] ? Object.assign({}, DPOSE[bd].walk) : null };
                if (e.pa && e.pa.fold != null) { e.pa.b = e.pa.a; e.pa.fb = e.pa.fold; }
                c.clearRect(0, 0, w, h); c.save(); c.translate(w / 2 + (bd === 'centi' ? F.r * 4 * s : 0) + ({ scorpion: -6, boss1: -14, lance: -10 }[bd] || 0), h - 10); c.scale(s, s); c.translate(0, e.y - GROUND); DeepArt.draw(c, bd, e, e.pa, false, false); c.restore();
                if (!known) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#202a3e'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; }
            } catch (e) { cv.dataset.err = String(e); }
        },
        openBook(tab) {
            const d = this.data(), sl = d.slain || {}, box = document.createElement('div'); box.className = 'dp-book';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
            const big = Object.keys(FOES).filter(t => FOES[t].duel || FOES[t].boss), order = ROSTER.flatMap(R => R.tiers.flat().concat(R.mid, R.last)).filter((t, i, a) => big.includes(t) && a.indexOf(t) === i), own = this.myMarks().marks, small = Object.keys(FOES).filter(t => !big.includes(t)), got = L => L.filter(t => sl[t]).length;
            const tabs = [['world', '世界'], ['area', '場所'], ['big', `強敵とぬし ${got(order)} / ${order.length}`], ['small', `小さなむし ${got(small)} / ${small.length}`], ['char', '灯もり']], bar = mk('div', 'dp-btabs'), list = mk('div', 'dp-blist'); box.append(bar, list);
            const row = (name, sub, text, cv, cls) => { const r = mk('div', 'dp-brow' + (cv ? '' : ' plain') + (cls || '')), q = mk('div', 'dp-btext'); if (cv) r.appendChild(cv); q.appendChild(mk('b', '', name)); if (sub) q.appendChild(mk('small', '', sub)); q.appendChild(mk('p', '', text)); r.appendChild(q); list.appendChild(r); return r; };
            const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
            const foe = t => { const n = sl[t] || 0, L = lore(t), cv = canvas(240, 180); this.portrait(cv, t, n > 0); const r = row(n ? FOES[t].name : '？？？', n ? `${L.ep}・倒した数 ${n.toLocaleString()}${DROPS[t] ? `・しるし ${DROPS[t].filter(m => own.includes(m)).length} / 3` : ''}` : (FOES[t].lv != null ? DIFFS[FOES[t].lv].name + 'に出る' : ''), n ? L.text : '倒すと読めるようになる', cv, n ? '' : ' lock'); r.dataset.foe = t; };
            const show = k => {
                list.innerHTML = ''; list.scrollTop = 0; bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === k));
                if (k === 'world') LORE.world.forEach(([n, t]) => row(n, '', t));
                else if (k === 'area') AREAS.forEach((A, i) => {
                    const L = LORE.areas[i] || {}, cv = canvas(240, 180), c = cv.getContext('2d'), q = c.createLinearGradient(0, 0, 0, 180); q.addColorStop(0, A.sky[0]); q.addColorStop(0.7, A.sky[1]); q.addColorStop(1, A.sky[2]); c.fillStyle = q; c.fillRect(0, 0, 240, 180);
                    c.save(); c.scale(0.5, 0.5); [[80, 0.6, 1], [270, 0.8, 0], [430, 0.4, 3]].forEach(M => DeepArt.land(c, A, M, 1, 310, M[0])); DeepArt.soil(c, A, 0, 480, 310, 60); c.strokeStyle = A.edge; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 310); c.lineTo(480, 310); c.stroke(); c.restore(); row(A.name, L.sub, L.text || '', cv);
                });
                else if (k === 'char') Object.entries(CHARS).forEach(([id, C]) => { const cv = canvas(160, 96); this.drawCard(cv, id); row(`${C.icon} ${C.name}`, C.desc, LORE.chars[id] || '', cv); });
                else (k === 'big' ? order : small).forEach(foe);
            };
            tabs.forEach(([k, n]) => { const b = mk('button', '', n); b.dataset.tab = k; b.onclick = () => { sfx('pickc', { gap: 0 }); show(k); }; bar.appendChild(b); }); show(tab || 'world');
            this.dialog('📜 灯の書', box, [['閉じる', () => { this.el.dialog.hidden = true; }, 'bg-big']]);
        },
        renderMarkBtn() { const d = this.myMarks(), b = this.el.markB; if (b) b.textContent = `🔖 しるし ${d.eqM.map(t => MARKS[t].icon).join('') || '―'}　${d.eqM.length} / ${MARK_N}`; },
        slowmo(S) { const g = this.g; g.slowT = S.t * (this.net ? 0.55 : 1); g.slowK = S.k; g.slowSh = false; }, // 🐢 みんなで のときは短く（ほかの人の時間は止まらないため）
        might() { return (1 + 0.15 * this.pl('might')) * (this.ch().atk || 1) * (this.g && this.mk('hollow') ? 1 + 0.06 * Math.max(0, this.g.p.maxHp - this.g.p.hp) : 1) * (this.g && this.g.p.powT > 0 ? 1 + (this.g.p.powK || 0) : 1) * (this.g && this.g.p.fury > 0 ? 2 : 1); }, // 🏮 しるし
        healCost() { return Math.max(1, (this.ch().cost || HEAL_COST) - this.msum('healCost')); },
        gainShard(p, n) { p.oil = Math.min(SHARD_MAX, (p.oil || 0) + n); },
        // 🕯 倒した敵が 灯の欠片を落とす（みんなで のときは それぞれの画面に それぞれの分）
        dropShards(t, x, y) {
            const g = this.g, F = FOES[t], n = (F.boss ? 5 + this.msum('shardN') : F.duel ? 3 + this.pl('oilup') + this.msum('shardN') : 1) * (this.mk('x_gold') ? 2 : 1);
            for (let i = 0; i < n; i++) g.gems.push({ x: clamp(x + (n > 1 ? (i - (n - 1) / 2) * 26 : 0), 16, WORLD_W - 16), y: Math.min(GROUND - 10, y - 14), vy: -rnd(220, 340), vx: n > 1 ? rnd(-60, 60) : 0, shard: true });
        },
        setParryCD(t) { const p = this.g.p; p.parryCD = p.parryCDMax = t * Math.pow(0.85, this.pl('guard')); },
        // パリィで ひるむ時間: 強いむしほど みじかい（2026-12-05）。ざこ 1.4 → 強いむし 1.0 から じゅんばんで へる → 番人 0.7 → 底の主 0.55
        parryStun(e) {
            const F = FOES[e.t], k = F.boss === 2 ? 0.55 : F.boss ? 0.7 : F.duel ? Math.max(0.45, 1 / (1 + 0.12 * ((e.tier || 1) - 1))) : e.elite ? 1.0 : 1.4;
            return k * (1 + 0.2 * this.pl('parry'));
        },
        ch() { return CHARS[(this.g && this.g.char) || 'akari'] || CHARS.akari; },
        dodgeCost() { return Math.round(DODGE_STA * (this.ch().sta || 1) * this.mmul('staCost')); },
        raiseSec() { return RAISE_SEC * (this.ch().raise || 1); },
        pause() {
            const g = this.g; if (!g || g.over || g.choose) return;
            if (this.net) { this.keys = {}; this.dialog('👥 みんなで冒険中', '<p>みんなで冒険している間は、一時停止できません。</p>', [['▶ 続ける', () => { this.el.dialog.hidden = true; }, 'bg-big'], ['🚪 抜ける', () => { this.el.dialog.hidden = true; this.finish(false, true); }]]); return; }
            g.paused = true; this.keys = {};
            if (g.prac) { this.dialog('⏸ 一時停止', '', [['▶ 続ける', () => this.resume(), 'bg-big'], ['🎯 敵を選び直す', () => { g.over = true; this.openPrac(); }], ['🚪 やめる', () => { g.over = true; this.toMenu(); }]]); return; }
            this.dialog('⏸ 一時停止', g.tut ? '' : this.buildList(), [['▶ 続ける', () => this.resume(), 'bg-big'], g.tut ? ['🚪 チュートリアルをやめる', () => { g.over = true; this.toMenu(); }] : ['🚪 やめて帰る', () => { this.el.dialog.hidden = true; this.finish(false, true); }]]);
        },
        resume() { const g = this.g; if (!g) return; g.paused = false; this.el.dialog.hidden = true; this.last = performance.now(); },
        // 今持っている力
        buildList() {
            const g = this.g, box = document.createElement('div'); box.className = 'dp-have';
            const add = (icon, name, lv) => { const s = document.createElement('span'); s.textContent = `${icon} ${name} ${lv}`; box.appendChild(s); };
            Object.entries(g.passives).forEach(([id, lv]) => add(PASSIVES[id].icon, PASSIVES[id].name, 'Lv' + lv));
            if (!box.children.length) box.textContent = 'まだ細い剣だけ';
            return box;
        },
        frame(now) {
            this.raf = requestAnimationFrame(t => this.frame(t));
            const g = this.g; if (!g) return;
            let dt = clamp((now - this.last) / 1000, 0, 0.05); this.last = now;
            if (this.net && !g.over && !g.tut) this.netTick(dt); // 👥 送る・なかまを 動かすのは 本当の時間で（ゆっくり・止まる間も）
            if (!g.paused && !g.choose && !g.over) {
                if (g.slowT > 0) { g.slowT -= dt; dt *= g.slowK || 0.3; } // 🐢 見切り・とどめで ゆっくり
                if (g.stop > 0) { g.stop -= dt; dt = 0; }
                const n = dt > 1 / 50 ? 2 : 1;
                for (let i = 0; i < n; i++) this.update(dt / n);
            }
            if (!window.Gfx || Gfx.drawNow(this)) this.draw(); // ⚡ 画質 低は 1秒に 30回
        },
        // ---------------- うごき ----------------
        update(dt) {
            const g = this.g, p = g.p;
            if (!dt) return;
            g.t += dt;
            const ai = g.stageArea || 0; if (ai !== g.areaI) { g.areaI = ai; g.areaStart = g.t; g.areaT = 4; g.areaFrom = ai - 1; g.areaText = AREAS[ai].name; sfx('alarm', { gap: 0 }); }
            if (g.areaT > 0) g.areaT -= dt;
            if (!(this.net && p.hp <= 0)) this.updatePlayer(dt); // 👥 たおれた人は 見ているだけ
            else this.dropBody(p, dt); // 🕯 空中・足場で たおれたら 地面へ おちる（2026-12-06）
            this.foePull(dt);
            if (this.isHost()) this.updateBots(dt);
            if (g.tut) this.tutUpdate(dt); if (g.prac) this.pracUpdate(dt); if (g.over) return;
            let wd = dt; // ほかの人の画面: 敵・弾・地形が 進んだ時間（host の時間）
            if (this.isGuest()) { wd = this.playSnaps(g.slowSh && g.slowT > 0 ? dt / (g.slowK || 1) : dt); this.guestFoes(wd, dt); } // とどめの ゆっくりは host でも かかっているので、再生には重ねない
            else { this.spawn(dt); this.updateFoes(dt); this.updatePlats(dt); }
            this.updateTer(wd); this.updateWall(wd);
            this.updateCam(dt);
            this.updateOrbs(wd); this.updateMine(dt);
            this.updateGems(dt); this.updateMarks(dt);
            const FXK = window.Gfx ? Gfx.fx() : 1; // 🖥 画質: 中・低は 小さな粒を へらす
            for (const f of g.fx) { if (FXK < 1 && !f.seen) { f.seen = 1; if (SMALL_FX.has(f.k) && Math.random() > FXK) f.life = 0; } f.life -= dt; }
            g.fx = g.fx.filter(f => f.life > 0); const FXM = Math.round(220 * FXK); if (g.fx.length > FXM) g.fx.splice(0, g.fx.length - FXM); // ⚡ 多すぎたら 古いものから けす
            for (const t of g.texts) { t.life -= dt; t.y -= 30 * dt; }
            g.texts = g.texts.filter(t => t.life > 0);
            for (const e of g.dead) { e.life -= dt; e.vy += GRAV * 0.5 * dt; e.y = Math.min(GROUND, e.y + e.vy * dt); e.x += e.vx * dt; e.rot += e.spin * dt; }
            g.dead = g.dead.filter(e => e.life > 0);
            g.shake = Math.max(0, g.shake - dt * 30); g.flash = Math.max(0, g.flash - dt * 3);
            if (p.hp <= 0) { if (this.net) this.netDown(); else this.finish(false); }
        },
        dropBody(p, dt) { for (const k of ['dodgeT', 'lungeT', 'atkT', 'atkBuf', 'parryT', 'parryFx', 'ctrT', 'healT', 'charge', 'flipT', 'hurtT', 'mikiri', 'raiseT', 'echoT']) p[k] = 0; p.hold = false; p.vx = 0; this.inWall(p, 16, dt); if (p.y < GROUND) { p.vy = Math.max(0, p.vy || 0) + GRAV * dt; p.y = Math.min(GROUND, p.y + p.vy * dt); p.onGround = p.y >= GROUND; } else { p.y = GROUND; p.vy = 0; p.onGround = true; } this.stepCosmetic(p, dt, 0); }, // マントなどは 動かしつづける（止めると 体だけ落ちて 長くのびた・2026-12-07）
        pressed(k, win) { const t = this.press[k]; if (t && performance.now() - t <= (win || 130)) { this.press[k] = 0; return true; } return false; },
        updatePlayer(dt) {
            const g = this.g, p = g.p, K = this.keys, CH = this.ch();
            const spd = 300 * (1 + 0.08 * this.pl('swift')) * CH.spd * (p.webT > 0 ? 0.6 : 1) * this.mmul('spd'); // 2026-12-05 速く（前は 250）
            if (p.staWait > 0) p.staWait -= dt; else p.sta = Math.min(STA_MAX, (p.sta == null ? STA_MAX : p.sta) + STA_REGEN * dt * this.mmul('staReg')); p.staFlash = Math.max(0, (p.staFlash || 0) - dt);
            p.inv = Math.max(0, p.inv - dt); p.atkCD = Math.max(0, p.atkCD - dt); p.parryCD = Math.max(0, p.parryCD - dt); p.dodgeCD = Math.max(0, p.dodgeCD - dt); p.mikiri = Math.max(0, p.mikiri - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.parryFx = Math.max(0, p.parryFx - dt);
            if (p.parryT > 0) { p.parryT -= dt; if (p.parryT <= 0 && !p.parryOK) this.setParryCD(0.35); }
            if (p.atkT > 0) p.atkT -= dt;
            if (p.fury > 0) p.fury -= dt; if (p.shade > 0) p.shade -= dt;
            if (p.hasteT > 0) p.hasteT -= dt; if (p.rallyT > 0) p.rallyT -= dt;
            if (p.echoT > 0 && (p.echoT -= dt) <= 0) { const q = p.echoE; p.echoE = null; if (q && !q.dead && !q.hide && g.foes.includes(q)) { this.hurtFoe(q, p.echoD, '', '#b5ffcf'); g.fx.push({ k: 'slash', x: q.x, y: q.y - q.r, face: -p.face, life: 0.16, max: 0.16, col: '#b5ffcf', big: true }); } }
            const vx0 = p.vx;
            // 💨 回避
            //   2026-12-05: 「どの操作も、ほかの操作をしたら とりけして 次を出す」→ cancelActs。同じ操作は とりけさない
            if (p.dodgeCD <= 0 && p.dodgeT <= 0 && this.pressed('dodge', BUF)) if (p.sta < this.dodgeCost()) { p.staFlash = 0.5; sfx('clank', { gap: 200 }); } else { // 🟢 スタミナが たりないと 回避できない
                const ch0 = p.hold && this.mk('steelbeetle') ? p.charge : 0; // 🔩 しるし: 溜めが のこる
                this.cancelActs('dodge'); p.sta -= this.dodgeCost(); p.staWait = STA_WAIT; p.dx0 = p.x; p.dy0 = p.y;
                p.dodgeDir = K.left && !K.right ? -1 : K.right && !K.left ? 1 : p.face; p.face = p.dodgeDir;
                p.dodgeT = DODGE_SEC; p.dodgeHit = CH.cut ? new Set() : null; p.inv = Math.max(p.inv, 0.28 + this.msum('iframe')); p.dodgeCD = 0.42 * Math.pow(0.88, this.pl('step')) * this.mmul('dodgeCD'); p.mikiriShown = false; g.dodges++; p.healT = 0; p.charge = ch0; if (ch0 > 0) p.hold = true;
                if (this.mk('x_night') && g.t >= (p.shadeAt || 0)) p.shade = 1.6;
                sfx('dodge'); this.puff(p.x, p.y - 4, 8, '#9fc3ff'); this.mev('dodge');
            }
            if (p.lungeT > 0) { // ⚡ 溜め突き: 前へとびこむ
                p.lungeT -= dt; p.vx = p.face * 820; p.vy = Math.min(p.vy, 0) * 0.3;
                if (Math.random() < 0.8) g.fx.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, life: 0.18, max: 0.18, col: CH.trim });
                this.lunge();
            } else if (p.dodgeT > 0) {
                p.dodgeT -= dt; p.vx = p.dodgeDir * 740; p.vy = Math.min(p.vy, 0) * 0.5;
                if (CH.cut && p.dodgeHit) for (const e of g.foes) { // 🍃 風きり: 通りぬけると斬る（見切りの ×2 は 使わない）
                    if (e.dead || e.hide || p.dodgeHit.has(e) || Math.abs(e.x - p.x) > e.r + 18 || e.y - e.r * 2.2 > p.y || e.y < p.y - 60) continue;
                    p.dodgeHit.add(e); this.hurtFoe(e, ATK * CH.cut * this.might() * (e.stun > 0 ? 2 : 1), '風きり', '#bfe8ff'); g.fx.push({ k: 'slash', x: e.x, y: e.y - e.r, face: p.dodgeDir, life: 0.18, max: 0.18, col: '#bfe8ff', big: true });
                }
                const pe = p.passOK !== p.dx0 && (this.mk('centi') || this.mhas('pass')) && g.foes.find(e => !e.dead && !e.hide && (e.x - p.dx0) * p.dodgeDir > 0 && (p.x - e.x) * p.dodgeDir > 0 && p.y > e.y - e.r * 2.4 - 10 && p.y - 40 < e.y); if (pe) { p.passOK = p.dx0; if (this.mk('centi')) p.sta = Math.min(STA_MAX, p.sta + 22); this.mev('pass', { e: pe }); g.fx.push({ k: 'ring', x: p.x, y: p.y - 18, life: 0.25, max: 0.25, col: '#8fe3a0' }); } // ⛓ しるし
                if (Math.random() < 0.7) g.fx.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, life: 0.22, max: 0.22, col: '#5f86c9' });
            } else if (p.healT > 0 && !this.mk('x_gold')) { p.vx = 0; }
            else {
                const dir = (K.right ? 1 : 0) - (K.left ? 1 : 0), tv = dir * spd * (p.charge > 0.15 ? 0.45 : 1);
                if (p.hurtT < 0.2) {
                    if (dir && p.onGround && Math.sign(p.vx) === -dir && Math.abs(p.vx) > 220 && p.skidT <= 0) { p.skidT = 0.16; this.puff(p.x + p.face * 6, p.y - 2, 5, '#6f84a8'); } // 切りかえし
                    const A = p.onGround ? 8000 : 5000; p.vx += clamp(tv - p.vx, -A * dt, A * dt);
                }
                if (dir && p.atkT <= 0 && p.ctrT <= 0) p.face = dir;
                if (p.onGround && Math.abs(p.vx) > 40) { const ph0 = Math.floor(p.walk / Math.PI); p.walk += dt * 11 * CH.spd * Math.min(1.2, Math.abs(p.vx) / spd); if (Math.floor(p.walk / Math.PI) !== ph0 && Math.abs(p.vx) > 180) g.fx.push({ k: 'dot', x: p.x - p.face * 6, y: p.y - 2, vx: -p.face * rnd(20, 70), vy: rnd(-60, -20), col: 'rgba(140,150,170,0.7)', life: 0.35, max: 0.7 }); }
            }
            // ⤒ ジャンプ（地面をはなれて少しの間・ボタンを少し早く押してもとべる）
            p.coyote = p.onGround ? 0.1 : p.coyote - dt;
            if (this.pressed('jump', BUF)) p.jumpBuf = BUF / 1000; else p.jumpBuf -= dt;
            if (p.onGround || (this.mk('x_wings') && p.airJ < 1)) p.airJ = p.onGround ? CH.air || 1 : 1;
            if (this.mk('x_wings') && K.jump && !K.down && p.vy > 150) p.vy = 150;
            if (p.jumpBuf > 0 && (p.coyote > 0 || p.airJ > 0)) {
                this.cancelActs('jump');
                if (p.coyote > 0) { p.vy = -720; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; p.sqV = 7; sfx('jump'); this.puff(p.x, p.y, 4, '#8aa2c8'); }
                else if (p.airJ > 0) { // ⤒⤒ 二段ジャンプ（空中で1回）
                    p.airJ--; p.vy = -640; p.jumpBuf = 0; this.mev('djump'); p.flipT = 0.32; p.sqV = 6; sfx('jump');
                    g.fx.push({ k: 'ring', x: p.x, y: p.y - 2, life: 0.25, max: 0.25, col: '#9fc3ff' }); this.puff(p.x, p.y, 6, '#9fc3ff'); if (g.tut) g.tut.dj = (g.tut.dj || 0) + 1;
                }
            }
            if (!K.jump && p.vy < -200) p.vy += GRAV * dt * 1.4; // はなすと低く
            // 🗡 さす: はなしたときに出す（2026-12-05: 前は おしたときに出たので、溜めようとすると先に ふつうのさすが出た）
            //   おしつづけて CHARGE_SEC たってから はなす → 溜め突き。それより早く はなす → ふつうのさす（待ち時間中なら少しのあいだ おぼえておく）
            if (this.pressed('attack')) { p.hold = true; p.charge = 0; }
            if (p.hold) {
                if (K.attack && p.dodgeT <= 0 && p.lungeT <= 0) { const c0 = p.charge; p.charge += dt; if (c0 < CHARGE_SEC * (CH.chg || 1) * this.mmul('chg') && p.charge >= CHARGE_SEC * (CH.chg || 1) * this.mmul('chg')) { sfx('guard'); g.fx.push({ k: 'ring', x: p.x + p.face * 30, y: p.y - 20, life: 0.25, max: 0.25, col: '#ffe9a8' }); } }
                else if (K.attack && p.dodgeT > 0 && this.mk('steelbeetle')) { /* 🔩 回避の あいだも 溜めを もったまま */ }
                else {
                    p.hold = false;
                    if (p.lungeT <= 0) { if (p.charge >= CHARGE_SEC * (CH.chg || 1) * this.mmul('chg')) { this.cancelActs('attack'); p.lungeT = 0.17; if (this.mk('x_queen')) { this.addMine({ k: 'spear', x: p.x + p.face * 30, y: p.y - 22, vx: p.face * 1250, vy: 0, r: 20, dmg: ATK * 1.8 * this.might(), life: 1.1 }); g.fx.push({ k: 'sw', x: p.x + p.face * 30, y: p.y - 22, r: 50, hi: '#fff0b8', lo: '#a07a30', sh: 'b', sd: 2, life: 0.25, max: 0.25 }); } p.lungeHit = new Set(); p.inv = Math.max(p.inv, 0.22); p.healT = 0; sfx('back'); g.shake = 4; } else p.atkBuf = p.dodgeT > 0 ? 0.35 : BUF / 1000; }
                    p.charge = 0;
                }
            }
            if (p.atkBuf > 0) { p.atkBuf -= dt; if (p.atkCD <= 0 && p.lungeT <= 0) { this.cancelActs('attack'); p.atkBuf = 0; const src = p.mikiri > 0 ? p.mikiriSrc : null; if (src && !src.dead && !src.hide && g.foes.includes(src)) this.counter(src); else { p.nAtk = (p.nAtk || 0) + 1; p.atkT = 0.2; p.atkCD = 0.28 * Math.pow(0.9, this.pl('haste')) * (p.hasteT > 0 ? 0.65 : 1); p.atkHit = new Set(); p.healT = 0; p.atkVar = 1 - (p.atkVar || 0); sfx('slash'); g.fx.push({ k: 'arc', x: p.x + p.face * 34, y: p.y - 22, face: p.face, r: 40, life: 0.17, max: 0.17, col: 'rgba(225,235,255,0.75)', ell: true }); } } }
            // 🛡 パリィ
            //   2026-12-05: 「発動が遅い・攻撃と同時でも パリィできるように」→ 受けつけを長く・さすを とりけす・2026-12-06 当たったあとの パリィは なし・受けつけ 0.2秒
            if (p.parryCD <= 0 && p.parryT <= 0 && this.pressed('parry', BUF)) { // 先に 待ち時間を見る（待ちの間に おしても BUF 秒は おぼえておく）
                this.cancelActs('parry'); p.parryT = p.parryMax = 0.2 + 0.04 * this.pl('parry') + CH.parry + this.msum('parW'); p.parryOK = false; sfx('guard'); // 2026-12-06 少し きびしく（0.26 → 0.2）・当たったあとの パリィは なし
            }
            // 🫙 いやす（立ち止まって おしつづける）
            if (this.pressed('heal')) this.cancelActs('heal');
            // 👥 なかまを おこす（2026-12-06「チーム戦で死んだ人を蘇生できるように」）: たおれた なかまの そばで 🫙 を 長おし RAISE_SEC 秒
            const down = this.downMate();
            if (down && K.heal && p.hp > 0 && p.onGround && p.dodgeT <= 0 && p.lungeT <= 0 && p.atkT <= 0 && !K.left && !K.right) {
                p.raiseT = (p.raiseT || 0) + dt; p.healT = 0; if (Math.random() < 0.5) g.fx.push({ k: 'rise', x: down.x + rnd(-16, 16), y: down.y - rnd(0, 24), life: 0.7, max: 0.7, col: '#ffcf6b' });
                if (p.raiseT >= this.raiseSec()) { p.raiseT = 0; down.raised = 3; p.nRaise = (p.nRaise || 0) + 1; p.raiseTo = down.seat; if (down.bot && this.isHost()) this.reviveBot(down); else this.netSend({ type: 'dp_raise', to: down.seat }); sfx('heal', { gap: 0 }); g.texts.push({ x: down.x, y: down.y - 70, text: '🕯 起こした', col: '#ffcf6b', life: 1.2, size: 18 }); g.fx.push({ k: 'ring', x: down.x, y: down.y - 26, life: 0.5, max: 0.5, col: '#ffcf6b' }); }
            } else p.raiseT = 0;
            const canHeal = !(down && K.heal) && K.heal && p.onGround && p.oil >= this.healCost() && p.hp < p.maxHp && p.dodgeT <= 0 && p.lungeT <= 0 && p.atkT <= 0 && (this.mk('x_gold') || (!K.left && !K.right));
            if (canHeal) {
                p.healT += dt; if (Math.random() < 0.5) g.fx.push({ k: 'rise', x: p.x + rnd(-14, 14), y: p.y - rnd(0, 20), life: 0.7, max: 0.7, col: CH.lamp });
                if (p.healT >= HEAL_SEC * (CH.heal || 1) * this.mmul('healSec')) { p.healT = 0; p.oil -= this.healCost(); if (g.tut) g.tut.healed++; p.hp = Math.min(p.maxHp, p.hp + (CH.healN || 1)); if (CH.share && this.isHost() && p.bot) { const me = this._botMe; if (me) this.shareHeal(me, p); } if (CH.share && this.isHost()) for (const b of this.bots()) if (b !== p) this.shareHeal(b, p); p.nHeal = (p.nHeal || 0) + 1; this.mev('heal'); sfx('heal', { gap: 0 }); g.texts.push({ x: p.x, y: p.y - 64, text: '🕯 +' + (CH.healN || 1), col: '#ffcf6b', life: 0.9, size: 17 }); g.fx.push({ k: 'ring', x: p.x, y: p.y - 26, life: 0.4, max: 0.4, col: CH.lamp }); }
            } else p.healT = 0;
            // 動く・落ちる
            const py0 = p.y;
            p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            this.inWall(p, 16, dt);
            const vyPre = p.vy; p.onGround = false;
            if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.onGround = true; }
            else if (p.vy >= 0 && !(K.down)) PLATS.forEach(([x, y, w], i) => { if (this.platDown(i)) return; if (p.x > x - 4 && p.x < x + w + 4 && py0 <= y + 1 && p.y >= y) { p.y = y; p.vy = 0; p.onGround = true; } });
            if (!p.onGround && p.vy >= 0 && !K.down) for (const [x, y, w] of this.terPl()) if (p.x > x - 4 && p.x < x + w + 4 && py0 <= y + 1 && p.y >= y) { p.y = y; p.vy = 0; p.onGround = true; } // 🏝 せり上がった足場
            if (p.onGround && !p.wasGround) { p.sqV = -9; this.puff(p.x, p.y, 5, '#6f84a8'); if (vyPre > 450) { p.landT = 0.12; this.mev('land'); if (this.mk('x_clash') && g.t >= (p.slamAt || 0)) { p.slamAt = g.t + 0.8; for (const o of [{ k: 'sw', x: p.x, y: p.y - 12, r: 165, max: 0.4 }, { k: 'crk', x: p.x, w: 130, max: 0.9 }, { k: 'dst', x: p.x, w: 120, max: 0.6 }]) g.fx.push(Object.assign(o, { hi: '#ffe0b0', lo: '#7a4a30', sh: 'r', sd: 4, life: o.max })); sfx('thud', { gap: 0 }); this.aroundHit(160, ATK * 1.6 * this.might(), 0, '#ffd9a0'); } } }
            p.wasGround = p.onGround;
            this.stepCosmetic(p, dt, (p.vx - vx0) / Math.max(dt, 1e-3));
            // 🗡 さした先に当たる（0.04〜0.14秒のあいだ）
            if (p.atkT > 0.06 && p.atkT < 0.17) this.thrust();
        },
        // ほかの操作を とりけす（keep の操作だけ のこす）。回避と溜め突きの とびこみは 止めて、のこりの むてきも けす
        cancelActs(keep) {
            const p = this.g.p;
            if (keep !== 'dodge' && p.dodgeT > 0) { p.dodgeT = 0; p.vx = clamp(p.vx, -300, 300); p.inv = Math.min(p.inv, 0.06); }
            if (keep !== 'parry' && p.parryT > 0) { p.parryT = 0; if (!p.parryOK) this.setParryCD(0.35); }
            if (keep !== 'attack') { p.atkT = 0; p.atkBuf = 0; p.hold = false; p.charge = 0; if (p.lungeT > 0) { p.lungeT = 0; p.vx = clamp(p.vx, -300, 300); p.inv = Math.min(p.inv, 0.06); } }
            if (keep !== 'heal') p.healT = 0;
        },
        // 体の動き（見た目だけ）: つぶれ・のび・マント・腰の灯・まばたき
        stepCosmetic(p, dt, ax) {
            p.anim = (p.anim || 0) + dt; p.flipT = Math.max(0, (p.flipT || 0) - dt); p.skidT = Math.max(0, (p.skidT || 0) - dt); p.ctrT = Math.max(0, (p.ctrT || 0) - dt); p.landT = Math.max(0, (p.landT || 0) - dt);
            p.sqV += (-p.sq * 180 - p.sqV * 14) * dt; p.sq += p.sqV * dt; p.sq = clamp(p.sq, -0.35, 0.35);
            p.lampV += (-Math.sin(p.lampA) * 40 - ax * 0.004 * p.face - p.lampV * 3) * dt; p.lampA = clamp(p.lampA + p.lampV * dt, -1.3, 1.3);
            p.blinkT -= dt; if (p.blinkT < -0.12) p.blinkT = rnd(2, 4.5);
            p.webT = Math.max(0, (p.webT || 0) - dt);
            // 🗡 さや: しばらく たたかわないと しまう。しまっているときの さすは 抜き打ち
            const fight = p.atkT > 0 || p.charge > 0.05 || p.parryT > 0 || p.lungeT > 0 || p.ctrT > 0 || p.hurtT > 0;
            if (fight) { if (p.atkT > 0.15 && (p.sheath || 0) > 0.5) p.drawCut = true; p.sheath = 0; p.calmT = 0; }
            else { p.calmT = (p.calmT || 0) + dt; if (p.calmT > 2.4 && p.onGround) p.sheath = Math.min(1, (p.sheath || 0) + dt / 0.4); }
            if (!(p.atkT > 0)) p.drawCut = false;
            p.idleT = p.onGround && Math.abs(p.vx) < 10 && !fight && !(p.dodgeT > 0) && !(p.healT > 0) ? (p.idleT || 0) + dt : 0;
            // フードの先: 動きに おくれて なびく（ばね）
            const htx = -Math.min(7, Math.abs(p.vx) / 45) - (p.dodgeT > 0 ? 4 : 0), hty = clamp(-(p.vy || 0) * 0.012, -6, 5);
            if (p.lastFace !== p.face) { p.hoodVX = (p.hoodVX || 0) + 90; p.lastFace = p.face; }
            p.hoodVX = (p.hoodVX || 0) + ((htx - (p.hoodX || 0)) * 160 - (p.hoodVX || 0) * 11) * dt; p.hoodX = clamp((p.hoodX || 0) + p.hoodVX * dt, -10, 6);
            p.hoodVY = (p.hoodVY || 0) + ((hty - (p.hoodY || 0)) * 160 - (p.hoodVY || 0) * 11) * dt; p.hoodY = clamp((p.hoodY || 0) + p.hoodVY * dt, -8, 7);
            // 🧥 マント: 肩から5つの点。前の点のうしろ・下へ（動くと うしろへなびく）
            const ax0 = p.x - p.face * 4, ay0 = p.y - 30 + (p.dodgeT > 0 ? 10 : p.healT > 0 ? 7 : 0);
            if (!p.cape) { p.cape = []; for (let i = 0; i < 5; i++) p.cape.push({ x: ax0 - p.face * i * 4, y: ay0 + i * 6 }); }
            let px = ax0, py = ay0; const k = Math.min(1, dt * 16), trail = clamp(-p.vx * 0.012, -9, 9), lift = clamp(-p.vy * 0.006, -4, 4);
            for (let i = 0; i < p.cape.length; i++) {
                const q = p.cape[i], tx = px - p.face * 3.2 + trail * (0.4 + i * 0.25) + Math.sin(p.anim * 3 + i) * 0.6, ty = py + 6 - Math.abs(trail) * 0.25 * i * 0.3 + lift * i * 0.4;
                q.x += (tx - q.x) * k; q.y += (Math.min(ty, p.y - 1) - q.y) * k; const dx = q.x - px, dy = q.y - py, dl = Math.hypot(dx, dy) || 1; if (dl > 7) { q.x = px + dx / dl * 7; q.y = py + dy / dl * 7; } px = q.x; py = q.y; // 1つの間は 7 まで（のびすぎない）
            }
        },
        // さす: 前の細い四角
        thrustBox() { const p = this.g.p, L = REACH * (this.ch().reach || 1) * (1 + 0.12 * this.pl('reach')) * this.mmul('reach'); return { x1: p.face > 0 ? p.x - 4 : p.x - L, x2: p.face > 0 ? p.x + L : p.x + 4, y1: p.y - 46, y2: p.y + 2 }; }, // 2026-12-06 当たりを 大きく
        // ダメージの倍（ふいうち・すき・見切り・こうら）を決めて当てる
        strike(e, base, kind) {
            const g = this.g, p = g.p, CH = this.ch(), F = FOES[e.t], lunge = kind === true || kind === 'lunge', ctr = kind === 'counter';
            if (e.iv > 0 && !ctr) { sfx('clank'); this.puff(e.x - p.face * e.r, p.y - 22, 6, '#ffe9a8'); e.sq = 0.12; return; } // 🛡 無敵: さすでは 影返し だけ とおる
            const back = ((p.x - e.x) * e.face < 0 && !e.stun) || p.shade > 0; if (p.shade > 0) { p.shade = 0; p.shadeAt = g.t + 3; }
            let m = base, tag = ctr ? '影返し！' : lunge ? '溜め突き！' : '';
            if (back) { m *= 3 + 0.6 * this.pl('shadow') + CH.back + this.msum('back'); tag = ctr ? '影返し！' : '不意打ち！'; g.backs++; }
            if (e.stun > 0) { m *= 2; tag = tag || '隙あり！'; }
            const mik = p.mikiri > 0;
            if (mik) { m *= 2; p.mikiri = 0; tag = tag || '見切り！'; }
            if (lunge && this.mk('scorpion')) { e.brk = 5; this.netEv({ k: 'brk', id: e.id, t: 5 }); } // 🦂 しるし
            if (back && this.mk('spider')) { const t = F.boss ? 0.8 : 1.6; e.slowT = Math.max(e.slowT || 0, t); this.netEv({ k: 'slow', id: e.id, t }); } // 🕷 しるし
            if (e.brk > 0) m *= 1.2;
            m *= 1 + this.msum('atk', e); if (lunge) m *= 1 + this.msum('lunge'); if (ctr) m *= 1 + this.msum('ctr'); // 🔖 しるし
            if (F.shield && !(e.brk > 0) && !back && !(e.stun > 0) && !lunge && !ctr) { m *= 0.15; tag = 'カキン'; sfx('clank'); this.puff(e.x + e.face * e.r, e.y - e.r, 5, '#e0c574'); }
            if (mik && this.mk('mantis')) { p.echoT = 0.16; p.echoE = e; p.echoD = m; } // 🦗 しるし: 0.16秒あとに もう1回（3わり半）
            if (p.rallyT > 0 && (p.rallyN = (p.rallyN || 0) + 1) >= 3) { p.rallyT = 0; p.rallyAt = g.t + 15; if (p.hp < p.maxHp) { p.hp++; sfx('heal', { gap: 0 }); g.texts.push({ x: p.x, y: p.y - 64, text: '🕯 +1', col: '#ffcf6b', life: 0.9, size: 17 }); } } // 🕸 しるし
            if (back) this.trio('back'); // 🤫 ひみつのしるし
            if (this.mk('x_twin')) this.addMine({ k: 'echo', e, dmg: m * 0.45, life: 0.2 });
            if (this.mk('x_swarm') && (p.hitN = (p.hitN || 0) + 1) % 4 === 0) for (let i = -1; i <= 1; i++) this.addMine({ k: 'bug', x: p.x, y: p.y - 34, a: -Math.PI / 2 + i * 0.9, vx: 0, vy: 0, dmg: ATK * 0.8 * this.might(), life: 2.6 });
            if (g.tut) { g.tut.hits++; if (e.stun > 0) g.tut.stunHits++; if (lunge) g.tut.lunges++; }
            const kb = p.face * (F.boss || F.duel ? 30 : 160); this._kb = kb;
            this.hurtFoe(e, m, tag, ctr ? '#9fdcff' : back ? '#d9a6ff' : lunge ? '#ffe9a8' : '#fff'); this._kb = 0;
            this.mev('hit', { e, m }); if (back) this.mev('back', { e, m }); if (lunge) this.mev('lunge', { e, m }); if (ctr) this.mev('ctr', { e, m }); // 🔖
            for (let i = 0; i < (ctr || back || lunge ? 10 : 5); i++) g.fx.push({ k: 'ink', x: e.x - p.face * e.r * 0.2, y: e.y - e.r, vx: p.face * rnd(60, 280), vy: rnd(-280, -40), col: mix(F.col, '#000000', 0.45), life: rnd(0.35, 0.65), max: 0.65, r: rnd(1.4, 3.4) }); // しぶき
            g.fx.push({ k: 'slash', x: e.x - p.face * e.r * 0.3, y: e.y - e.r, face: p.face, life: 0.16, max: 0.16, col: back ? '#e0b8ff' : '#ffffff', big: back || lunge || ctr });
            if (back || e.stun > 0 || lunge) { g.stop = Math.max(g.stop, 0.07); g.shake = Math.max(g.shake, 5); if (F.duel || F.boss) g.zoom = Math.max(g.zoom || 0, 0.05); }
            e.vx += kb; e.sq = 0.3;
        },
        thrust() {
            const g = this.g, p = g.p, B = this.thrustBox();
            for (const e of g.foes) {
                if (e.dead || e.hide || p.atkHit.has(e)) continue;
                if (e.x + e.r < B.x1 || e.x - e.r > B.x2 || e.y - e.r * 1.6 > B.y2 || e.y < B.y1 - 4) continue;
                p.atkHit.add(e);
                this.strike(e, ATK * this.might());
            }
        },
        lunge() {
            const g = this.g, p = g.p;
            for (const e of g.foes) {
                if (e.dead || e.hide || p.lungeHit.has(e)) continue;
                if (Math.abs(e.x - p.x) > e.r + 30 || e.y - e.r * 1.8 > p.y - 8 || e.y < p.y - 60) continue;
                p.lungeHit.add(e); this.strike(e, ATK * 2.5 * this.might() * (this.ch().lunge || 1), true);
            }
        },
        hurtFoe(e, dmg, tag, col) {
            const g = this.g; if (e.dead) return;
            if (e.iv > 0) { if (['はね返し', 'parry', '影返し！'].includes(tag)) this.breakIv(e); else { sfx('clank'); return; } } // 🛡 無敵: パリィ・はね返した弾・影返し で われる
            if (e.par > 0 && !(e.stun > 0) && !['はね返し', 'parry', '影返し！', '不意打ち！', SUP].includes(tag)) { // 🏮 受けの構え: 正面から斬ると 斬り返してくる。溜め突きなら くずれる
                if (tag === '溜め突き！') { e.par = 0; e.stun = Math.max(e.stun || 0, 0.9); e.st = 'stun'; e.mv = null; this.netStun(e); }
                else { sfx('clank', { gap: 0 }); this.puff(e.x + e.face * e.r, e.y - e.r, 8, '#cbb4ff'); g.fx.push({ k: 'ring', x: e.x + e.face * 18, y: e.y - 30, life: 0.25, max: 0.25, col: '#cbb4ff' }); if (this.isGuest()) this.netEv({ k: 'dmg', id: e.id, d: 1, tag: '' }); else if (e.mv && e.mv.m !== RETORT) { e.par = 0; e.mv = { m: RETORT, i: -1 }; this.nextStep(e); } return; }
            }
            dmg = Math.max(1, Math.round(dmg));
            if (this.isGuest()) { // 👥 ほかの人の画面: host へ 知らせる（たおすのは host）
                const n = this.netEv({ k: 'dmg', id: e.id, d: dmg, tag: tag || '', v: this._kb || 0 }); (g.ua || (g.ua = [])).push({ n, id: e.id, d: dmg }); if (e.hpH == null) e.hpH = e.hp;
                this.guestHp(e); e.flash = 0.12; e.sq = Math.max(e.sq || 0, 0.15);
                g.texts.push({ x: e.x + rnd(-8, 8), y: e.y - e.r * 2 - 6, text: String(dmg), thin: true, col: col || '#fff', life: tag ? 0.9 : 0.6, size: tag ? 23 : 16, pop: 0.15 });
                sfx(tag === '不意打ち！' ? 'back' : 'hit');
                if (e.out && !FOES[e.t].boss && !FOES[e.t].duel) { e.dead = true; e.pk = n; (g.pkd || (g.pkd = {}))[e.id] = 1; g.dead.push(this.corpse(e)); this.puff(e.x, e.y - e.r, e.elite ? 24 : 10, FOES[e.t].col); } // ざこは host の返事を待たずに たおれる（host で まだ生きていたら もどす）
                return;
            }
            e.hp -= dmg; e.flash = 0.12; e.sq = Math.max(e.sq || 0, 0.15);
            g.texts.push({ x: e.x + rnd(-8, 8), y: e.y - e.r * 2 - 6, text: String(dmg), thin: true, col: col || '#fff', life: tag ? 0.9 : 0.6, size: tag ? 23 : 16, pop: 0.15 });
            sfx(tag === '不意打ち！' ? 'back' : 'hit');
            if (e.hp <= 0) { if (e.tut) { e.hp = e.max; this.puff(e.x, e.y - e.r, 8, FOES[e.t].col); } else this.killFoe(e); }
        },
        corpse(e) { const F = FOES[e.t], s = e.x < this.g.p.x ? -1 : 1, life = F.boss ? 1.4 : 0.6; return { id: e.id, t: e.t, pa: e.pa, x: e.x, y: e.y, r: e.r, face: e.face, elite: e.elite, life, max: life, vy: F.fly ? 0 : -220, vx: s * 60, rot: 0, spin: s * (F.boss ? 1 : 6) }; },
        // ⚔ 強敵・ぬしを たおした瞬間（みんなの画面で同じ）: ゆっくり・光・かけら
        killFx(e) {
            const g = this.g, F = FOES[e.t];
            if (F.boss) { g.shake = 14; g.stop = 0.25; sfx('boss'); return; }
            g.slowT = 0.8; g.slowK = 0.25; g.slowSh = this.isGuest(); g.zoom = 0.2; g.flash = 0.55; g.shake = 12; g.stop = 0.15; sfx('boss', { gap: 0 });
            for (let i = 0; i < 18; i++) g.fx.push({ k: 'shard', x: e.x, y: e.y - e.r, vx: rnd(-320, 320), vy: rnd(-420, -60), rot: rnd(0, 6), spin: rnd(-12, 12), s: rnd(3, 7), col: mix(F.col, '#ffffff', rnd(0, 0.4)), life: rnd(0.6, 1.0), max: 1.0 });
            g.fx.push({ k: 'ring', x: e.x, y: e.y - e.r, life: 0.45, max: 0.45, col: '#f0e6d0' });
        },
        killFoe(e) {
            const g = this.g, F = FOES[e.t];
            e.dead = true; g.kills++; this.mev('kill', { e }); this.noteFoe(e.t); this.dropShards(e.t, e.x, e.y); for (const b of this.bots()) this.gainShard(b, F.boss ? 5 : F.duel ? 3 : 1); if (g.prac && e.prac) g.prac.n++;
            this.puff(e.x, e.y - e.r, F.boss ? 40 : e.elite ? 24 : 10, F.col);
            g.dead.push(this.corpse(e));
            if (F.duel || F.boss) { g.rev = (g.rev || 0) + 1; this.revive(); this.bots().forEach(b => this.reviveBot(b)); } // 👥 たおれた なかまが もどる
            if (F.duel) { // ⚔ 強いむしを たおした: ゆっくり・光・かけら
                const mid = this.rollDrop(e.t), got = this.gainMark(mid);
                g.eliteKills++; if (!e.ev) g.cleared = (g.cleared || 0) + 1; g.duelRest = DUEL_REST;
                this.killFx(e);
                g.bannerT = got ? 3.4 : 2.8; g.bannerText = g.bannerKey = got ? `${MARKS[mid].icon} ${MARKS[mid].name}のしるし` : '⚔ 撃破！'; g.bannerSub = lore(e.t).last || '';
                return;
            }
            if (e.elite) g.eliteKills++;
            if (F.boss) {
                g.bossKills++; this.killFx(e); const bm = this.rollDrop(e.t), bg = this.gainMark(bm);
                if (!e.ev) g.cleared = (g.cleared || 0) + 1; g.duelRest = BOSS_REST; g.bannerT = 3.4; g.bannerText = g.bannerKey = bg ? `${MARKS[bm].icon} ${MARKS[bm].name}のしるし` : '👑 ' + F.name + 'を倒した'; g.bannerSub = lore(e.t).last || '';
                if (F.fin && !g.prac && !e.ev) { g.clear = true; setTimeout(() => { if (this.g === g && !g.over) this.finish(true); }, 1200); }
                return;
            }
        },
        // ⚔ むしの わざが 当たるか（2026-12-06「部屋主とそれ以外で 攻撃判定が おかしい」）
        //   ひとり: e.hitDone で 1回。みんなで（host）: host と CPU だけを 見る。ほかの人の分は その人の画面で、見えているとおりに 見る（guestFoes・2026-12-08）
        //   zone = 強いむしの わざ。test(q) は その場所に 当たるか。ひるんだら true
        // 今 出ている攻撃（当たる形と 強さ）。host も ほかの人の画面も これを使う
        atkOf(e) {
            const F = FOES[e.t], f = e.face, body = q => Math.abs(q.x - e.x) < e.r + 14 && q.y > e.y - e.r * 2 - 10 && q.y - 44 < e.y;
            if (e.mv) { const S = e.mv.m.steps[e.mv.i], zf = S && S.dmg && (S.hit || S.zone); return zf && e.st === S.st ? { dmg: S.dmg, zone: true, test: q => zf(e, q).some(z => this.zoneHit(z, q)) } : null; }
            if (F.boss === 1) switch (e.st) {
                case 'quake': return { dmg: 1, test: q => Math.abs(q.x - e.x) < BOSS_AOE + 9 && q.y > GROUND - 70 };
                case 'sweep': { const x1 = f > 0 ? e.x : e.x - e.r - 110, x2 = f > 0 ? e.x + e.r + 110 : e.x; return { dmg: 2, test: q => q.x + 10 > x1 && q.x - 10 < x2 && q.y > e.y - 90 }; }
                case 'charge': return { dmg: 1, test: body }; // 2026-12-06 突進にも ダメージ・パリィすると ひるんで 止まる（incoming が st = 'stun'）
                case 'land': return { dmg: 1, test: q => Math.abs(q.x - e.x) < e.r + 34 && q.y > GROUND - 40 }; // 2026-12-07 なおし: 着地の真下は 赤いのに当たらなかった
                default: return null;
            }
            if (F.boss === 2) {
                if (e.st === 'nova') return { dmg: 1, test: q => Math.hypot(q.x - e.x, q.y - 26 - e.y) < BOSS_NOVA };
                if (e.st === 'slash') { const z = this.reapZ(e); return { dmg: 2, test: q => this.zoneHit(z, q) }; } // 2026-12-07 なおし: 高く浮いていると、地面にいる人に当たらなかった
                return null;
            }
            if (e.st !== 'act' || F.duel || F.boss) return null;
            if (F.atk) { const w = e.r + F.atk.reach, x1 = f > 0 ? e.x : e.x - w, x2 = f > 0 ? e.x + w : e.x; return { dmg: 1, test: q => q.x + 10 > x1 && q.x - 10 < x2 && q.y > e.y - 60 && q.y - 44 < e.y }; }
            if (F.hop) return { dmg: 1, test: body };
            if (F.dive && e.kind === 'dive') return { dmg: 1, test: q => Math.abs(q.x - e.x) < e.r + 12 && Math.abs(q.y - 26 - (e.y - e.r * 0.2)) < e.r + 26 };
            return null;
        },
        hitNow(e) { const A = this.atkOf(e); return !!A && this.hitAll(e, A.dmg, A.test, A.zone); },
        hitAll(e, dmg, test, zone) {
            const g = this.g, me = g.p;
            if (!this.net) { if (!e.hitDone) e.dg = true; if (e.dg) this.wouldHit(me, e, test); if (e.hitDone || !test(me)) return false; e.hitDone = true; e.dg = this.incoming(e, dmg, null, test) === 'dodge'; return e.stun > 0 || (zone && !e.mv); }
            const key = e.st + ':' + (e.mv ? e.mv.i : '') + ':' + (e.stAt || 0);
            if (e.hk !== key || (!e.hitDone && e.hdOn)) { e.hk = key; e.hitBy = {}; e.hdOn = false; e.dg = true; }
            const real = this._meG === g && this._meP ? this._meP : me, L = this.isHost() ? [real].concat(this.mates()) : [me];
            let hit = false;
            for (const q of L) {
                if (q.hp <= 0 || q.gone || (q.mate && !q.bot)) continue; // 🤖 CPU は host の 画面で 当てる
                const sid = q.mate ? q.seat : -1; if (q === real && e.dg) this.wouldHit(q, e, test); if (e.hitBy[sid]) continue;
                const P = q.mate ? { x: q.tx != null ? q.tx : q.x, y: q.ty != null ? q.ty : q.y } : q;
                if (!test(P)) continue;
                e.hitBy[sid] = 1; hit = true; if (q === me) { e.hitDone = true; e.hdOn = true; }
                g.p = q; try { const r = this.incoming(e, dmg, null, test); if (q === real) e.dg = r === 'dodge'; } finally { g.p = me; }
                if (e.stun > 0) return true;
            }
            return hit && zone && !e.mv;
        },
        // 🩸 当たった（パリィ・回避は呼ぶ前に見る）
        hurtPlayer(n) {
            const g = this.g, p = g.p;
            if (p.inv > 0) return false;
            if (p.ward) { p.ward = false; p.wardAt = g.t + 10; p.inv = 1.0; g.fx.push({ k: 'ring', x: p.x, y: p.y - 22, life: 0.4, max: 0.4, col: '#ffe9a8' }); this.puff(p.x, p.y - 22, 12, '#ffe9a8'); sfx('clank', { gap: 0 }); this.mev('guard'); return false; } // 🪲 しるし: 1回 ふせぐ
            if (this.mk('x_march') && (p.mrN = (p.mrN || 0) + 1) % 3 === 0) { p.inv = 1.0; g.fx.push({ k: 'sw', x: p.x, y: p.y - 22, r: 120, hi: '#f0e0a0', lo: '#6a5a30', sh: 'r', sd: 6, life: 0.4, max: 0.4 }); sfx('clank', { gap: 0 }); this.aroundHit(170, 0, 0.8); return false; }
            if (this.mk('x_abyss') && !g.reborn && p.hp - n <= 0) { g.reborn = true; p.hp = p.maxHp; p.inv = 3; g.flash = 1; g.stop = 0.2; this.slowmo(SLOW); for (const o of g.orbs) if (o.foe) o.dead = true; this.aroundHit(420, ATK * 5 * this.might(), 1.4, '#ffe9a8'); g.fx.push({ k: 'sw', x: p.x, y: p.y - 24, r: 400, hi: '#ffe9a8', lo: '#c0702a', sh: 'f', sd: 8, life: 0.8, max: 0.8 }); g.texts.push({ x: p.x, y: p.y - 80, text: '🌅 底の灯', col: '#ffe9a8', life: 1.8, size: 26 }); sfx('clear', { gap: 0 }); return false; }
            if (this.mk('poisonspider') && g.t >= (p.rallyAt || 0)) { p.rallyT = 2.5; p.rallyN = 0; }
            p.hp -= n; p.nHurt = (p.nHurt || 0) + 1; if (g.tut) p.hp = Math.max(1, p.hp); p.inv = 1.0; p.hurtT = 0.35; p.vx = -p.face * 300; p.vy = Math.min(p.vy, -220); p.hold = false; p.atkBuf = 0; p.healT = 0; p.charge = 0; g.shake = 9; g.flash = 0.6; g.stop = 0.08;
            sfx('hurt', { gap: 0 }); this.puff(p.x, p.y - 20, 10, '#ff6a6a');
            this.mev('hurt', { n });
            return true;
        },
        doMikiri(src) {
            const g = this.g, p = g.p;
            p.mikiriShown = true; p.mikiri = 1.5; g.mikiris++; p.mikiriSrc = src; p.nMik = (p.nMik || 0) + 1;
            this.trio('mik'); this.mev('mik', { e: src && src.t && FOES[src.t] ? src : null });
            if (this.mk('moth') && (p.mothN = (p.mothN || 0) + 1) % 3 === 0) this.gainShard(p, 1); // 🦋 しるし
            if (this.mk('hornet') && !p.onGround) { p.airJ = Math.max(1, p.airJ); p.sta = Math.min(STA_MAX, p.sta + 15); } // 🐝 しるし
            g.texts.push({ x: p.x, y: p.y - 60, text: '見切り！', col: '#b5ffcf', life: 0.9, size: 21, pop: 0.2 });
            this.slowmo(SLOW); g.tint = 0.6; g.zoom = Math.max(g.zoom || 0, 0.07); g.fx.push({ k: 'ring', x: p.x, y: p.y - 18, life: 0.35, max: 0.35, col: '#9fdcff' }); sfx('parry', { gap: 0 }); // ゆっくりになって「影返し」のチャンス
        },
        // 💨 見切り（2026-12-07「当たっていないのに見切りができてしまう」）: 回避の始めの MIKIRI_WIN 秒の間に、回避を始めた場所 P0 へ攻撃が届いたときだけ。よけていなければ当たっていた、ということ
        //   敵が遠くても、攻撃が届く場所なら見切れる。回避で攻撃の外へ出た・向かってくる敵をすり抜けた ときは incoming だけでは分からないので、wouldHit が毎コマ見る
        //   e.dg = この攻撃をまだ受けていない（よけている）。一度受けた攻撃では見切りにならない
        markAtk(e) { e._pst = e.st; e.stAt = this.g.t; if (!e.mv && FOES[e.t].boss && ATK_ST.has(e.st) && e.st !== 'jump') this.strikeFx(e); },
        // 💥 わざが出た瞬間（みんなの画面で同じに出す）: 当たる範囲の形に合わせて、その敵の素材が はじける
        strikeFx(e) {
            const g = this.g, F = FOES[e.t]; if (!(F.duel || F.boss) || e.hide) return;
            const m = e.mv, S = m && m.m.steps[m.i], big = !!(m && m.m.big), [hi, lo, sh] = MAT[e.t] || MAT.boss1, heavy = big || F.boss, sd = Math.floor(Math.random() * 999);
            const put = o => g.fx.push(Object.assign({ hi, lo, sh, sd }, o, { life: o.max }));
            if (m && !S.zone) { if (S.aim) put({ k: 'sw', x: e.x, y: midY(e), r: e.r + 46, max: 0.3 }); return; }
            if (m ? S.hit : e.st === 'charge') { put({ k: 'dst', x: e.x - e.face * e.r, w: 70, max: 0.6 }); sfx('rush', { gap: 80 }); return; }
            const L = m ? S.zone(e, g.p) : this.dangerZones(e).filter(z => z.a >= 1);
            if (m && m.m.kind === 'sweep') { sfx('bigboom', { gap: 120 }); return; } // 走る波は drawLive
            for (const z of L.slice(0, 12)) {
                if (z.k === 'out') put({ k: 'drk', x: z.x, r: z.r, max: 0.55 });
                else if (z.k === 'circ') { put({ k: 'sw', x: z.x, y: z.y, r: z.r, max: 0.42 }); if (z.y > GROUND - 70) put({ k: 'crk', x: z.x, w: z.r * 0.9, max: 1.1 }); }
                else if (z.k === 'land') { put({ k: 'sw', x: z.x, y: GROUND - 14, r: z.w + 40, max: 0.4 }); put({ k: 'crk', x: z.x, w: z.w + 30, max: 1.3 }); put({ k: 'dst', x: z.x, w: z.w + 60, max: 0.7 }); }
                else if (z.k === 'rect') {
                    const x1 = Math.max(z.x1, LO), x2 = Math.min(z.x2, HI), w = x2 - x1; if (w <= 0) continue;
                    if ((S && S.arc) || e.st === 'sweep' || e.st === 'slash') { put({ k: 'cut', x: e.x + e.face * e.r * 0.3, y: (z.y1 + Math.min(z.y2, GROUND)) / 2, face: e.face, w: Math.max(Math.abs(z.x1 - e.x), Math.abs(z.x2 - e.x)), h: (z.y2 - z.y1) * 0.62, max: 0.26, up: S && S.arc === 2 }); continue; }
                    if (!(m && m.m.kind === 'gate')) put({ k: 'bl', x1, x2, y1: z.y1, y2: z.y2, max: heavy ? 0.6 : 0.48 });
                    if (z.y2 >= GROUND - 4) { put({ k: 'crk', x: (x1 + x2) / 2, w: w / 2, max: heavy ? 1.5 : 1.0 }); if (w < 700) put({ k: 'dst', x: (x1 + x2) / 2, w: w / 2 + 30, max: 0.65 }); }
                }
            }
            if (big) { g.flash = Math.max(g.flash, 0.7); g.stop = Math.max(g.stop, 0.07); } else if (F.boss) { g.flash = Math.max(g.flash, 0.3); g.stop = Math.max(g.stop, 0.04); }
            if (L.length) sfx(heavy ? 'bigboom' : 'thud', { gap: 60 });
        },
        inMik(p, lag) { return p.hp > 0 && p.dodgeT > 0 && !p.mikiriShown && DODGE_SEC - p.dodgeT <= MIKIRI_WIN + (this.ch().mik || 0) + (lag || 0) + (p === this.g.p ? this.msum('mikW') : 0); },
        dodgeFrom(p) { return { x: p.dx0 != null ? p.dx0 : p.x, y: p.dy0 != null ? p.dy0 : p.y }; },
        wouldHit(p, src, test) { const g = this.g, me = g.p; if (!this.inMik(p) || !test(this.dodgeFrom(p))) return; g.p = p; try { this.doMikiri(src); } finally { g.p = me; } },
        // 弾・地を走る波が q に当たっているか。sec を渡すと、このまま進んで sec 秒以内に当たるか（向かってくる弾をすり抜けたとき）
        orbOn(o, q, sec) {
            const k = this.g.tut ? 1 : ORB_K; let x = o.x, y = o.y, vy = o.vy; const end = Math.min(sec || 0, o.life == null ? 9 : o.life);
            for (let t = 0; ; t += 0.01) { if (Math.abs(x - q.x) < o.r + 10 && y > q.y - 38 - o.r && y < q.y + o.r) return true; if (t >= end || y > GROUND + 10) return false; vy += (o.gv || 0) * 0.01; x += o.vx * k * 0.01; y += vy * k * 0.01; }
        },
        waveOn(w, q, sec) { const d = (q.x - w.x) * w.dir; return q.y > GROUND - 30 && d > -22 && d < 22 + 420 * Math.min(sec || 0, w.life); },
        // 攻撃が来た: パリィ → はじく / 回避中 → 見切り / ほかは当たる。返すのは 'parry' | 'dodge' | 'hit' | ''
        incoming(e, dmg, src, test, lag) {
            const g = this.g, p = g.p;
            if (p.mate && p.bot) return this.isHost() ? this.botIncoming(p, e, dmg, src, test, lag) : '';
            if (p.mate) return ''; // 👥 ほかの人の分は その人の画面で 見る
            const S0 = e && e.mv && e.mv.m.steps[e.mv.i], np = !!(S0 && S0.np && S0.st === 'act'); // 🟪 紫は パリィ できない
            if (p.parryT > 0 && !np) {
                p.parryOK = true; this.setParryCD(0.15); p.inv = Math.max(p.inv, 0.35); p.parryFx = 0.3; g.parries++;
                const just = clamp(p.parryT / (p.parryMax || 0.2), 0, 1); p.nPar = (p.nPar || 0) + 1; p.parJ = just >= 0.7; // 2026-12-06 おしてすぐ 当たるほど ジャスト → ひるみが 長い（×0.6〜×1.4）
                p.parryT = 0;
                this.trio('par');
                if (this.mk('rhino') && !p.ward && g.t >= (p.wardAt || 0)) p.ward = true; // 🪲 しるし
                if (this.mk('blademantis') && just >= 0.7) p.hasteT = 2; // 🗡 しるし
                if (e) { e.stun = this.parryStun(e) * (0.6 + 0.8 * just); e.st = 'stun'; e.vx = -e.face * 140; e.sq = 0.3; this.netStun(e); }
                if (e && !e.dead) this.hurtFoe(e, ATK * 1.5 * this.might() * (this.ch().parK || 1) * (1 + this.msum('par')), 'parry', '#8fd8ff'); // パリィでも ダメージ
                this.mev('parry', { e }); if (just >= 0.7) this.mev('just', { e }); // 🔖
                g.stop = 0.04; this.slowmo(PARRY_SLOW); g.shake = 7; g.flash = 0.25;
                g.texts.push({ x: p.x, y: p.y - 64, text: just >= 0.7 ? 'ジャストパリィ！' : 'パリィ！', col: just >= 0.7 ? '#ffe27f' : '#8fd8ff', life: 0.8, size: just >= 0.7 ? 22 : 20, pop: 0.2 }); g.lastJust = just;
                g.fx.push({ k: 'ring', x: p.x + p.face * 18, y: p.y - 22, life: 0.3, max: 0.3 });
                for (let i = 0; i < 8; i++) g.fx.push({ k: 'spark', x: p.x + p.face * 18, y: p.y - 24, a: rnd(0, Math.PI * 2), life: 0.25, max: 0.25 });
                sfx('parry', { gap: 0 });
                return 'parry';
            }
            if (p.dodgeT > 0 || p.lungeT > 0 || (p.inv > 0 && p.dodgeCD > 0.2)) {
                // 💨 見切り（2026-12-06 きびしく）: 回避の はじめ〜まんなかで、回避の あとに 出た わざだけ。わざの中へ つっこんだだけ・回避の おわりぎわ・さす とっしんは よけるだけ
                // 2026-12-06 なおし: 「わざが 出てからの 時間」で 見ていたので、長い わざ（ころがる・つっこむ）では 出なかった → 回避を はじめた 所で 当たるかで 見る
                if (this.inMik(p, lag) && (!test || test(this.dodgeFrom(p)))) this.doMikiri(src || e || null);
                return 'dodge';
            }
            if (!dmg) return 'graze'; // 弾: 灯は へらない
            if (!this.hurtPlayer(dmg)) return '';
            if (e && (FOES[e.t].boss || FOES[e.t].duel)) { p.vx = (p.x >= e.x ? 1 : -1) * 430; p.vy = Math.min(p.vy, -330); g.stop = Math.max(g.stop, 0.12); const M = MAT[e.t] || MAT.boss1; g.fx.push({ k: 'sw', x: p.x, y: p.y - 24, r: 62, hi: '#ffd0c0', lo: M[1], sh: M[2], sd: 3, life: 0.35, max: 0.35 }); }
            return 'hit';
        },
        // ---------------- むしが出てくる ----------------
        // ---------------- むしが出てくる（2026-12-05 作り直し・時間ではなく じゅんばん） ----------------
        //   g.ladder の じゅんに 強いむし・ぬしが 1体ずつ。たおすと 少し休んで 次。さいごの 底の主を たおすと 夜明け
        //   場所は じゅんばんで かわる（g.stageArea）。ざこは 強いむし・ぬしと たたかっている間に ときどき（5ひきまで）と、ぬしや くもや はちが よぶ
        makeLadder() { // 難しさごとの ROSTER から: 場所ごとに強敵1体・とちゅうのぬし（場所1か2）・さいごのぬし
            const R = this.roster(), out = [], mid = Math.random() < 0.5 ? 0 : 1;
            R.tiers.forEach((L, ai) => { out.push({ t: L[Math.floor(Math.random() * L.length)], ai }); if (ai === mid) out.push({ t: R.mid, ai }); if (ai === 2) out.push({ t: R.last, ai }); });
            return out;
        },
        spawn(dt) {
            const g = this.g, v = this.view, cam = this.camX(); if (g.tut || g.spawnT > 1e8) return;
            const alive = g.foes.filter(e => !e.dead), big = alive.find(e => FOES[e.t].duel || FOES[e.t].boss);
            if (g.evt) { this.evtStep(dt, alive); return; }
            if (!big) {
                if (!g.ladder) { g.ladder = this.makeLadder(); g.plan = this.rollEvent(Math.random() * 100); }
                if (g.stage >= g.ladder.length) return;
                g.duelRest -= dt; if (g.duelRest > 0) return;
                const L = g.ladder[g.stage];
                if (L.ai !== (g.stageArea || 0)) { g.stageArea = L.ai; g.duelRest = 3; return; } // つぎの場所へ（景色が かわる間 まつ）
                if (g.plan && g.plan.at <= g.stage) { const id = g.plan.id; g.plan = null; this.evtStart(id); return; } // 🤫
                g.stage++;
                if (FOES[L.t].boss) { this.addFoe(L.t, this.edgeX(cam, v)); g[L.t] = true; if (FOES[L.t].fin) g.fin = L.t; this.banner(FOES[L.t].name, lore(L.t).ep); return; }
                g.duelN = Math.max(g.duelN || 0, (g.stage - 1) * STEP); this.spawnDuel(L.t);
                return;
            }
            g.mobT -= dt; if (g.mobT > 0) return;
            g.mobT = rnd(12, 19) * this.dif().cd / Math.sqrt(this.net ? this.net.n : 1); // 👥 人数が多いと ざこも 多い・2026-12-06 少し へらす（前は 9〜15・5ひきまで）
            const room = MOB_MAX - this.mobCount(false); if (room <= 0) return; // 🐛 自然に出る ざこは MOB_MAX まで（よばれた ざこは 数えない）
            const st = (g.stage || 0) * STEP, pool = ['crawl', 'crawl'].concat(st >= 2 ? ['hop'] : [], st >= 3 ? ['lance', 'wing'] : [], st >= 6 ? ['shell'] : []);
            const n = 1 + (Math.random() < 0.25 + 0.15 * (g.areaI || 0) ? 1 : 0) + ((g.areaI || 0) >= 2 && Math.random() < 0.2 ? 1 : 0);
            for (let i = 0; i < Math.min(n, room); i++) this.addFoe(pool[Math.floor(Math.random() * pool.length)], this.edgeX(cam, v));
        },
        // ---------------- 🤫 めったに起きない出来事 ----------------
        rollEvent(r) { for (const id in EVENTS) { const E = EVENTS[id]; if ((r -= E.p) < 0) return { id, at: E.at[0] + Math.floor(Math.random() * (E.at[1] - E.at[0] + 1)) }; } return null; },
        evtStart(id) {
            const g = this.g, E = EVENTS[id], v = this.view; g.evt = { id, left: E.n || 0, t: 0, cd: 0.6 };
            const R = this.roster(), A = R.tiers.slice(0, (g.stageArea || 0) + 2).flat(); for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [A[i], A[j]] = [A[j], A[i]]; }
            (E.big ? E.big(A, R, ROSTER[g.diff ? g.diff - 1 : 1]) : []).forEach((t, i) => {
                const n = g.duelN, e = FOES[t].duel ? this.spawnDuel(t) : this.addFoe(t, 0); g.duelN = n; e.ev = id; e.hp = e.max = Math.round(e.hp * E.hp); e.cd = 1.2 + i * 1.1;
                const cam = this.camX(); if (!FOES[t].hang) e.x = clamp(i % 2 ? cam + v.w + 40 : cam - 40, 30 + i * 30, WORLD_W - 30 - i * 30);
            });
            if (E.flee) { const e = this.makeElite(this.addFoe('crawl', clamp(g.p.x + (g.p.x < WORLD_W / 2 ? 330 : -330), 60, WORLD_W - 60))); e.hp = e.max = Math.round(150 * this.dif().hp * this.netK()); e.ev = id; e.flee = 1; }
            this.banner(E.name, E.sub); g.bannerT = 4.2; g.flash = 0.8; sfx('boss', { gap: 0 });
        },
        evtStep(dt, alive) {
            const g = this.g, V = g.evt, E = EVENTS[V.id], mine = alive.filter(e => e.ev), mobs = mine.filter(e => !FOES[e.t].duel && !FOES[e.t].boss); V.t += dt; V.cd -= dt;
            if (V.left > 0 && V.cd <= 0 && V.t > 1.6 && mobs.length < E.cap) {
                V.cd = E.gap; V.left--; const t = E.pool[Math.floor(Math.random() * E.pool.length)], e = this.addFoe(t, this.edgeX(this.camX(), this.view)); e.ev = V.id; e.hp = e.max = Math.round(FOES[t].hp * 0.9 * this.dif().hp * this.netK()); e.cd = rnd(0.3, 1.4);
            }
            if (E.flee && V.t > E.flee && mine.length) { for (const e of mine) { e.dead = true; this.puff(e.x, e.y - e.r, 16, '#ffd76a'); } g.evt = null; g.duelRest = 4; g.bannerT = 2.6; g.bannerText = g.bannerKey = '光は闇に消えた'; g.bannerSub = ''; return; }
            if (V.left <= 0 && !mine.length && V.t > 1) { g.evt = null; g.evDone = V.id; g.duelRest = BOSS_REST; this.gainRare(V.id); }
        },
        gainRare(id) {
            const g = this.g, p = g.p, mid = this.rollEv(id), K = MARKS[mid]; if (!K) return; const got = this.gainMark(mid);
            g.flash = 0.7; sfx('clear', { gap: 0 }); for (let i = 0; i < 26; i++) g.fx.push({ k: 'rise', x: p.x + rnd(-60, 60), y: p.y - rnd(0, 90), life: rnd(0.7, 1.6), max: 1.6, col: '#ffe9a8' }); g.fx.push({ k: 'sw', x: p.x, y: p.y - 26, r: 130, hi: '#fff0b8', lo: '#a07a30', sh: 'c', sd: 5, life: 0.7, max: 0.7 });
            if (got) { g.bannerT = 6; g.bannerText = g.bannerKey = `${K.icon} ${K.name}のしるし`; g.bannerSub = K.desc; if (this.isGuest()) g.texts.push({ x: p.x, y: p.y - 96, text: `${K.icon} ${K.name}のしるし`, col: '#ffe9a8', life: 4, size: 22 }); }
            else { if (p.hp > 0) p.hp = p.maxHp; g.bannerT = 3.2; g.bannerText = g.bannerKey = '静けさが戻った'; g.bannerSub = '全ての灯がともった'; }
        },
        // 🌟 逃げるむし: 近づくと走る・壁ぎわでは とびこえる
        fleeStep(e, dt) {
            const p = this.g.p, dx = e.x - p.x, d = Math.abs(dx), away = dx >= 0 ? 1 : -1, wall = (away > 0 && e.x > HI - 110) || (away < 0 && e.x < LO + 110), air = e.y < GROUND - 1;
            if (!air) { if (wall && d < 210) { e.vy = -860; e.vx = -away * 560; e.face = -away; sfx('jump'); } else { e.face = away; e.vx = away * (d < 420 ? 335 : 90); if (wall) e.vx = 0; } }
            if (Math.random() < 0.4) this.g.fx.push({ k: 'rise', x: e.x + rnd(-14, 14), y: e.y - rnd(0, 26), life: 0.7, max: 0.7, col: '#ffe27f' });
        },
        // 🤫 ひみつのしるしの力（それぞれの画面で動かす）: g.mine = 影の追い打ち echo・光る虫 bug・光の槍 spear
        updateMine(dt) {
            const g = this.g, L = g.mine; if (!L || !L.length) return; const hit = (q, d, col) => { this.hurtFoe(q, d, SUP, col); g.fx.push({ k: 'slash', x: q.x, y: q.y - q.r, face: 1, life: 0.16, max: 0.16, col, big: true }); };
            for (const o of L) {
                o.life -= dt;
                if (o.k === 'burn') { if (o.e.dead || !g.foes.includes(o.e)) { o.life = 0; continue; } if ((o.tk -= dt) <= 0) { o.tk = 0.5; this.hurtFoe(o.e, o.dps * 0.5, SUP, '#ffb070'); } continue; } // 🔥 燃える
                if (o.k === 'echo') { if (o.life <= 0 && !o.e.dead && !o.e.hide && g.foes.includes(o.e)) hit(o.e, o.dmg, '#b9a4ff'); continue; }
                const near = q => !q.dead && !q.hide && Math.abs(q.x - o.x) < q.r + o.r && o.y > q.y - q.r * 2.2 - o.r && o.y < q.y + o.r;
                if (o.k === 'bug') { let T = null; for (const q of g.foes) if (!q.dead && !q.hide && (!T || Math.hypot(q.x - o.x, q.y - o.y) < Math.hypot(T.x - o.x, T.y - o.y))) T = q; if (T) { const w = Math.atan2(midY(T) - o.y, T.x - o.x) - o.a; o.a += clamp(Math.atan2(Math.sin(w), Math.cos(w)), -9 * dt, 9 * dt); } o.vx = Math.cos(o.a) * 520; o.vy = Math.sin(o.a) * 520; }
                o.x += o.vx * dt; o.y += o.vy * dt; if (o.k === 'bug' && o.y > GROUND - 6) o.y = GROUND - 6;
                for (const q of g.foes) if (near(q) && !o.hit.has(q)) { o.hit.add(q); hit(q, o.dmg, o.k === 'spear' ? '#ffe9a8' : '#c8ffb0'); if (o.k === 'bug') { o.life = 0; break; } }
            }
            g.mine = L.filter(o => o.life > 0);
        },
        addMine(o) { const g = this.g; (g.mine || (g.mine = [])).push(Object.assign({ hit: new Set(), r: 12 }, o)); },
        aroundHit(R, dmg, stun, col) { const g = this.g, p = g.p; for (const q of g.foes.slice()) { if (q.dead || q.hide || Math.abs(q.x - p.x) > R + q.r || Math.abs(q.y - p.y) > R + 40) continue; if (dmg) this.hurtFoe(q, dmg, SUP, col); if (stun && !q.dead) { q.stun = Math.max(q.stun || 0, FOES[q.t].boss ? stun * 0.6 : stun); q.st = 'stun'; q.mv = null; this.netStun(q); } } },
        trio(k) { const p = this.g.p; if (!this.mk('x_trio') || p.fury > 0) return; (p.tri || (p.tri = {}))[k] = 1; if (p.tri.par && p.tri.mik && p.tri.back) { p.tri = null; p.fury = 12; this.g.flash = 0.5; sfx('level', { gap: 0 }); this.g.fx.push({ k: 'sw', x: p.x, y: p.y - 24, r: 110, hi: '#ffc0a0', lo: '#a03030', sh: 'f', sd: 9, life: 0.6, max: 0.6 }); } },
        drawMine(c, t) {
            for (const o of this.g.mine || []) {
                if (o.k === 'bug') { c.fillStyle = 'rgba(200,255,176,0.3)'; c.beginPath(); c.arc(o.x, o.y, 13, 0, 7); c.fill(); c.fillStyle = '#e8ffd8'; c.beginPath(); c.ellipse(o.x, o.y, 6, 4, o.a, 0, 7); c.fill(); c.strokeStyle = 'rgba(232,255,216,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - o.vx * 0.045, o.y - o.vy * 0.045); c.stroke(); }
                else if (o.k === 'burn') { const e = o.e; if (e.dead) continue; for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1, k = (t * 1.6 + i / 3) % 1; c.fillStyle = `rgba(255,${150 + i * 30},90,${(0.7 * (1 - k)).toFixed(2)})`; c.beginPath(); c.arc(e.x + Math.sin(a) * e.r * 0.6, e.y - e.r * (0.8 + k * 1.4), 3 + i * 1.5, 0, 7); c.fill(); } }
                else if (o.k === 'spear') { const d = Math.sign(o.vx), q = c.createLinearGradient(o.x - d * 150, 0, o.x + d * 40, 0); q.addColorStop(0, 'rgba(255,220,130,0)'); q.addColorStop(1, '#fff6d8'); c.fillStyle = q; c.beginPath(); c.moveTo(o.x - d * 150, o.y); c.lineTo(o.x - d * 8, o.y - 11); c.lineTo(o.x + d * 44, o.y); c.lineTo(o.x - d * 8, o.y + 11); c.fill(); }
            }
            const p = this.g.p; if (p.fury > 0 && p.hp > 0) { c.strokeStyle = `rgba(255,120,90,${0.4 + Math.sin(t * 12) * 0.2})`; c.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; c.beginPath(); c.arc(p.x, p.y - 22, 32, a, a + 1.2); c.stroke(); } }
        },
        // 🐛 ざこの数（sum: ぬしが よんだ ざこ か）。強いむし・ぬしは 数えない
        mobCount(sum) { return this.g.foes.filter(e => !e.dead && !FOES[e.t].duel && !FOES[e.t].boss && !!e.sum === sum).length; },
        // ぬしが ざこを よぶ: SUMMON_MAX まで（多いときは よばない → null）
        summon(type, x) { if (this.mobCount(true) >= SUMMON_MAX) return null; const e = this.addFoe(type, x); e.sum = true; return e; },
        makeElite(e) { e.elite = true; e.hp = e.max = e.hp * 5; e.r = e.r * 1.35; return e; },
        edgeX(cam, v) {
            const L = cam - 50, R = cam + v.w + 50, okL = L > 20, okR = R < WORLD_W - 20;
            return (okL && (!okR || Math.random() < 0.5)) ? L : okR ? R : rnd(20, WORLD_W - 20);
        },
        addFoe(type, x) {
            const F = FOES[type], g = this.g, hp = Math.round(F.hp * (F.boss || F.duel ? 1 : 1 + (g.stage || 0) * 0.3 * STEP) * (F.boss || F.duel ? 1 : this.dif().hp) * this.netK()); // 2026-12-05 強いむし・ぬしの体力 ×2・👥 人数で 強く
            const e = { t: type, r: F.r, x: clamp(x, 20, WORLD_W - 20), y: F.fly ? GROUND - rnd(120, 260) : GROUND, vx: 0, vy: 0, hp, max: hp, face: x < g.p.x ? 1 : -1, turnT: 0, st: 'walk', stT: 0, stun: 0, hit: {}, flash: 0, cd: rnd(0.5, 2), anim: Math.random() * 6, phase: 0, wp: Math.random() * 6, sq: 0, slowT: 0 };
            if (F.boss === 2) e.y = GROUND - 170;
            e.id = g.fid = (g.fid || 0) + 1;
            g.foes.push(e); return e;
        },
        banner(name, sub) { const g = this.g; g.bannerT = 3; g.bannerText = g.bannerKey = name; g.bannerSub = sub || ''; sfx('alarm', { gap: 0 }); }, // sub: 名前の下の1行（bannerKey と同じ文の間だけ出す）
        updateFoes(dt) {
            const g = this.g, me = g.p; this._meP = me; this._meG = g;
            for (const e of g.foes) {
                if (e.dead) continue;
                // 👥 みんなで: むしは いちばん近い 灯もりを ねらう（その間だけ g.p を その人に）
                if (this.net) { const T = this.targetOf(e); e.tgt = T.seat; g.p = T; }
                if (e.st !== e._pst) this.markAtk(e); // ⚔ わざごとに 1回: いまの ようすに なった 時間
                try { this.foeStep(e, dt); } finally { g.p = me; }
            }
            // 2026-12-06「mob同士の当たり判定を無くして重なるように」: むしどうしは おしあわない
            g.foes = g.foes.filter(e => !e.dead);
            if (g.bannerT > 0) g.bannerT -= dt;
        },
        foeStep(e, dt) {
            const g = this.g, p = g.p;
            {
                const F = FOES[e.t], slow = e.slowT > 0 ? 0.5 : 1; e.slowT = Math.max(0, (e.slowT || 0) - dt); if (e.brk > 0) e.brk -= dt; if (e.iv > 0) e.iv = e.stun > 0 ? 0 : Math.max(0, e.iv - dt);
                const mdt = e.slowT > 0 ? dt * 0.65 : dt; // 🕷 しるし: わざも おそく
                e.flash = Math.max(0, e.flash - dt); e.anim += dt; e.sq = Math.max(0, (e.sq || 0) - dt * 1.8);
                if (F.duel || F.boss) this.animFoe(e, dt);
                for (const k in e.hit) e.hit[k] -= dt;
                const dx = p.x - e.x, want = dx >= 0 ? 1 : -1;
                if (!e.mv) e.par = 0;
                if (e.stun > 0) { e.stun -= dt; e.mv = null; e.par = 0; if (F.duel || F.boss) e.hide = false; e.vx *= Math.pow(0.02, dt); e.x += e.vx * dt; if (e.stun <= 0) { e.st = 'walk'; e.stT = 0; } this.fall(e, dt); return; }
                if (e.dummy) { e.vx *= Math.pow(0.02, dt); e.x += e.vx * dt; this.fall(e, dt); return; } // チュートリアルの わらのむし（動かない）
                // 🔄 ふり向くのはおそい（その間に後ろからさせる）
                if (want !== e.face && (e.st === 'walk')) { e.turnT += dt; if (e.turnT >= F.turn) { e.face = want; e.turnT = 0; } } else e.turnT = 0;
                if (e.flee) this.fleeStep(e, dt);
                else if (F.duel) this.duel(e, mdt, F);
                else if (F.boss === 1) this.boss1(e, mdt);
                else if (F.boss === 2) this.boss2(e, mdt);
                else if (F.boss) this.duel(e, mdt, F); // 💎 ほかのぬしは 強敵と同じしくみ
                else if (F.atk) this.melee(e, dt, F);
                else if (F.shoot) this.flyer(e, dt, F);
                else if (F.hop) this.hopper(e, dt, F);
                else e.vx = e.face * F.spd;
                const wasAir = e.y < GROUND;
                e.x += e.vx * dt * slow; this.inWall(e, 14, dt);
                e.wp += Math.abs(e.vx) * dt * slow * 0.12;
                if (!F.fly) { this.fall(e, dt); if (wasAir && e.y >= GROUND) e.sq = 0.22; }
                // 2026-12-05「敵の通常攻撃を無くして」→ 体に ふれても いたくない（わざだけ）
            }
        },
        // 🪨 足場をたたく（2026-12-05: 「地面でしか攻撃してこない敵は 足場を攻撃するか、足場を落とすように」）
        //   灯もりが 足場の上にいて、その下に 地面のむし（とばない・はねない）がいると、足場を たたく。PLAT_HP 秒で 足場が落ちて、5秒で もどる
        // 🌋 地形（2026-12-07「地形変化」）: g.ter = { k 0 溶岩 / 1 奈落, w のこりの予告, W 予告の長さ, t のこり秒, segs [[x1, x2]], pl [[x, y, 幅]] 出てくる足場, isle }。host が作って dp_snap で配り、当たりはそれぞれの画面で見る
        setTer(e, k, segs, pl, sec, isle) {
            const g = this.g; g.ter = { k, w: e.stD, W: e.stD, t: sec, segs, pl, isle: isle ? 1 : 0, src: e };
            if (!g.platSt) g.platSt = PLATS.map(() => ({ hit: 0, down: 0 }));
            for (const P of g.platSt) { P.hit = 0; P.fall = 0; P.down = isle ? e.stD + sec : 0; }
        },
        // 🧱 大きな壁: g.wall = { lo, hi 動ける はば, w のこりの予告, W, t のこり秒, src }。dp_snap で配る
        setWall(e, sec) { const m = WORLD_W / 2, L = e.x < m; this.g.wall = { lo: L ? 0 : m + 34, hi: L ? m - 34 : WORLD_W, w: e.stD, W: e.stD, t: sec, sec, src: e }; },
        updateWall(dt) {
            const g = this.g, A = g.wall;
            if (A) {
                if (!this.isGuest()) { const e = A.src, M = e && e.mv && e.mv.m; if (!e || e.dead || !g.foes.includes(e) || (A.w > 0 && !(M && M.kind === 'gate'))) g.wall = null; }
                if (g.wall) { if (A.w > 0) { if ((A.w -= dt) <= 0) sfx('bigboom', { gap: 0 }); } else if ((A.t -= dt) <= 0 && !this.isGuest()) { g.wall = null; this.puff(WORLD_W / 2, GROUND - 30, 20, '#8d8474'); sfx('boom'); } }
            }
            this.bounds();
        },
        bounds() { const A = this.g && this.g.wall, on = A && A.w <= 0; LO = on ? A.lo : 0; HI = on ? A.hi : WORLD_W; },
        inWall(q, pad, dt) { if (this.g && q === this.g.p && (q.x < LO - 60 || q.x > HI + 60)) q.inv = Math.max(q.inv || 0, 0.35); if (q.x < LO + pad) q.x = LO ? Math.min(LO + pad, q.x + 1500 * dt) : pad; else if (q.x > HI - pad) q.x = HI < WORLD_W ? Math.max(HI - pad, q.x - 1500 * dt) : WORLD_W - pad; },
        dropPlats(sec) { const g = this.g; if (!g.platSt) g.platSt = PLATS.map(() => ({ hit: 0, down: 0 })); g.platSt.forEach((P, i) => { const [x, y, w] = PLATS[i]; P.down = sec; P.fall = 0; P.hit = 0; this.puff(x + w / 2, y + 6, 10, '#7d7058'); }); },
        terPl() { const T = this.g && this.g.ter; return T && T.pl.length && T.W - T.w > 0.45 ? T.pl : []; },
        terBad(x, y, soon) { const T = this.g.ter; return !!(T && (soon || T.w <= 0) && y >= GROUND - 2 && T.segs.some(([a, b]) => x > a + 4 && x < b - 4)); },
        terHurt() { const p = this.g.p; if (p.hp <= 0 || p.inv > 0 || p.dodgeT > 0 || p.lungeT > 0 || !p.onGround || !this.terBad(p.x, p.y)) return; this.hurtPlayer(1); p.vy = -620; p.onGround = false; p.airJ = 1; this.puff(p.x, GROUND - 4, 14, this.g.ter.k ? '#8d78d8' : '#ff9a4a'); },
        updateTer(dt) {
            const g = this.g, T = g.ter; if (!T) return;
            if (!this.isGuest()) {
                const e = T.src, M = e && e.mv && e.mv.m, cast = M && TERK.has(M.kind);
                if (!e || e.dead || !g.foes.includes(e) || (T.w > 0 && !cast)) { g.ter = null; if (T.isle) for (const P of g.platSt || []) P.down = Math.min(P.down, 0.6); return; } // とちゅうでひるませる・たおすと もとにもどる
            }
            if (T.w > 0) { T.w -= dt; if (T.w <= 0 && !this.isGuest()) this.hurtMobs(T.src, T.segs.map(([a, b]) => ({ k: 'rect', x1: a, x2: b, y1: GROUND - 20, y2: GROUND }))); return; }
            T.t -= dt; if (T.t <= 0) { if (!this.isGuest()) g.ter = null; return; }
            this.terHurt();
            if (this.isHost()) for (const b of this.bots()) if (b.hp > 0) this.asBot(b, () => { this.terHurt(); if (b.hp <= 0) { b.hp = 0; b.downed = true; } });
        },
        platDown(i) { const S = this.g && this.g.platSt; return !!(S && S[i] && S[i].down > 0); },
        updatePlats(dt) {
            const g = this.g, p = g.p; if (!g.platSt) g.platSt = PLATS.map(() => ({ hit: 0, down: 0 }));
            PLATS.forEach(([x, y, w], i) => {
                const P = g.platSt[i];
                if (P.down > 0) { P.down -= dt; P.fall = (P.fall || 0) + dt; if (P.down <= 0) { P.down = 0; P.hit = 0; } return; }
                if (g.ter) { P.hit = 0; return; } // 🌋 地形が変わっている間は、足場をたたかない
                const on = !g.tut && this.players().some(q => q.hp > 0 && q.onGround && Math.abs(q.y - y) < 2 && q.x > x - 4 && q.x < x + w + 4); // 👥 だれかが 乗っていれば
                const under = on ? g.foes.filter(e => !e.dead && !e.hide && !(e.stun > 0) && !FOES[e.t].fly && !FOES[e.t].hop && e.y >= GROUND - 2 && e.x > x - 30 && e.x < x + w + 30) : [];
                if (!under.length) { P.hit = Math.max(0, P.hit - dt * 0.5); return; }
                P.hit += dt * (1 + 0.5 * (under.length - 1));
                for (const e of under) if (Math.random() < dt * 4) { e.sq = 0.3; this.puff(clamp(e.x, x + 6, x + w - 6), y + 20, 2, '#7d7058'); }
                if (P.hit >= PLAT_HP) { P.down = 5; P.fall = 0; P.hit = 0; g.shake = Math.max(g.shake, 7); sfx('boom'); this.puff(x + w / 2, y + 6, 16, '#7d7058'); }
            });
        },
        // ---------------- ⚔ 強いむし: 動き ----------------
        spawnDuel(t0) {
            const g = this.g, v = this.view, cam = this.camX(), recent = g.recentDuel || [], all = DUEL_POOL[g.areaI || 0];
            let pool = all.filter(t => !recent.includes(t)); if (!pool.length) pool = all.filter(t => t !== recent[recent.length - 1]);
            const t = t0 || pool[Math.floor(Math.random() * pool.length)] || 'mantis';
            const e = this.addFoe(t, this.edgeX(cam, v)); g.lastDuel = t; g.recentDuel = recent.concat(t).slice(-2); g.duelN = (g.duelN || 0) + 1;
            // 出るたびに強く: 体力 +30%・速さ +5%・かまえが短く・わざを つなげる・3回目からは わざが ふえる
            const tk = g.duelN - 1; e.tier = g.duelN; e.spdK = 1 + 0.04 * Math.min(tk, 10); e.hp = e.max = Math.round(e.hp * (1 + 0.15 * tk));
            e.name = (t0 ? '' : TIER_NAME[Math.min(tk, TIER_NAME.length - 1)]) + FOES[t].name; // じゅんばんの ときは みんな ちがう むしなので 名前は そのまま
            if (FOES[t].hang) { e.y = HANG; e.x = clamp(g.p.x + (Math.random() < 0.5 ? -1 : 1) * 260, 60, WORLD_W - 60); }
            if (FOES[t].hover) e.y = HOVER;
            e.cd = 1.2; this.banner('⚔ ' + e.name, lore(t).ep);
            return e;
        },
        // 1つのわざを 1だんずつ すすめる
        nextStep(e) {
            const g = this.g; e.mv.i++;
            const S = e.mv.m.steps[e.mv.i];
            const tk = (e.tier || 1) - 1;
            if (!S) { e.mv = null; e.st = 'walk'; e.pose = 'walk'; e.cd = Math.random() < Math.min(0.6, 0.25 + 0.1 * tk) ? 0.05 : rnd(0.1, 0.3) * (1 - 0.12 * (g.areaI || 0)) * Math.max(0.4, 1 - 0.08 * tk) * this.bk(e).cd; if (g.evt) e.cd += 0.45 * (g.foes.filter(q => !q.dead && (FOES[q.t].duel || FOES[q.t].boss)).length - 1); return; } // 2026-12-05 攻撃を 多く
            e.st = S.st; e.pose = S.pose; e.stT = e.stD = S.d * (S.st === 'wind' ? Math.max(e.mv.m.big ? 0.72 : 0, Math.max(0.62, 1 - 0.04 * tk) * (g.areaI >= 2 ? 0.92 : 1) * this.bk(e).wind) : S.st === 'rec' ? 0.8 : 1); e.hitDone = false;
            if (S.init) S.init(this, e, g.p);
            if (S.st === 'act' && S.all && S.zone) this.hurtMobs(e, S.zone(e, g.p)); // 無差別: ざこにも 当たる
            if (S.st === 'wind') sfx('wind');
            if (S.st === 'act') e.sq = 0.18;
            if (S.st === 'act') this.strikeFx(e);
            if (S.arc) g.fx.push({ k: 'arc', x: e.x + e.face * (e.r + 34), y: e.y - 44, face: e.face, r: 72 + (S.arc - 1) * 18, life: 0.2, max: 0.2, col: '#efe6cf', two: S.arc === 2 });
        },
        duel(e, dt, F) {
            const g = this.g, p = g.p, dist = Math.abs(p.x - e.x), want = p.x >= e.x ? 1 : -1;
            if (!e.mv) {
                e.pose = 'walk';
                const sp = F.spd * (e.spdK || 1);
                if (F.hang) {
                    if (e.y > HANG + 40) { e.mv = { m: CLIMB, i: -1 }; this.nextStep(e); return; }
                    const tx = p.x + Math.sin(e.anim * 0.9) * 90; e.vx += (clamp(tx - e.x, -1, 1) * sp - e.vx) * Math.min(1, dt * 3);
                    e.y += (HANG + Math.sin(e.anim * 2) * 6 - e.y) * Math.min(1, dt * 3); e.face = want;
                } else if (F.hover) { // はりばち: 少し はなれて うかぶ
                    if (e.y > HOVER + 60) { e.mv = { m: RISE, i: -1 }; this.nextStep(e); return; }
                    const side = e.x >= p.x ? 1 : -1, tx = clamp(p.x + side * 170, LO + 40, HI - 40); e.vx += (clamp(tx - e.x, -1, 1) * Math.min(sp, Math.abs(tx - e.x) * 4) - e.vx) * Math.min(1, dt * 3);
                    e.y += (HOVER + Math.sin(e.anim * 2.4) * 10 - e.y) * Math.min(1, dt * 3); e.face = want;
                } else e.vx = dist > 160 ? e.face * sp : dist < 70 ? -e.face * sp * 0.7 : 0;
                e.cd -= dt;
                if (e.cd <= 0 && (F.hang || F.hover || e.face === want)) {
                    if (!this.pickMove(e, dist)) e.cd = 0.15;
                }
                return;
            }
            this.runMove(e, dt, want);
        },
        // わざを えらぶ: 今 つかえる もの（きょり・強さ・体力）から。前の わざと その前の わざは 出にくい
        canMove(e, m, dist) { return (m.tier == null || (e.tier || 1) >= m.tier) && (m.min == null || dist >= m.min) && (m.max == null || dist <= m.max) && (!m.big || (!this.g.ter && !(TERK.has(m.kind) && this.g.wall) && !this.g.foes.some(q => q !== e && !q.dead && q.mv && q.mv.m.big) && (FOES[e.t].boss || e.hp <= e.max * BIG_HP) && this.g.t >= (e.bigAt || 0))) && !(m.kind === 'pull' && this.g.ter) && (!m.cond || m.cond(this, e)); },
        pickMove(e, dist) {
            const g = this.g, opts = MOVES[e.t].filter(m => this.canMove(e, m, dist)); if (!opts.length) return false;
            const up = isUp(g.p), wt = m => m.w * (m.air ? (up ? 4 : 0.5) : 1) * (m === e.lastMv ? 0.15 : m === e.lastMv2 ? 0.5 : 1); // 🪨 足場の上・空中の相手には とどく わざを
            let r = Math.random() * opts.reduce((a, m) => a + wt(m), 0), pick = opts[0];
            for (const m of opts) { r -= wt(m); if (r <= 0) { pick = m; break; } }
            e.mv = { m: pick, i: -1 }; e.lastMv2 = e.lastMv; e.lastMv = pick;
            if (pick.big) { e.bigAt = g.t + (FOES[e.t].boss ? BOSS_GAP : BIG_GAP); g.bannerT = 1.6; g.bannerText = '⚠ ' + pick.name; sfx('alarm', { gap: 0 }); }
            this.nextStep(e); return true;
        },
        hurtMobs(e, zs) { for (const q of this.g.foes) if (q !== e && !q.dead && !q.tut && !FOES[q.t].duel && !FOES[q.t].boss && zs.some(z => this.zoneHit(z, q))) this.hurtFoe(q, 25, '', '#c9b8ff'); },
        breakIv(e) { const g = this.g; e.iv = 0; e.stun = Math.max(e.stun || 0, IV_STUN); e.st = 'stun'; e.mv = null; g.shake = Math.max(g.shake, 10); g.fx.push({ k: 'ring', x: e.x, y: midY(e), life: 0.45, max: 0.45, col: '#ffe9a8' }); this.puff(e.x, midY(e), 22, '#ffe9a8'); sfx('boss', { gap: 0 }); this.netStun(e); },
        // 🌪 すいこむ わざ: それぞれの 画面で 自分の 灯もりだけ
        foePull(dt) { const p = this.g.p; if (p.hp <= 0 || p.dodgeT > 0 || p.lungeT > 0) return; for (const e of this.g.foes) { const S = e.mv && !e.dead && !(e.stun > 0) && e.mv.m.steps[e.mv.i]; if (S && S.pull && Math.abs(e.x - p.x) > 8 && Math.abs(e.x - p.x) < 560) p.x = clamp(p.x + Math.sign(e.x - p.x) * S.pull * dt, LO + 16, HI - 16); } },
        // わざを すすめる（強いむし・ぬし）
        runMove(e, dt, want) {
            const p = this.g.p, S = e.mv.m.steps[e.mv.i];
            e.stT -= dt;
            if (S.track && e.stT > e.stD * 0.25) e.face = want;
            if (S.vx != null) e.vx = S.vx * e.face * (e.spdK || 1); else if (S.st !== 'air') e.vx *= Math.pow(0.0004, dt);
            if (S.tick) S.tick(this, e, p, dt);
            if (S.dmg && this.hitNow(e)) { e.mv = null; return; }
            const done = S.land ? (e.y >= GROUND - 0.5 && e.vy >= 0 && e.stD - e.stT > 0.08) || e.stT <= -1 : e.stT <= 0;
            if (done && e.mv) this.nextStep(e);
        },
        zoneHit(z, p) {
            if (z.k === 'rect') return p.x + 9 > z.x1 && p.x - 9 < z.x2 && p.y > z.y1 && p.y - 32 < z.y2;
            if (z.k === 'arc') { for (let i = 0; i <= 24; i++) { const u = lerp(z.u0 || 0, 1, i / 24), [x, y] = arcAt(z, u); if (Math.hypot(p.x - x, p.y - 26 - (y - z.up)) < z.r) return true; } return false; }
            if (z.k === 'ray') { const px = p.x - z.x, py = p.y - 16 - z.y, ca = Math.cos(z.ang), sa = Math.sin(z.ang), t = clamp(px * ca + py * sa, 0, z.len); return Math.hypot(px - ca * t, py - sa * t) < (z.hw || 16); }
            if (z.k === 'land') return Math.abs(p.x - z.x) < z.w && p.y > GROUND - 40;
            if (z.k === 'circ') return Math.hypot(p.x - z.x, p.y - 26 - z.y) < z.r;
            if (z.k === 'out') return Math.abs(p.x - z.x) > z.r; // 光の 帯の 外
            return false;
        },
        isWarn(e) { return !(e.stun > 0) && (e.st === 'wind' || (FOES[e.t].boss && !e.mv && /wind$|^roar$|^call$/.test(e.st))); }, // ❗ かまえ中
        // 体の形を ポーズへ なめらかに（攻撃のときは すばやく）
        animFoe(e, dt) {
            const bd = BODY(e.t), D = DPOSE[bd]; if (!D) return;
            const T = D[e.stun > 0 ? 'stun' : FOES[e.t].boss && !e.mv ? e.st : e.pose || 'walk'] || D.walk, quick = e.st !== 'walk' && ATK_ST.has(e.st); // ぬしの もとからの わざは st の名前が そのまま形
            if (!e.pa) { e.pa = Object.assign({}, T); if (T.fold != null) { e.pa.b = T.a || 0; e.pa.fb = T.fold || 0; } }
            const k = Math.min(1, dt * (quick ? 32 : 11)), k2 = Math.min(1, dt * (quick ? 16 : 7));
            for (const key in T) e.pa[key] += (T[key] - e.pa[key]) * k;
            if (T.fold != null) { e.pa.b += (e.pa.a - e.pa.b) * k2; e.pa.fb += (e.pa.fold - e.pa.fb) * k2; }
            if (this.isWarn(e)) { const tr = (1 - e.stT / (e.stD || 1)); e.pa.tr = Math.sin(e.anim * 50) * clamp(tr, 0, 1) * 1.2; } else e.pa.tr = 0;
            if (bd === 'centi') { // ⛓ 頭の通り道をおぼえる（体がついてくる）
                const hy = e.y - e.r * 0.62, H = e.hist || (e.hist = []); if (e.hide || e.pose === 'under') H.length = 0;
                if (!H.length || Math.hypot(H[0].x - e.x, H[0].y - hy) > 3) { H.unshift({ x: e.x, y: hy }); if (H.length > 140) H.pop(); }
            }
            if (BODY(e.t) === 'rhino') e.roll = (e.roll || 0) + (e.pose === 'roll' ? e.vx * dt / e.r : e.pose === 'curl' ? e.face * 16 * dt : 0);
        },
        // ⚔ 影返し: 見切りのあと すぐ さす → 敵の後ろへ とんで 大きな一撃（すきもつくる）
        counter(e) {
            const g = this.g, p = g.p, x0 = p.x, y0 = p.y; p.nCtr = (p.nCtr || 0) + 1;
            p.x = clamp(e.x - e.face * (e.r + 26), LO + 16, HI - 16); p.face = e.x >= p.x ? 1 : -1;
            if (e.y < GROUND - 60) { p.y = Math.max(GROUND - 300, e.y + 6); p.vy = -150; p.onGround = false; }
            p.vx = 0; p.ctrT = 0.32; p.inv = Math.max(p.inv, 0.45); p.atkT = 0; p.atkCD = 0.32; p.mikiriSrc = null; p.atkVar = 0;
            g.fx.push({ k: 'streak', x: x0, y: y0 - 18, x2: p.x, y2: p.y - 18, life: 0.3, max: 0.3 });
            for (let i = 1; i <= 4; i++) g.fx.push({ k: 'ghost', x: lerp(x0, p.x, i / 5), y: lerp(y0, p.y, i / 5), face: p.face, life: 0.25, max: 0.25, col: '#8fb8ff' });
            this.puff(x0, y0 - 16, 10, '#5f86c9');
            this.strike(e, ATK * CTR_K * this.might() * (this.ch().ctr || 1), 'counter');
            if (this.mk('sandking')) { // 🏜 しるし: 近くの 弾が きえる・ざこが ひるむ
                let n = 0; for (const o of g.orbs) if (o.foe && !o.dead && n < 24 && Math.hypot(o.x - p.x, o.y - p.y) < 380) { o.dead = true; n++; this.puff(o.x, o.y, 2, '#d8c490'); this.netCut(o); }
                for (const q of g.foes) if (!q.dead && !FOES[q.t].duel && !FOES[q.t].boss && Math.abs(q.x - p.x) < 260) { q.stun = Math.max(q.stun || 0, 0.9); q.st = 'stun'; this.netStun(q); }
                g.fx.push({ k: 'boom', x: p.x, y: p.y - 20, r: 260, life: 0.35, max: 0.35 });
            }
            if (!e.dead) { e.stun = Math.max(e.stun, FOES[e.t].boss ? 0.6 : 1.0); e.st = 'stun'; e.mv = null; this.netStun(e); }
            g.counters = (g.counters || 0) + 1; if (g.tut) g.tut.counter = (g.tut.counter || 0) + 1;
            g.fx.push({ k: 'arc', x: e.x, y: e.y - e.r, face: p.face, r: 62, life: 0.26, max: 0.26, col: '#cfe0ff', two: true, big: true, ell: true });
            g.stop = 0.05; g.shake = 11; g.flash = Math.max(g.flash, 0.35); g.zoom = 0.16; g.tint = 0.6; if (!e.dead || !FOES[e.t].duel) this.slowmo(SLOW);
            sfx('back', { gap: 0 });
        },
        // 📷 カメラ（2026-12-07「ぐらぐら動くので自分に合わせて固定」）: いつも自分が まん中。ゆれ・寄り・敵の方への ずれは なし。影返しなどで とんだ時だけ すばやく追いつく
        updateCam(dt) {
            const g = this.g, p = g.p, v = this.view; if (!v) return;
            g.zoom = 0; g.tint = Math.max(0, (g.tint || 0) - dt * 1.5);
            if (v.w >= WORLD_W) { g.cam = (WORLD_W - v.w) / 2; return; }
            if (this.net && p.hp <= 0) { g.cam = clamp(this.specX(dt) - v.w / 2, 0, WORLD_W - v.w); g.camPx = null; return; }
            g.spec = null;
            if (g.camPx != null && Math.abs(p.x - g.camPx) > 40) g.camOff = (g.camOff || 0) + g.camPx - p.x;
            g.camPx = p.x; g.camOff = Math.abs(g.camOff || 0) < 1 ? 0 : g.camOff * Math.exp(-dt * 14);
            g.cam = clamp(p.x + g.camOff - v.w / 2, 0, WORLD_W - v.w);
        },
        // 👁 みんなで たおれている間（2026-12-07）: ← → か 画面をなぞると 好きな所を見られる・攻撃で 次の仲間へ。何もしなければ 仲間を追う
        specX(dt) {
            const g = this.g, K = this.keys, v = this.view, half = v.w / 2, L = this.mates().filter(m => m.hp > 0);
            const S = g.spec || (g.spec = { x: g.p.x, seat: null, free: false, wait: 1.2 }), dir = (K.right ? 1 : 0) - (K.left ? 1 : 0);
            if (this.pressed('attack') && L.length) { const i = L.findIndex(m => m.seat === S.seat); S.seat = L[(i + 1) % L.length].seat; S.free = false; S.wait = 0; }
            if (dir) { S.free = true; S.x = clamp(S.x, half, WORLD_W - half) + dir * 900 * dt; }
            S.wait = Math.max(0, S.wait - dt);
            if (!S.free && S.wait <= 0 && L.length) { const m = L.find(q => q.seat === S.seat) || L.sort((a, b) => Math.abs(a.x - S.x) - Math.abs(b.x - S.x))[0]; S.seat = m.seat; S.x += (m.x - S.x) * Math.min(1, dt * 8); }
            S.x = clamp(S.x, half, WORLD_W - half); return S.x;
        },
        // ---------------- ⚔ 強いむし: 絵 ----------------
        drawDuel(c, e, F) {
            const x = e.x, y = e.y, r = e.r, f = e.face || 1, t = e.anim || 0, dead = e.st === 'dead', bd = BODY(e.t), P = e.pa || DPOSE[bd].walk, fl = e.flash > 0, warn = !dead && this.isWarn(e);
            e.warn = warn; e.ya = dead ? 0 : GROUND - y;
            // 地面の かげ
            if (!dead) { const k = clamp(1 - (GROUND - y) / 400, 0.25, 1); c.fillStyle = `rgba(0,0,0,${0.35 * k})`; c.beginPath(); c.ellipse(x, GROUND + 1, r * 1.5 * k, 4 + r * 0.04, 0, 0, 7); c.fill(); }
            // くもの 糸
            if (bd === 'spider' && !dead && y < GROUND - 4) { c.strokeStyle = 'rgba(210,205,225,0.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, (this._top || 0) - 60); c.lineTo(x, y - r * 1.4); c.stroke(); }
            const tk = F.duel ? Math.min(4, (e.tier || 1) - 1) : 0; // 強くなるほど 赤黒い もや
            if (tk > 0 && !dead) { const cy = y - r * 1.2, gl = c.createRadialGradient(x, cy, r * 0.3, x, cy, r * (2 + tk * 0.3)); gl.addColorStop(0, `rgba(150,50,45,${0.06 + 0.05 * tk})`); gl.addColorStop(1, 'rgba(150,50,45,0)'); c.fillStyle = gl; c.fillRect(x - r * 3.5, cy - r * 3.5, r * 7, r * 7); }
            // ⚡ 軽く（2026-12-06）: 赤く光る（shadowBlur）ときは、べつの紙に 1回 かいて 1まいで のせる（線ごとに かけると とても重い）
            const T = c.getTransform(), sc = Math.hypot(T.a, T.b) || 1, off = warn, box = r * (F.box || 10);
            let cc = c, oc = null, px = 0;
            if (off) {
                px = Math.max(16, Math.min(F.box ? 900 : 720, Math.ceil(box * sc))); oc = this._oc || (this._oc = document.createElement('canvas'));
                if (oc.width < px) oc.width = oc.height = px;
                cc = oc.getContext('2d'); cc.setTransform(1, 0, 0, 1, 0, 0); cc.clearRect(0, 0, px, px); const k = px / box; cc.setTransform(k, 0, 0, k, px / 2 - x * k, px * 0.7 - y * k);
            }
            cc.save();
            const sq = e.sq || 0;
            cc.translate(x + (P.tr || 0), y); cc.scale(f * (1 + sq * 0.4), 1 - sq * 0.35); cc.lineJoin = 'round';
            DeepArt.draw(cc, bd, e, P, fl, dead);
            cc.restore(); cc.shadowBlur = 0;
            if (off) { c.save(); c.shadowColor = 'rgba(255,80,60,0.9)'; c.shadowBlur = (5 + 10 * clamp(1 - e.stT / (e.stD || 1), 0, 1)) * sc; c.drawImage(oc, 0, 0, px, px, x - box / 2, y - box * 0.7, box, box); c.restore(); }
            if (dead) return;
            const top = y - r * ({ mantis: 3, hollow: 3.6, boss2: 2.7, boss3: 3.3, moth: 3 }[bd] || 2.5);
            if (e.stun > 0 || e.pose === 'dizzy') { c.strokeStyle = '#f0e6d0'; c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.8, top + Math.sin(a) * 4, 2.5, 0, 7); c.stroke(); } }
            if (warn) { c.fillStyle = '#ff7a6a'; c.font = `bold ${F.boss ? 28 : 22}px "DotGothic16", sans-serif`; c.textAlign = 'center'; c.fillText('!', x, top - 10 + Math.sin(t * 20) * 1.5); }
            if (e.par > 0) { c.strokeStyle = `rgba(203,180,255,${0.5 + Math.sin(t * 14) * 0.2})`; c.lineWidth = 2; c.beginPath(); c.arc(x + f * 12, y - 34, 34, f > 0 ? -1.2 : Math.PI - 1.2, f > 0 ? 1.2 : Math.PI + 1.2); c.stroke(); } // 🏮 受けの構え
        },
        fall(e, dt) { e.vy += GRAV * dt; e.y += e.vy * dt; if (e.y >= GROUND) { e.y = GROUND; e.vy = 0; } },
        // やりむし・こうらむし: 近づく → かまえる → 攻撃 → すき
        melee(e, dt, F) {
            const p = this.g.p, A = F.atk, dist = Math.abs(p.x - e.x);
            if (e.st === 'walk') {
                e.vx = dist > A.range * 0.8 ? e.face * F.spd : 0;
                e.cd -= dt;
                if (dist < A.range && e.cd <= 0 && (p.x - e.x) * e.face > 0) { e.st = 'wind'; e.stT = A.wind * this.dif().wind; e.vx = 0; sfx('wind'); }
            } else if (e.st === 'wind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'act'; e.stT = A.act; e.hitDone = false; e.vx = e.face * 260; } }
            else if (e.st === 'act') {
                e.vx *= Math.pow(0.01, dt);
                this.hitNow(e);
                if ((e.stT -= dt) <= 0 && e.st === 'act') { e.st = 'rec'; e.stT = A.rec; }
            } else if (e.st === 'rec') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.48, 1.08) * this.dif().cd; } }
        },
        // とびむし: ぴょんぴょん近づく。近いと しゃがんで（wind）→ とびかかる（act）→ 着地で すき（rec）（2026-12-05: 「雑魚にも攻撃モーション」）
        hopper(e, dt, F) {
            const p = this.g.p, dist = Math.abs(p.x - e.x), ground = e.y >= GROUND && e.vy >= 0;
            if (e.st === 'walk') {
                if (!ground) return;
                e.vx *= Math.pow(0.001, dt);
                if ((e.cd -= dt) > 0) return;
                if (dist < 300 && (p.x - e.x) * e.face > 0) { e.st = 'wind'; e.stT = 0.5; e.vx = 0; e.lx = p.x; sfx('wind'); }
                else { e.vy = -rnd(420, 560); e.vx = e.face * F.spd * 2.2; e.cd = rnd(0.6, 1.2); e.sq = 0.25; }
            } else if (e.st === 'wind') {
                e.vx = 0; if (e.stT > 0.18) e.lx = clamp(p.x, 14, WORLD_W - 14);
                if ((e.stT -= dt) <= 0) { const T = 0.56; e.vy = -GRAV * T / 2; e.vx = clamp((e.lx - e.x) / T, -720, 720); e.st = 'act'; e.stT = 0; e.hitDone = false; e.sq = 0.3; sfx('jump'); }
            } else if (e.st === 'act') {
                e.stT += dt;
                this.hitNow(e);
                if (e.stT > 0.1 && ground) { e.st = 'rec'; e.stT = 0.6; e.vx = 0; e.sq = 0.35; this.puff(e.x, GROUND - 3, 6, '#7d7058'); }
            } else if (e.st === 'rec') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.5, 1.0); } }
        },
        // はねむし: 少しはなれて飛び、弾をうつ。近いと 羽を上げて（wind）→ まっすぐ つっこむ（act）→ もどる（rec）
        flyer(e, dt, F) {
            const p = this.g.p, dx = p.x - e.x, want = 230;
            if (e.kind === 'dive') {
                const D = F.dive;
                if (e.st === 'wind') { e.vx *= Math.pow(0.05, dt); e.y += (GROUND - 200 - e.y) * Math.min(1, dt * 3); if (e.stT > 0.18) aimDive(e, p); e.face = Math.cos(e.dang) >= 0 ? 1 : -1; if ((e.stT -= dt) <= 0) { aimDive(e, p); e.st = 'act'; e.stT = D.act; e.hitDone = false; sfx('wind'); } }
                else if (e.st === 'act') {
                    const sp = Math.max(640, e.dlen / (D.act - 0.03)); e.vx = Math.cos(e.dang) * sp; e.y = clamp(e.y + Math.sin(e.dang) * sp * dt, GROUND - 300, GROUND - e.r);
                    this.hitNow(e);
                    if ((e.stT -= dt) <= 0) { e.st = 'rec'; e.stT = D.rec; }
                } else { e.vx *= Math.pow(0.02, dt); e.y += (GROUND - 170 - e.y) * Math.min(1, dt * 2); if ((e.stT -= dt) <= 0) { e.st = 'walk'; e.kind = ''; e.cd = F.shoot.cd * rnd(0.8, 1.2); } }
                return;
            }
            e.face = dx >= 0 ? 1 : -1;
            const tx = p.x - e.face * want, ty = GROUND - 170 + Math.sin(e.anim * 1.7) * 50;
            e.vx += (clamp(tx - e.x, -1, 1) * F.spd - e.vx) * dt * 2;
            e.y += (ty - e.y) * dt * 1.5;
            if (e.st === 'walk') { if ((e.cd -= dt) <= 0 && Math.abs(dx) < 520) { if (Math.abs(dx) < 380 && Math.random() < 0.5 && !this.g.tut) { e.kind = 'dive'; e.st = 'wind'; e.stT = F.dive.wind; aimDive(e, p); sfx('wind'); } else { e.st = 'wind'; e.stT = F.shoot.wind; } } }
            else if (e.st === 'wind' && (e.stT -= dt) <= 0) {
                const ang = Math.atan2(p.y - 24 - e.y, p.x - e.x);
                this.g.orbs.push({ x: e.x, y: e.y, vx: Math.cos(ang) * (this.g.tut ? 120 : 170), vy: Math.sin(ang) * (this.g.tut ? 120 : 170), r: 8, foe: true, life: 4, src: e });
                e.st = 'walk'; e.cd = F.shoot.cd * rnd(0.8, 1.2); sfx('shoot');
            }
        },
        setW(e, st, d) { e.st = st; e.stT = e.stD = d * this.bk(e).wind; e.vx = 0; sfx('wind'); }, // ぬしの かまえ（2026-12-07 難しさで長さが変わる。前は ぬしだけ同じだった）
        reapZ(e) { const f = e.face; return { k: 'rect', x1: f > 0 ? e.x : e.x - e.r - 110, x2: f > 0 ? e.x + e.r + 110 : e.x, y1: e.y - 90, y2: Math.min(GROUND, e.y + 170) }; }, // 底の主の鎌（赤い範囲と当たりを同じ数に）
        // 大あごの番人: 歩く → 突進 / とびかかり（着地の波）/ なぎはらい（パリィできる）
        boss1(e, dt) {
            const g = this.g, p = g.p, dist = Math.abs(p.x - e.x);
            if (e.mv) { this.runMove(e, dt, p.x >= e.x ? 1 : -1); if (!e.mv && e.st === 'walk') e.cd = rnd(0.4, 0.7); return; } // 💥 ふえた わざ
            if (e.st === 'walk') {
                e.vx = e.face * 120; e.cd -= dt;
                if (e.cd <= 0) {
                    if (Math.random() < BOSS_MV && this.pickMove(e, dist)) return;
                    const r = Math.random();
                    if (r < 0.16 && g.foes.filter(f => !f.dead && !FOES[f.t].boss && !FOES[f.t].duel).length < 3) this.setW(e, 'roar', 0.9); else if (dist < 260 && r < 0.38) this.setW(e, 'qwind', 0.75); else if (dist < 150 && r < 0.6) this.setW(e, 'swind', 0.7);
                    else if (r < 0.75) { this.setW(e, 'cwind', 0.8); e.face = p.x >= e.x ? 1 : -1; }
                    else this.setW(e, 'jwind', 0.5);
                }
            } else if (e.st === 'roar') { e.vx = 0; if ((e.stT -= dt) <= 0) { for (let i = 0; i < 3; i++) this.summon('crawl', e.x + (i - 1) * 70 - e.face * 40); g.shake = Math.max(g.shake, 6); e.st = 'walk'; e.cd = rnd(0.36, 0.6); } }
            else if (e.st === 'swind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'sweep'; e.stT = 0.25; e.hitDone = false; } }
            // 🌋 地ならし（2026-12-06 範囲攻撃）: まわり BOSS_AOE の 地面が ゆれる。とぶ・パリィ・回避で よける
            else if (e.st === 'qwind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'quake'; e.stT = 0.22; e.hitDone = false; g.shake = Math.max(g.shake, 12); sfx('boom'); this.puff(e.x, GROUND - 4, 24, '#7d7058'); g.fx.push({ k: 'boom', x: e.x, y: GROUND - 10, r: BOSS_AOE, life: 0.4, max: 0.4 }); } }
            else if (e.st === 'quake') {
                this.hitNow(e);
                if (e.st === 'quake' && (e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.4, 0.7); }
            }
            else if (e.st === 'sweep') {
                this.hitNow(e);
                if (e.st === 'sweep' && (e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.36, 0.65); }
            } else if (e.st === 'cwind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'charge'; e.stT = 1.1; e.hitDone = false; } }
            else if (e.st === 'charge') {
                e.vx = e.face * 560; if (Math.random() < 0.5) this.puff(e.x - e.face * e.r, e.y - 6, 1, '#6d5a4a');
                this.hitNow(e);
                if (e.st !== 'charge') { /* パリィで 止まった */ }
                else if ((e.face < 0 && e.x <= LO + 50) || (e.face > 0 && e.x >= HI - 50)) { e.st = 'stun'; e.stun = 1.4; e.vx = 0; g.shake = 10; sfx('boom'); }
                else if ((e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.36, 0.7); }
            } else if (e.st === 'jwind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'jump'; e.vy = -900; e.vx = clamp((p.x - e.x) * 1.1, -520, 520); } }
            else if (e.st === 'jump') {
                if (e.y >= GROUND && e.vy >= 0) {
                    e.st = 'land'; e.stT = e.stD = 0.15; e.hitDone = false; e.vx = 0; g.shake = 12; sfx('boom'); e.sq = 0.3; this.puff(e.x, GROUND - 4, 20, '#7d7058');
                    [-1, 1].forEach(dir => g.waves.push({ x: e.x + dir * e.r, dir, life: 1.2, hit: false, src: e }));
                }
            } else if (e.st === 'land') {
                this.hitNow(e);
                if (e.st === 'land' && (e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.42, 0.7); }
            }
        },
        // 底の主: 浮かぶ → 弾をおうぎに / 後ろに消えて切る（パリィできる）/ むしを呼ぶ
        boss2(e, dt) {
            const g = this.g, p = g.p;
            { const low = !e.mv && (e.st === 'bwind' || e.st === 'slash'); e.y += ((low ? GROUND - 105 : GROUND - 160 + Math.sin(e.anim * 1.3) * 30) - e.y) * Math.min(1, dt * (low ? 7 : 2)); } // 斬るときは下りてくる
            if (e.mv) { this.runMove(e, dt, p.x >= e.x ? 1 : -1); if (!e.mv && e.st === 'walk') e.cd = rnd(0.4, 0.7); return; } // 💥 ふえた わざ
            if (!e.half && e.hp < e.max * 0.5) { e.half = 1; this.banner(FOES[e.t].name, lore(e.t).half); g.flash = 0.4; g.shake = Math.max(g.shake, 10); this.puff(e.x, e.y, 24, '#ffcf7a'); } // 🔥 半分へると 抱えていた火が見える
            if (e.st === 'walk') {
                e.face = p.x >= e.x ? 1 : -1;
                e.vx = clamp(p.x - e.x, -1, 1) * 80 * (Math.abs(p.x - e.x) > 200 ? 1 : -0.5); e.cd -= dt;
                if (e.cd <= 0) { if (Math.random() < BOSS_MV && this.pickMove(e, Math.abs(p.x - e.x))) return; const r = Math.random(); if (r < 0.35) this.setW(e, 'fwind', 0.6); else if (r < 0.6) this.setW(e, 'nwind', 0.8); else if (r < 0.9) { this.setW(e, 'blink', 0.4); e.stT = e.stD = 0.4; } else this.setW(e, 'call', 0.8); }
            } else if (e.st === 'fwind') { if ((e.stT -= dt) <= 0) {
                const base = Math.atan2(p.y - 24 - e.y, p.x - e.x);
                for (let i = -2; i <= 2; i++) { const a = base + i * 0.22; g.orbs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 9, foe: true, life: 4, src: e, oc: 5 }); }
                sfx('shoot'); e.st = 'walk'; e.cd = rnd(0.42, 0.7);
            } } else if (e.st === 'nwind') { e.vx = 0; if ((e.stT -= dt) <= 0) { e.st = 'nova'; e.stT = 0.22; e.hitDone = false; g.shake = Math.max(g.shake, 10); sfx('boom'); g.fx.push({ k: 'boom', x: e.x, y: e.y, r: BOSS_NOVA, life: 0.4, max: 0.4 }); this.puff(e.x, e.y, 18, '#c9b8ff'); } } // ✴ 光の輪（2026-12-06 範囲攻撃）
            else if (e.st === 'nova') {
                this.hitNow(e);
                if (e.st === 'nova' && (e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.4, 0.7); }
            } else if (e.st === 'blink') { e.hide = true; if ((e.stT -= dt) <= 0) { e.hide = false; e.x = clamp(p.x - p.face * 110, LO + 40, HI - 40); e.face = p.x >= e.x ? 1 : -1; this.setW(e, 'bwind', 0.5); this.puff(e.x, e.y, 14, '#9fb4ff'); } }
            else if (e.st === 'bwind') { if ((e.stT -= dt) <= 0) { e.st = 'slash'; e.stT = 0.22; e.hitDone = false; e.vx = e.face * 300; } }
            else if (e.st === 'slash') {
                e.vx *= Math.pow(0.02, dt);
                this.hitNow(e);
                if (e.st === 'slash' && (e.stT -= dt) <= 0) { e.st = 'walk'; e.cd = rnd(0.36, 0.6); }
            } else if (e.st === 'call') { if ((e.stT -= dt) <= 0) { for (let i = 0; i < 4; i++) this.summon(i % 2 ? 'wing' : 'crawl', e.x + rnd(-200, 200)); e.st = 'walk'; e.cd = rnd(0.55, 0.9); } }
        },
        // 弾（敵の弾・はね返した弾）と 地面を走る波（番人のとびかかり）
        updateOrbs(dt) {
            const g = this.g, p = g.p;
            // 👥 どの画面でも 自分に当たるかは 自分の画面で見る（2026-12-08）。CPU の分と、はね返した弾が敵に当たるかは host
            const guest = this.isGuest(), live = p.hp > 0 || !this.net, bots = this.isHost() ? this.bots().filter(b => b.hp > 0) : [], split = [];
            for (const o of g.orbs) {
                if (o.hm > 0 && o.foe && !guest) { // 🔮 追う: いちばん 近い 灯もりへ 少しずつ まがる
                    o.hm -= dt; let T = p; if (this.net) for (const q of this.players()) if (q.hp > 0 && (T.hp <= 0 || Math.hypot(q.x - o.x, q.y - o.y) < Math.hypot(T.x - o.x, T.y - o.y))) T = q;
                    const sp = Math.hypot(o.vx, o.vy), a0 = Math.atan2(o.vy, o.vx), w = Math.atan2(T.y - 18 - o.y, T.x - o.x) - a0, a = a0 + clamp(Math.atan2(Math.sin(w), Math.cos(w)), -2.8 * dt, 2.8 * dt); o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp;
                }
                if (o.gv) { o.vy += o.gv * dt; if (o.vy > 0 && o.bn > 0 && o.y + o.vy * dt * ORB_K > GROUND - o.r) { o.bn--; o.y = GROUND - o.r; o.vy = -o.vy * 0.82; } } // 🪨 はねる
                const ok = o.foe && !g.tut ? ORB_K : 1; o.x += o.vx * dt * ok; o.y += o.vy * dt * ok; o.life -= dt; // 2026-12-05 弾を 速く
                if (o.life <= 0 || o.y > GROUND + 10 || o.x < LO - 20 || o.x > HI + 20) { o.dead = true; continue; }
                if (o.foe) {
                    if (live) this.wouldHit(p, o.src, q => this.orbOn(o, q));
                    if (live && this.orbOn(o, p)) {
                        const r = this.incoming(null, 1, o.src, q => this.orbOn(o, q, 0.3)); // 2026-12-06 弾も 灯 −1
                        if (r === 'parry') { o.foe = false; o.vx = -o.vx * 1.6; o.vy = -o.vy * 1.2; o.life = 2; o.dmg = 35 * this.might(); o.gv = 0; o.hm = 0; if (guest) o.lkN = this.netEv({ k: 'ref', id: o.id, x: Math.round(o.x), y: Math.round(o.y), vx: Math.round(o.vx), vy: Math.round(o.vy), d: Math.round(o.dmg), sp: this.mk('queenbee') ? Math.round(12 * this.might()) : 0 }); else if (this.mk('queenbee')) split.push([o, 12 * this.might()]); if (g.tut) g.tut.pOrb = (g.tut.pOrb || 0) + 1; }
                        else if (r === 'hit') { o.dead = true; this.puff(o.x, o.y, 6, '#b9b0c8'); }
                        else if (r !== 'dodge') o.dead = true;
                        if (o.dead) this.netCut(o);
                    }
                    for (const m of bots) if (!o.dead && o.foe && this.orbOn(o, m)) { this.botIncoming(m, null, 1, true, null, 0.08); o.dead = true; }
                } else for (const e of g.foes) if (!e.dead && Math.abs(e.x - o.x) < e.r + o.r && Math.abs(e.y - e.r - o.y) < e.r * 1.4 + o.r) { if (guest) { o.dead = true; this.puff(o.x, o.y, 4, '#8fd8ff'); break; } if (g.tut) g.tut.reflect++; this.hurtFoe(e, o.dmg * (1 + this.msum('refl')), 'はね返し', '#8fd8ff'); this.mev('refl', { e }); if (!e.dead) { e.stun = Math.max(e.stun, 0.8); e.st = 'stun'; } o.dead = true; break; }
            }
            g.orbs = g.orbs.filter(o => !o.dead);
            for (const [o, d] of split) this.splitOrb(o, d);
            for (const w of g.waves) {
                w.x += w.dir * 420 * dt; w.life -= dt;
                if (!w.hit && live) this.wouldHit(p, w.src, q => this.waveOn(w, q));
                if (!w.hit && live && this.waveOn(w, p)) { const r = this.incoming(null, 1, w.src, q => this.waveOn(w, q, 0.3)); if (r) w.hit = true; }
                for (const m of bots) { const H = w.hitM || (w.hitM = {}); if (!H[m.seat] && this.waveOn(w, m)) { H[m.seat] = 1; this.botIncoming(m, null, 1, true, null, 0.08); } }
            }
            g.waves = g.waves.filter(w => w.life > 0);
        },
        splitOrb(o, dmg) { for (const q of [-0.3, 0.3]) { const a = Math.atan2(o.vy, o.vx) + q, sp = Math.hypot(o.vx, o.vy); this.g.orbs.push({ x: o.x, y: o.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, foe: false, life: 2, dmg }); } }, // 👑 しるし
        // 🕯 灯の欠片: 近づくと 吸いよせられる
        updateGems(dt) {
            const g = this.g, p = g.p, R = 100; if (p.hp <= 0) return;
            for (const m of g.gems) {
                const dx = p.x - m.x, dy = p.y - 20 - m.y, d = Math.hypot(dx, dy) || 1;
                if (m.pull || d < R) { m.pull = true; const sp = 420 + (m.sp = (m.sp || 0) + dt * 600); m.x += dx / d * sp * dt; m.y += dy / d * sp * dt; }
                else { m.vy = (m.vy || 0) + GRAV * 0.6 * dt; m.y = Math.min(GROUND - 8, m.y + m.vy * dt); m.x = clamp(m.x + (m.vx || 0) * dt, 16, WORLD_W - 16); if (m.y >= GROUND - 8) m.vy = m.vx = 0; }
                if (d < 18) {
                    m.got = true;
                    if (m.shard) { this.gainShard(p, 1); this.mev('shard'); g.fx.push({ k: 'ring', x: p.x, y: p.y - 22, life: 0.22, max: 0.22, col: '#ffcf6b' }); sfx('pickc', { gap: 30 }); }
                }
            }
            g.gems = g.gems.filter(m => !m.got);
            if (g.gems.length > 200) g.gems.splice(0, g.gems.length - 200);
        },
        // ---------------- 👥 みんなで（2026-12-05: 「灯の底を複数人で遊べるようにして、その分敵が強くなるように」） ----------------
        //   部屋（server/deep-server.js）から。host（席0）の画面が むし・弾・足場を 動かして dp_snap で配る（変わったところだけ）
        //   灯もりは それぞれの画面で 動かして dp_me で配る
        //   2026-12-08「部屋を作った人以外の操作感が変わる」: ほかの人の画面は、とどいた ようすを 少しためて host の時間どおりに 再生する（playSnaps）。
        //   敵の攻撃・弾・波が 自分に当たるか、パリィ・見切り・はね返しは、全部 自分の画面で 見えているとおりに決める（guestFoes・updateOrbs）
        //   ほかの人が さす・ひるませる・弾を消す・はね返す → dp_ev で host へ（番号 n つき。host は dp_snap の ak で どこまで入れたかを返す）。むしの体力は 人数 × 0.7 ずつ ふえる。たおれても 強いむし・ぬしを たおすと もどる
        isHost() { return !!(this.net && this.net.host); },
        isGuest() { return !!(this.net && !this.net.host); },
        // 💬 エモート: 自分の頭の上に出す。👥 みんなでのときは なかまの画面にも
        emote(i) {
            const g = this.g; if (!g || g.over || g.paused || !EMOTES[i]) return false;
            if (g.p.emo && g.t - g.p.emo.at < 0.6) return false;
            g.p.emo = { i, at: g.t }; sfx('pickc', { gap: 0 });
            if (this.net) this.netSend({ type: 'dp_emo', i });
            return true;
        },
        drawEmo(c, who) {
            const e = who && who.emo, g = this.g; if (!e) return;
            const t = g.t - e.at; if (t < 0 || t > EMO_SEC) return;
            const s = Math.min(1, 0.6 + t * 3), a = Math.min(1, (EMO_SEC - t) / 0.4), x = who.x, y = who.y - 80;
            c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(s, s);
            c.fillStyle = 'rgba(16, 22, 36, 0.82)'; c.strokeStyle = 'rgba(207, 224, 255, 0.35)'; c.lineWidth = 1.5;
            c.beginPath(); c.moveTo(-18, -17); c.lineTo(18, -17); c.quadraticCurveTo(24, -17, 24, -11); c.lineTo(24, 9); c.quadraticCurveTo(24, 15, 18, 15); c.lineTo(5, 15); c.lineTo(0, 22); c.lineTo(-5, 15); c.lineTo(-18, 15); c.quadraticCurveTo(-24, 15, -24, 9); c.lineTo(-24, -11); c.quadraticCurveTo(-24, -17, -18, -17); c.closePath(); c.fill(); c.stroke();
            c.font = '22px "DotGothic16", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(EMOTES[e.i], 0, -1);
            c.restore();
        },
        netSend(o) { try { if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(o)); } catch (e) {} },
        netK() { return this.net ? 1 + 0.7 * (this.net.n - 1) : 1; },
        mates() { const g = this.g; return g && g.mates ? Object.values(g.mates).filter(m => !m.gone) : []; },
        players() { const g = this.g; return this.net ? [g.p].concat(this.mates()) : [g.p]; },
        // いちばん近い 生きている灯もり（少し 近いくらいでは かえない）
        targetOf(e) {
            const L = this.players().filter(q => q.hp > 0), me = this.g.p; if (!L.length) return me;
            const d = q => Math.abs(q.x - e.x) + Math.abs(q.y - e.y) * 0.5; let b = L[0];
            for (const q of L) if (d(q) < d(b)) b = q;
            const cur = L.find(q => q.seat === e.tgt); return cur && d(cur) < d(b) + 80 ? cur : b;
        },
        netNow() { return performance.now() / 1000; },
        netEv(ev) { const g = this.g; if (!this.isGuest()) return 0; ev.n = g.evN = (g.evN || 0) + 1; this.netSend({ type: 'dp_ev', e: ev }); return ev.n; },
        netCut(o) { const g = this.g; if (!this.isGuest()) return; this.netEv({ k: 'cut', id: o.id }); (g.cut || (g.cut = {}))[o.id] = 1; },
        // ひるませた敵は、host に伝わるまで この画面で動かす（とどいていない間の ようすで 攻撃に もどらない）
        netStun(e) { if (!this.isGuest()) return; e.mv = null; e.lkN = this.netEv({ k: 'stun', id: e.id, t: Math.round(e.stun * 100) / 100, v: Math.round(e.vx || 0) }); e.lkT = this.g.t + 1.5; if (!e.pend) e.pend = {}; },
        // 敵の体力 = host の体力 − まだ host に とどいていない 自分の分。e.out = もう たおしたはず
        guestHp(e) { if (e.hpH == null) return; let d = 0; for (const u of this.g.ua || []) if (u.id === e.id) d += u.d; e.out = e.hpH - d <= 0; e.hp = Math.max(1, e.hpH - d); },
        hasGuest() { const N = this.net, M = this.g.mates; for (let i = 1; i < N.n; i++) if (!(M[i] && M[i].bot)) return true; return false; },
        revive() { const p = this.g.p; if (p.hp <= 0) { p.hp = Math.ceil(p.maxHp / 2); p.downed = false; p.inv = 1.5; this.g.texts.push({ x: p.x, y: p.y - 70, text: '🕯 灯が戻った', col: '#ffcf6b', life: 1.2, size: 18 }); sfx('heal', { gap: 0 }); } },
        // そばに たおれた なかまが いるか（おこしたばかりの人は 返事が くるまで 待つ）
        downMate() {
            if (!this.net) return null; const p = this.g.p;
            for (const m of this.mates()) { if (m.hp <= 0 && !(m.raised > 0) && Math.abs(m.x - p.x) < RAISE_R && Math.abs(m.y - p.y) < 60) return m; }
            return null;
        },
        raisedBy(seat) { const p = this.g.p; if (p.hp > 0) return; this.revive(); const n = this.net && this.net.names[seat]; if (n) this.g.texts.push({ x: p.x, y: p.y - 92, text: `${n} が起こしてくれた`, col: '#cfe0ff', life: 1.6, size: 14 }); },
        netDown() {
            const g = this.g, p = g.p;
            if (!p.downed) { p.downed = true; p.hp = 0; g.bannerT = 2.5; g.bannerText = '🕯 灯が消えた… 仲間に起こしてもらうか、強敵を倒すと復活'; sfx('die', { gap: 0 }); }
            if (this.isHost() && !this.players().some(q => q.hp > 0)) this.finish(false);
        },
        leaveNet() { if (!this.net) return; this.netSend({ type: 'dp_leave' }); this.net = null; try { localStorage.removeItem(REJOIN_KEY); } catch (e) {} },
        // ↩ 切れたあと つなぎ直したら、前の 部屋へ もどる（15分いない・dp_start の key）
        tryRejoin() { let r = null; try { r = JSON.parse(localStorage.getItem(REJOIN_KEY) || 'null'); } catch (e) {} if (!r || !r.room || Date.now() - (r.at || 0) > 15 * 60000 || !(r.seat > 0)) return false; this.netSend({ type: 'dp_rejoin', room: r.room, seat: r.seat, key: r.key }); return true; },
        // ---------------- 🤖 CPU の なかま（2026-12-06「灯にCPUがいない」「切断された間は代わりのCPU」）----------------
        //   host の 画面だけが 動かす。自分の 灯もりと 同じ updatePlayer を、g.p と キーを 入れかえて 使う（音・画面の ゆれ・記録は 入れない）。ようすは dp_bot で みんなへ
        bots() { const g = this.g; return g && g.mates ? Object.values(g.mates).filter(m => m.bot && !m.gone) : []; },
        makeBot(seat, from) {
            const g = this.g, N = this.net; if (!g || !N) return null;
            const ids = Object.keys(CHARS), b = from || this.newPlayer(ids[seat % ids.length]);
            if (!from) { b.x = b.tx = clamp(g.p.x + (seat % 2 ? -60 : 60) * seat, 40, WORLD_W - 40); b.y = b.ty = GROUND; b.char = ids[seat % ids.length]; }
            Object.assign(b, { mate: true, bot: true, gone: false, seat, name: N.names[seat] || 'CPU', keys: {}, press: {}, ai: { t: 0, atk: 0 } }); b.ch = CHARS[b.char] || CHARS.akari;
            if (!from || !b.maxHp) { const CH = b.ch, DF = DIFFS[g.diff] || DIFFS[1]; b.maxHp = DF.life + CH.hp; if (!from) b.hp = b.maxHp; }
            if (b.sta == null) b.sta = STA_MAX; if (b.oil == null) b.oil = 0;
            g.mates[seat] = b; return b;
        },
        reviveBot(b) { if (!b || !b.bot || b.hp > 0) return; b.hp = Math.ceil(b.maxHp / 2); b.downed = false; b.inv = 1.5; this.g.texts.push({ x: b.x, y: b.y - 70, text: '🕯 灯が戻った', col: '#ffcf6b', life: 1.2, size: 16 }); },
        // g.p・キー・灯もりを CPU に 入れかえて 動かす（画面の ゆれ・ゆっくり・記録は もとに もどす）
        asBot(b, fn) {
            const g = this.g, me = g.p, K = this.keys, P = this.press, ch = g.char, keep = {};
            for (const k of ['parries', 'backs', 'mikiris', 'dodges', 'shake', 'flash', 'stop', 'slowT', 'slowK', 'zoom']) keep[k] = g[k];
            this._botMe = me; g.p = b; this.keys = b.keys; this.press = b.press; g.char = b.char; b.mate = false; MUTE++;
            try { return fn(); } finally { MUTE--; b.mate = true; g.p = me; this.keys = K; this.press = P; g.char = ch; Object.assign(g, keep); }
        },
        botIncoming(b, e, dmg, src, test, lag) { return this.asBot(b, () => { const r = this.incoming(e, dmg, src, test, lag); if (b.hp <= 0) { b.hp = 0; b.downed = true; } return r; }); },
        updateBots(dt) {
            const g = this.g;
            for (const b of this.bots()) {
                if (b.hp <= 0) { b.downed = true; this.dropBody(b, dt); b.tx = b.x; b.ty = b.y; continue; }
                this.botThink(b, dt);
                this.asBot(b, () => this.updatePlayer(dt));
                b.tx = b.x; b.ty = b.y;
                if (b.hp <= 0) b.downed = true;
            }
        },
        // 🤖 考える: いちばん 近い むしへ 行って さす・かまえを 見たら パリィか 回避・すいていたら いやす・むしが いなければ 人に ついていく
        botThink(b, dt) {
            const g = this.g, K = b.keys, A = b.ai, now = performance.now(); A.t -= dt; A.atk -= dt;
            K.left = K.right = K.jump = K.down = K.heal = K.attack = false;
            const foes = g.foes.filter(e => !e.dead && e.hp > 0), near = foes.sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0];
            const human = [g.p].concat(this.mates().filter(m => !m.bot)).filter(q => q.hp > 0).sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0];
            if (g.ter && (this.terBad(b.x, b.y, true) || (!b.onGround && this.terBad(b.x, GROUND, true)))) { // 🌋 床が変わる所 → 近い足場か、変わらない床へ
                const L = PLATS.filter((q, i) => !this.platDown(i)).concat(g.ter.pl).map(q => [q[0] + q[2] / 2, 1]); for (const [x1, x2] of g.ter.segs) for (const x of [x1 - 30, x2 + 30]) if (x > 20 && x < WORLD_W - 20 && !this.terBad(x, GROUND, true)) L.push([x, 0]);
                L.sort((a, c) => Math.abs(a[0] - b.x) - Math.abs(c[0] - b.x)); const q = L[0]; if (q) { if (Math.abs(q[0] - b.x) > 14) (q[0] > b.x ? K.right = true : K.left = true); if (q[1] && Math.abs(q[0] - b.x) < 70) { K.jump = true; if (b.onGround) b.press.jump = now; } } return;
            }
            const far = !near || Math.abs(near.x - b.x) > 420;
            if (far && b.hp < b.maxHp && b.oil >= ((b.ch || {}).cost || HEAL_COST) && b.onGround) { K.heal = true; return; }
            if (!near) { if (human && Math.abs(human.x - b.x) > 140) (human.x > b.x ? K.right = true : K.left = true); return; }
            const dx = near.x - b.x, ad = Math.abs(dx), dir = dx > 0 ? 1 : -1, F = FOES[near.t] || {}, reach = REACH * ((b.ch || CHARS.akari).reach || 1) * 0.85;
            const winding = /wind|aim|charge|pre/.test(near.st || '') || (near.mv && near.mv.m && near.mv.m.steps && /wind/.test(((near.mv.m.steps[near.mv.i] || {}).st) || ''));
            { const ms = near.mv && near.mv.m.steps, ns = ms && near.st === 'wind' && ms[near.mv.i + 1]; if (ns && ns.np) { if (near.stT < 0.07 && b.sta >= DODGE_STA) b.press.dodge = now; return; } } // 🟪 紫: 当たる 瞬間に すりぬける
            if (winding && ad < 260 && A.t <= 0) { A.t = 0.6; const r = Math.random(); if (r < 0.45) b.press.parry = now; else if (r < 0.8 && b.sta >= DODGE_STA) { b.press.dodge = now; (dir > 0 ? K.left = true : K.right = true); return; } }
            if (ad > reach) (dir > 0 ? K.right = true : K.left = true);
            else if (ad < reach * 0.35) (dir > 0 ? K.left = true : K.right = true);
            else if (b.face !== dir) (dir > 0 ? K.right = true : K.left = true);
            if (F.fly && near.y < b.y - 90 && b.onGround && ad < reach * 1.2 && A.t <= 0) { b.press.jump = now; K.jump = true; }
            if (ad <= reach * 1.05 && A.atk <= 0 && !(near.stun > 0 && Math.random() < 0.2)) { b.press.attack = now; A.atk = 0.32 + Math.random() * 0.25; }
        },
        // 自分の灯もりの ようす（数・文字・はい/いいえ だけ。マント・まばたきなど ほかの人の画面で動かすものは送らない）
        meState(p) { p = p || this.g.p; const o = {}; for (const k in p) { const v = p[k], t = typeof v; if (ME_NO.has(k)) continue; if (t === 'number') o[k] = Math.round(v * 10) / 10; else if (t === 'boolean' || (t === 'string' && v.length < 20)) o[k] = v; } return o; },
        // 変わったところだけ。15回に1回（約1秒ごと）は全部（とちゅうで入った人のため）
        meDelta(p) { const s = this.meState(p), M = this._meL || (this._meL = new WeakMap()), L = M.get(p) || { n: 0, s: {} }, full = L.n++ % 15 === 0, o = {}; for (const k in s) if (full || L.s[k] !== s[k]) o[k] = s[k]; L.s = s; M.set(p, L); return o; },
        // 敵の動きが変わったか・新しい弾が出たか（その時は すぐ送る）
        snapNow() { const g = this.g; return g.foes.some(e => e.st !== e._ns || (e.mv ? e.mv.i : -9) !== e._ni || (e.mv ? e.mv.m : null) !== e._nm) || g.orbs.some(o => !o.id) || g.waves.some(w => !w.id); },
        netTick(dt) {
            const g = this.g, host = this.isHost();
            if ((this._meT -= dt) <= 0) { this._meT = 0.066; if (!host || this.hasGuest()) { this.netSend({ type: 'dp_me', s: this.meDelta(g.p) }); if (host) for (const b of this.bots()) this.netSend({ type: 'dp_bot', seat: b.seat, s: this.meDelta(b) }); } } // ほかが CPU だけなら送らない
            if (host) { this._snapT -= dt; if (this.hasGuest() && (this._snapT <= 0 || this.snapNow())) { this._snapT = 0.05; this.netSend({ type: 'dp_snap', s: this.snap() }); } if (!this.players().some(q => q.hp > 0) && !g.over) this.finish(false); }
            for (const m of this.mates()) { // なめらかに 近づける・マントなどは この画面で
                if (m.bot && host) continue; // 🤖 CPU は この画面で 動かしている
                if (m.raised > 0) m.raised = m.hp > 0 ? 0 : m.raised - dt;
                const k = Math.min(1, dt * 14), x0 = m.x; if (Math.abs(m.tx - m.x) > 240) m.x = m.tx; else m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k;
                this.stepCosmetic(m, dt, 0); if (Math.abs(m.x - x0) > 0.2 && m.onGround) m.walk = (m.walk || 0) + Math.abs(m.x - x0) * 0.05;
            }
        },
        mateState(seat, s) {
            const g = this.g; if (!g || !s || seat === (this.net && this.net.seat)) return;
            let m = g.mates[seat]; if (!m && s.char == null) return; if (!m) { m = g.mates[seat] = this.newPlayer(CHARS[s.char] ? s.char : 'akari'); m.mate = true; m.seat = seat; m.name = this.net.names[seat] || ''; m.x = m.tx = +s.x || 300; m.y = m.ty = +s.y || GROUND; }
            const old = {}; for (const k of MATE_EV) old[k] = m[k];
            for (const k in s) { if (k === 'x') m.tx = +s.x; else if (k === 'y') m.ty = +s.y; else if (k === 'char' || k === 'mate' || k === 'seat' || k === 'name') continue; else if (typeof m[k] !== 'object' || m[k] === null) m[k] = s[k]; }
            m.ch = CHARS[m.char] || CHARS.akari;
            for (const k of MATE_EV) if (old[k] !== undefined && (m[k] || 0) > (old[k] || 0)) this.mateFx(m, k);
            if (old.nRaise === undefined && m.nRaise && m.raiseTo === this.net.seat) this.mateFx(m, 'nRaise'); // はじめて 見た ようすに もう おこした が 入っていた
        },
        // 👥 なかまの 演出（2026-12-06「味方のパリィなどの演出を見れるように」）: パリィ・見切り・当たった・影返し・いやす・さす・おこす
        // 🌿 癒し手が回復すると 近くの仲間も 灯 +1
        shareHeal(q, from) { if (!q || q.hp <= 0 || q.hp >= q.maxHp || Math.abs(q.x - from.x) > 260) return; q.hp++; this.g.texts.push({ x: q.x, y: q.y - 64, text: '🕯 +1', col: '#ffd0dc', life: 0.9, size: 16 }); this.g.fx.push({ k: 'ring', x: q.x, y: q.y - 26, life: 0.4, max: 0.4, col: '#ffd0dc' }); },
        mateFx(m, k) {
            if (k === 'nHeal' && (m.ch || {}).share && !(m.bot && this.isHost())) { this.shareHeal(this.g.p, m); if (this.isHost()) for (const b of this.bots()) this.shareHeal(b, m); }
            const g = this.g, x = m.tx != null ? m.tx : m.x, y = m.ty != null ? m.ty : m.y, f = m.face || 1;
            if (k === 'nPar') { g.fx.push({ k: 'ring', x: x + f * 18, y: y - 22, life: 0.3, max: 0.3 }); for (let i = 0; i < 6; i++) g.fx.push({ k: 'spark', x: x + f * 18, y: y - 24, a: rnd(0, Math.PI * 2), life: 0.25, max: 0.25 }); g.texts.push({ x, y: y - 64, text: m.parJ ? 'ジャストパリィ！' : 'パリィ！', col: m.parJ ? '#ffe27f' : '#8fd8ff', life: 0.7, size: 15, pop: 0.15 }); sfx('parry', { gap: 60 }); }
            else if (k === 'nMik') { g.fx.push({ k: 'ring', x, y: y - 18, life: 0.35, max: 0.35, col: '#9fdcff' }); g.texts.push({ x, y: y - 60, text: '見切り！', col: '#b5ffcf', life: 0.8, size: 15, pop: 0.15 }); }
            else if (k === 'nHurt') { this.puff(x, y - 20, 8, '#ff6a6a'); }
            else if (k === 'nCtr') { g.fx.push({ k: 'ring', x, y: y - 26, life: 0.4, max: 0.4, col: '#c9a4ff' }); this.puff(x, y - 26, 10, '#c9a4ff'); g.texts.push({ x, y: y - 64, text: '影返し！', col: '#c9a4ff', life: 0.8, size: 15, pop: 0.15 }); }
            else if (k === 'nHeal') { g.fx.push({ k: 'ring', x, y: y - 26, life: 0.4, max: 0.4, col: (m.ch || CHARS.akari).lamp }); }
            else if (k === 'nAtk') { g.fx.push({ k: 'arc', x: x + f * 34, y: y - 22, face: f, r: 40, life: 0.17, max: 0.17, col: 'rgba(225,235,255,0.6)', ell: true }); }
            else if (k === 'nRaise' && this.net && m.raiseTo === this.net.seat) this.raisedBy(m.seat);
            else if (k === 'nRaise' && this.isHost() && this.g.mates[m.raiseTo] && this.g.mates[m.raiseTo].bot) this.reviveBot(this.g.mates[m.raiseTo]); // 👥 おこされた（dp_raise が とどかなくても ここで もどる）
        },
        // むしの ようす: 前に送ったものと ちがう所だけ。R = 送った時の時計・T = host の時間・ak = それぞれの席の dp_ev を どこまで入れたか
        //   へっていくだけの時間（CDK）は、ほかの人の画面でも へらしているので、ずれた時だけ送る。何も変わらない敵・弾は 番号だけ
        snap() {
            const g = this.g, L = this._last, NO = DW.NOSYNC, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, T = g.t, out = { R: Math.round(this.netNow() * 1000) / 1000, T: Math.round(T * 1000) / 1000, f: [], o: [], w: [], d: [] };
            for (const e of g.foes) {
                const prev = L.get(e) || { at: {} }, dl = { id: e.id }; let n = 0;
                for (const k in e) {
                    const v = e[k], t = typeof v; if (NO[k] || k === 'id' || !(t === 'number' || t === 'string' || t === 'boolean')) continue;
                    if (CDK[k]) { const a = prev[k], b = a > 0 ? Math.max(0, a - (T - prev.at[k])) : a; if (a !== undefined && Math.abs(v - b) < 0.025 && (v > 0) === (b > 0)) continue; prev.at[k] = T; dl[k] = prev[k] = r2(v); n++; continue; }
                    const q = t !== 'number' ? v : POS[k] ? r1(v) : r2(v); if (prev[k] !== q) { dl[k] = q; prev[k] = q; n++; }
                }
                const mi = !e.mv ? null : e.mv.m === CLIMB ? -1 : e.mv.m === RISE ? -2 : e.mv.m === RETORT ? -3 : (MOVES[e.t] || []).indexOf(e.mv.m), mv = mi === null || (mi === -1 && e.mv.m !== CLIMB) ? 0 : [mi, e.mv.i], mk = String(mv);
                if (prev._mv !== mk) { dl.mv = mv; prev._mv = mk; n++; }
                e._ns = e.st; e._ni = e.mv ? e.mv.i : -9; e._nm = e.mv ? e.mv.m : null;
                L.set(e, prev); out.f.push(n ? dl : e.id);
            }
            const src = o => o.src && !o.src.dead ? o.src.id || 0 : 0;
            for (const o of g.orbs) {
                if (!o.id) o.id = g.oid = (g.oid || 0) + 1; const q = L.get(o), k = `${o.foe ? 1 : 0}:${Math.round(o.vx)}:${o.gv ? 'g' + (o.bn || 0) : Math.round(o.vy)}`;
                if (q && q.k === k && T - q.T < 0.5) { out.o.push(o.id); continue; }
                L.set(o, { k, T }); out.o.push([o.id, Math.round(o.x), Math.round(o.y), Math.round(o.vx), Math.round(o.vy), o.r, o.foe ? 1 : 0, o.nb ? 1 : 0, o.oc || 0, src(o), o.gv || 0, o.bn || 0]);
            }
            for (const w of g.waves) { if (!w.id) w.id = g.oid = (g.oid || 0) + 1; if (L.get(w)) { out.w.push(w.id); continue; } L.set(w, 1); out.w.push([Math.round(w.x), w.dir, r2(w.life), w.id, src(w)]); }
            for (const d of g.dead) if (!d.sent) { d.sent = 1; out.d.push({ id: d.id, t: d.t, pa: d.pa, x: Math.round(d.x), y: Math.round(d.y), r: d.r, face: d.face, elite: d.elite, life: d.life, max: d.max, vy: d.vy, vx: d.vx, rot: 0, spin: d.spin }); }
            if (g.ak) out.ak = g.ak;
            { // 場所・見出し・地形: 変わった時と 0.4秒ごと
                const q = L.get(g), ps = g.platSt || [], k = [g.stageArea || 0, g.bannerText || '', g.rev || 0, g.cleared || 0, g.evt ? g.evt.id : 0, g.evDone || 0, ps.map(P => (P.down > 0 ? 'd' : '') + Math.round(P.hit * 4)).join()].join('|');
                if (!q || q.k !== k || q.ter !== g.ter || q.wall !== g.wall || (g.bannerT || 0) > q.bt || T - q.T > 0.4) {
                    L.set(g, { k, ter: g.ter, wall: g.wall, bt: g.bannerT || 0, T });
                    out.g = { sa: g.stageArea || 0, bt: r2(g.bannerT || 0), bx: g.bannerText || '', bs: g.bannerKey === g.bannerText ? g.bannerSub || '' : '', ps: ps.map(P => [r2(P.hit), r2(P.down), r2(P.fall || 0)]), rev: g.rev || 0, cl: g.cleared || 0, rs: r2(this.restLeft()), tr: g.ter ? [g.ter.k, r2(g.ter.w), r2(g.ter.W), r2(g.ter.t), g.ter.segs, g.ter.pl, g.ter.isle] : 0, ev: g.evt ? g.evt.id : 0, ed: g.evDone || 0, wl: g.wall ? [g.wall.lo, g.wall.hi, r2(g.wall.w), r2(g.wall.W), r2(g.wall.t), g.wall.sec] : 0 };
                }
            }
            return out;
        },
        // ---- ほかの人の画面: とどいた ようすを ためて、host の時間どおりに 再生する ----
        //   g.pb = { q たまった ようす, pr 今 再生している時計（host の R）, cur 最後に入れた ようす, base 届くまでの時間, j 届く時間の ばらつき }
        pushSnap(s) {
            const g = this.g; if (!g || !s) return; if (!(s.R >= 0)) { this.applySnap(s); return; }
            const now = this.netNow(), off = now - s.R, P = g.pb || (g.pb = { q: [], pr: null, cur: null, base: off, j: 0, at: now }), d = now - P.at; P.at = now;
            P.base = Math.min(P.base + d * 0.02, off); P.j = Math.max(off - P.base, P.j - d * 0.03);
            P.q.push(s); if (P.q.length > 240) { this.applySnap(P.cur = P.q.shift()); P.pr = Math.max(P.pr || 0, P.cur.R); } // 画面を見ていない間に たまりすぎない
        },
        // 返すのは 敵の世界が 進んだ時間。この画面だけ ゆっくり（見切り・パリィ）の間は 再生も ゆっくりになり、あとで少しずつ追いつく
        playSnaps(dt) {
            const g = this.g, P = g.pb; if (!P) return dt;
            const goal = this.netNow() - P.base - clamp(0.055 + P.j, 0.07, 0.3); let lag = P.pr == null ? 0 : goal - P.pr;
            const busy = lag > 0.03 && g.foes.some(e => !e.dead && !(e.stun > 0) && (this.isWarn(e) || !!this.atkOf(e))); // かまえ・攻撃の間は 少しだけ速める
            if (P.pr == null || lag > 2.5 || lag < -0.6 || (lag > 1 && !busy)) { P.pr = goal - dt; lag = 0; } // おくれすぎ → 今の ようすまで とぶ
            const rate = Math.abs(lag) < 0.015 ? 1 : 1 + clamp(lag * 1.5, -0.15, busy ? 0.12 : 1);
            let to = P.pr + dt * rate, wd = 0;
            while (P.q.length) {
                const N = P.q[0], C = P.cur, sp = C && N.R > C.R ? clamp((N.T - C.T) / (N.R - C.R), 0, 1.5) : 0, from = P.pr;
                if (to >= N.R || !C) {
                    if (C) wd += Math.max(0, N.R - from) * sp; P.q.shift(); P.cur = N; P.pr = Math.max(from, N.R); to = Math.max(to, P.pr); g.wdc = wd; this.applySnap(N); g.wdc = 0;
                    for (const e of g.foes) if (!e.lkN) { e.bx = e.nx; e.by = e.ny; }
                } else {
                    const u = (to - from) / (N.R - from); wd += (to - from) * sp; P.pr = to;
                    for (const d of N.f) { const e = d.x == null && d.y == null ? null : g.foes.find(q => q.id === d.id); if (!e || e.lkN || e.bx == null) continue; const x = d.x == null ? e.nx : d.x, y = d.y == null ? e.ny : d.y; if (Math.abs(x - e.bx) + Math.abs(y - e.by) < 160) { e.bx += (x - e.bx) * u; e.by += (y - e.by) * u; } }
                    break;
                }
            }
            return wd;
        },
        applySnap(s) {
            const g = this.g; if (!g || !s || !Array.isArray(s.f)) return;
            const by = new Map(g.foes.map(e => [e.id, e])), keep = new Set(), seat = this.net ? this.net.seat : -1, ack = (s.ak || {})[seat] || 0, wc = g.wdc || 0, done = {};
            if (g.ua && g.ua.length) g.ua = g.ua.filter(u => { if (u.n > ack) return true; done[u.id] = (done[u.id] || 0) + u.d; return false; });
            for (const d0 of s.f) {
                let d = typeof d0 === 'number' ? { id: d0 } : d0, e = by.get(d.id), fresh = false; if (!e && d.t == null) continue;
                if (!e) { e = { id: d.id, hit: {}, anim: Math.random() * 6, wp: 0, flash: 0, sq: 0 }; g.foes.push(e); by.set(d.id, e); fresh = true; }
                keep.add(d.id);
                if (d.hp != null) { // ほかの人が へらした分の 数字
                    const o = e.hpH == null ? 0 : e.hpH - d.hp - (done[d.id] || 0); e.hpH = d.hp;
                    if (o > 0.5 && !fresh && !e.dead) { e.flash = 0.12; g.texts.push({ x: e.x + rnd(-8, 8), y: e.y - e.r * 2 - 6, text: String(Math.round(o)), thin: true, col: '#cfe0ff', life: 0.6, size: 16, pop: 0.15 }); }
                }
                if (e.lkN) { // この画面で ひるませた敵: host に伝わるまで ためておく
                    Object.assign(e.pend, d); if (d.x != null) e.nx = d.x; if (d.y != null) e.ny = d.y;
                    if (ack < e.lkN && g.t < e.lkT) continue;
                    d = e.pend; e.pend = null; e.lkN = 0; e.bx = e.nx; e.by = e.ny; e.ox = e.x - e.nx; e.oy = e.y - e.ny; if (Math.abs(e.ox) + Math.abs(e.oy) > 260) e.ox = e.oy = 0;
                }
                const st0 = e.st, mv0 = e.mv ? e.mv.m.name + e.mv.i : '';
                for (const k in d) {
                    if (k === 'mv') { const M = d.mv && (d.mv[0] === -1 ? CLIMB : d.mv[0] === -2 ? RISE : d.mv[0] === -3 ? RETORT : (MOVES[e.t || d.t] || [])[d.mv[0]]); e.mv = M ? { m: M, i: d.mv[1] } : null; }
                    else if (k === 'x' || k === 'y') { e['n' + k] = d[k]; if (fresh) e[k] = d[k]; }
                    else if (k === 'hp') { if (fresh) e.hp = d.hp; }
                    else e[k] = CDK[k] && d[k] > 0 ? d[k] + wc : d[k];
                }
                if (e.pk && ack >= e.pk) { e.pk = 0; e.dead = !!d.dead; if (!e.dead && g.pkd) delete g.pkd[e.id]; }
                const mv1 = e.mv ? e.mv.m.name + e.mv.i : '';
                if (!fresh && (e.st !== st0 || mv1 !== mv0)) this.guestCue(e, st0);
                if (d.mv && mv1 && mv1 !== mv0 && FOES[e.t] && (e.mv.m.steps[e.mv.i] || {}).st === 'act') this.strikeFx(e);
            }
            g.foes = g.foes.filter(e => keep.has(e.id)); for (const e of g.foes) this.guestHp(e);
            const cut = g.cut || {}, foe = id => id ? g.foes.find(e => e.id === id) || null : null, oOld = new Map(g.orbs.map(o => [o.id, o])), wOld = new Map(g.waves.map(w => [w.id, w])), orbs = []; let shot = false;
            for (const a of s.o || []) {
                const id = typeof a === 'number' ? a : a[0], o = oOld.get(id); if (cut[id]) continue;
                if (typeof a === 'number' || (o && o.lkN > ack)) { if (o) orbs.push(o); oOld.delete(id); continue; }
                const n = o || { id }; if (!o && a[6]) shot = true;
                n.x = a[1]; n.y = a[2]; n.vx = a[3]; n.vy = a[4]; n.r = a[5]; n.foe = !!a[6]; n.nb = a[7] ? 1 : 0; n.oc = a[8] | 0; n.src = foe(a[9]) || n.src || null; n.gv = a[10] || 0; n.bn = a[11] || 0; n.life = 9; n.lkN = 0; orbs.push(n); oOld.delete(id);
            }
            for (const o of oOld.values()) if (o.lkN > ack && !o.dead) orbs.push(o); // はね返したばかりの弾
            g.orbs = orbs; if (shot) sfx('shoot');
            g.waves = (s.w || []).map(a => typeof a === 'number' ? wOld.get(a) : wOld.get(a[3]) || { x: a[0], dir: a[1], life: a[2], id: a[3], src: foe(a[4]), hit: false }).filter(Boolean);
            for (const d of s.d || []) { // 🗡 みんなで たおした むしは 自分の 記録にも（2026-12-06「スコアも加算されない」）・とどめの演出も同じ（2026-12-08）
                const F = FOES[d.t], mine = g.pkd && g.pkd[d.id]; if (!mine) g.dead.push(d); if (!F) continue; g.kills++; this.noteFoe(d.t); this.dropShards(d.t, d.x, d.y);
                if (!mine) this.puff(d.x, d.y - d.r, F.boss ? 40 : d.elite ? 24 : 10, F.col);
                if (F.duel || F.boss) this.killFx(d);
                { const dm = (F.duel || F.boss) && this.rollDrop(d.t); if (dm && this.gainMark(dm)) g.texts.push({ x: g.p.x, y: g.p.y - 96, text: `${MARKS[dm].icon} ${MARKS[dm].name}のしるし`, col: '#ffe9a8', life: 3, size: 20 }); } this.mev('kill', { e: d });
                if (F.boss) g.bossKills++; if (F.duel || d.elite) g.eliteKills++;
            }
            const G = s.g; if (!G) return;
            g.restS = G.rs || 0; g.stageArea = G.sa || 0; g.cleared = G.cl;
            if (G.bx !== g.hbx || !(G.bt <= g.hbt)) { g.bannerT = G.bt; g.bannerText = g.bannerKey = G.bx; g.bannerSub = G.bs || ''; } g.hbx = G.bx; g.hbt = G.bt; // host の見出しが変わった時だけ（自分の見出しを消さない）
            g.ter = Array.isArray(G.tr) ? { k: G.tr[0], w: G.tr[1], W: G.tr[2], t: G.tr[3], segs: G.tr[4] || [], pl: G.tr[5] || [], isle: G.tr[6] } : null;
            const was = g.evt; g.evt = EVENTS[G.ev] ? { id: G.ev } : null; if (EVENTS[G.ed] && g.evDone !== G.ed) { g.evDone = G.ed; if (was && was.id === G.ed) this.gainRare(G.ed); }
            g.wall = Array.isArray(G.wl) ? { lo: G.wl[0], hi: G.wl[1], w: G.wl[2], W: G.wl[3], t: G.wl[4], sec: G.wl[5] } : null; this.bounds();
            if (Array.isArray(G.ps)) g.platSt = G.ps.map(([hit, down, fall]) => ({ hit, down, fall }));
            if ((G.rev || 0) > (g.rev || 0)) { g.rev = G.rev; this.revive(); }
        },
        // ほかの人の画面でも 同じ合図（かまえ・とぶ・地ならし）を出す
        guestCue(e, st0) {
            const g = this.g, F = FOES[e.t]; if (!F || e.st === 'stun') return;
            if (e.mv ? (e.mv.m.steps[e.mv.i] || {}).st === 'wind' : /wind$|^roar$|^call$|^blink$/.test(e.st)) sfx('wind');
            else if (e.mv) return;
            else if (e.st === 'act' && F.hop) { e.sq = 0.3; sfx('jump'); }
            else if (e.st === 'act' && F.dive) sfx('wind');
            else if (e.st === 'rec' && F.hop && st0 === 'act') { e.sq = 0.35; this.puff(e.x, GROUND - 3, 6, '#7d7058'); }
            else if (e.st === 'quake') { sfx('boom'); this.puff(e.x, GROUND - 4, 24, '#7d7058'); g.fx.push({ k: 'boom', x: e.x, y: GROUND - 10, r: BOSS_AOE, life: 0.4, max: 0.4 }); }
            else if (e.st === 'land') { e.sq = 0.3; sfx('boom'); this.puff(e.x, GROUND - 4, 20, '#7d7058'); }
            else if (e.st === 'nova') { sfx('boom'); this.puff(e.x, e.y, 18, '#c9b8ff'); g.fx.push({ k: 'boom', x: e.x, y: e.y, r: BOSS_NOVA, life: 0.4, max: 0.4 }); }
        },
        // ほかの人の画面: むしを 再生した場所へ・攻撃が当たるかは 見えているとおりに・体の形は この画面で。dt は 敵の世界の時間、real は この画面の時間
        guestFoes(dt, real) {
            const g = this.g, rt = real == null ? dt : real;
            for (const e of g.foes) {
                const F = FOES[e.t]; if (!F || (e.dead && e.pk)) continue;
                e.anim = (e.anim || 0) + dt; e.flash = Math.max(0, (e.flash || 0) - rt); e.sq = Math.max(0, (e.sq || 0) - rt * 1.8);
                for (const k in CDK) if (e[k] > 0) e[k] -= dt;
                if (e.lkN) { // まだ host に伝わっていない ひるみ: ここで動かす
                    if (!(e.stun > 0.05)) e.stun = 0.05; e.st = 'stun'; e.mv = null; e.par = 0; if (F.duel || F.boss) e.hide = false;
                    e.vx = (e.vx || 0) * Math.pow(0.02, rt); e.x = clamp(e.x + e.vx * rt, LO + 14, HI - 14); e.vy = e.vy || 0; this.fall(e, rt);
                } else if (e.bx != null) { const k = Math.exp(-rt * 14); e.ox = (e.ox || 0) * k; e.oy = (e.oy || 0) * k; e.x = e.bx + e.ox; e.y = e.by + e.oy; }
                if (e.st !== e._pst) this.markAtk(e); // この画面の 時間で
                const A = !e.dead && !e.out && !(e.stun > 0) && g.p.hp > 0 && this.atkOf(e);
                if (A) {
                    const key = e.st + (e.mv ? e.mv.i : '') + ':' + (e.stAt || 0); if (e.ghk !== key && e.hitDone) e.hitDone = false;
                    if (e.ghk !== key || e.dg) this.wouldHit(g.p, e, A.test);
                    if (e.ghk !== key && A.test(g.p)) { e.ghk = key; e.hitDone = true; e.dg = this.incoming(e, A.dmg, null, A.test) === 'dodge'; }
                }
                e.wp = (e.wp || 0) + Math.abs(e.vx || 0) * dt * 0.12;
                if (F.duel || F.boss) this.animFoe(e, dt);
            }
            for (const P of g.platSt || []) if (P.down > 0) { P.down -= dt; P.fall = (P.fall || 0) + dt; }
            g.restS = Math.max(0, (g.restS || 0) - dt); if (g.bannerT > 0) g.bannerT -= rt;
        },
        // host: ほかの人が さした・ひるませた・弾を消した・弾を はね返した
        onEv(seat, ev) {
            const g = this.g; if (!g || g.over || !ev) return; if (ev.n > 0) (g.ak || (g.ak = {}))[seat] = ev.n | 0;
            const e = g.foes.find(f => f.id === ev.id && !f.dead);
            if (ev.k === 'dmg' && e) { e.vx += clamp(+ev.v || 0, -160, 160); this.hurtFoe(e, clamp(+ev.d || 1, 1, 500), typeof ev.tag === 'string' ? ev.tag.slice(0, 8) : '', '#cfe0ff'); }
            else if (ev.k === 'stun' && e) { e.stun = Math.max(e.stun || 0, clamp(+ev.t || 0, 0, 3)); e.st = 'stun'; e.mv = null; if (ev.v) e.vx = clamp(+ev.v || 0, -200, 200); }
            else if (ev.k === 'slow' && e) e.slowT = Math.max(e.slowT || 0, clamp(+ev.t || 0, 0, 2)); // 🕷 しるし
            else if (ev.k === 'brk' && e) e.brk = Math.max(e.brk || 0, clamp(+ev.t || 0, 0, 5)); // 🦂 しるし
            else if (ev.k === 'cut') { const o = g.orbs.find(q => q.id === ev.id); if (o) o.dead = true; }
            else if (ev.k === 'ref' && ev.id > 0 && ev.id <= (g.oid || 0)) { // はね返した弾は、はね返した人の画面の場所から
                let o = g.orbs.find(q => q.id === ev.id); if (o && !o.foe) return; if (!o) { o = { id: ev.id | 0, r: 8 }; g.orbs.push(o); }
                const n = (v, a, b) => clamp(+v || 0, a, b); Object.assign(o, { x: n(ev.x, -20, WORLD_W + 20), y: n(ev.y, -600, GROUND), vx: n(ev.vx, -2000, 2000), vy: n(ev.vy, -2000, 2000), dmg: n(ev.d, 1, 400), foe: false, dead: false, life: 2, gv: 0, hm: 0 }); if (ev.sp > 0) this.splitOrb(o, n(ev.sp, 1, 200));
            }
        },
        onServer(d) {
            if (!d || typeof d.type !== 'string' || !d.type.startsWith('dp_')) return;
            if (d.type === 'dp_nojoin') { try { localStorage.removeItem(REJOIN_KEY); } catch (e) {} return; }
            if (d.type === 'dp_start') {
                if (!this.el.root) this.init();
                if (window.Lobby && Lobby.started) Lobby.started(); if (window.RoomsUI) RoomsUI.close();
                if (d.mid) { this.net = null; if (this.g) this.g.over = true; this.g = null; } // ↩ もどった: 前の ようすは 送らずに すてる（dp_leave を 送ると また ぬけてしまう）
                else { if (this.net) this.leaveNet(); if (this.g && !this.g.over) this.finish(false, true); }
                this.open(); this.net = { seat: d.seat, host: d.seat === d.host, names: Array.isArray(d.names) ? d.names.map(String) : [], n: clamp(d.n | 0, 1, 4), diff: clamp(d.diff | 0, 0, 4), ready: {}, left: {}, bots: Array.isArray(d.bots) ? d.bots.map(Number) : [] };
                this.net.bots.forEach(i => { this.net.ready[i] = 1; });
                if (d.room && d.key) try { localStorage.setItem(REJOIN_KEY, JSON.stringify({ room: d.room, seat: d.seat, key: d.key, at: Date.now() })); } catch (e) {}
                if (d.mid) { this.start(this.net.diff); this.g.bannerT = 2.5; this.g.bannerText = '↩ 戻りました'; return; } // ↩ とちゅうから
                this.renderRec(); return; // 👥 まず じゅんびの画面（灯もりを 選ぶ）
            }
            if (this.net && !this.g) { // 👥 じゅんびの あいだ
                const N0 = this.net;
                if (d.type === 'dp_ready') { N0.ready[d.seat] = 1; this.renderRec(); }
                else if (d.type === 'dp_go' && !N0.host) this.start(N0.diff);
                else if (d.type === 'dp_left') { N0.left[d.seat] = 1; this.renderRec(); }
                else if (d.type === 'dp_end') { this.net = null; this.toMenu(); this.dialog('🚪 部屋がなくなりました', '', [['閉じる', () => { this.el.dialog.hidden = true; }]]); }
                return;
            }
            const N = this.net, g = this.g; if (!N || !g) return;
            if (d.type === 'dp_me') this.mateState(d.seat, d.s);
            else if (d.type === 'dp_emo') { const m = g.mates[d.seat]; if (m && EMOTES[d.i]) m.emo = { i: d.i, at: g.t }; }
            else if (d.type === 'dp_snap' && !N.host) this.pushSnap(d.s);
            else if (d.type === 'dp_ev' && N.host) this.onEv(d.seat, d.e);
            else if (d.type === 'dp_raise') { if (d.to != null && N.host) this.reviveBot(g.mates[d.to]); else this.raisedBy(d.from); }
            else if (d.type === 'dp_join') { N.names[d.seat] = String(d.name || N.names[d.seat] || ''); delete N.left[d.seat]; const m = g.mates[d.seat]; if (m) { m.bot = false; m.gone = false; m.name = N.names[d.seat]; } if (N.host) { this._last = new WeakMap(); if (g.ak) delete g.ak[d.seat]; } g.bannerT = 2; g.bannerText = `↩ ${N.names[d.seat]} が戻った`; } // ↩ もどった: host は つぎの ようすを ぜんぶ 送る
            else if (d.type === 'dp_left') { N.left[d.seat] = 1; const m = g.mates[d.seat]; if (N.host) this.makeBot(d.seat, m); else if (m) m.gone = false; g.bannerT = 2; g.bannerText = `🚪 ${N.names[d.seat] || ''} が抜けた・🤖 CPU が代わりに戦う`; if (N.host && !this.players().some(q => q.hp > 0)) this.finish(false); }
            else if (d.type === 'dp_end') { if (!g.over) this.finish(!!d.clear, false, !!d.hostLeft); }
        },
        // ---------------- 終わり ----------------
        finish(clear, quit, hostLeft) {
            const g = this.g; if (!g || g.over) return;
            if (this.net) try { localStorage.removeItem(REJOIN_KEY); } catch (e) {}
            if (g.tut) { g.over = true; return; } // チュートリアルは記録しない
            if (g.prac) { this.pracEnd(quit); return; } // 🎯 練習場も 記録しない
            const N = this.net;
            if (N && N.host && !quit) this.netSend({ type: 'dp_end', clear: !!clear }); // 👥 host が おわりを みんなへ
            g.over = true; g.clear = !!clear;
            const d = this.data(), sec = Math.floor(g.t);
            d.runs++; d.kills += g.kills; d.bosses += g.bossKills; if (clear) d.clears++;
            if (clear && !(d.bestDiff >= g.diff)) d.bestDiff = g.diff;
            if (sec > d.best) d.best = sec; const best = (g.cleared || 0) > (d.bestStage || 0); if (best) d.bestStage = g.cleared || 0;
            this.saveData();
            if (window.Meta) Meta.emit('deep', 'result', Object.assign({ sec, kills: g.kills, clear: !!clear, boss: g.bossKills, parries: g.parries, backs: g.backs, mikiri: g.mikiris, elites: g.eliteKills, diff: g.diff, char: g.char }, g.online ? { mode: 'online', n: g.online } : {})); // 🌐 みんなで 遊んだら オンライン（ミッション「オンラインで だれかと遊ぶ」）2026-12-06
            if (quit && !this.isOpen()) return;
            sfx(clear ? 'clear' : 'die', { gap: 0 });
            const html = `${clear ? `<div class="dp-story">${LORE.ending.concat(LORE.endChar[g.p.char] || []).map(q => `<p>${q}</p>`).join('')}</div>` : ''}<div class="dp-res">
                <p class="dp-res-big">${clear ? '🌅 夜明けにたどり着いた！' : quit ? '🚪 帰ってきた' : N ? '🕯 みんなの灯が消えた…' : '🕯 灯が消えた…'}</p>
                <p>${CHARS[g.char].icon} ${CHARS[g.char].name}　⚖ ${DIFFS[g.diff].name}　🗺 ${AREAS[g.areaI || 0].name}　⚔ ${g.cleared || 0} / ${LADDER_N}</p>
                <p>⏱ ${mmss(sec)}${best ? '　最高到達を更新！' : ''}　🗡 ${g.kills}匹</p>
                <p>🛡 パリィ ${g.parries}　🌑 不意打ち ${g.backs}　💨 見切り ${g.mikiris}${g.bossKills ? `　👑 倒したぬし ${g.bossKills}` : ''}</p>
                </div>`;
            if (N) { if (quit) this.leaveNet(); this.dialog(clear ? '🌅 夜明け' : hostLeft ? '部屋を作った人が抜けました' : '🕯 終わり', html + (N ? `<p>👥 ${N.names.join('・')}</p>` : ''), [['🏠 部屋の一覧へ', () => { this.leaveNet(); this.toMenu(); if (window.RoomsUI) RoomsUI.openFor('deep'); }, 'bg-big'], ['戻る', () => { this.leaveNet(); this.toMenu(); }]]); return; }
            this.dialog(clear ? '🌅 夜明け' : '🕯 終わり', html, [['▶ もう一度', () => this.start(), 'bg-big'], ['戻る', () => this.toMenu()]]);
        },

        // ---------------- 📘 チュートリアル（2026-12-05） ----------------
        //   1つずつ「やること」を出して、できたら次へ。チュートリアルのむしは たおれない（`e.tut`）・体にふれても いたくない（`e.tame`）・動かない（`e.dummy`）。灯は1より へらない
        keyLabel() {
            return this.touch ? { move: '◀ ▶', jump: '⤒', down: '▼', attack: '🗡 か画面タップ', parry: '🛡', dodge: '💨', heal: '🫙' }
                : { move: '← → / A D', jump: 'スペース / W / ↑', down: '↓ / S', attack: 'K / クリック', parry: 'E / 右クリック', dodge: 'Shift / C', heal: 'V / Q' };
        },
        tutSteps() {
            const W = this, near = g => PLATS.slice().sort((a, b) => Math.abs(a[0] + a[2] / 2 - g.p.x) - Math.abs(b[0] + b[2] / 2 - g.p.x))[0];
            const have = (g, t) => g.foes.find(e => e.t === t && !e.dead);
            const ensure = (g, t, o) => have(g, t) || W.tutFoe(t, 200, o);
            return [
                { title: '動く', keys: ['left', 'right'], text: L => `<span class="dp-key">${L.move}</span> で左右に動く`, done: g => g.tut.moved >= 300 },
                { title: 'ジャンプ', keys: ['jump'], text: L => `<span class="dp-key">${L.jump}</span> でジャンプ。▼ の足場に乗ろう`, target: g => { const P = near(g); return [P[0] + P[2] / 2, P[1] - 10]; }, done: g => g.p.onGround && g.p.y < GROUND - 40 },
                { title: '二段ジャンプ', keys: ['jump'], text: L => `空中でもう一度 <span class="dp-key">${L.jump}</span>`, done: g => (g.tut.dj || 0) >= 1 },
                { title: '足場から下りる', keys: ['down'], text: L => `足場の上で <span class="dp-key">${L.down}</span> を押し続ける`, done: g => g.tut.dropped },
                { title: '攻撃', keys: ['attack'], text: L => `<span class="dp-key">${L.attack}</span> で攻撃。3回当てよう`, setup: g => { g.foes = []; W.tutFoe('crawl', 150, { dummy: true }); }, done: g => g.tut.hits >= 3 },
                { title: '不意打ち', keys: ['jump', 'dodge', 'attack'], text: L => `後ろから攻撃するとダメージ ×3。跳び越えるか <span class="dp-key">${L.dodge}</span> で後ろに回ろう`, setup: g => { g.foes = []; W.tutFoe('crawl', 220); }, target: g => { const e = have(g, 'crawl'); return e && [e.x - e.face * 45, e.y - 50]; }, done: g => g.backs > g.tut.base.backs },
                { title: 'パリィ', keys: ['parry'], text: L => `<b class="dp-red">赤い範囲</b>に攻撃が来る。一番赤くなったら <span class="dp-key">${L.parry}</span>`, setup: g => { g.foes = []; W.tutFoe('lance', 220); }, done: g => g.parries > g.tut.base.parries },
                { title: '隙を突く', keys: ['attack', 'parry'], text: L => `パリィでひるんだ敵を攻撃するとダメージ ×2`, setup: g => ensure(g, 'lance'), done: g => g.tut.stunHits >= 1 },
                { title: '回避と見切り', keys: ['dodge'], text: L => `攻撃が当たる寸前に <span class="dp-key">${L.dodge}</span> で見切り。次の攻撃のダメージ ×2`, setup: g => ensure(g, 'lance'), done: g => g.mikiris > g.tut.base.mikiris },
                { title: '影返し', keys: ['dodge', 'attack'], text: L => `強敵の攻撃を <span class="dp-key">${L.dodge}</span> で見切る → すぐ <span class="dp-key">${L.attack}</span>`, setup: g => { g.foes = []; g.orbs = []; const e = W.tutFoe('mantis', 230); e.cd = 0.6; }, done: g => (g.tut.counter || 0) >= 1 },
                { title: '弾', keys: ['parry'], text: L => `弾は斬っても消えない。当たる瞬間に <span class="dp-key">${L.parry}</span> ではね返そう`, setup: g => { g.foes = []; g.orbs = []; g.tut.b2 = { pOrb: g.tut.pOrb || 0 }; const e = W.tutFoe('wing', 260); e.cd = 1.5; }, done: g => W.tutCnt(g, 'pOrb') >= 1 },
                { title: '溜め突き', keys: ['attack'], text: L => `<span class="dp-key">${L.attack}</span> を長押しし、光ったら離す。ダメージ ×2.5 で甲羅にも効く`, setup: g => { g.foes = []; g.orbs = []; W.tutFoe('shell', 200, { dummy: true }); }, done: g => g.tut.lunges >= 1 },
                { title: '回復', keys: ['heal'], text: L => `立ち止まって <span class="dp-key">${L.heal}</span> を長押し。敵が落とす灯の欠片を${W.healCost()}つ使って灯を回復`, setup: g => { g.foes = []; g.p.hp = Math.min(2, g.p.maxHp); g.p.oil = 6; }, done: g => g.tut.healed >= 1 }
            ];
        },
        tutCnt(g, k) { return Math.min(1, (g.tut[k] || 0) - ((g.tut.b2 || {})[k] || 0)); },
        tutX(dx) { const p = this.g.p, side = p.x < WORLD_W / 2 ? 1 : -1; return clamp(p.x + side * dx, 40, WORLD_W - 40); },
        tutFoe(t, dx, o) { const e = this.addFoe(t, this.tutX(dx)); e.tut = true; e.tame = true; e.face = this.g.p.x >= e.x ? 1 : -1; e.cd = 1; Object.assign(e, o || {}); return e; },
        // ---------------- 🎯 練習場（2026-12-07）: えらんだ むしと 何度でも たたかう ----------------
        //   強さ（tier）も えらべる。たおすと 少し休んで また出る。ざこは 3びきずつ。記録・かけらは 残らない
        //   たおれたら「もう一度 / ほかの敵 / もどる」
        pracName(t, tier) { return (FOES[t].duel ? TIER_NAME[Math.min((tier || 1) - 1, TIER_NAME.length - 1)] : '') + FOES[t].name + (!FOES[t].duel && tier > 1 ? ' ★' + tier : ''); },
        openPrac() {
            if (this.net || (this.g && !this.g.over)) return; // 👥 部屋に いる間は 開かない
            if (this.g) this.toMenu();
            const last = this._prac || { t: 'mantis', tier: 1 }, box = document.createElement('div'); box.className = 'dp-prac';
            let tier = last.tier || 1;
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
            const tiers = mk('div', 'bg-choice dp-prac-tier');
            const upd = () => tiers.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.tier === tier));
            box.appendChild(mk('b', 'dp-prac-h', '強さ'));
            ['ふつう'].concat(TIER_NAME.slice(1).map(n => n.trim().replace(/の$/, ''))).forEach((n, i) => { const b = mk('button', '', n); b.dataset.tier = i + 1; b.onclick = () => { tier = i + 1; upd(); }; tiers.appendChild(b); });
            box.appendChild(tiers); upd();
            [['⚔ 強敵', t => FOES[t].duel], ['👑 ぬし', t => FOES[t].boss], ['🐛 ざこ', t => !FOES[t].duel && !FOES[t].boss]].forEach(([h, f]) => {
                box.appendChild(mk('b', 'dp-prac-h', h));
                const row = mk('div', 'dp-prac-list');
                Object.keys(FOES).filter(f).forEach(t => { const b = mk('button', 'dp-prac-foe' + (t === last.t ? ' on' : ''), FOES[t].name); b.dataset.t = t; b.style.borderLeftColor = FOES[t].col; b.onclick = () => this.startPrac(t, tier); row.appendChild(b); });
                box.appendChild(row);
            });
            this._pm = this._pm || this.myMarks().eqM.slice(); box.append(mk('b', 'dp-prac-h', `🔖 しるし ${MARK_N}つまで`), this.markCards(this.myMarks().marks, this._pm, () => {}));
            this.dialog('🎯 練習場', box, [['戻る', () => { this.el.dialog.hidden = true; }]]);
        },
        startPrac(t, tier) {
            if (!FOES[t] || this.net) return;
            tier = clamp(tier | 0 || 1, 1, TIER_NAME.length); this._prac = { t, tier };
            this.start();
            const g = this.g, ai = (() => { for (const R of ROSTER) { const i = R.tiers.findIndex(L => L.includes(t)); if (i >= 0) return i; if (R.mid === t) return 1; if (R.last === t) return 2; } return 0; })(); // 本番で 出る 場所（わざの あいだも 同じに なる）
            g.marks = (this._pm || g.marks).filter(t => this.myMarks().marks.includes(t)).slice(0, MARK_N); g.p.hp = g.p.maxHp = (DIFFS[g.diff] || DIFFS[1]).life + this.ch().hp + this.markHp(g.marks); g.prac = { t, tier, n: 0, wait: 1.2 }; g.areaT = 0; g.spawnT = 1e9; g.mobT = 1e9; g.ladder = []; g.areaI = g.stageArea = ai;
        },
        pracUpdate(dt) {
            const g = this.g, P = g.prac; if (g.over || g.foes.some(e => !e.dead && e.prac)) return;
            if ((P.wait -= dt) > 0) return;
            P.wait = 2;
            const t = P.t, F = FOES[t], cam = this.camX(), v = this.view;
            if (F.duel) { g.duelN = P.tier - 1; const e = this.spawnDuel(t); e.prac = true; e.name = this.pracName(t, P.tier); g.bannerText = g.bannerKey = '⚔ ' + e.name; return; }
            const k = 1 + 0.3 * (P.tier - 1);
            if (F.boss) { const e = this.addFoe(t, this.edgeX(cam, v)); e.prac = true; e.hp = e.max = Math.round(e.hp * k); g[t] = true; this.banner(F.name, lore(t).ep); return; }
            for (let i = 0; i < 3; i++) { const e = this.addFoe(t, this.edgeX(cam, v)); e.prac = true; e.hp = e.max = Math.round(e.hp * k); }
        },
        pracEnd(quit) {
            const g = this.g; g.over = true;
            if (quit) { this.toMenu(); return; }
            sfx('die', { gap: 0 });
            const P = g.prac;
            this.dialog('🎯 練習場', `<div class="dp-res">
                <p class="dp-res-big">🕯 灯が消えた…</p>
                <p>${this.pracName(P.t, P.tier)}　🗡 ${P.n}　⏱ ${mmss(Math.floor(g.t))}</p>
                <p>🛡 パリィ ${g.parries}　🌑 不意打ち ${g.backs}　💨 見切り ${g.mikiris}</p>
                </div>`, [['▶ もう一度', () => this.startPrac(P.t, P.tier), 'bg-big'], ['🎯 ほかの敵を選ぶ', () => this.openPrac()], ['戻る', () => this.toMenu()]]);
        },
        startTutorial() {
            this.start();
            const g = this.g; g.areaT = 0; g.marks = []; g.tut = { i: -1, ok: 0, moved: 0, hits: 0, stunHits: 0, lunges: 0, reflect: 0, cut: 0, healed: 0, dropped: false, base: {} };
            g.spawnT = 1e9;
            this.tutNext();
        },
        tutNext() {
            const g = this.g, T = this.tutSteps(); if (!g || !g.tut) return;
            g.tut.i++; g.tut.ok = 0; g.tut.base = { backs: g.backs, parries: g.parries, mikiris: g.mikiris };
            if (g.tut.i >= T.length) { this.tutEnd(); return; }
            const S = T[g.tut.i]; if (S.setup) S.setup(g);
            this.renderTut();
        },
        tutUpdate(dt) {
            const g = this.g, p = g.p, T = this.tutSteps(), S = T[g.tut.i]; if (!S) return;
            g.tut.moved += Math.abs(p.vx) * dt;
            if (S.title === '足場から下りる' && g.tut.wasPlat && this.keys.down) g.tut.dropping = true; // 前のときに足場の上にいて ↓
            g.tut.wasPlat = p.onGround && p.y < GROUND - 40;
            if (g.tut.dropping && p.onGround && p.y >= GROUND) g.tut.dropped = true;
            if (g.tut.ok > 0) { g.tut.ok -= dt; if (g.tut.ok <= 0) this.tutNext(); return; }
            if (S.prog) { const pr = S.prog(g); if (pr !== g.tut.lastPr) { g.tut.lastPr = pr; this.renderTut(); } } // できた数を 出しなおす
            if (S.done(g)) { g.tut.ok = 1.3; sfx('level', { gap: 0 }); g.texts.push({ x: p.x, y: p.y - 80, text: '✅ できた！', col: '#b5ffcf', life: 1.2, size: 22, pop: 0.2 }); this.renderTut(true); }
        },
        renderTut(ok) {
            const g = this.g, box = this.el.tut; if (!g || !g.tut) { box.hidden = true; return; }
            const T = this.tutSteps(), S = T[g.tut.i]; if (!S) { box.hidden = true; return; }
            box.hidden = false; box.classList.toggle('ok', !!ok);
            box.querySelector('.dp-tut-step').textContent = `📘 チュートリアル ${g.tut.i + 1} / ${T.length}`;
            box.querySelector('.dp-tut-title').textContent = (ok ? '✅ ' : '') + S.title;
            box.querySelector('.dp-tut-text').innerHTML = S.text(this.keyLabel(), g);
            this.el.pad.querySelectorAll('button').forEach(b => b.classList.toggle('hint', S.keys.includes(b.dataset.k)));
        },
        tutEnd() {
            const g = this.g, d = this.data(); g.over = true; this.el.tut.hidden = true;
            this.el.pad.querySelectorAll('button').forEach(b => b.classList.remove('hint'));
            d.tut = 1; this.saveData();
            sfx('clear', { gap: 0 });
            this.dialog('📘 チュートリアル完了！', `<div class="dp-res">
                <p class="dp-res-big">準備はばっちり！</p>
                <p>後ろから不意打ち・赤くなったらパリィ・硬い敵には溜め突き</p>
                <p>強敵とぬしを順番に倒そう。最後の底の主を倒すと夜明けです</p>
                </div>`, [['▶ 出発する', () => this.start(), 'bg-big'], ['戻る', () => this.toMenu()]]);
        },
        // ---------------- 🟥 攻撃のとどく所（赤く光る） ----------------
        //   返すもの: { k: 'rect', x1, x2, y1, y2, a } / { k: 'ray', x, y, ang, len, a } / { k: 'land', x, w, a }。a は 0〜1（1 = もうすぐ当たる・当たっている）
        // 🟥 弾の 通る所: (x,y) から ang へ。dist = 弾が 消えるまでに すすむ長さ（速さ×のこりの時間）。地面・かべで 止める
        shotZ(x, y, ang, dist, r, a) {
            if (!Number.isFinite(ang)) ang = 0; const ca = Math.cos(ang), sa = Math.sin(ang), ok = this.g && this.g.tut ? 1 : ORB_K; let len = dist * ok;
            if (ca > 1e-3) len = Math.min(len, (WORLD_W + 20 - x) / ca); else if (ca < -1e-3) len = Math.min(len, (x + 20) / -ca);
            if (sa > 1e-3) len = Math.min(len, (GROUND + 10 - y) / sa);
            return { k: 'ray', x, y, ang, len: Math.max(0, len), w: 2 * r + 16, shot: 1, a };
        },
        // 🟥 とんでいる 弾・地面を 走る波の 通る所（2026-12-06）
        shotZones() {
            const g = this.g, out = [];
            for (const o of g.orbs) if (o.foe && !o.dead) { const sp = Math.hypot(o.vx, o.vy); if (sp > 1) { const z = this.shotZ(o.x, o.y, Math.atan2(o.vy, o.vx), sp * (o.life != null ? Math.max(0, o.life) : 4), o.r || 8, 1); if (o.nb) { z.len = Math.min(z.len, 70); z.a = 0.4; } out.push(z); } } // 弾幕は 帯を みじかく（画面が まっ赤に なるので）
            for (const w of g.waves) if (w.life > 0) { const x2 = clamp(w.x + w.dir * 420 * w.life, 0, WORLD_W); out.push({ k: 'rect', x1: Math.min(w.x, x2), x2: Math.max(w.x, x2), y1: GROUND - 30, y2: GROUND, a: Math.min(1, 0.4 + w.life) }); }
            return out;
        },
        dangerZones(e) {
            const g = this.g, p = g.p, F = FOES[e.t], out = [], f = e.face, side = (x, len) => f > 0 ? [x, x + len] : [x - len, x];
            if (e.dead || e.hide || e.stun > 0) return out;
            if (F.duel || F.boss === 3 || e.mv) { // ⚔ 強いむし（ぬしの ふえた わざも）: 攻撃中は その わざの zone（a=1）。かまえ・空中は 次の わざの zone（だんだん赤く）
                if (!e.mv) return out;
                const ST = e.mv.m.steps, S = ST[e.mv.i];
                const lead = (L, N, sec) => { const d = N.vx && !N.hit ? N.vx * sec * (e.spdK || 1) : 0; if (d > 0) for (const z of L) if (z.k === 'rect') { if (f > 0) z.x2 += d; else z.x1 -= d; } return L; }; // 2026-12-07 点検: ふみこみながら斬るので、赤い範囲もその分 のばす（前は 1〜3割 外でも当たった）
                if (S.st === 'act') return (S.zone && !e.hitDone ? lead(S.zone(e, p), S, Math.max(0, e.stT)).map(z => Object.assign(z, { a: 1, np: S.np })) : out).concat(S.warn ? S.warn(e).map(z => Object.assign(z, { a: 0.7 })) : []);
                if (S.st !== 'wind' && S.st !== 'air') return out;
                const N = ST.slice(e.mv.i + 1).find(q => q.zone || q.aim); if (!N) return out;
                const a = S.st === 'wind' ? 0.25 + 0.65 * clamp(1 - e.stT / (e.stD || 1), 0, 1) : 0.85;
                // 2026-12-06「弾が 通る所 すべてに 長い 赤い帯」: 弾の ねらい（aim の ray）は 地面・かべまで のばす
                return (N.aim ? N.aim(e, p) : lead(N.zone(e, p), N, N.d)).map(z => z.k === 'ray' && !z.beam && !z.hw ? this.shotZ(z.x, z.y, z.ang, 760, 8, a) : Object.assign(z, { a, np: N.np }));
            }
            if (F.atk && !F.boss) {
                const A = F.atk, [x1, x2] = side(e.x, e.r + A.reach + (e.st === 'wind' ? 34 : 8));
                if (e.st === 'wind') out.push({ k: 'rect', x1, x2, y1: e.y - 64, y2: e.y, a: 0.25 + 0.65 * clamp(1 - e.stT / A.wind, 0, 1) });
                else if (e.st === 'act' && !e.hitDone) out.push({ k: 'rect', x1, x2, y1: e.y - 64, y2: e.y, a: 1 });
            } else if (F.hop && (e.st === 'wind' || (e.st === 'act' && !e.hitDone))) {
                out.push({ k: 'land', x: e.lx, w: e.r + 22, a: e.st === 'act' ? 1 : 0.25 + 0.65 * clamp(1 - e.stT / 0.5, 0, 1) });
            } else if (F.dive && e.kind === 'dive' && (e.st === 'wind' || (e.st === 'act' && !e.hitDone))) {
                out.push({ k: 'ray', x: e.x0, y: e.y0, ang: e.dang, len: e.dlen, hw: e.r + 16, a: e.st === 'act' ? 1 : 0.25 + 0.65 * clamp(1 - e.stT / F.dive.wind, 0, 1) });
            } else if (F.shoot && e.st === 'wind') { // 🟥 弾が 通る所（2026-12-06）
                const sp = g.tut ? 120 : 170; out.push(this.shotZ(e.x, e.y, Math.atan2(p.y - 24 - e.y, p.x - e.x), sp * 4, 8, 0.25 + 0.65 * clamp(1 - e.stT / F.shoot.wind, 0, 1)));
            } else if (F.boss === 1) {
                const k = st => clamp(1 - e.stT / (e.stD || st), 0, 1);
                if (e.st === 'qwind' || (e.st === 'quake' && !e.hitDone)) out.push({ k: 'rect', x1: e.x - BOSS_AOE, x2: e.x + BOSS_AOE, y1: GROUND - 70, y2: GROUND, a: e.st === 'quake' ? 1 : 0.25 + 0.65 * k(0.75) });
                else if (e.st === 'swind' || (e.st === 'sweep' && !e.hitDone)) { const [x1, x2] = side(e.x, e.r + 110); out.push({ k: 'rect', x1, x2, y1: e.y - 95, y2: e.y, a: e.st === 'sweep' ? 1 : 0.25 + 0.65 * k(0.7) }); }
                else if (e.st === 'cwind' || (e.st === 'charge' && !e.hitDone)) { const len = e.st === 'cwind' ? 560 * 1.1 : 560 * Math.max(0, e.stT); const [x1, x2] = side(e.x, e.r + len); out.push({ k: 'rect', x1: clamp(x1, 0, WORLD_W), x2: clamp(x2, 0, WORLD_W), y1: e.y - e.r * 2, y2: e.y, a: e.st === 'charge' ? 1 : 0.25 + 0.65 * k(0.8) }); }
                else if (e.st === 'land') { if (!e.hitDone) out.push({ k: 'land', x: e.x, w: e.r + 34, a: 1 }); }
                else if (e.st === 'jwind' || e.st === 'jump') {
                    let lx;
                    if (e.st === 'jwind') lx = e.x + clamp((p.x - e.x) * 1.1, -520, 520) * (2 * 900 / GRAV);
                    else { const tl = (-e.vy + Math.sqrt(Math.max(0, e.vy * e.vy + 2 * GRAV * (GROUND - e.y)))) / GRAV; lx = e.x + e.vx * tl; }
                    lx = clamp(lx, 14, WORLD_W - 14);
                    out.push({ k: 'land', x: lx, w: e.r + 34, a: e.st === 'jump' ? 1 : 0.3 + 0.6 * k(0.5) });
                    out.push({ k: 'rect', x1: lx - e.r - 420 * 1.2, x2: lx + e.r + 420 * 1.2, y1: GROUND - 30, y2: GROUND, a: (e.st === 'jump' ? 0.6 : 0.3) });
                }
            } else if (F.boss === 2) {
                if (e.st === 'fwind') { const base = Math.atan2(p.y - 24 - e.y, p.x - e.x), a = 0.25 + 0.65 * clamp(1 - e.stT / (e.stD || 0.6), 0, 1); for (let i = -2; i <= 2; i++) out.push(this.shotZ(e.x, e.y, base + i * 0.22, 800, 9, a)); }
                if (e.st === 'nwind' || (e.st === 'nova' && !e.hitDone)) out.push({ k: 'circ', x: e.x, y: e.y, r: BOSS_NOVA, a: e.st === 'nova' ? 1 : 0.25 + 0.65 * clamp(1 - e.stT / (e.stD || 0.8), 0, 1) });
                if (e.st === 'bwind' || (e.st === 'slash' && !e.hitDone)) { out.push(Object.assign(this.reapZ(e), { a: e.st === 'slash' ? 1 : 0.3 + 0.6 * clamp(1 - e.stT / (e.stD || 0.5), 0, 1) })); }
                else if (e.st === 'blink' && e.stT < 0.3) { const bx = clamp(p.x - p.face * 110, 40, WORLD_W - 40); out.push({ k: 'land', x: bx, w: 34, a: 0.5 }); }
            }
            return out;
        },
        drawDanger(c, z, t) {
            const pul = 0.85 + Math.sin(t * (z.a >= 1 ? 40 : 14)) * 0.15, a = z.a * pul, C1 = z.np ? '150,70,255' : '255,40,40', C2 = z.np ? '190,130,255' : '255,90,70'; // 🟪 紫 = パリィ できない
            if (z.k === 'out') { // 🌑 光の 帯の 中だけ 安全（にげる 向きを やじるしで）
                const cam = this.camX(), v = this.view, y0 = GROUND - 470, p = this.g.p; c.fillStyle = `rgba(${C1},${0.1 + a * 0.26})`; c.fillRect(cam - 20, y0, Math.max(0, z.x - z.r - cam + 20), GROUND - y0); c.fillRect(z.x + z.r, y0, Math.max(0, cam + v.w + 20 - z.x - z.r), GROUND - y0);
                c.fillStyle = `rgba(181,255,207,${0.08 + a * 0.08})`; c.fillRect(z.x - z.r, y0, z.r * 2, GROUND - y0); c.strokeStyle = 'rgba(181,255,207,0.85)'; c.lineWidth = 3; c.strokeRect(z.x - z.r, y0, z.r * 2, GROUND - y0);
                if (Math.abs(p.x - z.x) > z.r) { const d = z.x > p.x ? 1 : -1, bx = p.x + d * 46 + Math.sin(t * 10) * 5; c.fillStyle = '#b5ffcf'; c.beginPath(); c.moveTo(bx + d * 14, p.y - 24); c.lineTo(bx, p.y - 34); c.lineTo(bx, p.y - 14); c.closePath(); c.fill(); }
                return;
            }
            if (z.k === 'arc') { // 🌙 弧の通り道
                c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = arcAt(z, lerp(z.u0 || 0, 1, i / 24)); c[i ? 'lineTo' : 'moveTo'](x, y - z.up); }
                c.strokeStyle = `rgba(${C1},${0.1 + a * 0.24})`; c.lineWidth = z.r * 2 - 18; c.stroke(); c.strokeStyle = `rgba(${C2},${0.35 + a * 0.55})`; c.lineWidth = 2.5; c.setLineDash([12, 8]); c.stroke(); c.setLineDash([]); c.lineCap = 'butt'; return;
            }
            if (z.k === 'ray' && z.beam) { const ex = z.x + Math.cos(z.ang) * z.len, ey = z.y + Math.sin(z.ang) * z.len; c.lineCap = 'round'; c.strokeStyle = `rgba(${C1},${0.15 + a * 0.4})`; c.lineWidth = z.a >= 1 ? 44 : 14; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(ex, ey); c.stroke(); if (z.a >= 1) { c.strokeStyle = `rgba(${C2},0.75)`; c.lineWidth = 24 + Math.sin(t * 60) * 3; c.stroke(); c.strokeStyle = 'rgba(255,246,228,0.95)'; c.lineWidth = 11; c.stroke(); if (ey > GROUND - 20) { c.fillStyle = 'rgba(255,246,228,0.8)'; for (let i = 0; i < 6; i++) { const q = (t * 3 + i * 0.37) % 1, sx = ex + (i - 2.5) * 13; c.globalAlpha = 1 - q; c.fillRect(sx, GROUND - 8 - q * 54, 4, 12); } c.globalAlpha = 1; } } c.lineCap = 'butt'; return; }
            if (z.k === 'rect') {
                const gr = c.createLinearGradient(0, z.y1, 0, z.y2); gr.addColorStop(0, `rgba(${C1},${0.05 + a * 0.12})`); gr.addColorStop(1, `rgba(${C1},${0.12 + a * 0.33})`);
                c.fillStyle = gr; c.fillRect(z.x1, z.y1, z.x2 - z.x1, z.y2 - z.y1);
                c.strokeStyle = `rgba(${C2},${0.35 + a * 0.6})`; c.lineWidth = z.a >= 1 ? 3 : 2; c.strokeRect(z.x1, z.y1, z.x2 - z.x1, z.y2 - z.y1);
                c.fillStyle = `rgba(${C2},${0.4 + a * 0.5})`; c.fillRect(z.x1, z.y2 - 3, z.x2 - z.x1, 3);
            } else if (z.k === 'ray' && z.shot) { // 弾の 通る所: はっきりした 長い 帯
                const ex = z.x + Math.cos(z.ang) * z.len, ey = z.y + Math.sin(z.ang) * z.len;
                c.lineCap = 'round'; c.strokeStyle = `rgba(${C1},${0.12 + a * 0.22})`; c.lineWidth = z.w; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(ex, ey); c.stroke();
                c.strokeStyle = `rgba(${C2},${0.35 + a * 0.55})`; c.lineWidth = 2; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(ex, ey); c.stroke(); c.lineCap = 'butt';
            } else if (z.k === 'ray') {
                const ex = z.x + Math.cos(z.ang) * z.len, ey = z.y + Math.sin(z.ang) * z.len;
                c.lineCap = 'round'; c.strokeStyle = `rgba(${C1},${0.08 + a * 0.2})`; c.lineWidth = z.hw ? z.hw * 2 - 18 : 18; c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(ex, ey); c.stroke();
                c.strokeStyle = `rgba(255,110,90,${0.3 + a * 0.6})`; c.lineWidth = 1.5; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(z.x, z.y); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]); c.lineCap = 'butt';
            } else if (z.k === 'circ') {
                c.fillStyle = `rgba(${C1},${0.06 + a * 0.16})`; c.beginPath(); c.arc(z.x, z.y, z.r, 0, 7); c.fill();
                c.strokeStyle = `rgba(${C2},${0.35 + a * 0.6})`; c.lineWidth = z.a >= 1 ? 3 : 2; c.stroke();
            } else if (z.k === 'land') {
                c.fillStyle = `rgba(${C1},${0.12 + a * 0.3})`; c.beginPath(); c.ellipse(z.x, GROUND - 2, z.w, 10, 0, 0, 7); c.fill();
                c.strokeStyle = `rgba(${C2},${0.4 + a * 0.6})`; c.lineWidth = 2.5; c.stroke();
                c.beginPath(); c.moveTo(z.x - 9, GROUND - 52); c.lineTo(z.x + 9, GROUND - 52); c.lineTo(z.x, GROUND - 38); c.closePath(); c.fillStyle = `rgba(${C2},${0.5 + a * 0.5})`; c.fill();
            }
        },
        // ---------------- 💥 当たった瞬間の絵 ----------------
        // とがった山を1つ（x, 地面 y, 幅, 高さ, かたむき）。形 sh: r 岩 / b 刃 / c 結晶 / f 火
        spike(c, sh, x, y, w, h, ln) {
            c.beginPath(); c.moveTo(x - w, y);
            if (sh === 'r') { c.lineTo(x - w * 0.75 + ln * 0.4, y - h * 0.5); c.lineTo(x - w * 0.3 + ln * 0.7, y - h * 0.82); c.lineTo(x + ln, y - h); c.lineTo(x + w * 0.45 + ln * 0.6, y - h * 0.66); c.lineTo(x + w * 0.7 + ln * 0.3, y - h * 0.3); }
            else if (sh === 'b') c.quadraticCurveTo(x - w * 0.5 + ln * 0.2, y - h * 0.6, x + ln * 1.6, y - h);
            else if (sh === 'c') { c.lineTo(x - w * 0.7 + ln * 0.7, y - h * 0.72); c.lineTo(x + ln, y - h); c.lineTo(x + w * 0.7 + ln * 0.7, y - h * 0.66); }
            else { c.bezierCurveTo(x - w * 1.5, y - h * 0.4, x - w * 0.1, y - h * 0.5, x + ln, y - h); c.bezierCurveTo(x + w * 0.3, y - h * 0.55, x + w * 1.5, y - h * 0.4, x + w, y); }
            if (sh === 'b') c.quadraticCurveTo(x + w * 0.6, y - h * 0.4, x + w, y); else c.lineTo(x + w, y);
            c.closePath();
        },
        drawHit(c, f, cam, v) {
            const a = clamp(f.life / f.max, 0, 1), u = 1 - a, R = i => { const q = Math.sin((f.sd || 0) * 12.9 + i * 78.2) * 43758.5; return q - Math.floor(q); }, L0 = cam - 60, R0 = cam + v.w + 60;
            if (f.k === 'bl') {
                const x1 = Math.max(f.x1, L0), x2 = Math.min(f.x2, R0); if (x2 <= x1) return;
                const H = f.y2 - f.y1, floor = f.y2 >= GROUND - 4, tall = H > 300, up = Math.min(1, u * 9) * (u > 0.55 ? 1 - (u - 0.55) / 0.45 * 0.8 : 1), al = Math.min(1, a * 2.2);
                if (u < 0.3) { c.globalAlpha = (1 - u / 0.3) * (x2 - x1 > 500 && H > 200 ? 0.45 : 0.85); const fl = c.createLinearGradient(0, f.y1, 0, f.y2); fl.addColorStop(0, rgba(f.hi, floor ? 0 : 0.9)); fl.addColorStop(1, rgba(f.hi, floor ? 0.95 : 0)); c.fillStyle = fl; c.fillRect(x1, f.y1, x2 - x1, H); c.globalAlpha = (1 - u / 0.3) * 0.7; c.fillStyle = '#ffffff'; const k = 1 - u / 0.3; if (tall && x2 - x1 < 220) c.fillRect((f.x1 + f.x2) / 2 - (f.x2 - f.x1) * 0.28 * k, f.y1, (f.x2 - f.x1) * 0.56 * k, H); }
                const gap = tall && f.x2 - f.x1 > 220 ? 64 : 30, base = floor ? f.y2 : f.y1, dir = floor ? 1 : -1, hh = tall ? Math.min(H, floor && f.x2 - f.x1 < 220 ? 440 : 250) : H * 1.15;
                const q = c.createLinearGradient(0, base, 0, base - dir * hh); q.addColorStop(0, f.lo); q.addColorStop(0.55, f.lo); q.addColorStop(1, f.hi); c.globalAlpha = al;
                for (let i = Math.ceil((x1 - f.x1) / gap - 0.5), n = 0; n < 46 && f.x1 + (i + 0.5) * gap < x2; i++, n++) {
                    const x = f.x1 + (i + 0.5) * gap, h = hh * (0.5 + 0.5 * R(i)) * up, w = gap * (0.5 + 0.3 * R(i + 50)), ln = (R(i + 90) - 0.5) * gap * 0.9; c.save(); if (dir < 0) { c.translate(0, 2 * base); c.scale(1, -1); } this.spike(c, f.sh, x, base, w, h, ln); c.fillStyle = q; if (dir < 0) c.fillStyle = f.lo; c.fill(); c.strokeStyle = f.hi; c.lineWidth = 1.6; c.stroke(); c.restore();
                }
                c.fillStyle = f.hi; for (let i = 0; i < 14; i++) { const x = f.x1 + (f.x2 - f.x1) * R(i + 200); if (x < L0 || x > R0) continue; const vy = 260 + R(i + 220) * 380, t = u * f.max, y = floor ? GROUND - 10 - vy * t + 900 * t * t : f.y1 + 40 + 700 * t * R(i + 240), s = 3 + R(i + 260) * 6; if (y > GROUND) continue; c.globalAlpha = al; c.save(); c.translate(x + (R(i + 280) - 0.5) * 240 * t, y); c.rotate(t * 9 + i); c.fillRect(-s, -s * 0.6, s * 2, s * 1.2); c.restore(); }
            } else if (f.k === 'sw') {
                const r = f.r * (0.45 + 0.6 * (1 - a * a)); if (f.x + r < L0 || f.x - r > R0) return;
                const q = c.createRadialGradient(f.x, f.y, r * 0.15, f.x, f.y, r); q.addColorStop(0, u < 0.35 ? '#ffffff' : f.hi); q.addColorStop(0.5, f.hi); q.addColorStop(1, rgba(f.lo, 0)); c.globalAlpha = a * 0.75; c.fillStyle = q; c.beginPath(); c.arc(f.x, f.y, r, 0, 7); c.fill();
                c.globalAlpha = a; c.strokeStyle = f.hi; c.lineWidth = 12 * a + 1; c.beginPath(); c.arc(f.x, f.y, r, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3 * a; c.beginPath(); c.arc(f.x, f.y, r * 0.8, 0, 7); c.stroke();
                c.fillStyle = f.hi; for (let i = 0; i < 12; i++) { const an = i / 12 * 6.283 + R(i) * 0.4, d1 = r * 0.7, d2 = r * (1.05 + R(i + 9) * 0.45), w = 0.07; c.beginPath(); c.moveTo(f.x + Math.cos(an - w) * d1, f.y + Math.sin(an - w) * d1); c.lineTo(f.x + Math.cos(an) * d2, f.y + Math.sin(an) * d2); c.lineTo(f.x + Math.cos(an + w) * d1, f.y + Math.sin(an + w) * d1); c.fill(); }
            } else if (f.k === 'crk') {
                const x1 = Math.max(f.x - f.w, L0), x2 = Math.min(f.x + f.w, R0); if (x2 <= x1) return; c.globalAlpha = Math.min(1, a * 1.6); c.lineJoin = 'round';
                for (const [col, lw] of [['#050308', 7], [f.hi, 2.2]]) { c.strokeStyle = col; c.lineWidth = lw * (0.4 + 0.6 * a); c.beginPath(); for (let i = Math.floor(x1 / 26), s = 0; i * 26 < x2; i++, s++) { const x = i * 26, y = GROUND + 6 + (R(i & 63) * 2 - 1) * 8 + Math.abs(x - f.x) / (f.w + 1) * 3; c[s ? 'lineTo' : 'moveTo'](x, y); if (R((i & 63) + 70) > 0.6) { c.lineTo(x + 9 - R(i & 31) * 18, y + 14 + R((i & 63) + 30) * 26); c.moveTo(x, y); } } c.stroke(); }
            } else if (f.k === 'dst') {
                if (f.x + f.w + 160 < L0 || f.x - f.w - 160 > R0) return; c.fillStyle = mix(f.lo, '#b0a898', 0.5);
                for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, d = f.w * (0.3 + 0.7 * R(i)) + u * (60 + R(i + 20) * 130), r = 10 + u * 30 * (0.6 + R(i + 40)); c.globalAlpha = a * 0.34; c.beginPath(); c.arc(f.x + s * d, GROUND - 6 - r * 0.5 - u * 26 * R(i + 60), r, 0, 7); c.fill(); }
            } else if (f.k === 'cut') { // 大きな 三日月
                c.save(); c.translate(f.x, f.y); c.scale(f.face || 1, f.up ? -1 : 1); c.globalAlpha = a; const A0 = -1.5 + u * 0.5, A1 = 1.0 + u * 0.6, W = f.w * (0.92 + u * 0.14), h = Math.max(40, f.h), k = 0.34 * a + 0.06;
                c.fillStyle = f.lo; c.beginPath(); c.ellipse(0, 0, W * 1.06, h * 1.1, 0, A0, A1); c.ellipse(-W * 0.1, 0, W * (1 - k * 1.5), h * (1 - k), 0, A1, A0, true); c.fill();
                c.fillStyle = f.hi; c.beginPath(); c.ellipse(0, 0, W, h, 0, A0, A1); c.ellipse(-W * 0.06, 0, W * (1 - k), h * (1 - k * 0.7), 0, A1, A0, true); c.fill();
                c.strokeStyle = '#fff'; c.lineWidth = 4 * a + 1; c.beginPath(); c.ellipse(0, 0, W, h, 0, A0 + 0.2, A1); c.stroke(); c.restore();
            } else if (f.k === 'drk') { // 光の外が つぶれる
                const y0 = GROUND - 470; for (const [p, q] of [[L0, f.x - f.r], [f.x + f.r, R0]]) { if (q <= p) continue; c.globalAlpha = a * (u < 0.15 ? 0.4 : 0.85); c.fillStyle = u < 0.15 ? f.hi : '#0a0614'; c.fillRect(p, y0, q - p, GROUND - y0); c.strokeStyle = f.hi; c.lineWidth = 3 * a + 0.5; for (let i = 0; i < 9; i++) { let x = p + (q - p) * R(i + p); c.beginPath(); c.moveTo(x, y0); for (let y = y0 + 60; y <= GROUND; y += 60) { x += (R(i * 9 + y) - 0.5) * 46; c.lineTo(x, y); } c.stroke(); } }
            }
            c.globalAlpha = 1;
        },
        // 動いている わざ: 力をためる線・突進のいきおい・走る波
        drawLive(c, e, t) {
            const F = FOES[e.t]; if (!(F.duel || F.boss) || e.stun > 0 || e.dead) return; const [hi, lo, sh] = MAT[e.t] || MAT.boss1, m = e.mv, S = m && m.m.steps[m.i];
            if (this.isWarn(e)) { // 光が体へ 集まる
                const k = clamp(1 - e.stT / (e.stD || 1), 0, 1), big = m && m.m.big, n = big ? 20 : 10, R = e.r * (big ? 4.6 : 3), cy = midY(e); c.strokeStyle = hi; c.lineCap = 'round';
                for (let i = 0; i < n; i++) { const q = (t * (1.3 + k) + i * 0.618) % 1, a = i * 2.4, d = R * (1 - q) + e.r * 0.9; c.globalAlpha = q * (0.25 + 0.6 * k); c.lineWidth = big ? 3.5 : 2; c.beginPath(); c.moveTo(e.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85); c.lineTo(e.x + Math.cos(a) * (d + 16 + 22 * k), cy + Math.sin(a) * (d + 16 + 22 * k) * 0.85); c.stroke(); }
                c.globalAlpha = (big ? 0.34 : 0.18) * k; c.fillStyle = hi; c.beginPath(); c.ellipse(e.x, GROUND, e.r * (big ? 4 : 2.4) * (0.6 + 0.4 * k), 9 + 5 * k, 0, 0, 7); c.fill(); c.globalAlpha = 1; c.lineCap = 'butt'; return;
            }
            const rush = m ? S && S.hit && S.st === 'act' : e.st === 'charge';
            if (rush && Math.abs(e.vx) > 300) { const f = Math.sign(e.vx), H = e.r * 2; c.fillStyle = hi; for (let i = 0; i < 9; i++) { const y = e.y - H * (i + 0.5) / 9, L = 90 + ((i * 47 + Math.floor(t * 40) * 31) % 90); c.globalAlpha = 0.5; c.beginPath(); c.moveTo(e.x - f * e.r * 0.5, y - 3); c.lineTo(e.x - f * (e.r + L), y); c.lineTo(e.x - f * e.r * 0.5, y + 3); c.fill(); } c.globalAlpha = 0.4; c.fillStyle = hi; c.beginPath(); c.ellipse(e.x + f * e.r * 0.9, e.y - e.r, e.r * 0.5, e.r * 1.25, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
            if (m && m.m.kind === 'sweep' && S && S.st === 'act') { const z = S.zone(e)[0], x = (z.x1 + z.x2) / 2, d = (e.ed || 1) * (m.i % 4 === 1 ? 1 : -1); c.save(); c.translate(x, 0); c.scale(d, 1); for (const [s, col] of [[1.25, lo], [1, hi]]) { c.fillStyle = col; c.globalAlpha = s > 1 ? 0.9 : 0.75; c.beginPath(); c.moveTo(-120 * s, GROUND); c.quadraticCurveTo(-30, GROUND - 24 * s, -8, GROUND - 92 * s); c.quadraticCurveTo(34 * s, GROUND - 96 * s, 44 * s, GROUND - 58 * s); c.quadraticCurveTo(16, GROUND - 66, 26, GROUND); c.fill(); } c.restore(); c.globalAlpha = 1; for (let i = -3; i <= 1; i++) { this.spike(c, sh, x + d * i * 26, GROUND, 13, 40 + ((i + 5) * 37 + Math.floor(t * 20)) % 40, d * 10); c.fillStyle = lo; c.fill(); } }
        },
        // 🧱 大きな壁と、使えなくなった側
        drawWall(c, t, A, cam, v, top) {
            const W = this.g && this.g.wall; if (!W) return; const m = WORLD_W / 2, left = W.lo === 0;
            if (W.w > 0) { const p = this.g.p, out = left ? p.x > W.hi - 16 : p.x < W.lo + 16, x1 = left ? m : 0, x2 = left ? WORLD_W : m, k = clamp(1 - W.w / W.W, 0, 1); c.fillStyle = `rgba(0,0,6,${0.45 * k})`; c.fillRect(x1, top - 50, x2 - x1, v.h + 100); if (out) { const d = left ? -1 : 1, bx = p.x + d * 46 + Math.sin(t * 10) * 5; c.fillStyle = '#b5ffcf'; c.beginPath(); c.moveTo(bx + d * 14, p.y - 24); c.lineTo(bx, p.y - 34); c.lineTo(bx, p.y - 14); c.closePath(); c.fill(); } return; }
            const age = (W.sec || 10) - W.t, H = 470 * Math.min(1, age / 0.16) * (W.t < 0.5 ? W.t / 0.5 : 1), y = GROUND - H; c.fillStyle = 'rgba(0,0,6,0.72)'; c.fillRect(left ? m : -20, top - 50, WORLD_W / 2 + 20, v.h + 100);
            const q = c.createLinearGradient(m - 40, 0, m + 40, 0); q.addColorStop(0, mix(A.mid, A.edge, 0.55)); q.addColorStop(0.35, mix(A.mid, A.edge, 0.22)); q.addColorStop(1, A.ground); c.fillStyle = q;
            c.beginPath(); c.moveTo(m - 46, GROUND + 4); for (let i = 1; i < 10; i++) c.lineTo(m - 34 - (i * 37 % 11) + 3, GROUND - H * i / 10); c.lineTo(m - 20, y - 16); c.lineTo(m - 2, y - 40 * Math.min(1, H / 200)); c.lineTo(m + 20, y - 10); for (let i = 9; i > 0; i--) c.lineTo(m + 31 + (i * 53 % 12), GROUND - H * i / 10); c.lineTo(m + 46, GROUND + 4); c.fill(); c.strokeStyle = A.edge; c.lineWidth = 2.5; c.stroke();
            c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 2; for (let yy = GROUND - 44, i = 0; yy > y + 10; yy -= 46, i++) { c.beginPath(); c.moveTo(m - 32, yy); c.lineTo(m - 8 + (i % 3) * 8, yy - 7); c.lineTo(m + 32, yy + 4); c.moveTo(m - 10 + (i % 2) * 20, yy - 4); c.lineTo(m - 4 + (i % 2) * 14, yy - 42); c.stroke(); }
            c.fillStyle = rgba(A.glow, 0.4 + Math.sin(t * 3) * 0.15); for (let i = 0; i < 5; i++) { const yy = GROUND - 50 - i * 84; if (yy > y + 20) { c.beginPath(); c.moveTo(m, yy - 13); c.lineTo(m + 7, yy); c.lineTo(m, yy + 13); c.lineTo(m - 7, yy); c.fill(); } }
            if (age < 0.8) { c.fillStyle = '#9a8f80'; for (let i = 0; i < 10; i++) { const r = 14 + age * 50 * (0.5 + (i * 37 % 10) / 10); c.globalAlpha = 0.4 * (1 - age / 0.8); c.beginPath(); c.arc(m + (i - 4.5) * (14 + age * 40), GROUND - r * 0.5, r, 0, 7); c.fill(); } c.globalAlpha = 1; }
        },
        // ---------------- 絵 ----------------
        camX() { const v = this.view, g = this.g, p = g.p; return v.w >= WORLD_W ? (WORLD_W - v.w) / 2 : clamp(g.cam != null ? g.cam : p.x - v.w / 2, 0, WORLD_W - v.w); },
        camY() { const v = this.view; return GROUND + v.pad - v.h; },
        puff(x, y, n, col) { const g = this.g; for (let i = 0; i < n; i++) g.fx.push({ k: 'dot', x, y, vx: rnd(-160, 160), vy: rnd(-220, 40), col, life: rnd(0.3, 0.7), max: 0.7 }); },
        // 場所ごとの景色（奥の岩・つらら・草・結晶・こわれた柱）を1回だけ作る
        makeBg(ai) {
            let seed = 7 + ai * 101; const R = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
            const far = [], mid = [], props = [], hang = [], tufts = [], fore = [], shafts = [];
            for (let x = -200; x < WORLD_W + 400; x += 60 + R() * 90) far.push([x, 60 + R() * 200, 30 + R() * 60, R()]);
            for (let x = -200; x < WORLD_W + 400; x += 120 + R() * 160) mid.push([x, 80 + R() * 160, 26 + R() * 40, R()]);
            for (let x = 40; x < WORLD_W; x += 90 + R() * 160) props.push([x, 0.6 + R() * 0.8, R()]);
            for (let x = 20; x < WORLD_W; x += 70 + R() * 120) hang.push([x, 40 + R() * 110, R()]);
            for (let x = 0; x < WORLD_W; x += 14 + R() * 26) tufts.push([x, R()]);
            for (let x = -100; x < WORLD_W + 600; x += 260 + R() * 300) fore.push([x, 30 + R() * 50, R()]);
            for (let i = 0; i < 6; i++) shafts.push([R() * WORLD_W, 40 + R() * 60, R()]);
            const marks = []; { const off = Math.floor(R() * 4); for (let i = 0, x = 60 + R() * 80; x < WORLD_W * 0.62 + 900; i++, x += 250 + R() * 130) marks.push([x, R(), (i * 3 + off) % 4]); } // 🏛 門・坑・都の建物
            return { far, mid, props, hang, tufts, fore, shafts, marks };
        },
        draw() {
            const g = this.g, c = this.ctx, v0 = this.view; if (!g || !v0) return;
            const v = v0, cam = this.camX(), camY = this.camY(), W = this.el.canvas.width, H = this.el.canvas.height; this._top = camY;
            const ai = g.areaI || 0, bk = clamp((g.t - (g.areaStart || 0)) / 8, 0, 1), from = ai > 0 && bk < 1 ? ai - 1 : -1;
            c.setTransform(1, 0, 0, 1, 0, 0);
            const sx = 0, sy = 0; // 📷 画面は ゆらさない（2026-12-07）
            // 景色（場所が変わるときは、うすくかさねて変える）
            if (from >= 0) { this.drawScene(c, from, 1, cam, camY, v, W, H, sx, sy); this.drawScene(c, ai, bk, cam, camY, v, W, H, sx, sy); }
            else this.drawScene(c, ai, 1, cam, camY, v, W, H, sx, sy);
            c.setTransform(v.s, 0, 0, v.s, (-cam + sx) * v.s, (-camY + sy) * v.s);
            const A = AREAS[ai];
            // 🕯 灯の欠片
            for (const m of g.gems) { const bob = m.pull ? 0 : Math.sin(g.t * 4 + m.x) * 2, y = m.y + bob; c.fillStyle = 'rgba(255,207,107,0.16)'; c.beginPath(); c.arc(m.x, y, 15 + Math.sin(g.t * 5 + m.x) * 2, 0, 7); c.fill(); c.fillStyle = '#ffcf6b'; c.beginPath(); c.moveTo(m.x, y - 9); c.lineTo(m.x + 5.5, y); c.lineTo(m.x, y + 8); c.lineTo(m.x - 5.5, y); c.fill(); c.fillStyle = '#fff3cf'; c.beginPath(); c.moveTo(m.x, y - 9); c.lineTo(m.x + 1.5, y); c.lineTo(m.x - 5.5, y); c.fill(); }
            c.shadowBlur = 0;
            // 地面の波
            // 🌑 大わざの かまえの間は まわりが暗くなる
            { const e = g.foes.find(q => !q.dead && q.mv && q.mv.m.big && q.st === 'wind' && !(q.stun > 0)); g.omen = clamp((g.omen || 0) + (e ? 0.05 : -0.07), 0, 1); if (g.omen > 0) { c.fillStyle = `rgba(3,2,10,${0.42 * g.omen})`; c.fillRect(cam - 20, camY - 20, v.w + 40, v.h + 40); } }
            for (const f of g.fx) if (f.k === 'crk') this.drawHit(c, f, cam, v); // 地割れは 敵の下に
            // 🟥 攻撃のとどく所
            for (const e of g.foes) if (!e.dead && e.x > cam - 700 && e.x < cam + v.w + 700) for (const z of this.dangerZones(e)) this.drawDanger(c, z, g.t);
            for (const z of this.shotZones()) this.drawDanger(c, z, g.t);
            if (g.tut && !g.over) { const S = this.tutSteps()[g.tut.i], tg = S && S.target && S.target(g); if (tg) { const by = Math.sin(g.t * 6) * 6; c.fillStyle = '#b5ffcf'; c.shadowColor = '#b5ffcf'; c.shadowBlur = 12; c.beginPath(); c.moveTo(tg[0] - 12, tg[1] - 30 + by); c.lineTo(tg[0] + 12, tg[1] - 30 + by); c.lineTo(tg[0], tg[1] - 12 + by); c.closePath(); c.fill(); c.shadowBlur = 0; } }
            for (const w of g.waves) { c.fillStyle = `rgba(255,140,110,${Math.min(1, w.life)})`; c.beginPath(); c.moveTo(w.x - 16, GROUND); c.lineTo(w.x, GROUND - 26); c.lineTo(w.x + 16, GROUND); c.fill(); }
            // たおれたむし
            for (const e of g.dead) { c.save(); c.globalAlpha = clamp(e.life / e.max, 0, 1); c.translate(e.x, e.y - e.r); c.rotate(e.rot); c.translate(-e.x, -(e.y - e.r)); this.drawFoe(c, { t: e.t, x: e.x, y: e.y, r: e.r, face: e.face, anim: 0, wp: 0, st: 'dead', hp: 1, max: 1, flash: 0, stun: 0, sq: 0, elite: e.elite, pa: e.pa }); c.restore(); }
            // むし
            for (const e of g.foes) if (!e.hide && !e.dead && e.x > cam - 140 && e.x < cam + v.w + 140) {
                this.drawLive(c, e, g.t); this.drawFoe(c, e);
                if (e.iv > 0) { // 🛡 無敵の 光る から（おわりぎわは ちかちか）
                    const R0 = e.r * 1.75 + Math.sin(g.t * 9) * 2, cy = midY(e); c.globalAlpha = e.iv < 0.8 && Math.sin(g.t * 30) > 0 ? 0.3 : 1; c.fillStyle = 'rgba(255,233,168,0.14)'; c.strokeStyle = '#ffe9a8'; c.lineWidth = 3; c.beginPath();
                    for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI * 2 + g.t * 0.6; c[i ? 'lineTo' : 'moveTo'](e.x + Math.cos(a) * R0, cy + Math.sin(a) * R0); } c.fill(); c.stroke(); c.globalAlpha = 1;
                }
            }
            // 👥 なかまの 灯もり（名前つき・たおれていると うすい）
            if (this.net) for (const m of this.mates()) { const al = m.hp > 0 ? 1 : 0.3; c.globalAlpha = al; this.drawKnight(c, m, m.ch, al); c.globalAlpha = 1; c.font = '13px "DotGothic16", sans-serif'; c.textAlign = 'center'; c.fillStyle = m.hp > 0 ? '#cfe0ff' : '#777'; c.fillText((m.hp > 0 ? '' : '💀 ') + (m.name || ''), m.x, m.y - 80); for (let i = 0; i < m.maxHp; i++) { c.fillStyle = i < m.hp ? '#ffcf6b' : 'rgba(255,255,255,0.18)'; c.fillRect(m.x - m.maxHp * 7 + i * 14, m.y - 76, 11, 7); }
                if (m.hp <= 0 && g.p.hp > 0 && Math.abs(m.x - g.p.x) < RAISE_R * 2.5) { // 👥 おこせる: 長おしの わ
                    const k = this.downMate() === m ? clamp((g.p.raiseT || 0) / this.raiseSec(), 0, 1) : 0;
                    c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = 4; c.beginPath(); c.arc(m.x, m.y - 100, 13, 0, 7); c.stroke();
                    if (k > 0) { c.strokeStyle = '#ffcf6b'; c.beginPath(); c.arc(m.x, m.y - 100, 13, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke(); }
                    c.font = '14px "DotGothic16", sans-serif'; c.fillStyle = '#ffcf6b'; c.fillText('🫙', m.x, m.y - 95);
                } }
            // 灯もり（光・残像・体）
            const p = g.p, CH = this.ch();
            for (const f of g.fx) if (f.k === 'ghost') { c.globalAlpha = (f.life / f.max) * 0.45; this.drawGhost(c, f.x, f.y, f.face, f.col || '#5f86c9'); }
            c.globalAlpha = 1;
            const gl = c.createRadialGradient(p.x, p.y - 30, 4, p.x, p.y - 30, 100); gl.addColorStop(0, rgba(CH.lamp, 0.2 + (p.healT > 0 ? 0.2 : 0))); gl.addColorStop(1, rgba(CH.lamp, 0));
            if (p.hp > 0) { c.fillStyle = gl; c.fillRect(p.x - 100, p.y - 130, 200, 200); }
            if (this.net && p.hp <= 0) this.drawKnight(c, p, CH, 0.3); // 👥 倒れたら自分も仲間と同じに薄く（2026-12-07「死んだあと透明にならない」）
            else if (!(p.inv > 0 && p.dodgeT <= 0 && p.lungeT <= 0 && Math.floor(p.inv * 14) % 2 && !p.parryOK)) { if (p.shade > 0) c.globalAlpha = 0.45; this.drawKnight(c, p, CH, p.shade > 0 ? 0.45 : 1); c.globalAlpha = 1; }
            if (this.net) for (const m of this.mates()) this.drawEmo(c, m);
            this.drawEmo(c, p);
            if (p.ward && p.hp > 0) { c.strokeStyle = 'rgba(255,233,168,0.75)'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y - 22, 30 + Math.sin(g.t * 5) * 1.5, 0, 7); c.stroke(); } // 🪲 しるし
            // 🟢 スタミナ: へっているときは 足もとにも 大きめの バー（2026-12-06）
            if (p.hp > 0 && p.sta != null && p.sta < STA_MAX - 0.5) { const sk = clamp(p.sta / STA_MAX, 0, 1), low = p.sta < this.dodgeCost(), bw = 64, bx = p.x - bw / 2, byy = p.y + 8; c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(bx - 2, byy - 2, bw + 4, 10); c.fillStyle = p.staFlash > 0 && Math.sin(g.t * 40) > 0 ? '#ff6a5a' : low ? '#5f8f6a' : '#8fe3a0'; c.fillRect(bx, byy, bw * sk, 6); }
            // 🛡 パリィの待ち時間: 頭の上に 小さな輪（へっていく）
            if (p.hp > 0 && p.parryCD > 0.04 && p.parryCDMax > 0.2) { const k = clamp(p.parryCD / p.parryCDMax, 0, 1), x = p.x, y = p.y - 86; c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.stroke(); c.strokeStyle = 'rgba(143,216,255,0.85)'; c.beginPath(); c.arc(x, y, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); c.stroke(); }
            c.shadowBlur = 0;
            for (const o of g.orbs) { c.fillStyle = o.foe ? ORBC[o.oc || 0] || ORBC[0] : '#8fd8ff'; { const sp = Math.hypot(o.vx, o.vy) || 1, L = Math.min(38, 12 + sp * 0.11), ux = o.vx / sp, uy = o.vy / sp; c.globalAlpha = 0.45; c.beginPath(); c.moveTo(o.x - ux * L, o.y - uy * L); c.lineTo(o.x - uy * o.r, o.y + ux * o.r); c.lineTo(o.x + uy * o.r, o.y - ux * o.r); c.fill(); } c.globalAlpha = 0.3; c.beginPath(); c.arc(o.x, o.y, o.r * 1.9, 0, 7); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(o.x, o.y, o.r + Math.sin(g.t * 20) * 0.8, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y, o.r * 0.4, 0, 7); c.fill(); }
            this.drawMine(c, g.t);
            // エフェクト
            for (const f of g.fx) {
                const a = f.life / (f.max || 1);
                if (f.k === 'bl' || f.k === 'sw' || f.k === 'dst' || f.k === 'cut' || f.k === 'drk') this.drawHit(c, f, cam, v);
                else if (f.k === 'dot') { f.x += f.vx * 0.016; f.y += f.vy * 0.016; f.vy += 8; c.globalAlpha = a; c.fillStyle = f.col; c.fillRect(f.x - 2, f.y - 2, 4, 4); }
                else if (f.k === 'rise') { f.y -= 0.9; c.globalAlpha = a; c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, 2, 0, 7); c.fill(); }
                else if (f.k === 'ring') { c.globalAlpha = a; c.strokeStyle = f.col || '#8fd8ff'; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, 34 - a * 20, 0, 7); c.stroke(); }
                else if (f.k === 'boom') { c.globalAlpha = a; c.strokeStyle = '#fff2a6'; c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, (f.r || 45) * 1.1 - a * 30, 0, 7); c.stroke(); }
                else if (f.k === 'cry') { const up = Math.min(1, (1 - a) * 7), h = f.h * up; c.globalAlpha = Math.min(1, a * 3); for (const [dx, k, w, ln] of [[-18, 0.6, 11, -0.22], [16, 0.7, 12, 0.2], [0, 1, 16, 0.02]]) { c.save(); c.translate(f.x + dx, GROUND); c.rotate(ln); const q = c.createLinearGradient(0, 0, 0, -h * k); q.addColorStop(0, '#4b3a78'); q.addColorStop(1, '#e8dcff'); c.fillStyle = q; c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * 0.8, -h * k * 0.75); c.lineTo(0, -h * k); c.lineTo(w * 0.8, -h * k * 0.7); c.lineTo(w, 0); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-w * 0.2, 0); c.lineTo(0, -h * k); c.stroke(); c.restore(); } }
                else if (f.k === 'spark') { const d = (1 - a) * 30; c.globalAlpha = a; c.strokeStyle = '#cfefff'; c.lineWidth = 2; c.beginPath(); c.moveTo(f.x + Math.cos(f.a) * d, f.y + Math.sin(f.a) * d); c.lineTo(f.x + Math.cos(f.a) * (d + 10), f.y + Math.sin(f.a) * (d + 10)); c.stroke(); }
                else if (f.k === 'ink') { f.vy += 14; f.x += f.vx * 0.016; f.y = Math.min(GROUND - 1, f.y + f.vy * 0.016); c.globalAlpha = a; c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, f.r * (f.y >= GROUND - 1 ? 1.6 : 1), 0, 7); c.fill(); }
                else if (f.k === 'shard') { f.vy += 12; f.x += f.vx * 0.016; f.y += f.vy * 0.016; f.rot += f.spin * 0.016; c.globalAlpha = a; c.save(); c.translate(f.x, f.y); c.rotate(f.rot); c.fillStyle = f.col; c.beginPath(); c.moveTo(-f.s, -f.s * 0.4); c.lineTo(f.s, 0); c.lineTo(-f.s * 0.3, f.s * 0.6); c.closePath(); c.fill(); c.restore(); }
                else if (f.k === 'arc' && f.ell) { // 灯もりの 切りあと: 横に長い 楕円（上 → 前 → 下へ）
                    const u = 1 - a, rx = f.r * 1.9, ry = f.r * 0.5, a1 = -2.5 + u * 0.5, a2 = 0.7 + u * 0.5; c.save(); c.translate(f.x, f.y); c.scale(f.face || 1, 1); c.globalAlpha = a; c.lineCap = 'round';
                    c.strokeStyle = f.col; c.lineWidth = (f.big ? 8 : 5) * a + 1; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, a1, a2); c.stroke();
                    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(0, 0, rx - 3, ry - 2, 0, a1 + 0.15, a2); c.stroke();
                    if (f.two) { c.strokeStyle = f.col; c.lineWidth = 5 * a + 1; c.beginPath(); c.ellipse(0, 6, rx * 0.85, ry * 0.8, 0, 0.6, -2.4, true); c.stroke(); }
                    c.restore(); c.lineCap = 'butt';
                }
                else if (f.k === 'arc') { const u = 1 - a; c.save(); c.translate(f.x, f.y); c.scale(f.face || 1, 1); c.globalAlpha = a; c.lineCap = 'round'; c.strokeStyle = f.col; c.lineWidth = (f.big ? 9 : 6) * a + 1; c.beginPath(); c.arc(0, 0, f.r, -1.3 + u * 0.4, 1.1 + u * 0.3); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, f.r - 3, -1.15 + u * 0.4, 0.95 + u * 0.3); c.stroke(); if (f.two) { c.strokeStyle = f.col; c.lineWidth = (f.big ? 6 : 4) * a + 1; c.beginPath(); c.arc(0, 8, f.r * 0.8, 1.2, -0.9, true); c.stroke(); } c.restore(); c.lineCap = 'butt'; }
                else if (f.k === 'streak') { c.globalAlpha = a; const gr = c.createLinearGradient(f.x, f.y, f.x2, f.y2); gr.addColorStop(0, 'rgba(143,184,255,0)'); gr.addColorStop(1, 'rgba(210,230,255,0.95)'); c.strokeStyle = gr; c.lineWidth = 7 * a + 1; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x2, f.y2); c.stroke(); }
                else if (f.k === 'slash') { // さした所に 白い すじ
                    c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = f.big ? 4 : 2.5; const L = (f.big ? 46 : 30) * (1.2 - a * 0.4);
                    c.beginPath(); c.moveTo(f.x - f.face * L * 0.6, f.y - 3); c.lineTo(f.x + f.face * L * 0.6, f.y + 3); c.stroke();
                    c.lineWidth = 1.5; c.beginPath(); c.moveTo(f.x - 6, f.y - L * 0.35); c.lineTo(f.x + 6, f.y + L * 0.35); c.stroke();
                }
            }
            c.globalAlpha = 1;
            for (const t of g.texts) { const pop = t.pop && t.life > (t.pop ? 0.9 - t.pop : 0) ? 1.25 : 1; c.globalAlpha = Math.min(1, t.life * 2); c.font = t.thin ? `${Math.round(t.size * pop)}px "DotGothic16", sans-serif` : `bold ${Math.round(t.size * pop)}px "DotGothic16", sans-serif`; c.textAlign = 'center'; c.fillStyle = t.col; c.fillText(t.text, t.x, t.y); } // 2026-12-05 ドットの字・数字は 太くしない・ふちどり なし
            c.globalAlpha = 1;
            // 手前の影（草・岩のかげ）
            c.fillStyle = 'rgba(2,3,6,0.72)';
            for (const [x, h0, k] of this.bgs[ai].fore) { const h = h0 * 0.4, X = x - cam * 0.25; if (X < cam - 200 || X > cam + v.w + 200) continue; c.beginPath(); c.moveTo(X - 70, GROUND + v.pad + 10); c.quadraticCurveTo(X - 40, GROUND + v.pad - h, X, GROUND + v.pad - h * 0.6); c.quadraticCurveTo(X + 30, GROUND + v.pad - h * 1.1, X + 80, GROUND + v.pad + 10); c.fill(); }
            // 🕯 灯もりのまわりだけ明るい
            c.setTransform(1, 0, 0, 1, 0, 0);
            const px = ((g.spec ? g.spec.x : p.x) - cam) * v.s, py = (p.y - 30 - camY) * v.s, rad = Math.max(W, H) * 0.75;
            const dk = c.createRadialGradient(px, py, 60 * v.s, px, py, rad); dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,8,0.5)');
            c.fillStyle = dk; c.fillRect(0, 0, W, H);
            if (g.evt) { const E = EVENTS[g.evt.id], k = 0.75 + Math.sin(g.t * 2.2) * 0.25; // 🤫 出来事の間は ふちの色が変わる（灯のない夜は 近くしか見えない）
                if (E.dark) { const q = c.createRadialGradient(px, py, 150 * v.s, px, py, 420 * v.s); q.addColorStop(0, 'rgba(0,0,4,0)'); q.addColorStop(1, 'rgba(0,0,4,0.9)'); c.fillStyle = q; c.fillRect(0, 0, W, H); }
                const q = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.62); q.addColorStop(0, rgba(E.col, 0)); q.addColorStop(1, rgba(E.col, 0.34 * k)); c.fillStyle = q; c.fillRect(0, 0, W, H); }
            if (g.flash) { c.fillStyle = `rgba(255,255,255,${g.flash * 0.25})`; c.fillRect(0, 0, W, H); }
            if (p.hurtT > 0) { c.fillStyle = `rgba(255,40,40,${p.hurtT * 0.35})`; c.fillRect(0, 0, W, H); }
            if (g.tint > 0 || g.slowT > 0) { // 🐢 ゆっくりの間は 青く・まわりを暗く
                const k = Math.max(g.tint || 0, g.slowT > 0 ? 0.5 : 0); c.fillStyle = `rgba(70,110,200,${0.15 * k})`; c.fillRect(0, 0, W, H);
                const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(10,20,50,${0.5 * k})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
            }
            this.drawHud(c, W, H, A);
        },
        // 景色: 空 → 光のすじ → 遠くの岩 → つらら → 場所のもの → 地面・足場
        drawScene(c, ai, alpha, cam, camY, v, W, H, sx, sy) {
            const A = AREAS[ai], B = this.bgs[ai], g = this.g, t = g.t, top = camY, ceil = GROUND - 470;
            c.globalAlpha = alpha;
            c.setTransform(1, 0, 0, 1, 0, 0);
            const GC = this._gc && this._gc.c === c ? this._gc : (this._gc = { c }); // ⚡ グラデーションは 場所ごとに おぼえる
            const bgG = GC['bg' + ai + ':' + H] || (GC['bg' + ai + ':' + H] = (() => { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, A.sky[0]); q.addColorStop(0.6, A.sky[1]); q.addColorStop(1, A.sky[2]); return q; })());
            c.fillStyle = bgG; c.fillRect(0, 0, W, H);
            const L0 = cam - 160, R0 = cam + v.w + 160; // ⚡ 見えない ものは 描かない
            c.setTransform(v.s, 0, 0, v.s, (-cam + sx) * v.s, (-camY + sy) * v.s);
            // 光のすじ（天井のすきまから）
            const shG = GC['sh' + ai] || (GC['sh' + ai] = (() => { const q = c.createLinearGradient(0, ceil, 0, GROUND); q.addColorStop(0, rgba(A.glow, 0.09)); q.addColorStop(1, rgba(A.glow, 0)); return q; })());
            for (const [x, w, k] of B.shafts) { const X = x + cam * 0.7; if (X + w + 140 < L0 || X - w > R0) continue; const sway = Math.sin(t * 0.3 + k * 6) * 10; c.fillStyle = shG; c.beginPath(); c.moveTo(X - w * 0.3, ceil - 40); c.lineTo(X + w * 0.3, ceil - 40); c.lineTo(X + w + 120 + sway, GROUND); c.lineTo(X - w + 120 + sway, GROUND); c.fill(); }
            // 遠くの岩・塔・結晶（ゆっくり動く）
            c.fillStyle = A.far;
            for (const [x, h, w, k] of B.far) {
                const X = x + cam * 0.6; if (X + w < L0 || X - w > R0) continue;
                if (A.prop === 'ruin') { c.fillRect(X - w * 0.4, GROUND - 230 - h, w * 0.8, 230 + h); c.beginPath(); c.moveTo(X - w * 0.55, GROUND - 230 - h); c.lineTo(X, GROUND - 270 - h - k * 40); c.lineTo(X + w * 0.55, GROUND - 230 - h); c.fill(); }
                else if (A.prop === 'crystal') { c.beginPath(); c.moveTo(X - w * 0.5, GROUND); c.lineTo(X - w * 0.3, GROUND - 260 - h); c.lineTo(X, GROUND - 300 - h); c.lineTo(X + w * 0.3, GROUND - 250 - h); c.lineTo(X + w * 0.5, GROUND); c.fill(); }
                else { c.beginPath(); c.moveTo(X - w, GROUND); c.lineTo(X - w * 0.6, GROUND - 260 - h); c.lineTo(X + w * 0.6, GROUND - 260 - h); c.lineTo(X + w, GROUND); c.fill(); }
                c.beginPath(); c.moveTo(X - w * 0.7, ceil - 400); c.lineTo(X, ceil + h * 0.6); c.lineTo(X + w * 0.7, ceil - 400); c.fill();
            }
            // 🏛 その場所の建物や道具
            for (const M of B.marks) { const X = M[0] + cam * 0.42; if (X < cam - 260 || X > cam + v.w + 260) continue; DeepArt.land(c, A, M, t, GROUND, X); }
            // つらら（先が光る）
            c.fillStyle = A.mid;
            for (const [x, h, w, k] of B.mid) { const X = x + cam * 0.3; if (X + w < L0 || X - w > R0) continue; c.beginPath(); c.moveTo(X - w, ceil - 400); c.quadraticCurveTo(X - w * 0.3, ceil + h * 0.5, X, ceil + h); c.quadraticCurveTo(X + w * 0.3, ceil + h * 0.5, X + w, ceil - 400); c.fill(); if (k > 0.55) { c.fillStyle = rgba(A.glow, 0.35 + Math.sin(t * 2 + k * 9) * 0.15); c.beginPath(); c.arc(X, ceil + h + 8 + Math.sin(t + k * 5) * 2, 3, 0, 7); c.fill(); c.fillStyle = A.mid; } }
            // 天井からたれるもの（根・くさり）
            c.strokeStyle = rgba(A.edge, 0.35); c.lineWidth = 1.5;
            for (const [x, h, k] of B.hang) { if (x < cam - 40 || x > cam + v.w + 40) continue; const sw = Math.sin(t * 1.2 + k * 7) * 4; c.beginPath(); c.moveTo(x, top - 20); c.quadraticCurveTo(x + sw, top + h * 0.5, x + sw * 1.5, top + h); c.stroke(); if (k > 0.5) { c.fillStyle = rgba(A.glow, 0.6); c.beginPath(); c.arc(x + sw * 1.5, top + h + 3, 2.5, 0, 7); c.fill(); } }
            // きり
            const fog = GC['fog' + ai] || (GC['fog' + ai] = (() => { const q = c.createLinearGradient(0, GROUND - 200, 0, GROUND); q.addColorStop(0, rgba(A.glow, 0)); q.addColorStop(1, rgba(A.glow, 0.08)); return q; })());
            c.fillStyle = fog; c.fillRect(cam - 50, GROUND - 200, v.w + 100, 200);
            // ただよう光（場所の色）
            if (!this.motes) { this.motes = []; for (let i = 0; i < 60; i++) this.motes.push({ x: rnd(0, WORLD_W), y: rnd(GROUND - 450, GROUND), s: rnd(0.5, 2.2), p: rnd(0, 6), up: A.prop === 'ruin' }); }
            for (const m of this.motes) { if (alpha === 1) m.p += 0.01; if (m.x < L0 || m.x > R0) continue; const y = A.prop === 'ruin' ? GROUND - ((GROUND - m.y + t * 25 * m.s) % 450) : m.y + Math.sin(m.p) * 10, a = 0.25 + Math.sin(m.p * 2) * 0.2; c.fillStyle = rgba(A.glow, a); c.beginPath(); c.arc(m.x + Math.sin(m.p * 0.7) * 20, y, m.s, 0, 7); c.fill(); }
            // 場所のもの（光るきのこ・結晶・こわれた柱とランタン）
            for (const [x, s, k] of B.props) {
                if (x < cam - 80 || x > cam + v.w + 80) continue;
                if (A.prop === 'moss') {
                    for (let i = 0; i < 3; i++) { const mx = x + i * 9 * s - 9, mh = (12 + i * 5 + k * 8) * s, cap = (6 + (i % 2) * 3) * s; c.strokeStyle = '#3b5a4c'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(mx, GROUND); c.quadraticCurveTo(mx + 2, GROUND - mh * 0.5, mx + Math.sin(t + i + k * 5) * 1.5, GROUND - mh); c.stroke(); const glow = 0.5 + Math.sin(t * 1.5 + i + k * 9) * 0.25; c.fillStyle = rgba(A.glow, glow); c.beginPath(); c.ellipse(mx + Math.sin(t + i + k * 5) * 1.5, GROUND - mh, cap, cap * 0.55, 0, Math.PI, 0); c.fill(); c.shadowBlur = 0; }
                } else if (A.prop === 'crystal') {
                    for (let i = 0; i < 3; i++) { const cx = x + (i - 1) * 8 * s, ch = (22 + i * 10 + k * 14) * s * (i === 1 ? 1.3 : 0.8), cw = 6 * s, lean = (i - 1) * 0.25; c.save(); c.translate(cx, GROUND); c.rotate(lean); const gr = c.createLinearGradient(-cw, -ch, cw, 0); gr.addColorStop(0, rgba(A.glow, 0.95)); gr.addColorStop(1, rgba(A.edge, 0.5)); c.fillStyle = gr; c.beginPath(); c.moveTo(-cw, 0); c.lineTo(-cw * 0.8, -ch * 0.8); c.lineTo(0, -ch); c.lineTo(cw * 0.8, -ch * 0.8); c.lineTo(cw, 0); c.fill(); c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-cw * 0.4, -ch * 0.15); c.lineTo(0, -ch * 0.95); c.stroke(); c.restore(); }
                } else {
                    const ph = (40 + k * 70) * s; c.fillStyle = '#2a1a14'; c.fillRect(x - 9 * s, GROUND - ph, 18 * s, ph); c.fillStyle = '#3a241a'; c.fillRect(x - 12 * s, GROUND - ph - 6 * s, 24 * s, 7 * s); c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1; for (let y = GROUND - ph + 12; y < GROUND; y += 12) { c.beginPath(); c.moveTo(x - 9 * s, y); c.lineTo(x + 9 * s, y); c.stroke(); }
                    if (k > 0.45) { const ly = GROUND - ph - 6 * s - 12, sw = Math.sin(t * 2 + k * 8) * 0.2; c.save(); c.translate(x, ly); c.rotate(sw); c.strokeStyle = '#5a3a26'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 8); c.stroke(); c.fillStyle = rgba(A.glow, 0.85 + Math.sin(t * 9 + k * 20) * 0.1); c.fillRect(-4, 8, 8, 9); c.shadowBlur = 0; c.restore(); }
                }
            }
            // 地面・足場
            DeepArt.soil(c, A, cam - 50, cam + v.w + 50, GROUND, v.pad + 400);
            c.strokeStyle = A.edge; c.lineWidth = 2; c.beginPath(); c.moveTo(cam - 50, GROUND + 1); c.lineTo(cam + v.w + 50, GROUND + 1); c.stroke();
            c.fillStyle = mix(A.ground, A.edge, 0.15);
            for (let x = Math.floor(cam / 46) * 46; x < cam + v.w + 50; x += 46) { c.beginPath(); c.moveTo(x, GROUND + 2); c.lineTo(x + 10, GROUND + 9); c.lineTo(x + 24, GROUND + 4); c.fill(); }
            // 地面の草・小さい結晶・がれき
            for (const [x, k] of B.tufts) {
                if (x < cam - 20 || x > cam + v.w + 20) continue;
                if (A.prop === 'moss') { c.strokeStyle = rgba(A.edge, 0.7); c.lineWidth = 1.3; const sw = Math.sin(t * 2 + x * 0.05) * 1.5; c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x - 2 + sw, GROUND - 5 - k * 6); c.moveTo(x + 2, GROUND); c.lineTo(x + 3 + sw, GROUND - 4 - k * 8); c.stroke(); }
                else if (A.prop === 'crystal') { if (k > 0.5) { c.fillStyle = rgba(A.glow, 0.55); c.beginPath(); c.moveTo(x - 2, GROUND); c.lineTo(x, GROUND - 4 - k * 5); c.lineTo(x + 2, GROUND); c.fill(); } }
                else if (k > 0.4) { c.fillStyle = '#3a241a'; c.fillRect(x, GROUND - 3 - k * 3, 4 + k * 5, 3 + k * 3); }
            }
            this.drawTer(c, t, cam, v);
            const PS = this.g && this.g.platSt, T = this.g && this.g.ter, AP = T && T.pl.length ? PLATS.concat(T.pl) : PLATS;
            for (let i = 0; i < AP.length; i++) {
                let [x, y, w] = AP[i]; const S = PS && PS[i];
                if (i >= PLATS.length) { const up = clamp((T.W - T.w) / 0.45, 0, 1), dn = T.w <= 0 && T.t < 0.8 ? Math.floor(T.t * 10) % 2 : 1; y = GROUND + 24 - (GROUND + 24 - y) * up; if (!dn) continue; } // 🏝 せり上がる・消える前は点滅
                if (x + w < cam - 20 || x > cam + v.w + 20) continue;
                if (S && S.down > 0) { // 落ちている: はじめは 下へ 落ちて 消える・もどる前は うすく 光る
                    if (S.fall < 0.6) { c.save(); c.globalAlpha *= 1 - S.fall / 0.6; c.translate(0, S.fall * S.fall * 900); c.fillStyle = mix(A.ground, A.mid, 0.4); c.fillRect(x + 6, y, w - 12, 18); c.restore(); }
                    else if (S.down < 1.2 && Math.floor(S.down * 8) % 2) { c.strokeStyle = rgba(A.edge, 0.35); c.lineWidth = 1.5; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + w, y + 1); c.stroke(); c.setLineDash([]); }
                    continue;
                }
                const hk = S ? clamp(S.hit / PLAT_HP, 0, 1) : 0; if (hk > 0) x += Math.sin(t * 70) * hk * 3; // たたかれて ゆれる
                DeepArt.plat(c, A, x, y, w);
                c.strokeStyle = hk > 0 ? mix(A.edge, '#ff6a5a', hk) : A.edge; c.lineWidth = 2 + hk * 2; c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + w, y + 1); c.stroke();
                c.strokeStyle = rgba(A.edge, 0.35); c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const hx = x + 20 + i * (w - 40) / 3, hl = 10 + ((hx * 7) % 18), sw = Math.sin(t * 1.5 + hx) * 2; c.beginPath(); c.moveTo(hx, y + 20); c.quadraticCurveTo(hx + sw, y + 20 + hl * 0.5, hx + sw, y + 20 + hl); c.stroke(); }
            }
            if (alpha === 1) this.drawWall(c, t, A, cam, v, top);
            // 壁
            c.fillStyle = '#05080f'; c.fillRect(-400, top - 50, 400, v.h + 600); c.fillRect(WORLD_W, top - 50, 400, v.h + 600);
            c.globalAlpha = 1;
        },
        // 🌋 変わった床
        drawTer(c, t, cam, v) {
            const T = this.g && this.g.ter; if (!T) return;
            const L0 = cam - 20, R0 = cam + v.w + 20, C = [['#d9672c', '#5a1a12', '#ffc06a'], ['#43327c', '#08060f', '#b09cf0'], ['#5d4892', '#1c1230', '#d8c6ff']][T.k] || ['#43327c', '#08060f', '#b09cf0'];
            for (const [a0, b0] of T.segs) {
                const a = Math.max(a0, L0), b = Math.min(b0, R0); if (b <= a) continue;
                if (T.w > 0) { this.drawDanger(c, { k: 'rect', x1: a0, x2: b0, y1: GROUND - 26, y2: GROUND, a: 0.25 + 0.65 * clamp(1 - T.w / T.W, 0, 1), np: 1 }, t); continue; }
                const al = Math.min(1, T.t / 0.6); c.save(); c.globalAlpha *= al;
                const q = c.createLinearGradient(0, GROUND - 4, 0, GROUND + 90); q.addColorStop(0, C[0]); q.addColorStop(1, C[1]); c.fillStyle = q;
                c.beginPath(); c.moveTo(a, GROUND + 200); for (let x = a; x < b; x += 14) c.lineTo(x, GROUND - 3 + Math.sin(x * 0.05 + t * 3) * 2.5); c.lineTo(b, GROUND - 3); c.lineTo(b, GROUND + 200); c.fill();
                if (T.k === 2) for (let i = Math.floor(a / 17); i * 17 < b; i++) { const x = i * 17 + 8; if (x < a + 6 || x > b - 6) continue; const h = 17 + (i * 37 % 15), w = 6; c.fillStyle = i % 2 ? '#8a70c8' : '#b7a0ec'; c.beginPath(); c.moveTo(x - w, GROUND); c.lineTo(x + ((i * 13) % 7) - 3, GROUND - h); c.lineTo(x + w, GROUND); c.fill(); } // 💎 とげ
                c.strokeStyle = C[2]; c.lineWidth = 2.5; c.beginPath(); for (let x = a; x < b; x += 14) c[x === a ? 'moveTo' : 'lineTo'](x, GROUND - 3 + Math.sin(x * 0.05 + t * 3) * 2.5); c.lineTo(b, GROUND - 3); c.stroke();
                c.fillStyle = C[2]; for (let i = Math.floor(a / 60); i * 60 < b; i++) { const ph = (t * 0.7 + i * 0.37) % 1, x = i * 60 + 20 + (i * 37 % 30); if (x > a + 6 && x < b - 6) { c.globalAlpha = al * 0.7 * (1 - ph); c.beginPath(); c.arc(x, GROUND - 4 - ph * 34, 2.6 * (1 - ph * 0.5), 0, 7); c.fill(); } }
                c.restore();
            }
        },
        // 残像（回避・溜め突き）: 体の形だけ
        drawGhost(c, x, y, face, col) {
            c.save(); c.translate(x, y); c.scale(KS, KS); c.translate(-x, -y);
            c.fillStyle = col; c.beginPath();
            c.moveTo(x - 12, y); c.quadraticCurveTo(x - 15, y - 22, x - 9, y - 32); c.lineTo(x + 9, y - 32); c.quadraticCurveTo(x + 15, y - 22, x + 12, y); c.closePath(); c.fill();
            c.beginPath(); c.arc(x + face * 1, y - 39, 9, 0, 7); c.fill();
            c.restore();
        },
        // 🧍 灯もり（2026-12-05 作り直し: 細い体・フードがなびく・待つときの動き・剣は ふりきって残像・さやから抜く・マントは体の前）
        //   pose: idle / run / jump・fall / atk（ふりきる・上から / 下から / 抜き打ち）/ charge / lunge（つく）/ parry / dodge / heal / hurt / counter / skid / land
        //   剣: p.sheath 0 = 手に持つ … 1 = さやの中（しばらく たたかわないと しまう）。しまっているときの さすは「抜き打ち」（p.drawCut）
        swingAt(kind, u) {
            // 肩のまわりを 手が回る。k = 0 → 1 で ふる（はやく ふりはじめて ゆっくり止まる）
            const S = { down: [-2.15, 0.95, 1.12], up: [2.0, -1.1, 1.1], draw: [1.75, -0.75, 1] }[kind] || [-2.15, 0.95, 1.12];
            const k = u < 0.15 ? 0 : u > 0.5 ? 1 : 1 - Math.pow(1 - (u - 0.15) / 0.35, 3);
            const wind = u < 0.15 ? u / 0.15 : 1, th = lerp(lerp(kind === 'draw' ? 1.6 : 0.6, S[0], wind), S[1], k);
            const a0 = th * S[2], flat = Math.atan2(Math.sin(a0) * 0.5, Math.cos(a0)); // 2026-12-05 「横に長い楕円をえがく」: 剣先が 横長の 楕円を 通る
            const sa = kind === 'draw' && k < 0.25 ? lerp(SHEATH_A, flat, k / 0.25) : flat;
            return [3 + Math.cos(th) * 15, -26 + Math.sin(th) * 7, sa, k];
        },
        drawKnight(c, p, CH, alpha) {
            const t = p.anim || 0, f = p.face || 1;
            const pose = p.ctrT > 0 ? 'counter' : p.lungeT > 0 ? 'lunge' : p.dodgeT > 0 ? 'dodge' : p.hurtT > 0.12 ? 'hurt' : p.healT > 0 ? 'heal' : (p.parryT > 0 || p.parryFx > 0) ? 'parry' : p.atkT > 0 ? 'atk' : p.charge > 0.12 ? 'charge' : !p.onGround ? (p.vy < 0 ? 'jump' : 'fall') : p.skidT > 0 ? 'skid' : Math.abs(p.vx) > 10 ? 'run' : p.landT > 0 ? 'land' : 'idle';
            const w = p.walk || 0, breath = Math.sin(t * 2.2), sh = p.sheath || 0, sheathed = sh >= 1;
            const idleT = p.idleT || 0, look = pose === 'idle' && idleT > 3 && (idleT % 7) > 4 && (idleT % 7) < 5.4; // ときどき うしろを見る
            let lean = 0, crouch = 0, hx = 7, hy = -19, sa = 0.6, sl = 32, feet = [[-4, 0], [4, 0]], arm2 = 0.6, swing = null;
            if (pose === 'idle') { crouch = breath * 0.9; lean = Math.sin(t * 0.9) * 0.025; hx = 7; hy = -17 + breath * 0.5; sa = 0.75; feet = [[-4 + Math.sin(t * 0.9) * 0.6, 0], [4, 0]]; arm2 = 0.9 + breath * 0.1; }
            else if (pose === 'run') { lean = 0.08 + 0.12 * Math.min(1, Math.abs(p.vx) / 300); crouch = Math.abs(Math.sin(w)) * -1.8; hx = 2 + Math.sin(w + Math.PI) * 4; hy = -17 + Math.cos(w) * 1.5; sa = 2.6; feet = [[Math.sin(w) * 9, -Math.max(0, Math.cos(w)) * 6], [Math.sin(w + Math.PI) * 9, -Math.max(0, Math.cos(w + Math.PI)) * 6]]; arm2 = 0.6 + Math.sin(w) * 0.6; }
            else if (pose === 'jump') { lean = -0.05; hx = 8; hy = -24; sa = -0.5; feet = p.flipT > 0 ? [[-2, -11], [6, -13]] : [[-3, -7], [6, -9]]; if (p.flipT > 0) crouch = 3; }
            else if (pose === 'fall') { lean = 0.05; hx = 8; hy = -26; sa = -1.1; feet = [[-5, -1], [5, -3]]; }
            else if (pose === 'atk') { const u = 1 - p.atkT / 0.2, kind = p.drawCut ? 'draw' : p.atkVar ? 'up' : 'down'; const S = this.swingAt(kind, u); swing = { kind, u }; hx = S[0]; hy = S[1]; sa = S[2]; sl = 41; lean = 0.22 * S[3] - (u < 0.15 ? 0.08 : 0); crouch = kind === 'up' ? 3 : 1 + S[3] * 2; feet = [[-9, 0], [10, 0]]; }
            else if (pose === 'counter') { const u = clamp((1 - p.ctrT / 0.32) * 1.3, 0, 1), S = this.swingAt('down', u); swing = { kind: 'down', u, big: true }; hx = S[0]; hy = S[1]; sa = S[2]; sl = 44; lean = 0.4; crouch = 6; feet = [[-14, 0], [12, 0]]; }
            else if (pose === 'skid') { lean = -0.3; crouch = 4; hx = -2; hy = -16; sa = 2.4; feet = [[8, 0], [-6, 0]]; }
            else if (pose === 'land') { crouch = 7; lean = 0.1; hx = 6; hy = -14; sa = 0.9; feet = [[-7, 0], [7, 0]]; }
            else if (pose === 'charge') { const tr = p.charge >= CHARGE_SEC ? Math.sin(t * 60) * 0.8 : 0; crouch = 3; lean = -0.05; hx = -6 + tr; hy = -21; sa = 0; sl = 44; feet = [[-9, 0], [8, 0]]; }
            else if (pose === 'lunge') { lean = 0.4; crouch = 2; hx = 18; hy = -20; sa = 0; sl = 58; feet = [[-14, 0], [10, -2]]; }
            else if (pose === 'parry') { crouch = 2; hx = 10; hy = -22; sa = -1.25; sl = 38; feet = [[-6, 0], [7, 0]]; }
            else if (pose === 'dodge') { lean = 0.55; crouch = 10; hx = -2; hy = -12; sa = 2.9; feet = [[-13, 0], [11, -1]]; }
            else if (pose === 'heal') { crouch = 8; lean = -0.04; hx = 9; hy = -14; sa = 1.3; feet = [[-7, 0], [6, 0]]; }
            else if (pose === 'hurt') { lean = -0.35; hx = 4; hy = -30; sa = -2.2; feet = [[-6, -2], [6, 0]]; }
            const sq = p.sq || 0, by = crouch, D = '#10131c', CL = CH.cloak;
            // さや（腰の前・うしろ下へ）。しまうときは 手が つかへ もどる
            const SA = SHEATH_A + (pose === 'run' ? Math.sin(w) * 0.08 : 0) + (pose === 'dodge' ? -0.3 : 0), M = [-1, -15 + by], hilt = [M[0] - Math.cos(SA) * 4.5, M[1] - Math.sin(SA) * 4.5];
            if (sh > 0 && !swing && pose !== 'heal') {
                const free = pose === 'run' ? [3 + Math.sin(w + Math.PI) * 6, -18 + by] : pose === 'jump' || pose === 'fall' ? [6, -22 + by] : null;
                const tgt = sheathed && free ? free : hilt;
                hx = lerp(hx, tgt[0], sh); hy = lerp(hy + by, tgt[1], sh) - by; sa = lerp(sa, SA, Math.min(1, sh * 1.6));
            }
            const body = () => { c.translate(p.x, p.y); c.scale(f * KS, KS); c.scale(1 - sq * 0.45, 1 + sq); c.rotate(lean); };
            c.save(); c.globalAlpha = alpha;
            // ---- うしろ: 足・うしろの うで・からだ ----
            c.save(); body();
            const leg = (fx, fy, back) => { const hpx = back ? -2 : 2, hpy = -11 + crouch; c.strokeStyle = back ? '#0b0d14' : D; c.lineWidth = 2.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(hpx, hpy); c.quadraticCurveTo((hpx + fx) / 2 + 3, (hpy + fy) / 2 - 1, fx, fy - 2); c.stroke(); c.fillStyle = back ? '#0b0d14' : '#1a1f2e'; c.beginPath(); c.ellipse(fx + 1.4, fy - 1.2, 3.1, 1.5, 0, 0, 7); c.fill(); };
            if (pose === 'heal') { leg(-8, 0, true); leg(6, 0, false); } else { leg(feet[0][0], feet[0][1], true); leg(feet[1][0], feet[1][1], false); }
            c.strokeStyle = mix(CL, '#000000', 0.35); c.lineWidth = 2.5; c.beginPath(); c.moveTo(-2, -26 + by); c.lineTo(-2 - Math.cos(arm2) * 6, -26 + by + Math.sin(arm2) * 8); c.stroke();
            const hem = Math.sin(t * 4) * (pose === 'run' ? 1.5 : 0.6);
            const gr = c.createLinearGradient(-9, -32 + by, 9, by); gr.addColorStop(0, mix(CL, '#ffffff', 0.12)); gr.addColorStop(1, mix(CL, '#000000', 0.3));
            c.fillStyle = gr; c.beginPath(); // 細い からだ（肩 ±5.5・すそ ±8）
            c.moveTo(-5.5, -31 + by); c.lineTo(5.5, -31 + by); c.quadraticCurveTo(9.5, -18 + by, 8, -7 + by);
            c.lineTo(5, -9 + by + hem); c.lineTo(2, -6 + by); c.lineTo(-1, -9 + by - hem); c.lineTo(-4, -6 + by); c.lineTo(-8, -8 + by + hem);
            c.quadraticCurveTo(-9.5, -19 + by, -5.5, -31 + by); c.closePath(); c.fill();
            c.strokeStyle = rgba(CH.trim, 0.4); c.lineWidth = 0.9; c.stroke();
            c.beginPath(); c.moveTo(-7, -16 + by); c.lineTo(7.5, -16 + by); c.stroke(); // ベルト
            c.restore();
            // ---- 🧥 マント（体の前に かかる・世界の座標） ----
            if (p.cape) {
                c.save(); c.translate(p.x, p.y); c.scale(KS, KS); c.translate(-p.x, -p.y);
                const s0 = [p.x - f * 5, p.y - 31 + crouch], last = p.cape[p.cape.length - 1];
                const cg = c.createLinearGradient(s0[0], s0[1], last.x, last.y); cg.addColorStop(0, mix(CL, '#000000', 0.12)); cg.addColorStop(1, mix(CL, '#000000', 0.4));
                c.fillStyle = cg; c.beginPath(); c.moveTo(s0[0] + f * 7, s0[1] + 1); c.lineTo(s0[0], s0[1]);
                p.cape.forEach((q, i) => c.lineTo(q.x - f * (i * 0.6), q.y));
                c.lineTo(last.x + f * 5, last.y - 2);
                for (let i = p.cape.length - 2; i >= 0; i--) c.lineTo(p.cape[i].x + f * (6 - i * 0.4), p.cape[i].y + 1);
                c.closePath(); c.fill(); c.strokeStyle = rgba(CH.trim, 0.45); c.lineWidth = 0.9; c.stroke();
                c.fillStyle = rgba(CH.trim, 0.8); c.beginPath(); c.arc(s0[0] + f * 6, s0[1] + 2, 1.3, 0, 7); c.fill(); // とめ金
                c.restore();
            }
            // ---- 前: 腰の灯・さや・頭・前の うでと 剣 ----
            c.save(); body();
            if (pose !== 'heal') {
                const ax = -5, ay = -13 + by, a = (p.lampA || 0) * f, lx = ax + Math.sin(a) * 9, ly = ay + Math.cos(a) * 9;
                c.strokeStyle = '#5b4a3a'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(ax, ay); c.lineTo(lx, ly - 3); c.stroke();
                this.lantern(c, lx, ly, CH, 0.9);
            }
            c.lineCap = 'round'; c.strokeStyle = '#2e2620'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(M[0], M[1]); c.lineTo(M[0] + Math.cos(SA) * 28, M[1] + Math.sin(SA) * 28); c.stroke();
            c.strokeStyle = '#7d6c4f'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(M[0] + Math.cos(SA) * 25.5, M[1] + Math.sin(SA) * 25.5); c.lineTo(M[0] + Math.cos(SA) * 28.5, M[1] + Math.sin(SA) * 28.5); c.stroke(); // こじり
            c.lineWidth = 0.8; c.strokeStyle = rgba(CH.trim, 0.3); c.beginPath(); c.moveTo(M[0], M[1]); c.lineTo(M[0] + Math.cos(SA) * 25, M[1] + Math.sin(SA) * 25); c.stroke();
            // 頭（フード: 先が うごきに おくれて なびく）
            const hdy = -39 + by + (pose === 'idle' ? breath * 0.6 : 0) + (pose === 'run' ? Math.abs(Math.sin(w)) * -1 : 0);
            const tx = -15 + (p.hoodX || 0) + (pose === 'idle' ? Math.sin(t * 1.4) * 0.8 : 0), ty = hdy - 7 + (p.hoodY || 0);
            c.fillStyle = mix(CL, '#ffffff', 0.05); c.beginPath(); c.moveTo(-7.5, hdy + 8); c.quadraticCurveTo(-10, hdy - 6, -2, hdy - 10);
            c.quadraticCurveTo((tx - 2) * 0.7, hdy - 12 + (p.hoodY || 0) * 0.5, tx, ty); c.quadraticCurveTo(-8, hdy - 8, 9, hdy - 4); c.quadraticCurveTo(11, hdy + 5, 8, hdy + 8); c.closePath(); c.fill();
            c.strokeStyle = rgba(CH.trim, 0.4); c.lineWidth = 0.9; c.stroke();
            const ex = look ? -2.6 : 0;
            c.fillStyle = '#05060a'; c.beginPath(); c.ellipse(3.2 + ex * 0.4, hdy + 1, 5.6, 5.2, 0, 0, 7); c.fill();
            const blink = p.blinkT < 0 ? 0.2 : 1, eyeCol = pose === 'hurt' ? '#ff8a7a' : CH.lamp;
            c.fillStyle = eyeCol;
            c.beginPath(); c.ellipse(1.5 + ex, hdy + 0.5, 1.35, 1.6 * blink, 0, 0, 7); c.ellipse(5.9 + ex, hdy + 0.5, 1.35, 1.6 * blink, 0, 0, 7); c.fill(); c.shadowBlur = 0;
            // 🗡 ふった あとの 残像（剣先の通り道を うすい三日月に）
            if (swing && swing.u > 0.15 && swing.u < 0.8) {
                const fade = swing.u > 0.5 ? 1 - (swing.u - 0.5) / 0.3 : 1, pts = [];
                for (let k = 0; k <= 12; k++) { const uu = Math.max(0.15, swing.u - k * 0.018), S = this.swingAt(swing.kind, uu); pts.push([S[0], S[1] + by, S[2]]); }
                const L = swing.big ? 48 : 43;
                c.beginPath(); pts.forEach(([x, y, a], i) => { const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); });
                for (let i = pts.length - 1; i >= 0; i--) { const [x, y, a] = pts[i], kk = 0.72 + 0.2 * (i / (pts.length - 1)); c.lineTo(x + Math.cos(a) * L * kk, y + Math.sin(a) * L * kk); }
                c.closePath(); c.fillStyle = swing.big ? `rgba(170,210,255,${0.3 * fade})` : `rgba(220,232,255,${0.2 * fade})`; c.fill();
                for (let i = 2; i < pts.length; i += 2) { const [x, y, a] = pts[i]; c.strokeStyle = `rgba(232,241,255,${0.22 * fade * (1 - i / pts.length)})`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + Math.cos(a) * L * 0.3, y + Math.sin(a) * L * 0.3); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); } // 剣の 残像
                c.strokeStyle = `rgba(255,255,255,${0.8 * fade})`; c.lineWidth = 1.2; c.beginPath(); pts.forEach(([x, y, a], i) => { const X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }); c.stroke();
            }
            const shx = 3, shy = -26 + by, hxx = hx, hyy = hy + by;
            c.strokeStyle = mix(CL, '#000000', 0.1); c.lineWidth = 2.7; c.beginPath(); c.moveTo(shx, shy); c.lineTo(hxx, hyy); c.stroke();
            c.fillStyle = '#c9d2e6'; c.beginPath(); c.arc(hxx, hyy, 1.6, 0, 7); c.fill();
            if (pose === 'heal') { this.lantern(c, hxx + 3, hyy + 2, CH, 1.6); }
            else {
                const ca = Math.cos(sa), sn = Math.sin(sa), blade = sheathed ? 0 : sl * (sh < 0.6 ? 1 : 1 - (sh - 0.6) / 0.4), tipX = hxx + ca * blade, tipY = hyy + sn * blade;
                if (blade > 0.5) { c.strokeStyle = '#e8f1ff'; c.lineWidth = pose === 'atk' || pose === 'lunge' || pose === 'counter' ? 2.1 : 1.7; c.beginPath(); c.moveTo(hxx, hyy); c.lineTo(tipX, tipY); c.stroke(); }
                c.strokeStyle = '#3a3028'; c.lineWidth = 2; c.beginPath(); c.moveTo(hxx, hyy); c.lineTo(hxx - ca * 4.5, hyy - sn * 4.5); c.stroke(); // つか
                c.strokeStyle = '#8a7a5a'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(hxx + ca * 1.2 - sn * 3, hyy + sn * 1.2 + ca * 3); c.lineTo(hxx + ca * 1.2 + sn * 3, hyy + sn * 1.2 - ca * 3); c.stroke(); // つば
                if (pose === 'charge') { const k = Math.min(1, p.charge / CHARGE_SEC), col = k >= 1 ? '#fff4c2' : '#ffd27a'; c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 10 + k * 14; c.beginPath(); c.arc(tipX, tipY, 2 + k * 4, 0, 7); c.fill(); c.shadowBlur = 0; }
                if (pose === 'lunge') { c.strokeStyle = 'rgba(255,240,190,0.6)'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-30 - i * 10, -30 + i * 9 + by); c.lineTo(-8 - i * 6, -30 + i * 9 + by); c.stroke(); } }
                if (pose === 'parry') { c.strokeStyle = `rgba(143,216,255,${p.parryFx > 0 ? 0.95 : 0.7})`; c.lineWidth = p.parryFx > 0 ? 4 : 2.5; c.beginPath(); c.arc(10, -24 + by, p.parryFx > 0 ? 30 : 24, -1.2, 1.2); c.stroke(); }
            }
            c.lineCap = 'butt'; c.restore();
            c.restore();
            if (p.mikiri > 0) { c.fillStyle = 'rgba(181,255,207,0.85)'; c.beginPath(); c.arc(p.x + f * 30, p.y - 22, 3 + Math.sin(t * 10), 0, 7); c.fill(); }
        },
        lantern(c, x, y, CH, s) {
            const fl = 0.85 + Math.sin((this.g ? this.g.t : performance.now() / 1000) * 11) * 0.15;
            const gl = c.createRadialGradient(x, y + 2 * s, 0, x, y + 2 * s, 16 * s * fl); gl.addColorStop(0, rgba(CH.lamp, 0.55)); gl.addColorStop(1, rgba(CH.lamp, 0)); c.fillStyle = gl; c.fillRect(x - 16 * s, y - 14 * s, 32 * s, 32 * s);
            c.fillStyle = '#3a2e22'; c.fillRect(x - 3 * s, y - 3.5 * s, 6 * s, 1.6 * s); c.fillRect(x - 3 * s, y + 5 * s, 6 * s, 1.6 * s);
            c.fillStyle = CH.lamp; c.fillRect(x - 2.4 * s, y - 2 * s, 4.8 * s, 7 * s);
            c.fillStyle = '#fff6d8'; c.fillRect(x - 0.8 * s, y + 0.5 * s, 1.6 * s, 3 * s * fl);
        },
        // 🐛 むし（種類ごとの体と動き）。e.st === 'dead' はたおれたところ
        drawFoe(c, e) {
            const F = FOES[e.t], x = e.x, y = e.y, r = e.r, f = e.face || 1, t = e.anim || 0;
            if (F.duel || F.boss) { this.drawDuel(c, e, F); return; }
            const dead = e.st === 'dead', warn = !dead && e.st === 'wind', sq = e.sq || 0; e.warn = warn; e.ya = dead ? 0 : GROUND - y;
            if (!dead) { const k = clamp(1 - (GROUND - y) / 400, 0.25, 1); c.fillStyle = `rgba(0,0,0,${0.3 * k})`; c.beginPath(); c.ellipse(x, GROUND + 1, r * 1.3 * k, 3, 0, 0, 7); c.fill(); }
            c.save();
            if (e.elite) { const gl = c.createRadialGradient(x, y - r, r * 0.4, x, y - r, r * 2.4); gl.addColorStop(0, 'rgba(255,220,110,0.35)'); gl.addColorStop(1, 'rgba(255,220,110,0)'); c.fillStyle = gl; c.fillRect(x - r * 2.5, y - r * 3.5, r * 5, r * 5); }
            c.save(); c.translate(x, y); c.scale(f * (1 + sq * 0.5), 1 - sq * 0.45); c.lineJoin = 'round'; DeepArt.draw(c, e.t, e, null, e.flash > 0, dead); c.restore();
            c.shadowBlur = 0;
            if (e.elite && !dead) { c.fillStyle = '#e0c574'; const cx = x, cy = y - r * 2.15 - (F.fly ? 0 : 0); c.beginPath(); c.moveTo(cx - 7, cy); c.lineTo(cx - 7, cy - 6); c.lineTo(cx - 3.5, cy - 3); c.lineTo(cx, cy - 8); c.lineTo(cx + 3.5, cy - 3); c.lineTo(cx + 7, cy - 6); c.lineTo(cx + 7, cy); c.fill(); }
            c.restore();
            if (dead) return;
            if (warn) { c.fillStyle = '#ff7070'; c.font = `bold ${F.boss ? 26 : 18}px "DotGothic16", sans-serif`; c.textAlign = 'center'; c.fillText('!', x, y - r * 2.4 - (e.elite ? 10 : 0) + Math.sin(t * 20) * 1.5); }
            if (e.stun > 0) { c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.8, y - r * 2.1 + Math.sin(a) * 4, 2.5, 0, 7); c.stroke(); } }
            // 体力（へっていたら）
            if (e.hp < e.max && !F.boss) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x - r, y - r * 2.2 - 6, r * 2, 3); c.fillStyle = e.elite ? '#e0c574' : F.col; c.fillRect(x - r, y - r * 2.2 - 6, r * 2 * Math.max(0, e.hp / e.max), 3); }
        },
        // ⏳ 次の 強いむしまでの のこり（0 = 待っていない）
        restLeft() {
            const g = this.g; if (!g || g.tut || g.prac) return 0; if (this.isGuest()) return g.restS || 0;
            if (g.evt || !g.ladder || g.stage >= g.ladder.length || g.foes.some(e => !e.dead && (FOES[e.t].duel || FOES[e.t].boss))) return 0;
            return Math.max(0, g.duelRest || 0);
        },
        fitText(c, s, x, y, size, max, col) { c.fillStyle = col; c.textAlign = 'center'; c.font = `${size}px "DotGothic16", serif`; const m = c.measureText(s).width; if (m > max) c.font = `${Math.max(9, Math.floor(size * max / m))}px "DotGothic16", serif`; c.fillText(s, x, y); }, // はば に入るまで字を小さく
        drawHud(c, W, H, A) {
            const g = this.g, k = this.dpr || Math.min(1.5, window.devicePixelRatio || 1), p = g.p, CH = this.ch();
            // 🛡 パリィの ボタンにも 待ち時間（暗い所が へっていく）
            const pb = this.el.parryBtn || (this.el.parryBtn = this.el.pad.querySelector('[data-k="parry"]')), cdK = p.parryCD > 0.04 && p.parryCDMax > 0.2 ? Math.round(clamp(p.parryCD / p.parryCDMax, 0, 1) * 40) / 40 : 0;
            if (pb && pb._cd !== cdK) { pb._cd = cdK; pb.style.setProperty('--cd', cdK); pb.classList.toggle('cd', cdK > 0); }
            c.setTransform(k, 0, 0, k, 0, 0);
            const w = W / k;
            // 灯（体力）: ランタン（2026-12-06 大きく ×1.7）
            const HS = Math.min(1.7, 300 / (p.maxHp * 22)), LW = 22 * HS; // 灯が多いときは 小さく
            for (let i = 0; i < p.maxHp; i++) { const on = i < p.hp, x = 14 + LW / 2 + i * LW, y = 18 + 11 * HS; c.fillStyle = '#3a2e22'; c.fillRect(x - 6 * HS, y - 11 * HS, 12 * HS, 2.5 * HS); c.fillRect(x - 6 * HS, y + 8 * HS, 12 * HS, 2.5 * HS); c.fillStyle = on ? CH.lamp : 'rgba(255,255,255,0.12)'; if (on) { c.shadowColor = CH.lamp; c.shadowBlur = 12; } c.fillRect(x - 4.5 * HS, y - 8.5 * HS, 9 * HS, 16.5 * HS); c.shadowBlur = 0; if (on) { c.fillStyle = '#fff6d8'; c.fillRect(x - 1 * HS, y + (-2 + Math.sin(g.t * 9 + i) * 1) * HS, 2 * HS, 6 * HS); } }
            const by0 = 18 + 22 * HS + 8, ow = Math.max(220, p.maxHp * LW - 4), SH = STA_H;
            // 🟢 スタミナ（回避で へる）: 2026-12-06 大きく（たか 8 → 18・回避できる 回数も）
            { const sv = p.sta == null ? STA_MAX : p.sta, sk = clamp(sv / STA_MAX, 0, 1), cost = this.dodgeCost(), low = sv < cost, flash = p.staFlash > 0 && Math.sin(g.t * 40) > 0;
              c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(10, by0 - 2, ow + 4, SH + 4); c.fillStyle = flash ? '#ff6a5a' : low ? '#5f8f6a' : '#8fe3a0'; c.fillRect(12, by0, ow * sk, SH);
              c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(12, by0, ow * sk, 3);
              c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 2; for (let m = cost; m < STA_MAX; m += cost) { c.beginPath(); c.moveTo(12 + ow * m / STA_MAX, by0); c.lineTo(12 + ow * m / STA_MAX, by0 + SH); c.stroke(); }
              c.font = 'bold 15px "DotGothic16", sans-serif'; c.textAlign = 'left'; c.fillStyle = flash ? '#ff6a5a' : low ? '#9fb8a5' : '#d8ffe0'; c.fillText('💨' + Math.floor(sv / cost), ow + 22, by0 + SH - 3);
              const db = this.el.dodgeBtn || (this.el.dodgeBtn = this.el.pad.querySelector('[data-k="dodge"]')); if (db && db._low !== low) { db._low = low; db.classList.toggle('low', low); } }
            // 🕯 灯の欠片（healCost 個で 1回 回復）
            const oy = by0 + SH + 6, HC = this.healCost(), canHeal = p.oil >= HC;
            for (let i = 0; i < SHARD_MAX; i++) { const on = i < p.oil, full = i < Math.floor(p.oil / HC) * HC, sx = 20 + i * 15 + Math.floor(i / HC) * 7, sy = oy + 8; c.fillStyle = on ? (full ? '#ffcf6b' : '#b08a48') : 'rgba(255,255,255,0.13)'; c.beginPath(); c.moveTo(sx, sy - 7); c.lineTo(sx + 5, sy); c.lineTo(sx, sy + 7); c.lineTo(sx - 5, sy); c.fill(); }
            if (p.healT > 0) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(12, oy + 18, ow, 3); c.fillStyle = '#fff'; c.fillRect(12, oy + 18, ow * Math.min(1, p.healT / (HEAL_SEC * (CH.heal || 1) * this.mmul('healSec'))), 3); }
            c.font = 'bold 14px "DotGothic16", sans-serif'; c.textAlign = 'left'; c.fillStyle = '#cfe3ff';
            c.fillText(`🗡 ${g.kills}${canHeal && p.hp < p.maxHp ? `　🫙 ${this.touch ? '回復' : 'V'}` : ''}`, 14, oy + 36);
            { const rl = this.restLeft(); if (rl > 0.3 && !g.over && !(g.bannerT > 0)) { c.textAlign = 'center'; c.font = 'bold 17px "DotGothic16", sans-serif'; c.fillStyle = 'rgba(207,227,255,0.85)'; c.fillText(`⏳ 次の強敵まで ${Math.ceil(rl)}`, w / 2, 100); const RL = (LORE.areas[g.areaI || 0] || {}).rest; if (RL && RL.length && !(g.areaT > 0)) this.fitText(c, RL[(g.cleared || 0) % RL.length], w / 2, 126, 14, w - 30, 'rgba(205,191,159,0.85)'); c.textAlign = 'left'; } }
            // 持っている力
            let x = 14; c.font = '15px "DotGothic16", sans-serif';
            c.fillStyle = '#cfe3ff'; for (const [id, lv] of Object.entries(g.passives)) { c.fillText(`${PASSIVES[id].icon}${lv}`, x, oy + 58); x += 36; } for (const id of g.marks || []) { c.fillText(MARKS[id].icon, x, oy + 58); x += 24; }
            // 👥 なかまの 灯と 生きているか（2026-12-06）
            if (this.net) { let my = oy + 82; for (const m of this.mates()) { const dead = m.hp <= 0, mh = m.maxHp || 0, MC = m.ch || {};
                c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(10, my - 15, 120 + mh * 13 + 104, 21);
                c.font = '13px "DotGothic16", sans-serif'; c.textAlign = 'left'; c.fillStyle = dead ? '#8a8a8a' : '#cfe0ff'; c.fillText((m.bot ? '🤖' : (MC.icon || '🕯')) + ' ' + String(m.name || '').slice(0, 7), 14, my);
                for (let i = 0; i < mh; i++) { c.fillStyle = i < m.hp ? (MC.lamp || '#ffcf6b') : 'rgba(255,255,255,0.15)'; c.fillRect(124 + i * 13, my - 10, 10, 12); }
                c.font = 'bold 13px "DotGothic16", sans-serif'; c.fillStyle = dead ? '#ff7a6a' : '#9fdc9f'; c.fillText(dead ? (m.raised > 0 ? '🕯 起きる' : '💀 倒れた') : Math.max(0, m.hp) + '/' + mh, 128 + mh * 13, my);
                my += 24; } }
            if (g.spec && !g.over) { c.textAlign = 'center'; c.font = 'bold 16px "DotGothic16", sans-serif'; c.fillStyle = 'rgba(255,233,184,0.9)'; const m = !g.spec.free && this.mates().find(q => q.seat === g.spec.seat); c.fillText(`👁 ${m ? m.name + '　' : ''}${this.touch ? '◀ ▶ カメラ　🗡 次の仲間' : '← → カメラ　クリック 次の仲間'}`, w / 2, H / k - 26); }
            // 時間・場所
            c.textAlign = 'center'; c.font = 'bold 20px "DotGothic16", sans-serif'; c.fillStyle = g.fin ? '#ffcf6b' : '#e8f1ff';
            if (g.tut) { c.fillStyle = '#b5ffcf'; c.fillText('📘 チュートリアル', w / 2, 32); }
            else if (g.prac) { c.fillStyle = '#ffd98a'; c.fillText('🎯 練習場', w / 2, 32); c.font = '11px "DotGothic16", sans-serif'; c.fillStyle = '#8aa2c8'; c.fillText(`${this.pracName(g.prac.t, g.prac.tier)}　🗡 ${g.prac.n}`, w / 2, 48); }
            else {
            c.fillText(mmss(Math.min(g.t, 5999)), w / 2, 32);
            c.font = '11px "DotGothic16", sans-serif'; c.fillStyle = '#8aa2c8'; c.fillText(`${A.name}・${DIFFS[g.diff].name}　⚔ ${g.cleared || 0} / ${LADDER_N}　` + (g.fin ? `${FOES[g.fin].name}を倒すと夜明け` : `${FOES[this.roster().last].name}まであと${LADDER_N - 1 - (g.cleared || 0)}`), w / 2, 48);
            }
            // ぬしの体力
            const bosses = g.foes.filter(e => !e.dead && (FOES[e.t].boss || FOES[e.t].duel)).slice(0, 3), BN = bosses.length, bt = Math.min(BN > 1 ? 560 : 420, w - 40);
            bosses.forEach((boss, i) => { const bw = (bt - 14 * (BN - 1)) / BN, x0 = w / 2 - bt / 2 + i * (bw + 14); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x0, 58, bw, 10); c.fillStyle = FOES[boss.t].col; c.fillRect(x0, 58, bw * Math.max(0, boss.hp / boss.max), 10); this.fitText(c, boss.name || FOES[boss.t].name, x0 + bw / 2, 82, 12, bw, '#fff'); });
            if (g.bannerT > 0 && g.bannerText && g.bannerText.startsWith('⚠ ')) { // 大わざの名前: ななめの帯
                const k = clamp(g.bannerT * 3, 0, 1), y = (H / k0(this)) * 0.3, s = g.bannerText.slice(2), sl = (1 - clamp((1.6 - g.bannerT) * 7, 0, 1)) * 260; c.globalAlpha = k; c.save(); c.translate(w / 2 - sl, y); c.fillStyle = 'rgba(10,4,14,0.78)'; c.beginPath(); c.moveTo(-w, -30); c.lineTo(w, -38); c.lineTo(w, 22); c.lineTo(-w, 30); c.fill(); c.fillStyle = '#d8463a'; c.beginPath(); c.moveTo(-w, 30); c.lineTo(w, 22); c.lineTo(w, 26); c.lineTo(-w, 35); c.fill(); c.beginPath(); c.moveTo(-w, -30); c.lineTo(w, -38); c.lineTo(w, -42); c.lineTo(-w, -35); c.fill(); this.fitText(c, s, 0, 9, 34, w - 40, '#ffe9dc'); c.restore(); c.globalAlpha = 1;
            } else if (g.bannerT > 0) { c.globalAlpha = Math.min(1, g.bannerT); c.font = 'bold 30px "DotGothic16", serif'; c.fillStyle = '#f0e6d0'; c.fillText(g.bannerText, w / 2, (H / k) * 0.35); if (g.bannerSub && g.bannerKey === g.bannerText) { const yy = (H / k) * 0.35 + 16; c.strokeStyle = 'rgba(240,230,208,0.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2 - 90, yy); c.lineTo(w / 2 + 90, yy); c.stroke(); this.fitText(c, g.bannerSub, w / 2, yy + 22, 16, w - 30, '#cdbf9f'); } c.globalAlpha = 1; }
            // 場所が変わった（左右に線をひいて 名前）
            if (g.areaT > 0) { const a = Math.min(1, g.areaT, 4 - g.areaT + 0.2), yy = (H / k) * 0.24; c.globalAlpha = clamp(a, 0, 1); c.font = 'bold 24px "DotGothic16", serif'; c.fillStyle = A.glow; c.fillText(g.areaText, w / 2, yy); const AL = LORE.areas[g.areaI || 0]; if (AL) this.fitText(c, AL.sub, w / 2, yy + 30, 14, w - 30, 'rgba(225,232,245,0.8)'); c.strokeStyle = A.glow; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2 - 150, yy + 10); c.lineTo(w / 2 - 50, yy + 10); c.moveTo(w / 2 + 50, yy + 10); c.lineTo(w / 2 + 150, yy + 10); c.stroke(); c.globalAlpha = 1; }
        }
    };
    DW.NOSYNC = { anim: 1, flash: 1, sq: 1, wp: 1, turnT: 1, roll: 1, nx: 1, ny: 1, tgt: 1, _pst: 1, stAt: 1, hk: 1, ghk: 1, hdOn: 1, dg: 1, em: 1, ea: 1, bigAt: 1, ivAt: 1, warn: 1, ya: 1, cd: 1, hitDone: 1, slowT: 1, _ns: 1, _ni: 1 }; // 👥 送らない（この画面で 動かす）
    window.DeepWorld = DW;
    DW.DATA = { ROSTER, DROPS, EV_DROPS, DROP_P, EV_ODDS, LV, MOB_MAX, SUMMON_MAX, STA_H, STA_MAX, DODGE_STA, MIKIRI_WIN, DUEL_REST, BOSS_REST, BOSS_AOE, BOSS_NOVA, REACH, MOVES, RETORT, LADDER_PICK, LADDER_BOSS, MARKS, EVENTS, MAT, MARK_N, BIG_HP, BIG_GAP, BOSS_GAP, ATK, CTR_K, SLOW, PARRY_SLOW, DODGE_SEC, IV_STUN, ORB_MAX, DPOSE, HANG, HOVER, LADDER, LADDER_N, PASSIVES, DIFFS, FOES, CHARS, AREAS, GROUND, WORLD_W, RUN_SEC, BOSS1_AT, HEAL_COST, CHARGE_SEC, ORB_K, PLAT_HP, PLATS }; // 🛠 テスト用
})();
