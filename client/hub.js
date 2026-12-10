// =====================================================================
// 🏠 ホーム画面を世界ごとに（2026-11-28）
//   右に「世界の一覧」（ジャンル分け）。押すと、ホームの真ん中と左の欄がその世界のものに変わる
//   - いなむーレジェンズ: 今までどおり（レート・ランキング・対戦する・デッキ…）
//   - ほかの世界: その世界のボタン（CPU・部屋・遊び方…）と、その端末の記録（レートはなし）
//   - チャット・オンラインの一覧は、どの世界でも同じ
//   スマホ（せまい画面）は、上の「🌍 世界を選ぶ」で右から一覧が出てくる
//   Records: テーブルの世界などの勝ち負けを、その端末に記録する（ホームに出す）
// =====================================================================
(function () {
    'use strict';
    const REC_KEY = 'inamu_records';
    const Records = {
        all() { try { return JSON.parse(localStorage.getItem(REC_KEY) || '{}'); } catch (e) { return {}; } },
        get(g) { return this.all()[g] || { played: 0, wins: 0, draws: 0 }; },
        // r: { win, draw, rank, n, mode }
        add(g, r) {
            const a = this.all(), d = a[g] || { played: 0, wins: 0, draws: 0 };
            d.played++;
            if (r.win) d.wins++;
            if (r.draw) d.draws++;
            if (r.rank) { d.top = (d.top || 0) + (r.rank === 1 ? 1 : 0); d.rankSum = (d.rankSum || 0) + r.rank; }
            if (r.mode === 'online') d.online = (d.online || 0) + 1;
            a[g] = d;
            try { localStorage.setItem(REC_KEY, JSON.stringify(a)); } catch (e) {}
            if (Hub.current === g) Hub.render();
        }
    };
    window.Records = Records;

    const read = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? def; } catch (e) { return def; } };
    const fmtTime = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; };
    const boardRecords = g => { const r = Records.get(g); return [['対局', `${r.played}回`], ['勝ち', `${r.wins}回`], ['引き分け', `${r.draws || 0}回`], ['勝率', r.played ? `${Math.round(r.wins / r.played * 100)}%` : '－']]; };
    const openBoard = (g, then) => { if (window.BoardGames) { BoardGames.open(g); if (then) then(); } };
    // キング・農園を、決めたタブで開く
    const openKing = tab => { const T = window.TowerDefense; if (!T) return; T.tab = tab; T.open(); };
    const openFarm = tab => {
        const F = window.IdleFarm; if (!F) return;
        F.open();
        if (tab !== 'workers' && tab !== 'tree' && tab !== 'seeds' && !F.unlocked(tab)) { F.toastSmall(tab === 'lab' ? '🧪 研究所は、お米を100万とるか転生すると使える' : '🏆 チャレンジは、転生を3回すると使える'); tab = 'workers'; }
        F.tab = tab; F.renderPanel(true);
    };
    const scrollLobby = sel => setTimeout(() => { const e = document.querySelector(sel); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 100);

    const GENRES = [
        // 🥤 いなむーレジェンズは重いので非公開（2026-12-02）。🌍 非公開の世界は管理者にだけ出る（2026-12-10・Hub.hid は サーバーの world_vis）
        { name: '🏰 いなむー系', items: ['king', 'farm', 'colony', 'deep', 'wasure', 'inamu'] }, // 🕯 灯の底も いなむー系（2026-12-05）
        { name: '🎲 テーブルの世界', items: ['shogi', 'chess', 'mahjong', 'reversi'] },
        { name: '🌍 ほかの世界', items: ['block', 'rhythm', 'study'] }
    ];
    const GAMES = {
        inamu: {
            icon: '🥤', name: 'いなむーレジェンズ',
            records: () => {
                const S = window.Progress ? Progress.stats() : {}, G = window.Meta ? Meta.G('inamu') : {};
                const rows = [['試合', `${S.games || 0}回`], ['勝ち', `${S.wins || 0}回`], ['ほかの人に勝った', `${S.onlineWins || 0}回`], ['イベント戦の勝ち', `${S.eventWins || 0}回`], ['ボスラッシュ', `${S.bossBest || 0}人抜き`], ['最高の連勝', `${S.bestStreak || 0}連勝`]];
                const LV = ['', '易しい', '普通', '難しい', '超難', '鬼', '修羅', '羅刹', '魔王', '破壊神', '無限'];
                const f = G.cpuFast || {};
                for (let lv = 1; lv <= 10; lv++) if (f[lv]) rows.push([`CPU「${LV[lv]}」に最速`, fmtTime(f[lv]).replace(/\.\d+$/, '')]);
                if (!Object.keys(f).length) rows.push(['CPUに最速で勝った時間', 'まだ']);
                return rows;
            }
        },
        shogi: {
            icon: '☗', name: '将棋', sub: '2人の正式ルール、3人・4人の十字の盤', color: '#c8a96b',
            buttons: [['▶ 遊ぶ', 'btn-gold', () => openBoard('shogi')],
                ['🌐 部屋で対戦', 'btn-red', () => { openBoard('shogi'); scrollLobby('#bg-lobby'); }],
                ['👥 交代で遊ぶ', 'btn-blue', () => { openBoard('shogi'); scrollLobby('#bg-local-seats'); }]],
            howto: '9×9の盤で、相手の王（玉）を詰ませたら勝ち。取った駒は自分の持ち駒として打てる。相手の陣地（奥の3段）に入ると成れる。3人・4人は十字形の盤で、王を取られた人は脱落、最後に残った人の勝ち。駒を押すと動ける場所に印が出る。',
            records: () => boardRecords('shogi')
        },
        chess: {
            icon: '♟', name: 'チェス', sub: '2人の正式ルール、3人・4人の十字の盤', color: '#81b64c',
            buttons: [['▶ 遊ぶ', 'btn-gold', () => openBoard('chess')],
                ['🌐 部屋で対戦', 'btn-red', () => { openBoard('chess'); scrollLobby('#bg-lobby'); }],
                ['👥 交代で遊ぶ', 'btn-blue', () => { openBoard('chess'); scrollLobby('#bg-local-seats'); }]],
            howto: '8×8の盤で、相手のキングをチェックメイトしたら勝ち。キャスリング・アンパッサン・プロモーションあり。3人・4人は十字形の盤で、キングを取られた人は脱落。駒を押すと動ける場所に点が出る。',
            records: () => boardRecords('chess')
        },
        mahjong: {
            icon: '🀄', name: '麻雀', sub: '4人・3人・2人のリーチ麻雀', color: '#2f9e57',
            buttons: [['▶ 遊ぶ', 'btn-gold', () => window.Mahjong && Mahjong.open()],
                ['🌐 部屋で対戦', 'btn-red', () => { if (window.Mahjong) { Mahjong.open(); scrollLobby('#mj-lobby'); } }],
                ['👥 交代で遊ぶ', 'btn-blue', () => { if (window.Mahjong) { Mahjong.open(); scrollLobby('#mj-local-seats'); } }]],
            howto: '4面子1雀頭をそろえて和了る、日本のリーチ麻雀。役がないと和了れない。自分の番に手牌を押して捨てる（スマホは2回タップ）。ロン・ポン・チー・カン・リーチは出てくるボタンで。赤ドラ・喰いタンあり。',
            records: () => { const r = Records.get('mahjong'); return [['対局', `${r.played}回`], ['1位', `${r.top || 0}回`], ['平均順位', r.played ? (r.rankSum / r.played).toFixed(2) + '位' : '－']]; }
        },
        reversi: {
            icon: '⚫', name: 'リバーシ', sub: 'はさんでひっくり返す、8×8の陣取り', color: '#1f7a45',
            buttons: [['▶ 遊ぶ', 'btn-gold', () => window.Reversi && Reversi.open()],
                ['🌐 部屋で対戦', 'btn-red', () => { if (window.Reversi) { Reversi.open(); scrollLobby('#rv-lobby'); } }],
                ['👥 交代で遊ぶ', 'btn-blue', () => { if (window.Reversi) { Reversi.open(); Reversi.startLocal('local'); } }]],
            howto: '相手の石を自分の石ではさむと、自分の色になる。打てるところがなければパス。2人とも打てなくなったら、石の多いほうの勝ち。角を取ると強い。',
            records: () => boardRecords('reversi')
        },
        king: {
            icon: '🏰', name: 'キングディフェンス', sub: '図形のユニットで、王様の城を守る', color: '#e1b12c',
            tut: 'king', tutGo: () => window.Coach && Coach.king(), buttons: [['▶ ステージをえらぶ', 'btn-gold', () => openKing('stage')],
                ['🎰 ガチャ', 'btn-red', () => openKing('gacha')],
                ['📖 図鑑・デッキ', 'btn-blue', () => openKing('book')],
                ['⬆ 強化', 'btn-green', () => openKing('up')],
                ['🏅 実績', 'btn-purple', () => openKing('ach')],
                ['🎓 チュートリアル', 'btn-teal', () => window.Coach && Coach.king()],
                ['🌐 部屋で協力・対戦', 'btn-blue', () => window.RoomsUI && RoomsUI.openFor('king')]],
            howto: '道を通って城をねらうかかし軍団を、いなむーのユニットで止めよう。稲は撃つ、コーラは爆発、ソーダはまわりを強くする、盾は道で足止め。同じユニットを重ねると合成、Lv5で覚醒。王様のスキル（雷・回復・時間停止）も使える。',
            records: () => window.TowerDefense && TowerDefense.homeRecords ? TowerDefense.homeRecords() : []
        },
        farm: {
            icon: '🌾', name: 'いなむー農園', sub: 'お米をためて農園を大きくする、放置・育成の世界', color: '#7bed9f',
            tut: 'farm', tutGo: () => window.Coach && Coach.farm(), buttons: [['▶ 農園へ行く', 'btn-gold', () => openFarm('workers')],
                ['🍀 スキルツリー', 'btn-purple', () => openFarm('tree')],
                ['🌱 種もみ・転生', 'btn-green', () => openFarm('seeds')],
                ['🧪 研究所', 'btn-blue', () => openFarm('lab')],
                ['🏆 チャレンジ', 'btn-red', () => openFarm('chal')],
                ['🎓 チュートリアル', 'btn-teal', () => window.Coach && Coach.farm()]],
            howto: '田んぼをタップしてお米をとり、お米で働き手を雇うと自動で増えていく。強化で働き手が2倍に。閉じていても増える。たくさんとったら転生して種もみをもらい、種もみで強くなる。',
            records: () => window.IdleFarm && IdleFarm.homeRecords ? IdleFarm.homeRecords() : []
        },
        colony: {
            icon: '🏕', name: 'いなむ～', sub: '人を雇って、集めて、運んで、建てて、夜のモンスターから人を守るサンドボックス', color: '#ffb347',
            tut: 'colony', tutGo: () => window.Colony && Colony.tutorial(true), buttons: [['▶ 続きから遊ぶ', 'btn-gold', () => window.Colony && Colony.open()],
                ['🆕 はじめから', 'btn-red', () => { if (!window.Colony) return; if (Colony.hasSave() && !confirm('今のマップは消えます。はじめからにしますか？')) return; Colony.open(true); }],
                ['🎓 チュートリアル', 'btn-teal', () => { if (!window.Colony) return; if (Colony.hasSave() && !confirm('チュートリアルは新しいマップで始めます（今のマップは消えます）。')) return; Colony.tutorial(true); }]],
            howto: '💎コアを守る世界。💰お金で人を雇い、木・繊維・石・石炭・鉄などを集めてもらう。アイテムはコア（100こ）と収納箱（50こ）にしまい、建てる・作る・研究するときは人が運んで使う。売ってお金にして、もっと人を雇おう。夜はモンスターが来る。人を押すと指示・装備・持ちものが見られる。',
            records: () => window.Colony && Colony.homeRecords ? Colony.homeRecords() : []
        },
        deep: {
            icon: '🕯', name: '灯の底', sub: '暗い地下の国を細い剣で進む。パリィ・回避・不意打ちを使いこなして戦う', color: '#8fb4ff',
            tutGo: () => { if (window.DeepWorld) { DeepWorld.open(); DeepWorld.startTutorial(); } }, tutDone: () => !!(window.DeepWorld && DeepWorld.data().tut),
            buttons: [['▶ 出発する', 'btn-gold', () => { if (window.DeepWorld) DeepWorld.open(); }], // 2026-12-06 すぐ始めず、むずかしさと 灯もりを 選ぶ画面へ
                ['📘 チュートリアル', 'btn-green', () => { if (window.DeepWorld) { DeepWorld.open(); DeepWorld.startTutorial(); } }],
                ['📖 戦い方', 'btn-blue', () => { if (window.DeepWorld) { DeepWorld.open(); DeepWorld.openHowto(); } }],
                ['👥 みんなで', 'btn-blue', () => window.RoomsUI && RoomsUI.openFor('deep')]],
            howto: '← → で移動、スペースでジャンプ、Kかクリックで攻撃、Eか右クリックでパリィ、Shiftで回避。強敵とぬしが1体ずつ順番に現れ、だんだん強くなる。敵が攻撃を出した瞬間に回避して、すぐ攻撃すると影返し。難しさは5段階。最後の底の主を倒すと夜明け。スマホは横向きがおすすめ。',
            records: () => window.DeepWorld ? DeepWorld.homeRecords() : []
        },
        // 🪢 わすれ野（2026-12-10・1段め）: はじめは非公開で、管理者にだけ出る（server/admin-tools.js の WORLDS_HIDDEN）
        wasure: {
            icon: '🪢', name: 'わすれ野', sub: 'なんでも忘れてしまう土地を、ぜんぶ覚えてくれる相棒と掘り進む', color: '#b7c4a3',
            buttons: [['▶ 続きから', 'btn-gold', () => window.Wasure && Wasure.open()],
                ['🆕 はじめから', 'btn-red', () => { if (!window.Wasure) return; if (Wasure.hasSave() && !confirm('今の土地と相棒は消えます。はじめからにしますか？')) return; Wasure.open(true); }]],
            howto: window.WasureData ? WasureData.TEXT.how : '',
            records: () => window.Wasure ? Wasure.homeRecords() : []
        },
        block: {
            icon: '🟦', name: 'ブロック', sub: 'ブロックを並べて消す、落ちものパズル', color: '#5fd8ff',
            buttons: [['⏱ 40ライン', 'btn-gold', () => { if (window.BlockGame) { BlockGame.open(); BlockGame.start('40l'); } }],
                ['⚡ ウルトラ', 'btn-orange', () => { if (window.BlockGame) { BlockGame.open(); BlockGame.start('ultra'); } }],
                ['♾ エンドレス', 'btn-purple', () => { if (window.BlockGame) { BlockGame.open(); BlockGame.start('endless'); } }],
                ['🤖 CPUと対戦', 'btn-green', () => { if (window.BlockGame) { BlockGame.open(); BlockGame.start('cpu'); } }],
                ['🌐 部屋で対戦', 'btn-red', () => { if (window.BlockGame) { BlockGame.open(); scrollLobby('#bk-lobby'); } }],
                ['⚙ 設定', 'btn-blue', () => window.BlockGame && BlockGame.open()]],
            howto: '← → 移動、↓ ゆっくり、スペース 一気に落とす、↑/X 右回転、Z 左回転、A 180°、C/Shift ホールド（スマホは画面のボタン）。横1列そろえると消える。2列以上・Tスピン・RENで相手におじゃまラインを送れる。',
            records: () => { const b = +(localStorage.getItem('inamu_block_40l') || 0); const r = Records.get('block'); const e = read('inamu_block_endless', {}), u = read('inamu_block_ultra', {}); return [['40ライン 自己ベスト', b ? fmtTime(b) : '－'], ['ウルトラ 最高スコア', u.score ? `${u.score.toLocaleString()}（${u.lines}ライン）` : '－'], ['エンドレス 最高スコア', e.score ? `${e.score.toLocaleString()}（Lv${e.level}・${e.lines}ライン）` : '－'], ['対戦', `${r.played}回`], ['勝ち', `${r.wins}回`]]; }
        },
        rhythm: {
            icon: '🎵', name: 'リズム', sub: 'オリジナル曲に合わせてノーツをたたく音ゲー', color: '#c08bff',
            buttons: [['▶ 曲をえらぶ', 'btn-gold', () => window.RhythmGame && RhythmGame.open()],
                ['⏱ ずれを測る', 'btn-blue', () => { if (window.RhythmGame) { RhythmGame.open(); RhythmGame.start({ calib: true }); } }],
                ['🎲 ランダム', 'btn-green', () => { if (window.RhythmGame) { RhythmGame.open(); RhythmGame.songIdx = 99; RhythmGame.diff = 1; RhythmGame.start(); } }]],
            howto: '上から来るノーツが下の線に重なった瞬間に押す。キーボードは D F J K、スマホはレーンをタップ。長押しノーツは終わりまで押し続ける。ピンクの矢印（フリック）は押すだけでもOK。難しさは EASY〜MASTER と、6レーン（S D F J K L）の APPEND。',
            records: () => { const b = read('inamu_rhythm_best', {}); const ks = Object.keys(b); const best = ks.reduce((m, k) => Math.max(m, b[k].score), 0); return [['遊んだ譜面', `${ks.length}つ`], ['最高スコア', best ? best.toLocaleString() : '－'], ['FULL COMBO', `${ks.filter(k => b[k].fc).length}つ`], ['ALL PERFECT', `${ks.filter(k => b[k].ap).length}つ`]]; }
        },
        study: { // 📚 2026-12-07
            icon: '📚', name: '勉強', sub: '英語や社会を一問一答で覚える', color: '#8fd3a8', howName: '使い方',
            buttons: [['▶ 始める', 'btn-gold', () => window.Study && Study.open()],
                ['⚔ 対戦', 'btn-red', () => { if (window.Study) { Study.open(); Study.setTab('battle'); } }],
                ['💬 みんなの問題', 'btn-blue', () => { if (window.Study) { Study.open(); Study.setTab('board'); } }],
                ['➕ 問題を追加', 'btn-blue', () => { if (window.Study) { Study.open(); Study.openAdd(); } }]],
            howto: '科目と単元を選んで始めます。答えを入力して Enter を押すと答え合わせ、もう一度 Enter を押すと次の問題に進みます。選ぶ問題は数字キーでも答えられます。間違えた問題は「苦手」に残り、「苦手だけ」で正解すると消えます。自分で作った問題も追加できます。\n\n「対戦」は1対1の勝負です。制限時間は1分から10分まで選べます。正解すると自分が回復して相手を攻撃します。\n\n「みんなの問題」では、自分の問題を投稿したり、ほかの人の問題に回答や質問をしたりできます。',
            records: () => window.Study ? Study.homeRecords() : []
        }
    };

    const Hub = {
        current: 'king', games: GAMES, // 📊 アンケート（survey.js）が 名前と アイコンを 使う
        init() {
            const menu = document.getElementById('menu');
            if (!menu) return;
            const mk = (tag, id, cls) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; return e; };
            this.bar = mk('div', 'hub-bar', 'hub-bar');
            this.list = mk('div', 'hub-list', 'home-panel hub-list');
            this.home = mk('div', 'game-home', 'hub-home hidden');
            this.rec = mk('div', 'hub-records', 'home-panel hub-records hidden');
            menu.prepend(this.bar);
            menu.append(this.list, this.home, this.rec);
            // スマホ用の引き出し（#menu の外に置く）
            this.drawer = mk('div', 'hub-drawer', 'hub-drawer');
            this.drawer.innerHTML = '<div class="hub-drawer-back"></div><div class="hub-drawer-box"><div class="hub-drawer-title">🌍 世界を選ぶ<button class="hub-drawer-close" aria-label="閉じる">✕</button></div><div class="hub-list-inner"></div></div>';
            document.body.appendChild(this.drawer);
            this.drawer.querySelector('.hub-drawer-back').onclick = () => this.closeDrawer();
            this.drawer.querySelector('.hub-drawer-close').onclick = () => this.closeDrawer();
            const saved = (() => { try { return localStorage.getItem('inamu_home_game'); } catch (e) { return null; } })();
            this.want = GAMES[saved] ? saved : 'king'; this.current = this.canSee(this.want) ? this.want : this.firstSeen();
            this.render();
            setInterval(() => { if (!document.hidden && !(window.Afk && Afk.on) && !document.getElementById('menu').classList.contains('hidden')) { this.renderRecords(); if (window.Meta) Meta.renderBar(); } }, 5000);
        },
        select(id) {
            if (!GAMES[id] || !this.canSee(id)) id = this.firstSeen();
            this.current = this.want = id;
            try { localStorage.setItem('inamu_home_game', id); } catch (e) {}
            this.closeDrawer();
            try { if (window.SoundManager) SoundManager.sfx('ui', 'click'); } catch (e) {}
            this.render();
        },
        openDrawer() { this.drawer.classList.add('open'); },
        // 🎓 はじめて遊ぶとき（2026-12-10）: いちばん上のボタンで、まずチュートリアル。チュートリアルのない世界は遊び方を出してから始める。1回だけ
        firstPlay(id, G, fn) {
            let seen = false; try { seen = localStorage.getItem('inamu_first_' + id) === '1'; } catch (e) {}
            const done = G.tutGo && (G.tutDone ? G.tutDone() : !!(window.Coach && G.tut && Coach.done(G.tut)));
            if (seen || done || (window.Meta && Meta.playTime(id) > 0)) return fn();
            try { localStorage.setItem('inamu_first_' + id, '1'); } catch (e) {}
            if (G.tutGo) return G.tutGo();
            const box = document.createElement('div'); box.className = 'hub-first';
            const p = document.createElement('p'); p.textContent = G.howto || ''; p.style.whiteSpace = 'pre-line';
            const go = document.createElement('button'); go.className = 'btn-big hub-btn hub-main'; go.textContent = '▶ 始める';
            go.onclick = () => { const m = document.getElementById('hub-popup'); if (m) m.classList.add('hidden'); fn(); };
            box.append(p, go);
            this.popup(`📖 はじめての${G.name}`, '', box);
        },
        // 🌍 公開・非公開（2026-12-10）: 非公開の世界は管理者にだけ出る
        hid: new Set(['inamu', 'wasure']),
        staff() { return !!(window.Debug && Debug.isAdmin && Debug.isAdmin()); },
        canSee(id) { return !!GAMES[id] && (!this.hid.has(id) || this.staff()); },
        firstSeen() { const L = [].concat(...GENRES.map(g => g.items)); return L.find(id => this.canSee(id)) || 'king'; },
        worlds() { return [].concat(...GENRES.map(g => g.items)).map(id => ({ id, icon: GAMES[id].icon, name: GAMES[id].name, hidden: this.hid.has(id) })); },
        setVis(list) {
            this.hid = new Set(Array.isArray(list) ? list : []);
            if (this.drawer) this.render();
            if (window.Debug && Debug.isShown && Debug.isShown() && Debug.tab === 'worlds') Debug.render();
        },
        // 長い文は別の画面で出す（ホームの箱がのびないように）
        popup(title, text, node) {
            let m = document.getElementById('hub-popup');
            if (!m) {
                m = document.createElement('div'); m.id = 'hub-popup'; m.className = 'hub-popup hidden';
                m.innerHTML = '<div class="hub-popup-box"><div class="hub-popup-title"><span></span><button aria-label="閉じる">✕</button></div><div class="hub-popup-body"></div></div>';
                document.body.appendChild(m);
                m.querySelector('button').onclick = () => m.classList.add('hidden');
                m.addEventListener('click', e => { if (e.target === m) m.classList.add('hidden'); });
            }
            m.querySelector('.hub-popup-title span').textContent = title;
            m.dataset.kind = ''; // どの画面か（ランキング・お知らせが、あとから中身を新しくするときに使う）
            const body = m.querySelector('.hub-popup-body'); body.innerHTML = '';
            if (node) { body.style.whiteSpace = ''; body.appendChild(node); } else { body.style.whiteSpace = 'pre-line'; body.textContent = text; }
            m.classList.remove('hidden');
            return m;
        },
        closeDrawer() { this.drawer.classList.remove('open'); },
        listHTML(box) {
            box.innerHTML = '';
            const rb = document.createElement('button'); rb.className = 'hub-rooms-btn'; rb.textContent = '🏠 部屋の一覧'; rb.onclick = () => { this.closeDrawer(); RoomsUI.open(); };
            rb.hidden = !!document.getElementById('home-btns'); // ホームに「🏠 部屋の一覧」のボタンがあるとき
            box.appendChild(rb);
            for (const g of GENRES) {
                const h = document.createElement('div'); h.className = 'hub-genre'; h.textContent = g.name; box.appendChild(h);
                // ジャンルの中は、自分がよく遊んでいる順（遊んだ時間が長い順。同じなら元の順）
                const play = id => { try { return window.Meta ? Meta.playTime(id) : 0; } catch (e) { return 0; } };
                for (const id of g.items.filter(x => this.canSee(x)).sort((a, b) => play(b) - play(a))) {
                    const G = GAMES[id];
                    const b = document.createElement('button'); b.className = 'hub-item' + (id === this.current ? ' on' : ''); b.dataset.id = id;
                    const i = document.createElement('span'); i.className = 'hub-icon'; i.textContent = G.icon;
                    const n = document.createElement('span'); n.className = 'hub-name'; n.textContent = G.name;
                    b.append(i, n);
                    if (this.hid.has(id)) b.appendChild(Object.assign(document.createElement('span'), { className: 'hub-hid', textContent: '非公開' }));
                    b.onclick = () => this.select(id);
                    box.appendChild(b);
                }
            }
        },
        render() {
            const w = this.want || this.current; this.current = this.canSee(w) ? w : this.firstSeen();
            const G = GAMES[this.current];
            this.listHTML(this.list);
            this.listHTML(this.drawer.querySelector('.hub-list-inner'));
            // スマホの上の欄
            this.bar.innerHTML = '';
            const cur = document.createElement('div'); cur.className = 'hub-bar-cur'; cur.textContent = `${G.icon} ${G.name}`;
            const btn = document.createElement('button'); btn.className = 'hub-bar-btn'; btn.textContent = '🌍 世界を選ぶ'; btn.onclick = () => this.openDrawer();
            this.bar.append(cur, btn);
            const inamu = this.current === 'inamu';
            const main = document.querySelector('#menu .home-main'), rate = document.querySelector('#menu .home-rate');
            if (main) main.classList.toggle('hidden', !inamu);
            if (rate) rate.classList.add('hidden');
            this.home.classList.toggle('hidden', inamu);
            this.rec.classList.add('hidden');
            if (inamu) {
                // 🌟 スター・🏅 実績は右上（meta.js の topRight）
                if (main && !main.querySelector('#inamu-records')) { const r = document.createElement('div'); r.id = 'inamu-records'; r.className = 'hub-recbox'; main.appendChild(r); }
                this.renderRecords();
                return;
            }
            // その世界のホーム（真ん中）
            const H = this.home;
            H.innerHTML = '';
            H.style.setProperty('--hub-color', G.color || '#ffd700');

            const logo = document.createElement('div'); logo.className = 'hub-logo'; logo.textContent = G.icon;
            const t = document.createElement('h1'); t.className = 'hub-title'; t.textContent = G.name;
            const sub = document.createElement('div'); sub.className = 'hub-sub'; sub.textContent = G.sub || '';
            H.append(logo, t, sub);
            const status = document.getElementById('server-status');
            if (status && !status.classList.contains('hidden')) { const s = document.createElement('div'); s.className = 'server-status'; s.textContent = status.textContent; H.appendChild(s); }
            // プレイヤー名（いなむーレジェンズの名前と同じ）・📅 デイリー
            const nr = document.createElement('div'); nr.className = 'hub-name-row';
            const lab = document.createElement('label'); lab.textContent = '名前:';
            const ni = document.createElement('input'); ni.type = 'text'; ni.maxLength = 10; ni.placeholder = '名前を入力'; ni.className = 'hub-name-input';
            const pn = document.getElementById('player-name'); ni.value = pn ? pn.value : '';
            ni.oninput = () => { if (pn) { pn.value = ni.value; pn.dispatchEvent(new Event('input')); } };
            ni.onchange = () => { if (pn) pn.dispatchEvent(new Event('change')); };
            nr.append(lab, ni); H.appendChild(nr);
            const btns = document.createElement('div'); btns.className = 'hub-btns'; // 2026-12-07 目立つボタンは1つめだけ。ほかは同じ色で2列、ミッションなどは下に小さく
            (G.buttons || []).forEach(([label, , fn], i, L) => { const b = document.createElement('button'); b.className = 'btn-big hub-btn' + (i ? '' : ' hub-main') + (i && i === L.length - 1 && L.length % 2 === 0 ? ' hub-full' : '') + (G.tut && label.startsWith('🎓') && window.Coach && !Coach.done(G.tut) ? ' hub-new' : ''); b.textContent = label; const id = this.current; b.onclick = i ? fn : () => this.firstPlay(id, G, fn); btns.appendChild(b); });
            const dl = document.createElement('button'); dl.className = 'btn-sub hub-how hub-daily';
            const dc = window.Meta ? Meta.dailyCount() : { done: 0, n: 17, claimable: 0 };
            dl.textContent = `📅 ミッション ${dc.done}/${dc.n}`; dl.classList.toggle('has', dc.claimable > 0);
            dl.onclick = () => window.Meta && Meta.openDaily();
            const tools = document.createElement('div'); tools.className = 'hub-tools'; tools.appendChild(dl);
            const cal = document.createElement('button'); cal.className = 'btn-sub hub-how hub-cal'; cal.textContent = '🗓 カレンダー'; cal.onclick = () => window.Meta && Meta.openCal(); tools.appendChild(cal);
            if (window.Skins && Skins.CAT[this.current]) { const sk = document.createElement('button'); sk.className = 'btn-sub hub-how hub-skin'; sk.textContent = '🎨 スキン'; sk.onclick = () => Skins.open(this.current); tools.appendChild(sk); }
            const how = document.createElement('button'); how.className = 'btn-sub hub-how'; how.textContent = 'ℹ ' + (G.howName || '遊び方');
            how.onclick = () => Hub.popup(`📖 ${G.name}の${G.howName || '遊び方'}`, G.howto || '');
            tools.appendChild(how);
            H.append(btns, tools);
            const rb = document.createElement('div'); rb.className = 'hub-recbox'; rb.id = 'hub-recbox'; H.appendChild(rb);
            this.renderRecords();
        },
        renderRecords() {
            const G = GAMES[this.current];
            if (!G) return;
            const R = document.getElementById(this.current === 'inamu' ? 'inamu-records' : 'hub-recbox');
            if (!R) return;
            R.innerHTML = '';
            const t = document.createElement('div'); t.className = 'hub-rec-title'; t.textContent = `📊 ${G.name}の記録`;
            R.append(t);
            let rows = [];
            try { rows = G.records ? G.records() : []; } catch (e) { rows = []; }
            const box = document.createElement('div'); box.className = 'hub-rec-rows';
            rows.forEach(([a, b]) => { const r = document.createElement('div'); r.className = 'hub-rec'; const x = document.createElement('span'); x.textContent = a; const y = document.createElement('b'); y.textContent = b; r.append(x, y); box.appendChild(r); });
            if (!rows.length) { const e = document.createElement('div'); e.className = 'home-empty'; e.textContent = 'まだ記録がありません'; box.appendChild(e); }
            R.appendChild(box);
        }
    };
    window.Hub = Hub;

    // ℹ 長いルールの文（.bg-rule）は、ボタンを押したときだけ出す。ボタンの絵（data-sprite）はユニットの絵を使う
    function tidy() {
        document.querySelectorAll('.bg-rule:not([data-tidy])').forEach(r => {
            r.dataset.tidy = '1';
            const b = document.createElement('button'); b.className = 'rule-toggle'; b.textContent = 'ℹ ルール';
            b.onclick = () => { r.classList.toggle('open'); b.classList.toggle('on'); };
            r.parentNode.insertBefore(b, r);
        });
        if (typeof ASSETS !== 'undefined') document.querySelectorAll('img[data-sprite]:not([src])').forEach(im => { const s = ASSETS[im.dataset.sprite]; if (s) im.src = s.toDataURL(); });
    }
    // ページが変わったら少し待ってから1回だけ（試合中など、変化が多いときに重くならないように）
    let tidyTimer = 0;
    new MutationObserver(() => { if (!tidyTimer) tidyTimer = setTimeout(() => { tidyTimer = 0; tidy(); }, 500); }).observe(document.body, { childList: true, subtree: true });
    setTimeout(tidy, 500);

    // ---------------- 🏠 部屋の一覧（全部の世界） ----------------
    window.GAME_ICONS = { inamu: '🥤', chess: '♟', shogi: '☗', mahjong: '🀄', reversi: '⚫', block: '🟦', king: '🏰', deep: '🕯', study: '📚' };
    const ROOM_GAMES = [
        { id: 'shogi', name: '将棋', opts: [['n', [[2, '👥2'], [3, '👥3'], [4, '👥4']]]] },
        { id: 'chess', name: 'チェス', opts: [['n', [[2, '👥2'], [3, '👥3'], [4, '👥4']]]] },
        { id: 'mahjong', name: '麻雀', opts: [['n', [[4, '👥4'], [3, '👥3'], [2, '👥2']]], ['length', [['east', '東風'], ['south', '半荘']]]] },
        { id: 'reversi', name: 'リバーシ', opts: [] },
        { id: 'block', name: 'ブロック', opts: [['n', [[2, '👥2'], [3, '👥3'], [4, '👥4']]]] },
        { id: 'deep', name: '灯の底', opts: [['n', [[2, '👥2'], [3, '👥3'], [4, '👥4']]], ['diff', [[1, 'ふつう'], [0, 'やさしい'], [2, '難しい'], [3, 'とても難しい'], [4, '地獄']]]] },
        { id: 'study', name: '勉強', get opts() { return [['set', (window.STUDY_SETS || []).map(s => [s.id, `${s.icon} ${s.name}`])], ['sec', window.StudyCore ? StudyCore.BATTLE.SECS.map(n => [n, `${n / 60}分`]) : [[60, '1分']]], ['rule', [['hp', '❤ 体力'], ['race', '🏁 タイムアタック']]], ['hp', [[20, '体力20'], [10, '体力10'], [30, '体力30'], [50, '体力50']]], ['goal', [[10, '10問'], [20, '20問'], [30, '30問'], [50, '50問']]]]; } }, // ⚔ 対戦に出す単元・制限時間・決まり
        { id: 'king', name: 'キング', opts: [['mode', [['coop', '🤝 協力'], ['vs', '⚔ 対戦']]], ['n', [[2, '👥2'], [3, '👥3'], [4, '👥4']]], ['map', [[0, '草原の道★1'], [1, '月夜のうずまき★2'], [2, '川ぞいの村★3'], [3, '砂漠のジグザグ★4'], [4, '雪山の近道★5'], [5, '桜の分かれ道★2'], [6, '泥の沼地★3'], [7, '古い遺跡★4'], [8, '火山のふもと★5'], [9, '空の城★5']]]] }
    ];
    const RoomsUI = {
        ROOM_GAMES, pick: null, set: {},
        // ホームの「🏠 部屋の一覧」の欄（いつも開いている）に出す
        panel: null,
        mountPanel(box) {
            this.panel = box;
            box.innerHTML = '<div class="home-panel-title">🏠 部屋の一覧</div><div id="rooms-create" class="rooms-create hidden"></div><div id="rooms-lobby"></div>';
            this.pick = null; this.renderCreate();
            this.remount();
        },
        // ホームが見えていて、ほかの世界の部屋に入っていなければ、全部の部屋の一覧を出す
        remount() {
            if (!this.panel || !window.Lobby) return;
            const lb = document.getElementById('rooms-lobby');
            if (Lobby.box === lb) return;
            if (Lobby.room && Lobby.game !== '*') return;
            Lobby.mount(lb, '*', { onCreate: () => { this.pick = this.pick ? null : 'shogi'; this.renderCreate(); } });
        },
        open() {
            if (this.panel) { const mn = document.getElementById('menu'); if (mn && mn.classList.contains('hidden')) { /* ホーム以外 */ } else { this.remount(); this.panel.scrollIntoView({ behavior: 'smooth', block: 'center' }); this.panel.classList.remove('flash'); void this.panel.offsetWidth; this.panel.classList.add('flash'); return; } }
            let m = document.getElementById('rooms-modal');
            if (!m) {
                m = document.createElement('div'); m.id = 'rooms-modal'; m.className = 'hub-popup hidden';
                m.innerHTML = '<div class="hub-popup-box rooms-box"><div class="hub-popup-title"><span>🏠 部屋の一覧</span><button aria-label="閉じる">✕</button></div><div class="hub-popup-body"><div id="rooms-create" class="rooms-create hidden"></div><div id="rooms-lobby"></div></div></div>';
                document.body.appendChild(m);
                m.querySelector('.hub-popup-title button').onclick = () => this.close();
                m.addEventListener('click', e => { if (e.target === m) this.close(); });
            }
            m.classList.remove('hidden');
            this.pick = null; this.renderCreate();
            // ほかの世界の画面で部屋に入っているときは、その部屋から出さない
            const lb = document.getElementById('rooms-lobby');
            if (window.Lobby && !(Lobby.room && Lobby.box && Lobby.box !== lb)) Lobby.mount(lb, '*', { onCreate: () => { this.pick = this.pick ? null : 'shogi'; this.renderCreate(); } });
        },
        // その遊びを選んだ「部屋を作る」を出す（キングのホーム・キングの画面から）
        openFor(game) {
            this.open();
            this.pick = game; this.set = {}; this.renderCreate();
        },
        close() {
            const m = document.getElementById('rooms-modal');
            if (m) m.classList.add('hidden');
            if (this.panel) return; // ホームの欄は出したまま
            // 部屋に入っているときは、閉じても部屋から出ない（ホームの「🏠 部屋の一覧」から、また開ける）
            if (window.Lobby && Lobby.game === '*' && !Lobby.room) Lobby.unmount();
            if (window.Home && Home.renderBtns) Home.renderBtns();
        },
        isOpen() { const m = document.getElementById('rooms-modal'); return !!(m && !m.classList.contains('hidden')); },
        renderCreate() {
            const C = document.getElementById('rooms-create');
            if (!C) return;
            C.classList.toggle('hidden', !this.pick);
            if (!this.pick) return;
            C.innerHTML = '';
            const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
            const games = mk('div', 'rooms-games');
            ROOM_GAMES.forEach(g => { const b = mk('button', 'rooms-game' + (g.id === this.pick ? ' on' : '')); b.append(mk('span', 'rooms-game-ic', GAME_ICONS[g.id]), mk('span', '', g.name)); b.onclick = () => { this.pick = g.id; this.set = {}; this.renderCreate(); }; games.appendChild(b); });
            C.appendChild(games);
            const G = ROOM_GAMES.find(g => g.id === this.pick);
            G.opts.forEach(([key, choices]) => {
                if (this.set[key] === undefined) this.set[key] = choices[0][0];
                const row = mk('div', 'bg-choice rooms-opt');
                choices.forEach(([v, label]) => { const b = mk('button', this.set[key] === v ? 'on' : '', label); b.onclick = () => { this.set[key] = v; this.renderCreate(); }; row.appendChild(b); });
                C.appendChild(row);
            });
            const go = mk('button', 'lb-create', `✅ ${G.name}の部屋を作る`);
            go.onclick = () => { const st = { ...this.set, level: 3 }; if (this.pick === 'mahjong' && !st.length) st.length = 'east'; Lobby.create(this.pick, st); this.pick = null; this.renderCreate(); };
            C.appendChild(go);
        }
    };
    window.RoomsUI = RoomsUI;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Hub.init()); else Hub.init();
})();

// =====================================================================
// ⬜ 0キーの画面（2026-11-30）: 文字を入れているとき以外に 0 を押すと、白い画面に「読みこみ中」の輪だけが出る。もう一度 0 で元にもどる
//   出ている間: ほかのキーはゲームに届かない・音は止める（AudioContext を止める。リズムは音の時計なので、曲も止まる）
//   0 はいなむーの「10番目のユニット」のキーでもあるが、こちらが先（捕まえて、ゲームには渡さない）
// =====================================================================
(function () {
    'use strict';
    let box = null, prevTitle = '';
    const typing = t => !!(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
    const shown = () => !!(box && !box.hidden);
    function show(on) {
        if (!box) {
            box = document.createElement('div'); box.id = 'zero-screen'; box.hidden = true;
            box.innerHTML = '<div class="zero-spin" aria-label="読み込み中"></div>';
            document.body.appendChild(box);
        }
        box.hidden = !on;
        try { const SM = window.SoundManager; if (SM && SM.ctx) { if (on && SM.ctx.state === 'running') { SM.ctx.suspend(); box.dataset.snd = '1'; } else if (!on && box.dataset.snd) { SM.ctx.resume(); delete box.dataset.snd; } } } catch (e) {}
        if (on) { prevTitle = document.title; document.title = '読み込み中...'; } else if (prevTitle) document.title = prevTitle;
    }
    const isZero = e => e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0';
    window.addEventListener('keydown', e => {
        if (isZero(e) && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing && !typing(e.target)) {
            e.preventDefault(); e.stopImmediatePropagation();
            if (!e.repeat) show(!shown());
            return;
        }
        if (shown()) { e.preventDefault(); e.stopImmediatePropagation(); } // 白い画面の間は、ゲームにキーを渡さない
    }, true);
    window.addEventListener('keyup', e => { if (shown() || (isZero(e) && !typing(e.target))) e.stopImmediatePropagation(); }, true);
    window.ZeroScreen = { show, shown };
})();
