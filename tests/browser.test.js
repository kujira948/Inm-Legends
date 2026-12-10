// ブラウザのテスト（Chrome / Edge を画面なしで動かす）: CPU戦・オンライン対戦・音とエフェクト・イベント戦・ボスラッシュ・実績・エラーが出ないこと
const { sleep, ok, startServer, launchBrowser } = require('./lib');

module.exports = async function browserTest() {
    console.log('■ ブラウザ');
    const srv = await startServer(3872);
    const br = await launchBrowser(9871);
    const url = 'http://localhost:3872/';
    try {
        // ✏ アカウントがないときは、名前より先にアカウントの画面（ログインしたい人が「新しい人」あつかいにならないように）
        const N0 = await br.open(url, { name: '', keepGate: true });
        ok(await N0(`document.getElementById('name-modal').classList.contains('hidden')`), 'アカウントがないときは、名前の画面は出さない（先にアカウント）');
        // 🔒 アカウントがないと遊べない: 閉じられないアカウントの画面が出る
        await sleep(800);
        ok(await N0(`(() => { const m = document.getElementById('acct-modal'); if (!m || m.hidden || !m.classList.contains('gate')) return false; Account.closePanel(); m.click(); return !m.hidden && /アカウントを作って遊ぼう/.test(m.textContent) && getComputedStyle(m.querySelector('.acct-x')).display === 'none'; })()`), 'アカウントがないと、閉じられないアカウントの画面が出る（作るかログインするまで遊べない）');
        // ✏ 新しくアカウントを作ったら、名前を聞く（アカウント名が入っている）・空では進めない
        const nm = await N0(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 60 && !(socket && socket.readyState === 1); i++) await w(100);
            Account.send({ type: 'acct_create', name: 'Mio_' + Math.random().toString(36).slice(2, 6), pass: 'testpass1' }); for (let i = 0; i < 60 && !Account.info(); i++) await w(100); await w(200);
            const m = document.getElementById('name-modal'), inp = document.getElementById('name-modal-input'), out = { open: !m.classList.contains('hidden'), pre: /^Mio_/.test(inp.value) };
            inp.value = ''; document.getElementById('name-modal-ok').click(); out.empty = !m.classList.contains('hidden') && document.getElementById('name-modal-note').textContent.length > 0;
            inp.value = 'Mio'; document.getElementById('name-modal-ok').click(); out.done = m.classList.contains('hidden') && localStorage.getItem('inamu_player_name') === 'Mio';
            return JSON.stringify(out); })()`);
        ok(!/false/.test(nm), '新しくアカウントを作ったら名前を決める（アカウント名が入っている・空では進めない） ' + nm);
        await br.call('Page.navigate', { url: 'about:blank' }, N0.sessionId); // このページはもう使わない（重くならないように）
        const A = await br.open(url, { name: 'Aoi' });
        ok(await A(`document.title`) === 'いなむーレジェンズ', 'ホーム画面が開く');
        { let gone = false; for (let i = 0; i < 40 && !gone; i++) { gone = await A(`!document.getElementById('boot')`); if (!gone) await sleep(250); } ok(gone, 'ロード画面: 読みこみ終わると消える'); }
        await sleep(800);
        ok((await A(`document.getElementById('progress-summary').textContent`)).includes('称号') && await A(`(() => { const t = document.getElementById('top-right'); return !!t && !t.hidden && /🌟/.test(t.textContent) && !!t.querySelector('.tr-ach') && !!t.querySelector('.tr-fb') && !!t.querySelector('#btn-account') && /ミッション/.test(document.querySelector('#menu .home-main').textContent); })()`), 'ホームに称号・ミッション、右上に🌟スターと実績が出る');
        // すべての音が鳴らせる
        const snd = await A(`(async () => { SoundManager.init(); try { await SoundManager.ctx.resume(); } catch (e) {} let n = 0, bad = 0;
            for (const tab of Object.values(SOUND_RECIPES)) for (const k of Object.keys(tab)) { try { SoundManager.play(tab[k], 0, 1, true); n++; } catch (e) { bad++; } }
            return { n, bad }; })()`);
        ok(snd && snd.bad === 0 && snd.n >= 70, `すべての音が鳴らせる (${snd && snd.n}種類)`);
        // CPU戦: 全種類のユニットを置いて10秒動かす
        await A(`document.getElementById('btn-play').click(); document.getElementById('cpu-difficulty').value = '5'; document.getElementById('btn-bot-match').click(); 1`);
        await sleep(300);
        ok(await A(`gameState.isPlaying && gameState.isBotMatch && document.getElementById('mode-modal').classList.contains('hidden')`), '「対戦する」→ CPU対戦が始まる');
        await A(`gameState.prepTimer = 0; (() => { const keys = Object.keys(UNIT_TYPES); let i = 0;
            for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) { gameState.players.left.mana = 100; processSummon({ col: 1 + c, row: r, side: 'left', unitId: UNIT_TYPES[keys[(i++) % keys.length]].id }); } })();
            window.__keep = setInterval(() => { gameState.players.left.hp = Math.max(gameState.players.left.hp, 500); gameState.players.right.hp = Math.max(gameState.players.right.hp, 500); }, 200); 1`);
        await sleep(10000);
        const s1 = await A(`({ units: gameState.units.length, frames: gameState.matchFrames, fx: Fx.list.length >= 0 })`);
        ok(s1.units > 10 && s1.frames > 200, `CPU戦が進む (ユニット${s1.units}体, ${s1.frames}フレーム)`);
        await A(`clearInterval(__keep); gameState.players.right.hp = 0; 1`); await sleep(800);
        ok(await A(`!gameState.isPlaying && !document.getElementById('result-screen').classList.contains('hidden')`), '勝つと結果画面が出る');
        ok(await A(`Progress.stats().wins === 1 && !!Progress.unlocked().first_win`), '勝ちが記録され、実績が解除される');
        await A(`document.getElementById('result-screen').classList.add('hidden'); 1`);
        // 画質「低」・盤のテーマ
        await A(`Graphics.set('low'); BoardTheme.set('space'); startBotMatch(); gameState.prepTimer = 0; 1`); await sleep(1500);
        ok(await A(`canvas.width === CONFIG.SCREEN_WIDTH && Graphics.light`), '画質「低」で軽く描く');
        await A(`endGame('left'); Graphics.set('high'); BoardTheme.set('classic'); document.getElementById('result-screen').classList.add('hidden'); 1`);
        // 🖥 サイト全体の画質 3段（2026-12-06）: 高=今まで・中・低。保存・body のしるし・こまかさ・粒の量
        ok(await A(`(function () {
            const d0 = Math.min(2, window.devicePixelRatio || 1), sel = document.getElementById('quality-select'), sec = sel.closest('.sidebar-section');
            const r = [Gfx.lv === 'high', Gfx.dpr(2) === d0, Gfx.fx() === 1, sel.options.length === 3, getComputedStyle(sec).display !== 'none'];
            sel.value = 'mid'; sel.dispatchEvent(new Event('change'));
            r.push(Gfx.lv === 'mid', localStorage.getItem('inamu_gfx') === 'mid', document.body.classList.contains('gfx-mid'), Math.abs(Gfx.dpr(2) - Math.max(0.75, d0 * 0.75)) < 1e-9, Gfx.fx() === 0.6);
            Gfx.set('low'); const fo = {}; r.push([Gfx.drawNow(fo), Gfx.drawNow(fo), Gfx.drawNow(fo)].join() === 'true,false,true');
            r.push(document.body.classList.contains('gfx-low'), !document.body.classList.contains('gfx-mid'), sel.value === 'low', Gfx.dpr(2) < d0, Gfx.fx() === 0.3, Graphics.light);
            Gfx.set('high');
            r.push(!/gfx-/.test(document.body.className), Gfx.dpr(2) === d0, !Graphics.light, localStorage.getItem('inamu_gfx') === 'high');
            return r.every(Boolean) || JSON.stringify(r);
        })()`) === true, '画質 高・中・低（サイト全体・高は今まで）');
        // ボスラッシュ
        await A(`BossRush.start(); gameState.prepTimer = 0; 1`); await sleep(300);
        ok(await A(`gameState.bossStage === 1 && gameState.players.right.name.includes('1/10')`), 'ボスラッシュが始まる');
        await A(`gameState.players.right.hp = 0; 1`); await sleep(600);
        ok((await A(`document.getElementById('btn-result-again').textContent`)).includes('2/10'), 'ボスに勝つと次へ進める');
        await A(`document.getElementById('result-screen').classList.add('hidden'); 1`);
        // オンライン対戦（2人）
        const B = await br.open(url, { name: 'Ren' });
        await A(`sendRegisterPlayerName(); gameState.wantEvent = true; startMatchmaking(); 1`); await sleep(300);
        await B(`sendRegisterPlayerName(); gameState.wantEvent = true; startMatchmaking(); 1`); await sleep(2500);
        const H = (await A(`gameState.isHost`)) ? A : B, G = H === A ? B : A;
        ok(await A(`gameState.isPlaying`) && await B(`gameState.isPlaying`), 'オンライン対戦が始まる');
        await H(`gameState.prepTimer = 0; for (const sd of ['left', 'right']) for (let r = 0; r < 9; r += 2) { gameState.players[sd].mana = 100;
            processSummon({ col: sd === 'left' ? 2 : 15, row: r, side: sd, unitId: UNIT_TYPES.RICE_SPREAD.id }); }
            window.__keep = setInterval(() => { gameState.players.left.hp = gameState.players.right.hp = 2000; }, 200); 1`);
        await sleep(4000);
        // 弾はいっせいに撃たれて数が大きく動くので、何回か比べて真ん中の値で見る（参加者は少しおくれて見える）
        const diffs = [];
        for (let i = 0; i < 7; i++) {
            const [hb, gb] = await Promise.all([H(`gameState.bullets.length`), G(`gameState.bullets.length`)]);
            diffs.push(Math.abs(hb - gb) / Math.max(10, hb));
            await sleep(400);
        }
        diffs.sort((a, b) => a - b);
        ok(await G(`gameState.units.length`) === await H(`gameState.units.length`) && diffs[3] <= 0.2, `参加者にも盤面が届く (弾の数の差 真ん中 ${Math.round(diffs[3] * 100)}%)`);
        // 参加者の通信が切れても、つなぎ直して続きから
        await G(`socket.close(); 1`); await sleep(400);
        ok(await H(`gameState.paused`), '相手が切れるとホストは止まって待つ');
        await sleep(3500);
        ok(!(await H(`gameState.paused`)) && await G(`gameState.isPlaying && !gameState.paused`), 'つなぎ直すと続きから');
        await H(`clearInterval(__keep); gameState.players.right.hp = 0; 1`); await sleep(1500);
        ok(!(await A(`gameState.isPlaying`)) && !(await B(`gameState.isPlaying`)), '試合が両方で終わる');
        await sleep(500);
        ok(await A(`!document.getElementById('result-screen').classList.contains('hidden') && !document.getElementById('result-rating')`), '結果画面が出る（レートの欄はない）');
        // 🏠 部屋: チェス3人の部屋を作る → もう1人が一覧から入る → 開始（空いた席はCPU）
        await A(`document.getElementById('result-screen').classList.add('hidden'); BoardGames.open('chess'); document.querySelector('#bg-n button[data-n="3"]').click(); document.querySelector('#bg-lobby .lb-create').click(); 1`);
        await B(`document.getElementById('result-screen').classList.add('hidden'); BoardGames.open('chess'); 1`);
        await sleep(600);
        ok(await B(`document.querySelectorAll('#bg-lobby .lb-item').length === 1`), '部屋の一覧に、作られた部屋が出る');
        await B(`document.querySelector('#bg-lobby .lb-join').click(); 1`); await sleep(500);
        ok(await A(`document.querySelectorAll('#bg-lobby .lb-member:not(.lb-empty)').length === 2 && !document.querySelector('#bg-lobby .lb-start').disabled`), '入ってきた人が部屋に出て、開始できる');
        await A(`document.querySelector('#bg-lobby .lb-start').click(); 1`); await sleep(800);
        ok(await A(`BoardGames.mode === 'online' && BoardGames.state.n === 3 && BoardGames.seats.filter(s => s.bot).length === 1`) && await B(`BoardGames.mode === 'online'`), '開始するとチェス3人（人間2人＋CPU）が始まる');
        await A(`BoardGames.askExit(); document.querySelector('#bg-dialog button').click(); BoardGames.close(); 1`);
        await B(`BoardGames.askExit(); document.querySelector('#bg-dialog button').click(); BoardGames.close(); 1`);
        // 🏠 いなむーの部屋
        await A(`RoomUI.open(); document.querySelector('#room-lobby .lb-create').click(); 1`);
        await B(`RoomUI.open(); 1`); await sleep(600);
        await B(`document.querySelector('#room-lobby .lb-join').click(); 1`); await sleep(500);
        await A(`document.querySelector('#room-lobby .lb-start').click(); 1`); await sleep(1500);
        ok(await A(`gameState.isPlaying && gameState.isRoomMatch && !RoomUI.isOpen()`) && await B(`gameState.isPlaying && gameState.isRoomMatch`), 'いなむーの部屋で対戦が始まる');
        const H2 = (await A(`gameState.isHost`)) ? A : B;
        await H2(`gameState.prepTimer = 0; gameState.players.right.hp = 0; 1`); await sleep(1500);
        ok(!(await A(`gameState.isPlaying`)), '部屋の対戦が終わる');
        // 🀄 麻雀: CPU戦（自分もCPUの考え方で打って、局の結果 → 次の局）
        await A(`document.getElementById('result-screen').classList.add('hidden'); Mahjong.open(); document.getElementById('mj-btn-cpu').click(); 1`);
        await A(`window.__mj = setInterval(() => { const v = Mahjong.curView(); if (!v || v.result) return; if (v.options) { MahjongEngine.act(Mahjong.G, Mahjong.viewer, MahjongEngine.ai(Mahjong.G, Mahjong.viewer, 3)); Mahjong.step(); } }, 60); 1`);
        let mjRes = false;
        for (let i = 0; i < 120 && !mjRes; i++) { await sleep(500); mjRes = await A(`!!(Mahjong.curView().result && !document.getElementById('mj-dialog').hidden)`); }
        await A(`clearInterval(__mj); 1`);
        ok(mjRes && (await A(`document.getElementById('mj-dialog-body').textContent`)).includes('点'), '麻雀: CPU戦で局が終わると結果（役・点数）が出る');
        const hand1 = await A(`Mahjong.G.H.result ? Mahjong.G.wind * 10 + Mahjong.G.handIdx + Mahjong.G.honba * 100 : -1`);
        await A(`[...document.querySelectorAll('#mj-dialog-body button')].find(b => b.textContent === '次の局へ' || b.textContent === '最終結果へ').click(); 1`); await sleep(400);
        ok(await A(`!Mahjong.G.H.result || Mahjong.G.over`) && hand1 >= 0, '麻雀: 「次の局へ」で次の局が始まる');
        // 同じ画面で交代（人2人）: 番の人以外は目かくし
        await A(`Mahjong.askExit(); [...document.querySelectorAll('#mj-dialog-body button')].forEach(b => { if (b.textContent === 'はい') b.click(); }); Mahjong.localKinds = ['human', 'human', 'cpu', 'cpu']; Mahjong.n = 4; document.getElementById('mj-btn-local').click(); 1`);
        await sleep(300);
        const cov = await A(`({ cover: !document.getElementById('mj-cover').hidden, text: document.getElementById('mj-cover-text').textContent, hidden: [...document.querySelectorAll('#mj-hand img')].every(i => i.alt === '') })`);
        ok(cov.cover && cov.text.includes('プレイヤー') && cov.hidden, '麻雀の交代: 番の人が来るまで目かくし・手牌は見えない');
        await A(`document.getElementById('mj-cover-btn').click(); 1`);
        ok(await A(`[...document.querySelectorAll('#mj-hand img')].some(i => i.alt !== '')`), '麻雀の交代: 目かくしを外すと手牌が見える');
        await A(`Mahjong.close(); 1`);
        // 💾 テーブル: 終わっていない 対局を おぼえて「つづきから」・ホームの先の画面は 左右に広く
        const sv = await A(`(() => { ['inamu_bg_save_shogi', 'inamu_rv_save', 'inamu_mj_save'].forEach(k => localStorage.removeItem(k)); const E = BoardEngine, R = ReversiEngine, r = {};
            BoardGames.open('shogi'); r.wide = !!document.querySelector('#bg-setup .ws-body .ws-r #bg-btn-cpu') && !!document.querySelector('#bg-setup .ws-l #bg-cpu-level'); r.box0 = document.getElementById('bg-resume').hidden;
            BoardGames.n = 2; BoardGames.startLocal('local'); BoardGames.applyMove(E.legalMoves(BoardGames.state)[0]); BoardGames.applyMove(E.legalMoves(BoardGames.state)[0]); const sh = JSON.stringify(BoardGames.state.board); BoardGames.close();
            BoardGames.open('shogi'); r.box1 = !document.getElementById('bg-resume').hidden && /つづきから/.test(document.getElementById('bg-resume').textContent);
            document.querySelector('#bg-resume .bg-resume-go').click(); r.shogi = BoardGames.mode === 'local' && JSON.stringify(BoardGames.state.board) === sh && BoardGames.state.winner === null; BoardGames.close();
            BoardGames.open('shogi'); document.querySelector('#bg-resume .bg-resume-del').click(); r.del = document.getElementById('bg-resume').hidden && !localStorage.getItem('inamu_bg_save_shogi'); BoardGames.close();
            Reversi.open(); r.rvWide = !!document.querySelector('.ws-r #rv-btn-cpu'); Reversi.startLocal('local'); Reversi.apply(R.legal(Reversi.state)[0]); const rb = Reversi.state.board.join(''); Reversi.close();
            Reversi.open(); r.rvBox = !document.getElementById('rv-resume').hidden; document.querySelector('#rv-resume .bg-resume-go').click(); r.rv = Reversi.mode === 'local' && Reversi.state.board.join('') === rb && Reversi.state.board.filter(v => v).length === 5; Reversi.close(); localStorage.removeItem('inamu_rv_save');
            Mahjong.open(); r.mjWide = !!document.querySelector('.ws-r #mj-btn-cpu'); Mahjong.startLocal('cpu'); const seq = Mahjong.G.seq, wall = JSON.stringify(Mahjong.G.wall || Mahjong.G.H && Mahjong.G.H.wall || null); Mahjong.close();
            Mahjong.open(); r.mjBox = !document.getElementById('mj-resume').hidden; document.querySelector('#mj-resume .bg-resume-go').click(); r.mj = Mahjong.mode === 'cpu' && Mahjong.G.seq >= seq && typeof Mahjong.G.rng === 'function' && JSON.stringify(Mahjong.G.wall || Mahjong.G.H && Mahjong.G.H.wall || null) === wall; Mahjong.close(); localStorage.removeItem('inamu_mj_save');
            return r; })()`);
        ok(sv.wide && sv.rvWide && sv.mjWide, 'テーブル: ホームの先の画面は 左に設定・右に始めるボタン（空いた所を使う）', JSON.stringify(sv));
        ok(sv.box0 && sv.box1 && sv.shogi && sv.del, '将棋: 終わっていない対局を おぼえて「つづきから」で同じ盤から・「すてる」で消える', JSON.stringify(sv));
        ok(sv.rvBox && sv.rv && sv.mjBox && sv.mj, 'リバーシ・麻雀も 終わっていない対局の つづきから 遊べる', JSON.stringify(sv));
        // 🀄 オンライン: 2人麻雀の部屋 → 開始
        await A(`Mahjong.open(); document.querySelector('#mj-n button[data-n="2"]').click(); document.querySelector('#mj-len button[data-v="east"]').click(); document.querySelector('#mj-lobby .lb-create').click(); 1`);
        await B(`Mahjong.open(); 1`); await sleep(600);
        await B(`document.querySelector('#mj-lobby .lb-join').click(); 1`); await sleep(400);
        await A(`document.querySelector('#mj-lobby .lb-start').click(); 1`); await sleep(1200);
        const on = await A(`({ mode: Mahjong.mode, mine: document.querySelectorAll('#mj-hand img').length, backs: document.querySelectorAll('.mj-ohand > *').length })`);
        ok(on.mode === 'online' && on.mine >= 13 && on.backs >= 13 && await B(`Mahjong.mode === 'online'`), `麻雀オンライン（2人）: 始まって、自分の手牌と相手の裏が出る（${on.mine}枚 / 裏${on.backs}枚）`);
        // 番の人が牌をクリックして捨てる
        const P1 = (await A(`!!(Mahjong.sv.options && !Mahjong.sv.react)`)) ? A : B;
        const before3 = await P1(`Mahjong.sv.discards[Mahjong.sv.seat].length`);
        await P1(`document.querySelector('#mj-hand .mj-can').click(); 1`); await sleep(600);
        ok(await P1(`Mahjong.sv.discards[Mahjong.sv.seat].length`) === before3 + 1, '麻雀オンライン: 牌をクリックすると捨てられる');
        await A(`Mahjong.close(); 1`); await B(`Mahjong.close(); 1`);
        // 🏠 ゲームごとのホーム・💌 個人チャット
        await A(`Hub.select('mahjong'); 1`);
        ok(await A(`!document.getElementById('game-home').classList.contains('hidden') && document.querySelector('#menu .home-main').classList.contains('hidden') && document.getElementById('hub-recbox').textContent.includes('麻雀の記録') && [...document.querySelectorAll('#game-home .hub-btn')].map(b => b.textContent).join('|') === '▶ 遊ぶ|🌐 部屋で対戦|👥 交代で遊ぶ'`), 'ゲームの一覧で選ぶと、そのゲームのホーム（ボタン・記録）に変わる・テーブルゲームは「▶ 遊ぶ」');
        await A(`Hub.select('inamu'); 1`); // 🥤 いなむーレジェンズは遊べなくした → キングのホームへ
        ok(await A(`Hub.current === 'king' && document.querySelector('#menu .home-main').classList.contains('hidden') && !document.querySelector('.hub-item[data-id="inamu"]') && !Meta.GAME_ORDER.includes('inamu') && !Meta.dailyState('daily').list.some(it => /inamu/.test(it.id)) && !Meta.dailyState('weekly').list.some(it => /inamu/.test(it.id))`), '🥤 いなむーレジェンズは遊べない（ゲームの一覧・実績・ミッションに出ない・選ぶとキングへ）');
        // 🎓 はじめて遊ぶとき: チュートリアルのある世界はチュートリアル・ない世界は遊び方を出してから始める・1回だけ
        {
            const r = await A(`(async () => { const o = {}, w = ms => new Promise(r => setTimeout(r, ms)), pt = Meta.playTime, main = () => document.querySelector('#game-home .hub-main'), pop = () => document.getElementById('hub-popup');
                Meta.playTime = () => 0; ['block', 'farm'].forEach(k => localStorage.removeItem('inamu_first_' + k)); const tf = localStorage.getItem('inamu_tut_farm'); localStorage.removeItem('inamu_tut_farm');
                Hub.select('block'); main().click(); await w(200);
                o.how = !pop().classList.contains('hidden') && /はじめての/.test(pop().textContent) && !BlockGame.isOpen();
                pop().querySelector('.hub-first .hub-main').click(); await w(300); o.go = BlockGame.isOpen() && pop().classList.contains('hidden'); BlockGame.close(); await w(200);
                main().click(); await w(300); o.once = BlockGame.isOpen() && pop().classList.contains('hidden'); BlockGame.close(); await w(200);
                Hub.select('farm'); main().click(); await w(400); o.tut = Coach.isActive() && Coach.key === 'farm'; Coach.stop(false); if (IdleFarm.isOpen()) IdleFarm.close(); await w(200);
                Meta.playTime = pt; if (tf) localStorage.setItem('inamu_tut_farm', tf);
                const C = Colony, ci = localStorage.getItem('inamu_cl_intro'); localStorage.removeItem('inamu_cl_intro'); C.open(true); C.el.dialog.hidden = true;
                C.intro(false); o.intro = !C.el.dialog.hidden && /ようこそ/.test(C.el.dialog.textContent) && C.el.dbody.textContent.length < 200; C.el.dialog.hidden = true;
                C.intro(false); o.introOnce = C.el.dialog.hidden; C.close(); if (ci === null) localStorage.removeItem('inamu_cl_intro');
                Hub.select('king'); return JSON.stringify(o); })()`);
            ok(!/false/.test(r), '🎓 はじめて遊ぶとき: チュートリアルか遊び方を先に出す・1回だけ ' + r);
        }
        // 💬 灯の底のエモート: 上の 💬 から選ぶ・数字キー・続けては出せない
        {
            const r = await A(`(() => { const W = DeepWorld, o = {}, $ = id => document.getElementById(id); W.open(); W.start(); W.stop(); const g = W.g;
                o.btn = !!$('dp-emo') && document.querySelectorAll('#dp-emos button').length === 8;
                $('dp-emo').click(); o.open = !$('dp-emos').hidden;
                document.querySelector('#dp-emos button[data-i="2"]').click(); o.pick = !!g.p.emo && g.p.emo.i === 2 && $('dp-emos').hidden;
                o.fast = W.emote(1) === false;
                g.t += 1; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit6' })); o.key = g.p.emo.i === 5;
                W.draw(); g.t += 3; W.draw(); W.close(); return JSON.stringify(o); })()`);
            ok(!/false/.test(r), '💬 灯の底のエモート: 💬 から選ぶ・数字キー・続けては出せない ' + r);
        }
        // 🌍 非公開の世界: ふつうの人には出ない・管理者には「非公開」の印つきで出て遊べる・🛠 の「🌍 世界」で切りかえる
        {
            const r = await A(`(() => { const o = {}, has = id => !!document.querySelector('#hub-list .hub-item[data-id="' + id + '"], .hub-list-inner .hub-item[data-id="' + id + '"]');
                Hub.setVis(['inamu', 'chess']); o.hideChess = !has('chess') && !has('inamu') && has('shogi');
                Hub.select('chess'); o.noPick = Hub.current !== 'chess';
                const r0 = Debug.role; Debug.role = 'owner'; Hub.render(); o.adminSee = has('chess') && has('inamu') && /非公開/.test(document.querySelector('.hub-item[data-id="chess"]').textContent) && !/非公開/.test(document.querySelector('.hub-item[data-id="shogi"]').textContent);
                Hub.select('chess'); o.adminPick = Hub.current === 'chess';
                Debug.tab = 'worlds'; Debug.open(); const rows = [...document.querySelectorAll('#dbg-popup .dbg-worlds .dbg-arow')]; const ch = rows.find(x => x.dataset.id === 'chess');
                o.tab = rows.length >= 12 && !!ch && ch.querySelector('.dbg-btn.on').textContent === '非公開' && rows.find(x => x.dataset.id === 'king').querySelector('.dbg-btn.on').textContent === '公開';
                Debug.close(); Debug.tab = 'players'; Debug.role = r0; Hub.setVis(['inamu', 'wasure']); o.back = Hub.current === 'chess' && has('chess') && !has('inamu');
                Hub.select('king'); return JSON.stringify(o); })()`);
            ok(!/false/.test(r), '🌍 非公開の世界: ふつうの人には出ない・管理者には印つきで出て遊べる・🛠 の「🌍 世界」 ' + r);
        }
        // 🏠 ホームの欄: ランキング（今週・全体）・お知らせ（アカウントの案内）・部屋の一覧・右の壁のゲームの一覧（開け閉め）・オフライン
        ok(await A(`(async () => {
            const btns = [...document.querySelectorAll('#home-btns .home-big-btn')]; if (btns.length !== 4 || !document.querySelector('#home-btns .hb-guide') || !document.querySelector('#top-right .tr-fb') || document.querySelector('#top-right .tr-ach').textContent.includes('実績')) return false;
            const wait = () => new Promise(r => setTimeout(r, 400));
            btns[2].click(); await wait(); const pop = document.getElementById('hub-popup');
            const rank = !pop.classList.contains('hidden') && pop.querySelectorAll('.rank-tabs button').length === 6 && !!pop.querySelector('.rank-list');
            pop.querySelector('.rank-tabs button:nth-child(3)').click(); await wait(); const genre = Home.rankKind === 'g:table' && !!Home.rankData['g:table'];
            Home.rankKind = 'all'; pop.classList.add('hidden');
            document.querySelector('#home-btns .hb-news').click(); await wait(); const news = !!pop.querySelector('.news-list') && !pop.querySelector('.news-guide') && !document.querySelector('#home-btns .hb-badge'); pop.classList.add('hidden');
            document.querySelector('#home-btns .hb-rooms').click(); await wait(); const rooms = !!document.querySelector('#rooms-modal:not(.hidden) #rooms-lobby .lb-create'); RoomsUI.close();
            return rank && genre && news && rooms && !document.getElementById('home-rank') && !document.getElementById('waiting-count') && document.body.classList.contains('hub-open') && !!document.querySelector('.home-online #offline-players-list');
        })()`), 'ホーム: 部屋の一覧・お知らせ・ランキング（全体・ジャンル別）・📖 ガイドはボタン（📮 意見箱・🏅 実績は右上のアイコン）。押すと画面にリストが出る');
        ok(await A(`(() => { const p = n => { const im = document.querySelector('x-ic.ic-' + n + ' img.ic-pic'); return !!im && /^data:image\\/png/.test(im.src); }; return ['shogi', 'pawn', 'mahjong', 'discB'].every(p) && ['shogi', 'pawn', 'mahjong', 'discB'].every(n => /^data:image\\/png/.test(Icons.picture(n) || '')); })()`), 'テーブルゲームのアイコンは、そのゲームの駒の絵（将棋・チェス・麻雀・リバーシ）');
        ok(await A(`(() => { const i = document.querySelector('#online-players-list .pl-info'); return !!i && getComputedStyle(i).opacity === '0' && /🏆/.test(i.textContent); })()`), 'ホーム: オンラインの人は名前だけ（何をしているか・スコアはカーソルを合わせると出る）');
        // 🏠 ゲームのホームはまん中の列（左右の列は同じ幅）
        ok(await A(`(() => { const b = document.getElementById('home-btns').getBoundingClientRect(), o = document.querySelector('.home-online').getBoundingClientRect(), m = document.getElementById('game-home').getBoundingClientRect(), c = document.querySelector('.home-chat').getBoundingClientRect(), t = document.getElementById('top-right'); return Math.abs(b.left - o.left) < 2 && o.top > b.bottom - 1 && m.left > b.right && c.left > m.right && !!t && !t.hidden && /🌟/.test(t.textContent) && !document.querySelector('#menu .meta-bar'); })()`), 'ホーム: 左にボタンとオンライン・まん中にゲームのホーム・右に全体チャット・右上にスターと実績');
        // 🖱 カーソルを合わせてもボタンがずれない
        {
            const r0 = await A(`(() => { const r = document.getElementById('hub-wall-toggle').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, left: r.left }; })()`);
            await br.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r0.x, y: r0.y }, A.sessionId); await sleep(300);
            const r1 = await A(`(() => { const r = document.getElementById('hub-wall-toggle').getBoundingClientRect(); return { top: r.top, left: r.left, hover: document.getElementById('hub-wall-toggle').matches(':hover') }; })()`);
            await br.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 }, A.sessionId);
            ok(r1.hover && Math.abs(r1.top - r0.top) < 0.5 && Math.abs(r1.left - r0.left) < 0.5, 'ボタン: カーソルを合わせても位置がずれない');
        }
        // 🎨 絵文字はデザインしたアイコンに（文字の中・キャンバス）
        {
            const r = await A(`(async () => {
                const keys = Object.keys(Icons.map()).sort((a, b) => b.length - a.length);
                const re = new RegExp(keys.map(k => k.replace(/[*]/g, '\\$&')).join('|'), 'u');
                const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let left = 0, n;
                while ((n = w.nextNode())) { const p = n.parentElement; if (!p || p.closest('script,style,x-ict,.bg-piece,option') || !p.getClientRects().length) continue; if (re.test(n.nodeValue)) left++; }
                const logo = document.querySelector('#home-btns .hb-rank');
                const d = document.createElement('div'); d.textContent = '🏆 テスト ⚡'; document.body.appendChild(d); await new Promise(r => setTimeout(r, 30));
                const live = d.querySelectorAll('x-ic svg').length === 2 && d.textContent === '🏆 テスト ⚡'; d.remove();
                const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d');
                x.font = '32px sans-serif'; x.textBaseline = 'top'; x.fillStyle = '#000'; x.fillText('⭐', 0, 0);
                const px = x.getImageData(17, 19, 1, 1).data;
                return { left, logo: !!(logo && logo.querySelector('x-ic')), live, canvas: px[0] > 200 && px[1] > 150 && px[2] < 140 && px[3] > 200 };
            })()`);
            ok(r.left === 0 && r.logo && r.live, `アイコン: 画面の絵文字がアイコンに置きかわる（あとから出た文字も・残り ${r.left}）`);
            ok(r.canvas, 'アイコン: キャンバスに書いた絵文字もアイコンの絵で描く');
        }
        await A(`document.getElementById('hub-wall-toggle').click(); 1`); await sleep(400);
        ok(await A(`document.body.classList.contains('hub-closed') && document.getElementById('hub-list').classList.contains('closed')`), 'ホーム: 右のゲームの一覧をしまえる');
        await A(`document.getElementById('hub-wall-toggle').click(); 1`);
        // 🏰 キングの部屋: 協力（host の画面で動かし、ほかの人の操作が届く）・対戦（敵を送る・最後に残った人の勝ち）
        for (const mode of ['coop', 'vs']) {
            await A(`RoomsUI.open(); 1`); await B(`RoomsUI.open(); 1`); await sleep(300);
            await A(`Lobby.create('king', { mode: '${mode}', n: 2, map: 0 }); 1`); await sleep(600);
            if (mode === 'coop') { await A(`RoomsUI.close(); 1`); await sleep(200); ok(await A(`!!Lobby.room && !!document.querySelector('#home-btns .hb-rooms .hb-badge.in')`), '部屋の一覧: 部屋にいるまま閉じても、部屋から出ない（ボタンに「部屋にいます」）'); await A(`RoomsUI.open(); 1`); await sleep(300); }
            await B(`document.querySelector('#rooms-lobby .lb-join').click(); 1`); await sleep(600);
            await A(`document.querySelector('#rooms-lobby .lb-start').click(); 1`); await sleep(1500);
            const hostA = await A(`!!(TowerDefense.net && TowerDefense.net.host)`), H = hostA ? A : B, C = hostA ? B : A;
            if (mode === 'coop') {
                await C(`(() => { const T = TowerDefense, st = T.st; st.pick = Object.keys(T.specs)[0]; T.clickCell(4.5, 2.5); T.nextWave(true); })(); 1`); await sleep(1500);
                ok(await H(`TowerDefense.st.towers.some(t => t.x === 4 && t.y === 2 && t.o === 1) && TowerDefense.st.wave === 1 && TowerDefense.st.pm[1] < TowerDefense.st.pm[0]`)
                    && await C(`TowerDefense.isMirror() && TowerDefense.st.towers.length === 1 && TowerDefense.st.wave === 1 && TowerDefense.st.enemies.length > 0`), 'キングの部屋（協力）: ほかの人が置いた塔とウェーブが、みんなの画面に出る（マナは1人ずつ）');
                // 🔌 通信が切れても、同じ席へもどって続けられる（2026-12-07「友達が何もできなくなった」）
                const until = async (ev, q, n = 60) => { for (let i = 0; i < n; i++) { if (await ev(q) === true) return true; await sleep(150); } return false; };
                await H(`TowerDefense.st.lives = TowerDefense.st.maxLives = 999; TowerDefense.st.pm[1] = 999; 1`);
                // 切れているのは1秒くらいなので、画面の中で記録しておく（外から見に行くと、重いときに見のがす）
                await H(`(() => { const T = TowerDefense, f = T.say; window.__away = false; T.say = function (m) { if (T.net && T.net.away[1]) window.__away = true; return f.apply(this, arguments); }; return 1; })()`);
                await C(`(() => { const T = TowerDefense, f = T.netTick, W = document.getElementById('td-wait'); window.__lost = false; T.netTick = function () { f.apply(this, arguments); if (T.net && T.net.lost && !W.hidden && W.textContent.includes('つなぎ直しています')) window.__lost = true; }; socket.close(); return 1; })()`);
                const cLost = await until(C, `window.__lost`), hAway = await until(H, `window.__away`);
                const cBack = await until(C, `!TowerDefense.net.lost && document.getElementById('td-wait').hidden`) && await until(H, `!TowerDefense.net.away[1]`);
                await C(`(() => { const T = TowerDefense, st = T.st; st.pick = Object.keys(T.specs)[0]; T.clickCell(6.5, 2.5); return 1; })()`);
                const cCmd = await until(H, `TowerDefense.st.towers.filter(t => t.o === 1).length === 2`) && await until(C, `TowerDefense.st.towers.length === 2`);
                ok(cLost && hAway && cBack && cCmd, 'キングの部屋（協力）: ほかの人の通信が切れると知らせが出て、同じ席へもどって また置ける ' + JSON.stringify({ cLost, hAway, cBack, cCmd }));
                await H(`socket.close(); 1`);
                const hLost = await until(H, `!!TowerDefense.net.lost`), hold = await H(`(async () => { const a = TowerDefense.st.time; await new Promise(r => setTimeout(r, 300)); return !TowerDefense.net.lost || TowerDefense.st.time === a; })()`), cWait = await until(C, `document.getElementById('td-wait').textContent.includes('待っています')`);
                const hBack = await until(H, `!TowerDefense.net.lost`) && await until(C, `document.getElementById('td-wait').hidden && performance.now() - TowerDefense.lastSnap < 1000`);
                ok(hLost && hold && cWait && hBack, 'キングの部屋（協力）: 部屋を作った人の通信が切れると みんな止まって待ち、もどると続く ' + JSON.stringify({ hLost, hold, cWait, hBack }));
                const w0 = await H(`TowerDefense.st.wave`);
                const now = await H(`(() => { const T = TowerDefense; T.st.lives = 0; T.update(0.01); return !T.el.dialog.hidden && T.el.dialogBody.textContent.includes('まで守りました'); })()`); await sleep(1200);
                ok(now && await C(`document.getElementById('td-dialog-body').textContent.includes('ウェーブ ${w0} まで守りました')`), 'キングの部屋（協力）: 城が落ちると、すぐに結果が出て みんなにも出る');
            } else {
                await H(`(() => { const T = TowerDefense; T.nextWave(true); T.st.spawnQ = []; })(); 1`); await sleep(300);
                await H(`TowerDefense.st.enemies.forEach(e => e.hp = 0); 1`); await sleep(1500);
                ok(await C(`TowerDefense.st.enemies.length + (TowerDefense.st.sendQ || []).length >= 2`), 'キングの部屋（対戦）: ウェーブを守ると、相手に敵が送られる');
                await C(`TowerDefense.st.lives = 0; 1`); await sleep(1200);
                ok(await H(`document.getElementById('td-dialog-body').textContent.includes('あなたの勝ち')`), 'キングの部屋（対戦）: 最後まで城が残った人の勝ち');
            }
            await A(`TowerDefense.close(); 1`); await B(`TowerDefense.close(); 1`); await sleep(400);
        }
        // 🕯 灯の底 みんなで（2026-12-05）: host が むしを動かして配る・なかまが見える・ほかの人の さすが とどく・わざは その人の画面で パリィ・たおれても もどる・おわりは みんなへ
        {
            await A(`RoomsUI.open(); 1`); await B(`RoomsUI.open(); 1`); await sleep(300);
            await A(`Lobby.create('deep', { n: 2, diff: 1 }); 1`); await sleep(600);
            await B(`document.querySelector('#rooms-lobby .lb-join').click(); 1`); await sleep(600);
            await A(`document.querySelector('#rooms-lobby .lb-start').click(); 1`); await sleep(1500);
            const hostA = await A(`!!(DeepWorld.net && DeepWorld.net.host)`), H = hostA ? A : B, C = hostA ? B : A;
            // 👥 まず じゅんびの画面（2026-12-06）: 灯もりを 選ぶ・むずかしさは 部屋のもの・じゅんびOK → host が みんなで 出発
            const prepUI = `(() => { const W = DeepWorld, m = document.getElementById('dp-menu'); return W.isOpen() && !W.g && !!W.net && !m.hidden && !document.getElementById('dp-team').hidden && [...document.querySelectorAll('#dp-depths .dp-depth')].every(b => b.disabled) && document.querySelector('#dp-depths .dp-depth.on').dataset.diff === '1' && document.getElementById('dp-close').textContent.includes('抜ける'); })()`;
            const prep = await H(prepUI) && await C(prepUI) && await H(`document.getElementById('dp-go').disabled && document.getElementById('dp-go').textContent.includes('準備を待っています') && DeepWorld.teamGo() === false`) && await C(`document.getElementById('dp-go').textContent.includes('準備OK')`);
            await C(`document.querySelector('#dp-chars .dp-pick[data-char="kage"]').click(); document.getElementById('dp-go').click(); 1`); await sleep(500);
            const ready = await C(`document.getElementById('dp-go').disabled && !DeepWorld.g`) && await H(`document.querySelector('#dp-team [data-seat="1"]').textContent.includes('✅') && !document.getElementById('dp-go').disabled && document.getElementById('dp-go').textContent.includes('みんなで出発')`);
            await H(`document.getElementById('dp-go').click(); 1`); await sleep(1000);
            ok(prep && ready, '灯の底 みんなで: 部屋が はじまると まず じゅんびの画面・みんなが じゅんびOK まで 出発できない・host の 出発で みんな はじまる ' + JSON.stringify({ prep, ready }));
            const started = await H(`DeepWorld.isOpen() && !!DeepWorld.g && DeepWorld.g.diff === 1 && DeepWorld.net.n === 2`) && await C(`DeepWorld.isOpen() && !!DeepWorld.g && DeepWorld.isGuest() && DeepWorld.net.seat === 1 && DeepWorld.g.p.char === 'kage'`);
            await H(`(() => { const g = DeepWorld.g; g.spawnT = 1e9; g.mobT = 1e9; g.foes = []; g.p.hp = g.p.maxHp = 99; return 1; })()`);
            await C(`(() => { const p = DeepWorld.g.p; p.x = 900; return 1; })()`); await sleep(800);
            const mates = await H(`!!DeepWorld.g.mates[1] && Math.abs(DeepWorld.g.mates[1].x - 900) < 60`) && await C(`!!DeepWorld.g.mates[0]`);
            const fid = await H(`(() => { const W = DeepWorld, e = W.addFoe('mantis', 1300); e.cd = 99; return e.id; })()`); await sleep(600);
            const sync = await C(`(() => { const W = DeepWorld, e = W.g.foes.find(f => f.id === ${fid}); return !!e && e.t === 'mantis' && e.max === Math.round(W.DATA.FOES.mantis.hp * 1.7) && e.x > 700; })()`);
            const hp0 = await H(`DeepWorld.g.foes.find(f => f.id === ${fid}).hp`);
            await C(`(() => { const W = DeepWorld, e = W.g.foes.find(f => f.id === ${fid}); W.hurtFoe(e, 50); return 1; })()`); await sleep(500);
            const dmg = await H(`DeepWorld.g.foes.find(f => f.id === ${fid}).hp`) === hp0 - 50;
            const send = `(() => { const W = DeepWorld, e = W.g.foes.find(f => f.id === ${fid}); W.incoming(e, 1); return 1; })()`; // 2026-12-10 当たりは その人の画面で決める
            await C(`(() => { const p = DeepWorld.g.p; p.inv = 0; p.parryT = 0; p.dodgeT = 0; p.hp = p.maxHp; return 1; })()`); await C(send); await sleep(500);
            const hit = await C(`DeepWorld.g.p.hp === DeepWorld.g.p.maxHp - 1`);
            await C(`(() => { const p = DeepWorld.g.p; p.inv = 0; p.parryT = 0.4; p.parryCD = 0; return 1; })()`); await C(send); await sleep(600);
            const parry = await C(`DeepWorld.g.p.hp === DeepWorld.g.p.maxHp - 1 && DeepWorld.g.parries === 1`) && await H(`DeepWorld.g.foes.find(f => f.id === ${fid}).stun > 0 || DeepWorld.g.foes.find(f => f.id === ${fid}).hp < ${hp0 - 50}`);
            await C(`DeepWorld.emote(3)`); await sleep(500); const emo = await H(`(() => { const m = DeepWorld.g.mates[1]; return !!m && !!m.emo && m.emo.i === 3; })()`); /* 💬 エモートは なかまの画面にも */
            await C(`(() => { const p = DeepWorld.g.p; p.hp = 0; return 1; })()`); await sleep(500);
            const down = await H(`DeepWorld.g.mates[1].hp === 0 && !DeepWorld.g.over`) && await C(`!DeepWorld.g.over && DeepWorld.g.p.downed`);
            await H(`(() => { const W = DeepWorld, e = W.g.foes.find(f => f.id === ${fid}); W.killFoe(e); return 1; })()`); await sleep(600);
            let revive = false; for (let k = 0; k < 12 && !revive; k++) { await sleep(300); revive = await C(`DeepWorld.g.p.hp > 0 && !DeepWorld.g.foes.some(f => f.id === ${fid})`); } /* 重いときは とどくのが おそい */
            // 👥 ねらわれていない なかまにも 範囲の わざが 当たる・強いむしの わざは なかまの画面で 見えているとおりに 当たる（2026-12-06）
            await C(`(() => { const p = DeepWorld.g.p; p.x = 1000; p.y = DeepWorld.DATA.GROUND; p.vx = 0; p.inv = 0; p.parryT = 0; p.dodgeT = 0; p.hp = p.maxHp; return 1; })()`); await sleep(400);
            const cHp0 = await C(`DeepWorld.g.p.hp`);
            await H(`(() => { const W = DeepWorld, g = W.g, p = g.p; p.x = 860; p.y = W.DATA.GROUND; p.inv = 0; const e = W.addFoe('boss1', 900); e.st = 'qwind'; e.stT = 0.15; e.cd = 99; return 1; })()`); await sleep(900);
            const aoeAll = await C(`DeepWorld.g.p.hp === ${cHp0} - 1`) && await H(`DeepWorld.g.p.hp === 98`);
            await H(`(() => { DeepWorld.g.foes = []; return 1; })()`);
            await C(`(() => { const p = DeepWorld.g.p; p.inv = 0; p.parryT = 0; p.dodgeT = 0; p.hp = p.maxHp; p.x = 1000; return 1; })()`); await sleep(400);
            await H(`(() => { const W = DeepWorld, g = W.g; g.p.x = 300; const e = W.addFoe('mantis', 1070); e.face = -1; e.cd = 99; e.mv = { m: W.DATA.MOVES.mantis[0], i: -1 }; W.nextStep(e); return 1; })()`); await sleep(1600);
            const duelGuest = await C(`DeepWorld.g.p.hp < DeepWorld.g.p.maxHp`);
            await H(`(() => { DeepWorld.g.foes = []; return 1; })()`); await C(`(() => { const p = DeepWorld.g.p; p.hp = p.maxHp; return 1; })()`); await sleep(300);
            ok(aoeAll && duelGuest, '灯の底 みんなで: ねらわれていない なかまにも わざが 当たる・強いむしの わざは なかまの画面で 当たる ' + JSON.stringify({ aoeAll, duelGuest }));
            // 👥 たおれた なかまの そばで 🫙 長おし 2秒 → おこせる（2026-12-06）
            await C(`(() => { const p = DeepWorld.g.p; p.hp = 0; return 1; })()`); await sleep(600);
            const hold = n => `(() => { const W = DeepWorld, g = W.g, p = g.p, m = g.mates[1]; for (let i = 0; i < ${n}; i++) { p.x = m.x + 30; p.y = m.y; p.vx = 0; p.vy = 0; p.onGround = true; p.atkT = 0; p.dodgeT = 0; W.keys = { heal: true }; W.updatePlayer(0.016); } W.keys = {}; return JSON.stringify({ t: p.raiseT || 0, down: !!W.downMate() || m.hp <= 0 }); })()`;
            const half = JSON.parse(await H(hold(60))); await sleep(300);
            const stillDown = half.down && await C(`DeepWorld.g.p.hp === 0`);
            await H(hold(130)); await sleep(800);
            const raise = stillDown && await C(`DeepWorld.g.p.hp > 0 && !DeepWorld.g.p.downed && !DeepWorld.g.over`) && await H(`DeepWorld.g.mates[1].hp > 0 && !DeepWorld.downMate()`);
            // 🌐 みんなで 遊んだ おわりは「オンライン」として 数える（ミッション「オンラインで だれかと遊ぶ」・記録・点）2026-12-06
            const em = `(() => { window.__dpEm = []; const o = Meta.emit; Meta.__o = o; Meta.emit = function (g, t, d) { if (g === 'deep') window.__dpEm.push([t, d]); return o.apply(this, arguments); }; return JSON.stringify({ gs: Meta.gstats().deep || {}, sc: Meta.score().raw.deep || 0 }); })()`;
            const gs0H = JSON.parse(await H(em)), gs0C = JSON.parse(await C(em));
            await H(`(() => { DeepWorld.g.t = Math.max(DeepWorld.g.t, 120); return 1; })()`);
            await H(`DeepWorld.finish(true); 1`); await sleep(800);
            const rec = `(() => { Meta.emit = Meta.__o; const r = window.__dpEm.find(x => x[0] === 'result'); return JSON.stringify({ mode: r && r[1].mode, clear: r && r[1].clear, sec: r && r[1].sec, gs: Meta.gstats().deep || {}, sc: Meta.score().raw.deep || 0 }); })()`;
            const rH = JSON.parse(await H(rec)), rC = JSON.parse(await C(rec));
            const counted = rH.mode === 'online' && rC.mode === 'online' && rH.gs.played === (gs0H.gs.played || 0) + 1 && rC.gs.played === (gs0C.gs.played || 0) + 1 && (rH.gs.online || 0) === (gs0H.gs.online || 0) + 1 && (rC.gs.online || 0) === (gs0C.gs.online || 0) + 1 && rH.sc > gs0H.sc && rC.sc > gs0C.sc && (rC.gs.kills || 0) >= 1 && rC.gs.kills === rH.gs.kills;
            ok(counted, '灯の底 みんなで: おわりは みんな「オンライン」として 数える（ミッション・記録・点が ふえる） ' + JSON.stringify({ gs0H, gs0C, rH, rC }));
            const end = await C(`DeepWorld.g.over && document.getElementById('dp-dialog-body').textContent.includes('夜明け')`) && await H(`document.getElementById('dp-dialog-body').textContent.includes('👥')`);
            ok(started && mates && sync && dmg, '灯の底 みんなで: 部屋から はじまる・なかまが見える・むしは host から 配られる・体力は 人数で ふえる・ほかの人が さすと とどく ' + JSON.stringify({ started, mates, sync, dmg }));
            ok(hit && parry && emo && down && revive && end, '灯の底 みんなで: わざは その人の画面で 当たる・パリィできる・💬 エモートが とどく・たおれても 強いむしを たおすと もどる・おわりは みんなへ ' + JSON.stringify({ hit, parry, emo, down, revive, end }));
            ok(raise, '灯の底 みんなで: たおれた なかまの そばで 🫙 長おし 2秒で おこせる（とちゅうでは まだ） ' + JSON.stringify({ half, stillDown, raise }));
            // 👥 なかまの パリィなどが 見える・おこす 知らせが dp_me だけでも とどく（2026-12-06）
            const fx = await C(`(() => { const W = DeepWorld, g = W.g, m = g.mates[0], s = W.meState.call({ g: { p: m } }); const t0 = g.texts.length, f0 = g.fx.length;
                W.mateState(0, Object.assign({}, s, { nPar: (m.nPar || 0) + 1, parJ: true, nMik: (m.nMik || 0) + 1, nAtk: (m.nAtk || 0) + 1 }));
                const tx = g.texts.slice(t0).map(t => t.text); return tx.includes('ジャストパリィ！') && tx.includes('見切り！') && g.fx.length > f0 + 3; })()`);
            await C(`(() => { const p = DeepWorld.g.p; p.hp = 0; return 1; })()`); await sleep(400);
            const viaMe = await C(`(() => { const W = DeepWorld, g = W.g, m = g.mates[0], s = W.meState.call({ g: { p: m } }); W.mateState(0, Object.assign({}, s, { nRaise: (m.nRaise || 0) + 1, raiseTo: 1 })); return g.p.hp > 0 && !g.p.downed; })()`);
            ok(fx && viaMe, '灯の底 みんなで: なかまの パリィ・見切り・さすが 見える・おこす 知らせは dp_me でも とどく ' + JSON.stringify({ fx, viaMe }));
            await A(`DeepWorld.close(); 1`); await B(`DeepWorld.close(); 1`); await sleep(400);
        }
        // 👁 灯の底 みんなで（2026-12-07）: 空中で 攻撃したまま たおれても のびない・たおれている間は カメラを動かせる
        {
            await A(`RoomsUI.open(); 1`); await B(`RoomsUI.open(); 1`); await sleep(300);
            await A(`Lobby.create('deep', { n: 2, diff: 1 }); 1`); await sleep(600); await B(`document.querySelector('#rooms-lobby .lb-join').click(); 1`); await sleep(600); await A(`document.querySelector('#rooms-lobby .lb-start').click(); 1`); await sleep(1500);
            const hostA = await A(`!!(DeepWorld.net && DeepWorld.net.host)`), H = hostA ? A : B, C = hostA ? B : A;
            await C(`document.getElementById('dp-go').click(); 1`); await sleep(500); await H(`document.getElementById('dp-go').click(); 1`); await sleep(1200);
            await H(`(() => { const g = DeepWorld.g; g.spawnT = 1e9; g.mobT = 1e9; g.foes = []; g.p.hp = g.p.maxHp = 99; g.p.x = 1300; return 1; })()`);
            await C(`(() => { const p = DeepWorld.g.p; p.x = 300; p.y = DeepWorld.DATA.GROUND - 220; p.vy = 0; p.onGround = false; p.atkT = 0.15; p.hp = 0; return 1; })()`); await sleep(900);
            const st = await C(`(() => { const p = DeepWorld.g.p; return p.atkT === 0 && p.y === DeepWorld.DATA.GROUND && p.cape.every(q => Math.hypot(q.x - p.x, q.y - p.y) < 70); })()`), stH = await H(`(() => { const m = DeepWorld.g.mates[1]; return m.atkT === 0 && m.cape.every(q => Math.hypot(q.x - m.x, q.y - m.y) < 90); })()`);
            await sleep(1500); const follow = await C(`(() => { const W = DeepWorld, v = W.view; return v.w >= W.DATA.WORLD_W || (!!W.g.spec && W.camX() > (W.DATA.WORLD_W - W.view.w) * 0.6); })()`);
            const c0 = await C(`(() => { DeepWorld.keys = { left: true }; return DeepWorld.camX(); })()`); await sleep(600); const free = await C(`(() => { const W = DeepWorld; W.keys = {}; return W.view.w >= W.DATA.WORLD_W || (W.g.spec.free && W.camX() < ${c0} - 60); })()`);
            await C(`(() => { DeepWorld.press.attack = performance.now(); return 1; })()`); await sleep(900); const next = await C(`(() => { const W = DeepWorld; return W.view.w >= W.DATA.WORLD_W || (!W.g.spec.free && W.camX() > (W.DATA.WORLD_W - W.view.w) * 0.6); })()`);
            await C(`DeepWorld.revive(); 1`); await sleep(300); const back = await C(`!DeepWorld.g.spec`);
            const shard = await H(`(() => { const W = DeepWorld, e = W.addFoe('crawl', 700); W.killFoe(e); return W.g.gems.length === 1; })()`); await sleep(400); const shardC = await C(`DeepWorld.g.gems.length + DeepWorld.g.p.oil === 1`);
            ok(st && stH && follow && free && next && back, '灯の底 みんなで: 空中で攻撃したまま倒れても のびない・倒れている間は カメラを動かせる・攻撃で次の仲間 ' + JSON.stringify({ st, stH, follow, free, next, back }));
            ok(shard && shardC, '灯の底 みんなで: 灯の欠片は それぞれの画面に落ちる ' + JSON.stringify({ shard, shardC }));
            await A(`DeepWorld.close(); 1`); await B(`DeepWorld.close(); 1`); await sleep(400);
        }
        // 🤖 灯の底 みんなで（2026-12-06）: 空いた 席は CPU・CPU が たたかう・たおれた 灯もりは 地面へ・ぬけた人は CPU が かわり・もどると とちゅうから
        {
            await A(`RoomsUI.open(); 1`); await B(`RoomsUI.open(); 1`); await sleep(300);
            await A(`Lobby.create('deep', { n: 3, diff: 1 }); 1`); await sleep(600);
            await B(`document.querySelector('#rooms-lobby .lb-join').click(); 1`); await sleep(600);
            await A(`document.querySelector('#rooms-lobby .lb-start').click(); 1`); await sleep(1500);
            const hostA = await A(`!!(DeepWorld.net && DeepWorld.net.host)`), H = hostA ? A : B, C = hostA ? B : A;
            const botSeat = await H(`JSON.stringify(DeepWorld.net.bots) === '[2]' && document.querySelector('#dp-team [data-seat="2"]').textContent.includes('🤖')`);
            await C(`document.getElementById('dp-go').click(); 1`); await sleep(500); await H(`document.getElementById('dp-go').click(); 1`); await sleep(1200);
            const bot = await H(`(() => { const W = DeepWorld, g = W.g, b = g.mates[2]; g.spawnT = 1e9; g.mobT = 1e9; g.foes = []; g.p.hp = g.p.maxHp = 99; return !!b && b.bot && b.name === 'CPU 3' && b.hp > 0; })()`);
            await sleep(800);
            const seen = await C(`!!DeepWorld.g.mates[2] && DeepWorld.g.mates[2].name === 'CPU 3'`);
            const fid = await H(`(() => { const W = DeepWorld, b = W.g.mates[2], e = W.addFoe('crawl', b.x + 100); e.cd = 99; e.hp = e.max = 999; return e.id; })()`); await sleep(2500);
            const fight = await H(`(() => { const e = DeepWorld.g.foes.find(f => f.id === ${fid}); return !e || e.hp < e.max; })()`);
            const hurt = await H(`(() => { const W = DeepWorld, b = W.g.mates[2]; W.g.foes = []; b.inv = 0; b.parryT = 0; b.dodgeT = 0; b.hp = b.maxHp; const h0 = W.g.p.hp, s0 = W.g.shake; W.botIncoming(b, null, 1, true); return b.hp === b.maxHp - 1 && W.g.p.hp === h0 && W.g.shake === s0; })()`);
            await H(`(() => { const b = DeepWorld.g.mates[2]; b.hp = 0; b.y = DeepWorld.DATA.GROUND - 200; return 1; })()`);
            await C(`(() => { const p = DeepWorld.g.p; p.y = DeepWorld.DATA.GROUND - 200; p.vy = 0; p.hp = 0; return 1; })()`); await sleep(900);
            const drop = await H(`DeepWorld.g.mates[2].y === DeepWorld.DATA.GROUND && DeepWorld.g.mates[2].downed`) && await C(`DeepWorld.g.p.y === DeepWorld.DATA.GROUND`);
            await H(`(() => { const W = DeepWorld; W.reviveBot(W.g.mates[2]); return 1; })()`); await C(`DeepWorld.revive(); 1`); await sleep(300);
            ok(botSeat && bot && seen && fight && hurt, '灯の底 みんなで: 空いた 席は 🤖 CPU・host の 画面で たたかう・なかまにも 見える・当たると CPU の 灯だけ へる ' + JSON.stringify({ botSeat, bot, seen, fight, hurt }));
            ok(drop, '灯の底 みんなで: 空中で たおれた 灯もりは 地面へ おちる ' + JSON.stringify({ drop }));
            // 切れる → CPU が かわりに → つなぎ直すと とちゅうから
            await C(`socket.close(); 1`); await sleep(1000);
            const sub = await H(`!!DeepWorld.g.mates[1] && DeepWorld.g.mates[1].bot && !DeepWorld.g.over`);
            let back = false; for (let i = 0; i < 16 && !back; i++) { await sleep(500); back = await C(`!!(DeepWorld.g && DeepWorld.net && DeepWorld.net.seat === 1 && !DeepWorld.g.over)`) && await H(`!DeepWorld.g.mates[1].bot`); }
            ok(sub && back, '灯の底 みんなで: 切れた人は 🤖 CPU が かわり・つなぎ直すと とちゅうから もどる ' + JSON.stringify({ sub, back }));
            await H(`DeepWorld.finish(false); 1`); await sleep(600);
            const clean = await C(`!localStorage.getItem('inamu_dp_rejoin')`) && await H(`!localStorage.getItem('inamu_dp_rejoin')`);
            ok(clean, '灯の底 みんなで: おわったら もどるための 記録は 消える');
            await A(`DeepWorld.close(); 1`); await B(`DeepWorld.close(); 1`); await sleep(400);
        }
        await A(`Hub.select('inamu'); 1`); await B(`Hub.select('inamu'); 1`);
        const bId = await B(`myPlayerId`);
        await A(`DM.open(${JSON.stringify(bId)}, 'Ren'); DM.el.input.value = 'やあ'; DM.send(); 1`); await sleep(500);
        ok((await B(`[...DM.convs.values()].map(c => c.msgs.map(m => m.text).join()).join()`)) === 'やあ' && await A(`DM.convs.get(DM.key(${JSON.stringify(bId)})).msgs[0].me === true`), '個人チャット: 届く（相手は pid でさす）');
        // 👀 既読: 相手が会話を開くと、送った人の画面に「既読」が出る（2026-12-04）
        await B(`DM.open([...DM.convs.keys()][0]); 1`); await sleep(600);
        ok(await A(`(() => { const k = DM.key(${JSON.stringify(bId)}); DM.open(k); const m = DM.convs.get(k).msgs[0]; return m.rd === true && !!DM.el.msgs.querySelector('.dm-msg.me .dm-msg-read'); })()`), '💬 既読: 相手が個人チャットを開くと、自分のメッセージに「既読」が出る');
        await A(`DM.close(); 1`); await B(`DM.close(); 1`);
        // 👀 通知を見ただけでは既読にならない（2026-12-05）: ほかの世界を開いている（ホームのチャット欄がうしろにある）・ほかのタブ・個人チャットを開いたままほかのタブ
        {
            const r = await A(`(() => { const out = {}; const orig = socket.send; let seen = 0, read = 0; socket.send = function (m) { const o = JSON.parse(m); if (o.type === 'chat_seen') seen++; if (o.type === 'dm_read') read++; return orig.call(this, m); };
                try {
                    const fake = id => ({ name: 'だれか', text: 'こんにちは', time: Date.now(), id, rd: 0 });
                    localStorage.removeItem('inamu_colony_mind'); Colony.open(true); Colony.el.dialog.hidden = true; DM._seenId = null; DM.addGlobal(fake(9e8 + 1)); DM.seenGlobal(); out.world = seen === 0; Colony.close();
                    DM.seenGlobal(); out.home = seen === 1; // ホームにもどって、チャット欄を見たら既読
                    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); DM.addGlobal(fake(9e8 + 2)); DM.seenGlobal(); out.tab = seen === 1;
                    const k = [...DM.convs.keys()].find(x => /^[0-9a-f]{16}$/.test(x)); DM.open(k); const c = DM.convs.get(k); c.sentRd = 0; read = 0;
                    DM.onServer({ type: 'dm', from: k, name: 'Ren', text: 'おーい', time: Date.now() }); out.dmTab = read === 0 && c.unread === 1;
                    delete document.hidden; DM.catchUp(); out.dmBack = read === 1 && c.unread === 0;
                    DM.close();
                } finally { socket.send = orig; delete document.hidden; }
                return JSON.stringify(out); })()`);
            ok(!/false/.test(r), '💬 既読: 通知を見ただけ（ほかの世界を開いている・ほかのタブ）では既読にならない・もどって見たら既読 ' + r);
        }
        // 📱 スマホ: 名前をタップしても個人チャットは開かない（何をしているか・スコアが出る）。長くおすと開く
        {
            const tap = await A(`(async () => {
                const li = [...document.querySelectorAll('#online-players-list .home-list-row.dm-able')][0]; if (!li) return { none: true };
                const ev = (t, o) => li.dispatchEvent(new PointerEvent(t, Object.assign({ pointerType: 'touch', bubbles: true }, o || {})));
                ev('pointerdown'); ev('pointerup'); li.click(); await new Promise(r => setTimeout(r, 500));
                const pop = document.getElementById('hub-popup');
                const out = { show: !pop.classList.contains('hidden') && pop.dataset.kind === 'profile' && !!pop.querySelector('.prof-name') && pop.querySelectorAll('.prof-game:not(.prof-home)').length === 11 && !!pop.querySelector('.prof-home') && !!pop.querySelector('.prof-dm') && [...pop.querySelectorAll('.prof-num span')].some(e => e.textContent === '遊んだ時間の合計'), dm: !DM.isOpen() };
                pop.classList.add('hidden');
                ev('pointerdown'); await new Promise(r => setTimeout(r, 650)); ev('pointerup'); li.click();
                out.longOpen = DM.isOpen() && !!DM.cur; DM.close();
                return out; })()`);
            ok(tap.show && tap.dm && tap.longOpen, '👤 名前を押すとプロフィールが開く（ゲームごとの点・遊んだ時間の合計・個人チャットのボタン）・スマホで長くおすと個人チャット ' + JSON.stringify(tap));
        }
        // 🛠 開発者のツール（画面）: 権限があると🛠が出る・モデレーターには「この端末」のタブがない・サーバーが断ると知らせる
        {
            const r = await A(`(async () => {
                const SB = () => document.getElementById('btn-sidebar-dbg'), dot = () => document.querySelector('#btn-hamburger .sb-dot');
                const out = { fab0: !document.querySelector('#home-btns .hb-dbg') && !document.getElementById('dbg-fab') && SB().classList.contains('hidden') };
                Debug.onServer({ type: 'adm_role', role: 'mod' }); await new Promise(r => setTimeout(r, 1100));
                out.fab1 = !SB().classList.contains('hidden') && !document.querySelector('#home-btns .hb-dbg');
                Debug.fbUnread = 3; Debug.renderBadge(); out.badge = SB().querySelector('.sb-count').textContent === '3' && !!dot() && !dot().hidden && dot().textContent === '3'; Debug.fbUnread = 0; Debug.renderBadge(); out.badge = out.badge && dot().hidden && SB().querySelector('.sb-count').hidden;
                Debug.open(); await new Promise(r => setTimeout(r, 500));
                const tabs = [...document.querySelectorAll('#dbg-popup .dbg-tabs button')].map(b => b.textContent);
                out.tabs = tabs.length === 5 && tabs.some(t => t.includes('意見箱')) && tabs.some(t => t.includes('アンケート')) && !tabs.some(t => t.includes('この端末'));
                Debug.onServer({ type: 'adm_res', ok: true, survey: [{ id: 'fun1', q: 'Q', max: 3, n: 2, count: { king: 2, deep: 1, farm: 0 }, recent: [{ name: 'A', picks: ['king', 'deep'], at: Date.now() }] }] }); Debug.tab = 'survey'; Debug.render();
                const rows = [...document.querySelectorAll('#dbg-popup .dbg-svrow')]; out.svTab = rows.length === 3 && rows[0].textContent.includes('キング') && rows[0].querySelector('.dbg-svbar i').style.width === '100%' && rows[0].textContent.includes('100%');
                Debug.fb = Array.from({ length: 40 }, (_, i) => ({ id: 'f' + i, name: 'N' + i, text: 'いけん'.repeat(30), cat: 'idea', at: Date.now() - i * 1000 })); Debug.tab = 'fb'; Debug.render(); const FL = () => document.querySelector('#dbg-popup .dbg-list'); FL().scrollTop = 400; const s0 = FL().scrollTop; Debug.fb = Debug.fb.slice(1); Debug.render(); out.fbScroll = s0 > 300 && Math.abs(FL().scrollTop - s0) < 5; // 2026-12-10 消しても上へ飛ばない
                Debug.tab = 'players';
                out.denied = /権限がありません/.test(document.querySelector('#dbg-popup .dbg-note').textContent);
                Debug.close(); Debug.onServer({ type: 'adm_role', role: null });
                { Debug.onServer({ type: 'adm_timeout', until: Date.now() + 125000 }); const el = document.getElementById('timeout-cover'); out.cover = !!el && /タイムアウト中/.test(el.textContent) && /あと3分/.test(el.textContent) && getComputedStyle(el).position === 'fixed' && connectToServer.kickedUntil > Date.now() + 60000; clearInterval(Debug._toT); if (el) el.remove(); connectToServer.kickedUntil = 0; } // ⏳ 2026-12-10
                // チャットを消す知らせ・長すぎるチャット
                appendLobbyChatMessage({ id: 'zz1', name: 'X', text: 'けす', time: Date.now() });
                handleServerMessage({ type: 'lobby_chat_delete', ids: ['zz1'] });
                out.chatDel = !document.querySelector('#lobby-chat-messages [data-id="zz1"]');
                { const me = localStorage.getItem('inamu_player_name'), mt = document.getElementById('check-chat-mention'), q = id => document.querySelector('#lobby-chat-messages [data-id="' + id + '"]');
                  appendLobbyChatMessage({ id: 'zm1', name: 'X', text: 'ねえ @' + me + ' いる？', time: Date.now() }); appendLobbyChatMessage({ id: 'zm2', name: 'X', text: 'こんにちは', time: Date.now() });
                  out.mention = !!mt && mt.checked && q('zm1').classList.contains('mention') && !q('zm2').classList.contains('mention') && !!document.getElementById('check-chat-toast');
                  mt.checked = false; mt.dispatchEvent(new Event('change')); appendLobbyChatMessage({ id: 'zm3', name: 'X', text: '@' + me, time: Date.now() });
                  out.mentionOff = localStorage.getItem('inamu_chat_mention') === '0' && !q('zm3').classList.contains('mention');
                  mt.checked = true; mt.dispatchEvent(new Event('change')); out.mentionOff = out.mentionOff && localStorage.getItem('inamu_chat_mention') === null;
                  handleServerMessage({ type: 'lobby_chat_delete', ids: ['zm1', 'zm2', 'zm3'] }); }
                const inp = document.getElementById('lobby-chat-input'); inp.value = 'あ'.repeat(501); sendLobbyChat();
                out.long = inp.value.length === 501 && /500文字まで/.test(document.getElementById('lobby-chat-note').textContent);
                inp.value = '';
                // データ消去: この端末のゲームの記録を消す（端末の番号・名前は残す）
                window.__noWipeReload = true; localStorage.setItem('inamu_zz_test', '1'); const tok = localStorage.getItem('inamu_user_token');
                Debug.onServer({ type: 'adm_wipe' });
                out.wipe = !localStorage.getItem('inamu_zz_test') && localStorage.getItem('inamu_user_token') === tok && !!localStorage.getItem('inamu_player_name');
                return out; })()`);
            ok(r.fab0 && r.fab1 && r.badge && r.tabs && r.svTab && r.denied, '開発者のツール: 権限があると ☰ の中に 🛠 が出る（📮 の 数・📊 アンケートの タブ）（モデレーターは「この端末」なし・サーバーが断ると知らせる） ' + JSON.stringify(r));
            ok(r.chatDel && r.long, '全体チャット: 開発者が消すと画面からも消える・500文字より長いと送らずに知らせる');
            ok(r.mention && r.mentionOff, '📣 メンション: 「@自分の名前」の行が光る・☰ のチャット設定で切れる');
            ok(r.wipe, '開発者のデータ消去: この端末のゲームの記録が消える（端末の番号・名前は残る）');
            ok(r.cover, '⏳ タイムアウト: 画面ぜんぶをおおって、あける時間を出す・それまでつなぎ直さない');
        }
        // 📊 アンケート: サイトを 開いたとき 1回だけ 聞く・3つまで・送ると とじる・もう 聞かない
        {
            const r = await A(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), out = {};
                localStorage.removeItem('inamu_survey'); const m0 = document.getElementById('hub-popup'); if (m0) m0.classList.add('hidden'); if (DM.isOpen()) DM.close();
                Survey.onServer({ type: 'survey_state', done: [] }); await w(3500);
                const m = document.getElementById('hub-popup');
                out.show = !!m && !m.classList.contains('hidden') && m.dataset.kind === 'survey' && m.querySelectorAll('.sv-opt').length === 10 && JSON.parse(localStorage.getItem('inamu_survey')).fun1 === 1;
                if (!out.show) return out;
                out.off = m.querySelector('.sv-go').disabled;
                [...m.querySelectorAll('.sv-opt')].slice(0, 4).forEach(b => b.click());
                out.max3 = m.querySelectorAll('.sv-opt.on').length === 3 && m.querySelector('.sv-cnt').textContent === '3 / 3' && !m.querySelector('.sv-go').disabled && m.querySelector('.sv-opt.on .sv-n').textContent === '1';
                m.querySelector('.sv-go').click(); await w(500); out.sent = /ありがとう/.test(m.querySelector('.sv-note').textContent); await w(1100); out.closed = m.classList.contains('hidden');
                Survey.onServer({ type: 'survey_state', done: [] }); await w(3500); out.once = m.classList.contains('hidden') || m.dataset.kind !== 'survey';
                localStorage.setItem('inamu_survey', JSON.stringify({ off: 1 }));
                return out; })()`);
            ok(r && r.show && r.off && r.max3 && r.sent && r.closed && r.once, '📊 アンケート: 開いたとき 1回だけ 聞く・3つまで えらべる・送ると とじる ' + JSON.stringify(r));
        }
        // 📱 同じアカウントを あとから開いた端末: 「どちらで遊ぶ」を聞かずに いまの端末で遊ぶ・前の端末の記録が うつる（2026-12-06）
        {
            const D1 = await br.open(url, { name: 'Dv1' });
            const acc = await D1(`localStorage.setItem('inamu_records_zz', 'dv4321'); Account.info().name`);
            const D2 = await br.open(url, { name: '', keepGate: true });
            await D2(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 60 && !(socket && socket.readyState === 1); i++) await w(100);
                Account.send({ type: 'acct_login', name: '` + acc + `', pass: 'testpass1' }); return 1; })()`).catch(() => {});
            let r2 = '';
            for (let i = 0; i < 30; i++) { await sleep(500); r2 = await D2(`window.Account ? JSON.stringify({ st: Account.state, v: localStorage.getItem('inamu_records_zz'), ov: !!document.getElementById('acct-overlay') && !document.getElementById('acct-overlay').hidden, q: /どちらの端末/.test(document.body.textContent) }) : ''`).catch(() => ''); if (/"st":"active"/.test(r2) && /dv4321/.test(r2)) break; }
            ok(/"st":"active"/.test(r2) && /"v":"dv4321"/.test(r2) && /"ov":false/.test(r2) && /"q":false/.test(r2), 'あとから開いた端末: 聞かずに この端末で遊ぶ・前の端末の記録が うつる ' + r2);
            const r1 = await D1(`JSON.stringify({ st: Account.state, ov: !document.getElementById('acct-overlay').hidden })`);
            ok(/"st":"yielded"/.test(r1) && /"ov":true/.test(r1), '前の端末: ゆずったと 知らせる ' + r1);
            await br.call('Page.navigate', { url: 'about:blank' }, D1.sessionId); await br.call('Page.navigate', { url: 'about:blank' }, D2.sessionId);
        }
        // 🚪 ログアウトすると、この端末のゲームの記録が消える・アカウントの画面が出る
        {
            const L = await br.open(url, { name: 'Lo' });
            await L(`localStorage.setItem('inamu_idle', JSON.stringify({ rice: 123, owned: [1,0,0,0,0,0,0,0,0,0] })); localStorage.setItem('inamu_stars', '{"stars":50}'); Account.reloadWith({ logout: true, token: 'u_logout_' + Date.now(), msg: 'bye' }); 1`).catch(() => {});
            await sleep(2500);
            ok(await L(`!localStorage.getItem('inamu_idle') && !localStorage.getItem('inamu_stars') && !Account.info() && /^u_logout_/.test(localStorage.getItem('inamu_user_token')) && !document.getElementById('acct-modal').hidden`), 'ログアウト: この端末のゲームの記録は消え、アカウントの画面が出る（次のゲストや次のアカウントに受け継がれない）');
            await br.call('Page.navigate', { url: 'about:blank' }, L.sessionId);
        }
        // 🏠 部屋の一覧（全部のゲーム）: 作る → ほかの人の一覧に出る
        await A(`RoomsUI.open(); document.querySelector('#rooms-lobby .lb-create').click(); [...document.querySelectorAll('.rooms-game')].find(b => b.textContent.includes('リバーシ')).click(); document.querySelector('#rooms-create .lb-create').click(); 1`);
        await B(`RoomsUI.open(); 1`); await sleep(700);
        ok((await B(`[...document.querySelectorAll('#rooms-lobby .lb-item-title')].map(e => e.textContent).join()`)).includes('⚫'), '部屋の一覧: 全部のゲームの部屋が、ゲームのマークつきで出る');
        await A(`Lobby.leave(); RoomsUI.close(); 1`); await B(`RoomsUI.close(); 1`);
        // 🎮 ほかのゲーム: ひととおり動く
        await A(`Reversi.open(); Reversi.myColor = 'black'; document.getElementById('rv-btn-cpu').click(); 1`); await sleep(200);
        await A(`Reversi.click(ReversiEngine.legal(Reversi.state)[0]); 1`); await sleep(1200);
        ok(await A(`Reversi.state.moves >= 2 && Reversi.state.turn === 0`), 'リバーシ: 打つとCPUが打ち返す');
        await A(`Reversi.close(); BlockGame.open(); document.getElementById('bk-btn-40').click(); 1`);
        ok(await A(`(() => { const g = BlockGame.me.g; return BlockGame.countdown > 0 && g.cur.y === 20 && g.pieces === 0; })()`), 'ブロック: 最初のブロックは、見えているいちばん上の段から出る（カウントダウンの間も見える）');
        for (let i = 0; i < 30 && await A(`BlockGame.countdown > 0`); i++) await sleep(150); // カウントダウンが終わるまで
        await A(`for (let i = 0; i < 6; i++) BlockGame.press('hard', true); 1`); await sleep(200);
        ok(await A(`BlockGame.me.g.pieces === 6 && !BlockGame.me.g.dead`), '落ちものパズル: 40ラインでブロックを落とせる');
        {
            // 🔄 SRS: 表の y は上が＋。T を右に回すとき、1〜4番目がだめなら5番目（左1・下2）で入る（ふつうのTスピン）
            const r = await A(`(() => { const B = BlockGame, out = {};
                const g = new B.Game(1, {}); g.board.forEach(row => row.fill(0));
                g.board[12][4] = 'G'; g.board[10][3] = 'G'; g.cur = { t: 'T', r: 0, x: 3, y: 10 };
                out.ok5 = g.rotate(1) && g.cur.x === 2 && g.cur.y === 12 && g.cur.r === 1 && g.lastKick === 4;
                // 何もないところで I を回すと、ずれない（1番目）・180°回転もできる
                const h = new B.Game(2, {}); h.board.forEach(row => row.fill(0)); h.cur = { t: 'I', r: 0, x: 3, y: 15 };
                out.i = h.rotate(1) && h.cur.x === 3 && h.cur.y === 15 && h.lastKick === 0 && h.rotate(2) && h.cur.r === 3 && h.lastKick === -1;
                // 表は SRS と同じ（右回転の4番目は「下へ2」）
                out.table = JSON.stringify(B.KICK['0>1']) === '[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]]' && JSON.stringify(B.KICK_I['0>1']) === '[[0,0],[-2,0],[1,0],[-2,-1],[1,2]]';
                return out; })()`);
            ok(r.ok5 && r.i && r.table, 'ブロック: 回転は SRS（かべけりの向きが正しい・180°回転にもかべけり） ' + JSON.stringify(r));
        }
        {
            // B2B: むずかしい消し方（テトリス・Tスピン）を、ふつうの消し方をはさまずに続けたときだけ
            const r = await A(`(() => { const B = BlockGame, out = [];
                const g = new B.Game(3, {}); g.board.forEach(row => row.fill(0)); const H = g.board.length;
                const fill = (k, hole) => { for (let y = 0; y < k; y++) for (let x = 0; x < 10; x++) g.board[H - 1 - y][x] = x === hole ? 0 : 'G'; };
                const quad = () => { fill(4, 0); g.cur = { t: 'I', r: 1, x: -2, y: 10 }; g.hardDrop(); out.push(g.lastClear.n + ':' + g.lastClear.b2b); };
                const single = () => { fill(1, 0); g.cur = { t: 'I', r: 1, x: -2, y: 10 }; g.hardDrop(); out.push(g.lastClear.n + ':' + g.lastClear.b2b); g.board.forEach(row => row.fill(0)); };
                quad(); quad(); single(); quad();
                return out.join(','); })()`);
            ok(r === '4:false,4:true,1:false,4:false', 'ブロック: B2B は、テトリス・Tスピンを続けたときだけ付く ' + r);
        }
        {
            // 場外に置いても、次のブロックが出られれば続く（tetr.io と同じ）・下の段に来たら、置くまでの時間をのばせる回数がもどる
            const r = await A(`(() => { const B = BlockGame, out = {};
                const g = new B.Game(4, {}); g.board.forEach(row => row.fill(0)); const H = g.board.length;
                for (let y = 21; y < H; y++) for (let x = 0; x < 10; x++) if (x !== 9) g.board[y][x] = 'G'; // 見えている場所の上まで、左の9列をうめる（右の1列だけあける）
                g.cur = { t: 'O', r: 0, x: 0, y: 18 }; g.lowY = 18; g.lock(); // 見えている場所の上に置く
                out.alive = !g.dead && g.board[19][1] === 'O';
                const h = new B.Game(5, {}); h.board.forEach(row => row.fill(0)); h.cur = { t: 'T', r: 0, x: 3, y: 30 }; h.lowY = 30; h.lockResets = 15;
                h.softDrop(); out.reset = h.lockResets === 0;
                // I を 左のかべで 地面の1つ上にして z→x を くりかえしても、いつかは置かれる（2026-12-05）
                out.noStall = [0, 1, 2, 3].every(r0 => [[-1, 1], [1, -1]].every(([a, b]) => { const k = new B.Game(7, {}); k.board.forEach(row => row.fill(0)); k.spawn('I'); const c = k.cur; c.r = r0; for (let i = 0; i < 12; i++) k.move(-1); let n = 0; while (k.fits(c.t, c.r, c.x, c.y + 2) && n++ < 80) c.y++; k.lowCheck();
                    const p0 = k.pieces; let t = 0; while (t < 30 && k.pieces === p0) { k.rotate(a); k.tick(0.05); k.rotate(b); k.tick(0.05); t += 0.1; } return k.pieces > p0 && t < 8; }));
                // おじゃまは 来てから 1.2秒 待って 上がる。待ちの間に 置いても 上がらない
                const q = new B.Game(9, {}); q.board.forEach(row => row.fill(0)); const QH = q.board.length; q.receive(3);
                q.cur = { t: 'O', r: 0, x: 0, y: QH - 2 }; q.lock(); const early = q.board[QH - 1].every(v => v !== 'G') && q.pendingTotal() === 3 && q.pendingReady() === 0;
                q.time += 1.3; q.cur = { t: 'O', r: 0, x: 6, y: QH - 2 - 0 }; q.lock(); out.delay = early && q.board[QH - 1].filter(v => v === 'G').length === 9 && q.pendingTotal() === 0;
                return out; })()`);
            ok(r.alive && r.reset && r.noStall && r.delay, 'ブロック: 場外に置いても負けない（次が出られれば）・下の段に来ると、のばせる回数がもどる・回しつづけても いつかは置かれる・おじゃまは 少し待ってから上がる ' + JSON.stringify(r));
        }
        {
            // 🏆 エンドレスのランキング: 自己ベストを送ると、みんなの一覧に出る
            await A(`(() => { const keep = localStorage.getItem('inamu_block_endless'); window.__ekeep = keep; localStorage.setItem('inamu_block_endless', JSON.stringify({ score: 123456, lines: 77, level: 8, time: 200 })); BlockGame._erepAt = 0; BlockGame.reportEndless(); return 1; })()`);
            await sleep(500);
            await A(`BlockGame.openEndlessRank(); 1`); await sleep(1200);
            const r = await A(`(async () => { const tk = localStorage.getItem('inamu_user_token'); const d = await (await fetch('/api/endless_ranking', { headers: { 'x-user-token': tk } })).json();
                const rows = document.querySelectorAll('.bk-erank-row').length, me = (document.querySelector('.bk-erank-me') || {}).textContent || '';
                BlockGame.el.dialog.hidden = true; if (window.__ekeep === null) localStorage.removeItem('inamu_block_endless'); else localStorage.setItem('inamu_block_endless', window.__ekeep);
                return { has: d.list.some(p => p.score === 123456 && p.lines === 77 && p.level === 8), rank: d.me && d.me.rank, rows, me }; })()`);
            ok(r.has && r.rank >= 1 && r.rows >= 1 && /位/.test(r.me), 'ブロック: エンドレスのランキング（自己ベストを送る・みんなの一覧と自分の順位） ' + JSON.stringify(r));
        }
        {
            const r = await A(`(() => {
                const B = BlockGame, S = B.set;
                const das = S.das === 167 && S.arr === 33 && S.sdf === 6 && S.dcd === 0;
                B.start('endless'); B.countdown = 0; const g = B.me.g;
                const s0 = g.score; g.hardDrop(); const drop = g.score - s0;
                for (let y = 0; y < 4; y++) for (let x = 0; x < 10; x++) g.board[g.board.length - 1 - y][x] = x === 0 ? 0 : 'G';
                g.cur = { t: 'I', r: 1, x: -2, y: 10 }; const s1 = g.score; g.hardDrop(); const quad = g.score - s1;
                B.elapsed = 100; B.garbT = 0; B.update(0.016);
                return { das, drop, quad, pend: g.pendingTotal(), lines: g.lines };
            })()`);
            ok(r.das, 'ブロック: 横移動のはじめの値は tetr.io と同じ（DAS 167・ARR 33・SDF ×6・DCD 0）');
            ok(r.drop > 0 && r.quad >= 800 && r.lines === 4, `ブロック: スコア（ハードドロップ +${r.drop}・クアッド +${r.quad}）`);
            ok(r.pend >= 1, 'ブロック: エンドレスでは下からおじゃまがせり上がる');
            await A(`BlockGame.me.g.dead = true; BlockGame.checkEnd(); 1`); await sleep(700);
            ok(await A(`!!JSON.parse(localStorage.getItem('inamu_block_endless') || '{}').score && document.getElementById('bk-dialog-body').textContent.includes('スコア')`), 'ブロック: エンドレスの結果とベストスコア');
            await A(`BlockGame.toSetup(); 1`);
        }
        {
            const r = await A(`(() => {
                const B = BlockGame, S = B.set, keep = { das: S.das, arr: S.arr }, out = {};
                B.start('40l'); B.countdown = 0; const g = B.me.g, step = n => { for (let i = 0; i < n; i++) B.update(1 / 60); };
                g.gravity = 0; const x0 = g.cur.x;
                S.das = 100; S.arr = 0;
                B.press('left', true); out.one = g.cur.x === x0 - 1; step(8); out.wall = g.cur.x <= 0 && !g.fits(g.cur.t, g.cur.r, g.cur.x - 1, g.cur.y);
                const xw = g.cur.x; B.press('right', true); out.right = B.dir === 'right' && g.cur.x === xw + 1;
                step(8); const xr = g.cur.x; out.rightWall = !g.fits(g.cur.t, g.cur.r, g.cur.x + 1, g.cur.y);
                B.press('right', false); out.back = B.dir === 'left' && g.cur.x === xr - 1;
                B.press('left', false);
                S.das = keep.das; S.arr = keep.arr;
                B.start('ultra'); B.countdown = 0; B.me.g.score = 1234; B.elapsed = 119.99; B.update(0.05);
                out.ultra = B.over && B.mode === 'ultra' && !!localStorage.getItem('inamu_block_ultra');
                B.toSetup(); out.best = /🏆/.test(B.el.bestU.textContent);
                return out;
            })()`);
            ok(r.one && r.wall && r.right && r.rightWall && r.back && r.ultra && r.best, 'ブロック: tetr.io と同じ横移動（あとから押した方へ・はなすと残った方へ・ARR 0 は一瞬で端）・⚡ ウルトラ（2分で終わり、ベストが残る） ' + JSON.stringify(r));
        }
        {   // 🏕 いなむ～（作り直し）: しまう上限・となりに立てないと出し入れできない・人が運んで建てる/作る/研究・採掘力・残骸・指示・装備・寝るのは指示だけ・グレードアップ
            const r = await A(`(() => { try {
                const C = Colony; localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}; C.ASK = true; // 聞かずに かたづける・売ると この テストの 形が かわるので、ここは 前の しくみ（聞く）で
                out.start = st.ppl.length === 2 && C.dims(c).join() === '1,1' && C.used(c) === 60 && B_cap(c) === 100 && st.ppl.every(p => p.eq.weapon === 'wsword' && p.eq.axe === 'waxe' && p.eq.pick === 'wpick');
                function B_cap(b) { return Colony.DATA.B[b.type].cap; }
                // 置いただけでは材料は減らない → 人が旗から運んで建てる
                out.place = C.place('box', c.x + 2, c.y) === '' && C.place('bench', c.x - 2, c.y) === '' && C.used(c) === 60;
                C.step(40); const box = st.blds.find(b => b.type === 'box'); out.built = box.done && st.blds.find(b => b.type === 'bench').done && B_cap(box) === 50 && C.used(c) < 60 + st.stats.gathered;
                // 採掘力: 木（10）は1回で1こ・とりきると切り株
                const p = st.ppl[0], i = [...st.obj.keys()].filter(k => st.obj[k] === 1 && st.amt[k] === 10 && !st.ppl.some(q => q.job && q.job.i === k)).sort((a, b) => Math.hypot(a % Colony.DATA.N - p.x, Math.floor(a / Colony.DATA.N) - p.y) - Math.hypot(b % Colony.DATA.N - p.x, Math.floor(b / Colony.DATA.N) - p.y))[0]; const D = Colony.DATA.NODE[1]; out.node = D.hp === 10 && st.amt[i] === 10;
                C.order(p, { k: 'gather', i }); C.step(40); out.gather = st.obj[i] === 6 && !!st.regrow[i];
                // となりに立てないと出し入れできない
                const bx = box.x, by = box.y; for (let y = by - 1; y <= by + 1; y++) for (let x = bx - 1; x <= bx + 1; x++) if (!(x === bx && y === by) && C.walk(x, y)) { C.place('wall', x, y); }
                st.blds.forEach(b => { if (b.type === 'wall') { b.done = true; b.hp = b.maxHp; } }); C.rebuildOcc(); out.access = C.access(box).size === 0 && !C.nearStore(p, s => s === box);
                st.blds.filter(b => b.type === 'wall').forEach(b => C.remove(b));
                // 製造: 材料を運んで作る → 強い装備を自分でつける
                const bench = st.blds.find(b => b.type === 'bench'); c.inv.wood = 20; c.inv.stone = 20; C.queueCraft(bench, 'spick', 1); C.step(30); for (let n = 0; n < 6 && !st.ppl.some(q => q.eq.pick === 'spick'); n++) C.step(5); out.craft = st.ppl.some(q => q.eq.pick === 'spick'); // 地形で 歩く 長さが ちがうので 60秒まで まつ
                // 研究: 研究所に材料を運ぶ
                C.place('lab', c.x, c.y + 3); st.blds.find(b => b.type === 'lab').done = true; C.rebuildOcc(); c.inv.wood = 30; st.ppl[1].role = 'research'; st.t = 60; C.startResearch('saw'); C.step(45); out.research = !!st.research.done.saw;
                // グレードアップ
                for (let k = 0; k < 40 && !st.blds.some(b => b.type === 'wall'); k++) C.place('wall', c.x + 4 + (k % 5), c.y + 4 + Math.floor(k / 5)); const w = st.blds.find(b => b.type === 'wall'); w.done = true; C.rebuildOcc(); c.inv.stone = 20; st.ppl.forEach(q => { q.role = 'build'; C.order(q, null); q.inv = {}; }); st.t = 60; C.startUpgrade(w); C.step(40); out.up = w.type === 'swall'; // 昼に する（夜は みんな 旗へ 帰って 作業しない）
                // 夜になっても勝手には寝ない・🛏 休憩の指示で回復（寝床）
                for (let k = 0; k < 60 && !st.blds.some(b => b.type === 'bed'); k++) C.place('bed', c.x - 4 + (k % 9), c.y + 2 + Math.floor(k / 9)); st.blds.find(b => b.type === 'bed').done = true; C.rebuildOcc(); C.assignBeds();
                st.t = Colony.DATA.DAY - 0.5; const d0 = st.day; C.step(3); out.noSleep = C.isNight() && !st.ppl.some(q => q.sleeping); st.spawnQ = []; st.mons = []; // 👾 は 人を おそうので この テストでは 来ない ことに
                const sp = st.ppl.find(q => q.bed), bd = C.bmap.get(sp.bed); sp.x = bd.x + 0.5; sp.y = bd.y + 0.5; sp.hp = 10; C.order(sp, { k: 'sleep' }); C.step(5); out.sleep = sp.sleeping && sp.hp > 10;
                C.step(Colony.DATA.DAY + Colony.DATA.NIGHT - st.t + 1); out.dawn = st.day === d0 + 1 && !sp.sleeping && (Meta.G('colony').bestDays || 0) >= 1;
                // 雇う・売る・保存
                st.coin = 100; const h0 = C.hireCost(); out.hire = C.hire() && C.hireCost() > h0 && st.ppl[st.ppl.length - 1].eq.pick === 'wpick';
                const co = st.coin; c.inv.stone = (c.inv.stone || 0) + 5; out.sell = C.sell('stone', 5) === 10 && st.coin === co + 10;
                C.save(); const d = st.day; C.st = null; out.load = C.load() && C.st.day === d;
                C.st.ppl.forEach(q => { q.down = true; }); C.update(0.1); out.over = C.st.over && /みんな たおれた/.test(C.el.dialog.textContent) && !Colony.hasSave() && !C.el.dialog.hidden;
                C.el.dialog.hidden = true; C.ASK = false; C.close();
                out.hub = !!document.querySelector('.hub-item[data-id="colony"]') && Meta.list('colony').length >= 20;
                return JSON.stringify(out);
            } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 旗は1マス・100こまで・となりに立てないと出し入れできない・人が運んで建てる/作る/研究・採掘力と残骸・指示・装備・寝るのは指示だけ・グレードアップ ' + r);
        }
        {   // 🏕 いなむ～（2026-12-03）: 昼夜1.5倍・岩はとると消える・⛰ 鉱脈（たくさん・もどる）・水は通れない/木は通れる/岩は通れない・人が重ならない・役わりの優先度・戦い方・範囲選択
            const r = await A(`(() => { try {
                const C = Colony; localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), D = Colony.DATA, out = {};
                out.time = D.DAY === 165 && D.NIGHT === 105;
                // 鉱脈: 中心から遠く・2×2・たくさん
                out.veins = st.veins.length >= 3 && st.veins.every(v => Math.hypot(v.x + 1 - c.x, v.y + 1 - c.y) >= 29 && [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => st.obj[(v.y + b) * Colony.DATA.N + v.x + a] === v.o && st.amt[(v.y + b) * Colony.DATA.N + v.x + a] >= 40));
                // 通れる・通れない
                const wi = [...st.ter.keys()].find(k => st.ter[k] === 2), ti = [...st.obj.keys()].find(k => st.obj[k] === 1), ri = [...st.obj.keys()].find(k => st.obj[k] === 3);
                out.walk = !C.walk(wi % Colony.DATA.N, Math.floor(wi / Colony.DATA.N)) && C.walk(ti % Colony.DATA.N, Math.floor(ti / Colony.DATA.N)) && !C.walk(ri % Colony.DATA.N, Math.floor(ri / Colony.DATA.N));
                // 岩はとると消える（もどらない）
                const p = st.ppl[0]; p.inv = {};
                const rk = [...st.obj.keys()].filter(k => st.obj[k] === 3).sort((a, b) => Math.hypot(a % Colony.DATA.N - c.x, Math.floor(a / Colony.DATA.N) - c.y) - Math.hypot(b % Colony.DATA.N - c.x, Math.floor(b / Colony.DATA.N) - c.y))[0];
                st.amt[rk] = 1; C.order(p, { k: 'gather', i: rk }); C.step(20); out.rock = st.obj[rk] === 0 && !st.regrow[rk];
                // 鉱脈はとりきると「かれた鉱脈」→ 日がたつともどる
                const v = st.veins[0], vi = v.y * Colony.DATA.N + v.x; p.x = v.x - 0.5; p.y = v.y + 0.5; p.eq.pick = 'cpick'; st.amt[vi] = 1; C.order(p, { k: 'gather', i: vi }); C.step(8);
                out.vein0 = st.obj[vi] === 16 && !!st.regrow[vi] && !C.walk(v.x + 1, v.y);
                for (let d = 0; d < 6; d++) C.dawn(); out.veinBack = st.obj[vi] === v.o && st.amt[vi] === D.NODE[v.o].hp;
                // 人が重ならない
                const a = st.ppl[0], b = st.ppl[1]; C.order(a, { k: 'hold', x: c.x + 2, y: c.y + 2 }); C.order(b, { k: 'hold', x: c.x + 2, y: c.y + 2 }); a.x = b.x = c.x + 2.5; a.y = b.y = c.y + 2.5; a.path = b.path = null;
                for (let k = 0; k < 30; k++) C.separate(); out.apart = Math.hypot(a.x - b.x, a.y - b.y) > 0.3 && Math.floor(a.x) === c.x + 2 && Math.floor(b.y) === c.y + 2;
                // 役わり: 押した順に優先度・Shift で同じ優先度・もう一度押すとはずす
                C.setRole(a, 'build'); C.setRole(a, 'haul'); C.setRole(a, 'mine', true);
                const r1 = JSON.stringify(C.rolesOf(a)); C.setRole(a, 'build'); const r2 = JSON.stringify(C.rolesOf(a)); C.setRole(a, 'auto');
                out.roles = r1 === '[["build"],["haul","mine"]]' && r2 === '[["haul","mine"]]' && a.role === 'auto' && JSON.stringify(C.rolesOf(a)) === '[["auto"]]';
                // 戦い方: 一番近い敵をねらう（遠くても行く）・戦わない
                C.order(a, null); a.job = null; a.path = null; a.inv = {}; a.hp = C.maxHp(a); a.sleeping = false; a.fight = 'hunt'; st.t = D.DAY + 1; const mk8 = [8, -8, 7, -7, 9, -9, 6, -6, 10, -10].find(k => C.walk(Math.floor(a.x + k), Math.floor(a.y))) || 8; st.mons.push({ id: 9999, k: 'slime', x: a.x + mk8, y: a.y, hp: 999, maxHp: 999, cd: 0, anim: 0 }); C.person(a, 0.1);
                out.hunt = !!(a.job && a.job.k === 'fight' && a.job.hunt); a.fight = 'none'; a.job = null; st.mons[st.mons.length - 1].x = a.x + 0.5; C.person(a, 0.1); out.none = !(a.job && a.job.k === 'fight'); st.mons = []; st.t = 10; a.fight = 'near';
                // ⬚ 範囲選択 → みんなに指示（ちらばって移動）
                C.layout(); C.boxSelect([0, 0], [C.W, C.H]); const n = C.selList().length;
                out.multi = n === st.ppl.length && !!C.sel.ps && /人を選んでいる/.test(C.el.panel.textContent) && !!C.el.panel.querySelector('[data-fight="hunt"]');
                C.setTool('cmd-move', { pids: C.sel.ps }); C.orderMany('cmd-move', c.x + 3, c.y - 3); const spots = new Set(st.ppl.map(q => q.cmd && q.cmd.x + ',' + q.cmd.y));
                out.spread = spots.size === st.ppl.length && st.ppl.every(q => q.cmd && q.cmd.k === 'move');
                C.close(); return JSON.stringify(out);
            } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 昼夜1.5倍・岩はとると消える・鉱脈（たくさん・もどる）・水は通れない/木は通れる・人が重ならない・役わりの優先度（Shift で同じ）・戦い方・範囲選択でみんなに指示 ' + r);
        }
        {   // 🏕 いなむ～（2026-12-04 その2）: 人を選んだまま押すだけで指示（木 → とる・地面 → 行く・もう一度押すとやめる）・🛏 休憩はいつでも・🩹 自動で休憩
            const r = await A(`(() => { try {
                const C = Colony; localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}; st.mons = []; st.t = 10; C.layout(); C.brain().ask = false; // 🩹 休憩を 聞かない（ここでは）
                const [a, b] = st.ppl, scr = (x, y) => C.toScreen(x, y);
                C.tap(...scr(a.x, a.y)); out.pick = C.sel && C.sel.p === a.id && !C.el.tb.hidden && /とる/.test(C.el.tb.textContent);
                const far = i => st.ppl.every(q => Math.hypot(q.x - (i % Colony.DATA.N + 0.5), q.y - (Math.floor(i / Colony.DATA.N) + 0.5)) > 2) && !C.bAt(i % Colony.DATA.N, Math.floor(i / Colony.DATA.N));
                const tree = [...st.obj.keys()].filter(k => st.obj[k] === 1 && far(k)).sort((p, q) => Math.hypot(p % Colony.DATA.N - a.x, Math.floor(p / Colony.DATA.N) - a.y) - Math.hypot(q % Colony.DATA.N - a.x, Math.floor(q / Colony.DATA.N) - a.y))[0];
                C.tap(...scr(tree % Colony.DATA.N + 0.5, Math.floor(tree / Colony.DATA.N) + 0.5)); out.gather = a.cmd && a.cmd.k === 'gather' && a.cmd.i === tree && C.sel && C.sel.p === a.id && !!C._mark;
                let g = null; for (let r = 3; r < 12 && !g; r++) for (let d = 0; d < 8 && !g; d++) { const x = Math.floor(c.x + Math.cos(d) * r), y = Math.floor(c.y + Math.sin(d) * r), i = y * Colony.DATA.N + x; if (C.walk(x, y) && !st.obj[i] && st.ter[i] !== 2 && far(i)) g = [x, y]; }
                C.tap(...scr(g[0] + 0.5, g[1] + 0.5)); out.move = a.cmd && a.cmd.k === 'move' && a.cmd.x === g[0] && a.cmd.y === g[1];
                C.el.tb.querySelector('[data-hint="auto"]').click(); out.auto = !a.cmd;
                C.tap(...scr(a.x, a.y)); out.unsel = !C.sel && C.el.tb.hidden;
                // 👥 何人か選んで、木を押す → みんなでとる
                C.boxSelect([0, 0], [C.W, C.H]); C.tap(...scr(tree % Colony.DATA.N + 0.5, Math.floor(tree / Colony.DATA.N) + 0.5)); out.many = st.ppl.every(q => q.cmd && q.cmd.k === 'gather') && !!C.sel.ps;
                C.sel = null; C.tab = null; C.renderPanel(); st.ppl.forEach(q => C.order(q, null));
                // 🛏 休憩: 昼でも・寝床がなくてもその場で。満タンで仕事にもどる
                st.blds.filter(x => x.type === 'bed').forEach(x => C.remove(x)); st.ppl.forEach(q => { q.bed = 0; });
                st.t = 10; a.hp = 5; C.order(a, { k: 'sleep' }); C.step(1); out.rest = a.sleeping && !a.restBed && C.statusOf(a) === '💤 休憩中';
                st.t = 10; C.step(45); out.full = !a.sleeping && !a.cmd && a.hp >= C.maxHp(a);
                // 外で休んでいて敵が近づいたら起きる
                a.hp = 5; C.order(a, { k: 'sleep' }); C.step(1); st.mons.push({ id: 9998, k: 'slime', x: a.x + 1, y: a.y, hp: 50, maxHp: 50, cd: 9, anim: 0 }); C.person(a, 0.1); out.wake = !a.sleeping && a.restCD > 0; st.mons = []; a.hp = C.maxHp(a); a.restCD = 0;
                // 🩹 自動で休憩: しない → 休まない・50% → 満タンまで休む
                st.restPct = 0; C.order(b, null); b.restCD = 0; b.hp = C.maxHp(b) * 0.4; st.t = 10; C.step(2); out.off = !b.sleeping && !(b.job && b.job.k === 'sleep');
                C.tab = 'ppl'; C.renderPanel(); C.el.panel.querySelector('[data-rest="50"]').click(); out.ui = st.restPct === 50 && !!C.el.panel.querySelector('[data-restall]');
                b.job = null; b.think = 0; st.t = 10; C.step(2); out.autoRest = b.sleeping; st.t = 10; C.step(45); out.autoFull = !b.sleeping && b.hp >= C.maxHp(b);
                // 👥 人の一覧: HPバー・持ちもの（2026-12-04）
                a.hp = C.maxHp(a) / 2; a.inv = { wood: 2, stone: 1 }; C.sel = null; C.tab = 'ppl'; C._pk = ''; C.renderPanel(); const row = C.el.panel.querySelector('.cl-person');
                const bar = row && row.querySelector('.cl-hpbar i'); out.hpbar = !!bar && Math.abs(parseFloat(bar.style.width) - 50) < 1 && /❤/.test(row.querySelector('.cl-hpbar').textContent) && !!row.querySelector('.cl-hpbar.mid');
                out.inv = !!row.querySelector('[data-item="wood"]') && /×2/.test(row.querySelector('[data-item="wood"]').textContent) && !!row.querySelector('[data-item="stone"]'); a.inv = {}; a.hp = C.maxHp(a);
                // 🔨 建築予定地を押すと「やめる？」→ やめると消える（運んだ材料はその場に）
                let spot = null; for (let r = 3; r < 14 && !spot; r++) for (let d = 0; d < 12 && !spot; d++) { const x = Math.floor(c.x + Math.cos(d) * r), y = Math.floor(c.y + Math.sin(d) * r); if (C.place('box', x, y) === '') spot = [x, y]; }
                const site = C.bAt(spot[0], spot[1]); site.got = { wood: 3 }; const piles0 = st.piles.length; C.tab = null; C.sel = null;
                C.tap(...scr(spot[0] + 0.5, spot[1] + 0.5)); out.ask = !C.el.dialog.hidden && /やめる/.test(C.el.dbody.textContent);
                C.el.dbody.querySelector('button').click(); out.cancel = !st.blds.includes(site) && st.piles.length === piles0 + 1 && C.el.dialog.hidden;
                // 建てるものを持ったまま押しても同じ
                C.place('box', spot[0], spot[1]); const site2 = C.bAt(spot[0], spot[1]); C.setTool('box'); C.tap(...scr(spot[0] + 0.5, spot[1] + 0.5)); out.askTool = !C.el.dialog.hidden && st.blds.includes(site2);
                C.el.dbody.querySelectorAll('button')[1].click(); out.keep = st.blds.includes(site2); C.setTool(null);
                // 📍 移動: 着いたら自動にもどる・「そこで待つ」は待つ（2026-12-04）
                st.ppl.forEach(q => { q.hp = C.maxHp(q); }); C.order(a, { k: 'move', x: g[0], y: g[1] }); st.t = 10; C.step(25); out.release = !a.cmd;
                C.order(a, { k: 'move', x: g[0], y: g[1], stay: true }); st.t = 10; C.step(25); out.stay = !!a.cmd && a.cmd.k === 'hold'; C.order(a, null);
                // ⬆🗑 ドラッグで囲むと、まとめてグレードアップ・こわす
                const walls = []; for (let r = 4; r < 16 && walls.length < 3; r++) for (let d = 0; d < 16 && walls.length < 3; d++) { const x = Math.floor(c.x + Math.cos(d * 0.4) * r), y = Math.floor(c.y + Math.sin(d * 0.4) * r); if (C.place('wall', x, y) === '') { const w = C.bAt(x, y); w.done = true; w.hp = w.maxHp; walls.push(w); } } C.rebuildOcc();
                const xs = walls.map(w => w.x), ys = walls.map(w => w.y), A0 = scr(Math.min(...xs) + 0.1, Math.min(...ys) + 0.1), A1 = scr(Math.max(...xs) + 0.9, Math.max(...ys) + 0.9);
                C.setTool('up'); C.areaTool(A0, A1); out.areaUp = walls.every(w => w.up && w.up.to === 'swall');
                C.setTool('del'); C.areaTool(A0, A1); out.areaAsk = !C.el.dialog.hidden && /こわす/.test(C.el.dbody.textContent) && walls.every(w => st.blds.includes(w));
                C.el.dbody.querySelector('button').click(); out.areaDel = walls.every(w => !st.blds.includes(w)); C.setTool(null);
                // 🔧 製造: みんなの装備の数・つくる数を決める
                let bench = st.blds.find(q => q.type === 'bench'); if (!bench) { for (let r = 3; r < 14 && !bench; r++) for (let d = 0; d < 12 && !bench; d++) { const x = Math.floor(c.x + Math.cos(d) * r), y = Math.floor(c.y + Math.sin(d) * r); if (C.place('bench', x, y) === '') bench = C.bAt(x, y); } bench.done = true; C.rebuildOcc(); }
                bench.q = []; C.tab = 'prod'; C._qty = {}; C._pk = ''; C.renderPanel(); const P = C.el.panel;
                out.eqsum = !!P.querySelector('.cl-eqrow[data-slot="weapon"] [data-item="wsword"]') && /👤2/.test(P.querySelector('.cl-eqrow[data-slot="weapon"] [data-item="wsword"]').textContent);
                const card = P.querySelector('.cl-rc[data-rc="spick"]'); card.querySelector('[data-q="+"]').click(); C.el.panel.querySelector('.cl-rc[data-rc="spick"] [data-q="+10"]').click();
                const card2 = C.el.panel.querySelector('.cl-rc[data-rc="spick"]'); { const g = card2.querySelector('[data-q="go"]').getBoundingClientRect(); out.goWide = g.width > g.height * 2; } /* 🔨 つくる が細い縦長にならない（2026-12-05） */ out.qtyShow = /12こ/.test(card2.querySelector('[data-q="go"]').textContent) && /👤つけている/.test(card2.textContent);
                card2.querySelector('[data-q="go"]').click(); const qq = bench.q.find(x => x.r === 'spick'); out.qty = !!qq && qq.n === 12; bench.q = []; C.tab = null; C.renderPanel();
                // 👆 だれも選んでいないとき: 木を押す → 近くのとれる人が来る・切り株を押す → 近くの人がかたづけに来る（2026-12-04）
                C.sel = null; C.tab = null; C.setTool(null); st.ppl.forEach(q => { C.order(q, null); q.hp = C.maxHp(q); });
                const t2 = [...st.obj.keys()].filter(k => st.obj[k] === 1 && far(k)).sort((p, q) => Math.hypot(p % Colony.DATA.N - c.x, Math.floor(p / Colony.DATA.N) - c.y) - Math.hypot(q % Colony.DATA.N - c.x, Math.floor(q / Colony.DATA.N) - c.y))[0];
                const near2 = st.ppl.slice().sort((p, q) => Math.hypot(p.x - t2 % Colony.DATA.N, p.y - Math.floor(t2 / Colony.DATA.N)) - Math.hypot(q.x - t2 % Colony.DATA.N, q.y - Math.floor(t2 / Colony.DATA.N)))[0];
                C.tap(...scr(t2 % Colony.DATA.N + 0.5, Math.floor(t2 / Colony.DATA.N) + 0.5)); out.call = near2.cmd && near2.cmd.k === 'gather' && near2.cmd.i === t2 && st.ppl.filter(q => q.cmd).length === 1;
                const ore = [...st.obj.keys()].find(k => st.obj[k] === 15 && far(k)); if (ore !== undefined) { st.ppl.forEach(q => C.order(q, null)); C.tap(...scr(ore % Colony.DATA.N + 0.5, Math.floor(ore / Colony.DATA.N) + 0.5)); out.noPick = st.ppl.every(q => !q.cmd); } // 魔石の鉱脈は木のつるはしではとれない
                st.ppl.forEach(q => C.order(q, null));
                const si = t2; st.obj[si] = 6; st.regrow[si] = { o: 1, d: 2 }; C.tap(...scr(si % Colony.DATA.N + 0.5, Math.floor(si / Colony.DATA.N) + 0.5)); const cl = st.ppl.find(q => q.cmd && q.cmd.k === 'clear');
                out.clearCmd = !!cl && cl.cmd.i === si; st.t = 10; C.step(25); out.cleared = st.obj[si] === 0 && !st.regrow[si] && !cl.cmd;
                st.ppl.forEach(q => C.order(q, null));
                // 🔧 建物をなおす（2026-12-05）: 建物のパネルの「🔧 なおす」→ 近くの人が来る／人を選んで、きずついた建物を押す
                let fw = null; for (let r = 4; r < 16 && !fw; r++) for (let d = 0; d < 16 && !fw; d++) { const x = Math.floor(c.x + Math.cos(d * 0.4) * r), y = Math.floor(c.y + Math.sin(d * 0.4) * r); if (C.place('wall', x, y) === '') { fw = C.bAt(x, y); fw.done = true; } } C.rebuildOcc();
                st.ppl.forEach(q => { q.hp = C.maxHp(q); }); fw.hp = 5; C.sel = { b: fw.id }; C.tab = 'sel'; C._pk = ''; C.renderPanel();
                out.bhp = !!C.el.panel.querySelector('.cl-bhp.low'); const rp = C.el.panel.querySelector('[data-cmd="repair"]'); out.repBtn = !!rp; rp.click();
                const fixer = st.ppl.find(q => q.cmd && q.cmd.k === 'repair'); out.repCmd = !!fixer && fixer.cmd.b === fw.id && st.ppl.filter(q => q.cmd).length === 1;
                st.t = 10; C.step(40); out.repaired = fw.hp === fw.maxHp && !fixer.cmd;
                C.sel = null; C.tab = null; fw.hp = 5; C.tap(...scr(a.x, a.y)); C.tap(...scr(fw.x + 0.5, fw.y + 0.5)); out.repSel = !!a.cmd && a.cmd.k === 'repair' && a.cmd.b === fw.id;
                C.remove(fw); C.rebuildOcc(); st.t = 10; C.step(1); out.repGone = !a.cmd; C.sel = null; C.tab = null; st.ppl.forEach(q => C.order(q, null));
                // 🔧 自動でなおす（2026-12-05）: おまかせの人も・少しでもきずついていたら・夜に敵がすぐ近くにいる建物はあとで
                { let w2 = null; for (let r = 4; r < 16 && !w2; r++) for (let d = 0; d < 16 && !w2; d++) { const x = Math.floor(c.x + Math.cos(d * 0.4 + 0.2) * r), y = Math.floor(c.y + Math.sin(d * 0.4 + 0.2) * r); if (C.place('wall', x, y) === '') { w2 = C.bAt(x, y); w2.done = true; } } C.rebuildOcc();
                  const roles = st.ppl.map(q => [q.role, q.pri]); st.ppl.forEach(q => { q.role = 'auto'; q.pri = null; q.hp = C.maxHp(q); C.order(q, null); });
                  w2.hp = w2.maxHp * 0.95; st.t = 10; C.step(40); out.autoRep = w2.hp === w2.maxHp;
                  st.t = Colony.DATA.DAY + 5; w2.hp = w2.maxHp * 0.5; st.mons.push({ id: 9997, k: 'slime', x: w2.x + 1.5, y: w2.y + 0.5, hp: 1e9, maxHp: 1e9, cd: 99, anim: 0 }); st.ppl.forEach(q => { q.job = null; q.path = null; q.think = 0; });
                  const fj = st.ppl.map(q => C.findJob(q)); out.noRepNear = !fj.some(j => j && j.k === 'repair' && j.b === w2.id); st.mons = [];
                  st.ppl.forEach((q, i) => { q.role = roles[i][0]; q.pri = roles[i][1]; q.job = null; }); C.remove(w2); C.rebuildOcc(); st.t = 10; }
                // 🛏 夜に家の中で「休憩」しても、満タンになったら出てくる（2026-12-05: 前は朝まで出てこなかった）
                { let hs = null; for (let r = 4; r < 18 && !hs; r++) for (let d = 0; d < 16 && !hs; d++) { const x = Math.floor(c.x + Math.cos(d * 0.4) * r), y = Math.floor(c.y + Math.sin(d * 0.4) * r); if (C.place('house', x, y) === '') { hs = C.bAt(x, y); hs.done = true; } } C.rebuildOcc();
                  st.ppl.forEach(q => C.order(q, null)); a.bed = hs.id; st.t = Colony.DATA.DAY + 2; a.hp = C.maxHp(a) * 0.5; C.order(a, { k: 'sleep' }); let sawIn = false;
                  for (let i = 0; i < 120 && !(sawIn && !a.sleeping); i++) { C.step(0.5); if (a.sleeping && C.safe(a)) sawIn = true; } out.nightIn = sawIn;
                  out.nightOut = C.isNight() && !a.sleeping && !a.cmd && a.hp >= C.maxHp(a); C.remove(hs); C.rebuildOcc(); a.bed = 0; st.t = 10; }
                // 🧪 おまかせの人も研究する
                if (!C.lab()) { let lb = null; for (let r = 3; r < 16 && !lb; r++) for (let d = 0; d < 12 && !lb; d++) { const x = Math.floor(c.x + Math.cos(d) * r), y = Math.floor(c.y + Math.sin(d) * r); if (C.place('lab', x, y) === '') lb = C.bAt(x, y); } lb.done = true; C.rebuildOcc(); }
                const roles = st.ppl.map(q => [q.role, q.pri]); st.ppl.forEach(q => { q.role = 'auto'; q.pri = null; });
                delete st.research.done.saw; st.research.cur = null; C.startResearch('saw'); st.research.got = { wood: 10 }; st.t = 10; C.step(40); out.autoRes = !!st.research.done.saw;
                st.ppl.forEach((q, i) => { q.role = roles[i][0]; q.pri = roles[i][1]; });
                // 🐛 下の案内の帯が消えない（2026-12-05）: 帯の ✕ を押す・道具を持って ✋ やめる → 消える
                C.sel = null; C.tab = null; C.setTool(null); C.renderPanel(); C.tap(...scr(a.x, a.y)); out.hintShow = !C.el.tb.hidden && C.el.tb.classList.contains('cl-hint');
                C.st.ask = null; C.st.prop = null; // 🙋 聞いていることが あると 帯に 出る（ここでは なし）
                [...C.el.tb.querySelectorAll('button')].find(x => x.textContent === '✕').click(); out.hintGone = C.el.tb.hidden && !C.sel;
                C.setTool('wall'); const quit = [...C.el.tb.querySelectorAll('button')].find(x => /やめる/.test(x.textContent)); out.toolShow = !C.el.tb.hidden && !!quit; quit.click(); out.toolGone = C.el.tb.hidden && !C.tool;
                C.setTool('wall'); C.setTool(null); out.toolGone2 = C.el.tb.hidden;
                C.sel = { p: a.id }; C.tab = 'sel'; C.renderPanel(); const rb = C.el.panel.querySelector('[data-cmd="sleep"]'); out.btn = !!rb && /休憩/.test(rb.textContent) && !rb.disabled;
                // 💾 オートセーブ（2026-12-05）: マスは短い文字で保存・読みこむと同じ・前の形も読める・ページを離れるときも保存・アカウントにも入る
                C.save(); const sv = JSON.parse(localStorage.getItem('inamu_colony')); out.b64 = typeof sv.ter === 'string' && typeof sv.obj === 'string' && typeof sv.amt === 'string' && localStorage.getItem('inamu_colony').length < 60000 * Math.pow(Colony.DATA.N / 96, 2);
                const ter0 = Array.from(st.ter).join(), obj0 = Array.from(st.obj).join(), amt0 = Array.from(st.amt).join(), nb = st.blds.length;
                out.reload = C.load() && Array.from(C.st.ter).join() === ter0 && Array.from(C.st.obj).join() === obj0 && Array.from(C.st.amt).join() === amt0 && C.st.blds.length === nb && C.st.ter instanceof Uint8Array;
                localStorage.setItem('inamu_colony', JSON.stringify(Object.assign({}, sv, { ter: Array.from(C.st.ter), obj: Array.from(C.st.obj), amt: Array.from(C.st.amt) }))); out.oldLoad = C.load() && Array.from(C.st.ter).join() === ter0;
                C.savedAt = 0; window.dispatchEvent(new Event('pagehide')); out.hideSave = C.savedAt > 0 && typeof JSON.parse(localStorage.getItem('inamu_colony')).ter === 'string';
                out.sync = !window.Account || Object.keys(Account.snapshot()).includes('inamu_colony');
                C.close(); return JSON.stringify(out);
            } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 人を選んで押すだけで指示（木 → とる・地面 → 行く・みんなでも）・帯の 🔁 自動・もう一度押すと選ぶのをやめる・🛏 休憩はいつでも（その場でも・満タンで仕事へ・敵が来たら起きる）・🩹 自動で休憩・人の一覧の HPバーと持ちもの・建築予定地を押すと やめられる・移動は着いたら自動にもどる・まとめてグレードアップ／こわす・製造でみんなの装備の数とつくる数・木を押すと近くのとれる人が来る・切り株を押すと人がかたづける・🔧 建物をなおす・おまかせの人も研究する・💾 オートセーブ・下の案内の帯が消える・製造の つくる ボタンが押せる形・自動でなおす・夜に休憩しても満タンで出てくる ' + r);
        }
        {   // 🏕 いなむ～（2026-12-04）: 正面からすれちがっても止まらない・🖱 押している間にボタンが作り直されても押せる（サイト全体）
            const r = await A(`(async () => { try {
                const C = Colony; localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}; st.mons = []; st.t = 10;
                const free = (x, y) => { for (let k = 0; k < 7; k++) if (!C.walk(x + k, y) || st.ter[y * Colony.DATA.N + x + k] === 2) return false; return true; };
                let s = null; for (let y = c.y - 14; y < c.y + 14 && !s; y++) for (let x = c.x - 14; x < c.x + 14 && !s; x++) if (free(x, y)) s = [x, y];
                const [x, y] = s, [a, b] = st.ppl; a.x = x + 0.5; a.y = y + 0.5; b.x = x + 6.5; b.y = y + 0.5;
                C.order(a, { k: 'move', x: x + 6, y, stay: true }); C.order(b, { k: 'move', x, y, stay: true }); C.step(15, 1 / 60);
                out.pass = Math.floor(a.x) === x + 6 && Math.floor(b.x) === x;
                // 6人が同じマスへ・十字にすれちがう → 最後はみんな止まる（まわりをぐるぐる回らない）
                while (st.ppl.length < 6) { st.coin += 9999; C.hire(); }
                const ok9 = (x0, y0) => { for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (!C.walk(x0 + i, y0 + j) || st.ter[(y0 + j) * Colony.DATA.N + x0 + i] === 2) return false; return true; };
                let sq = null; for (let yy = c.y - 20; yy < c.y + 20 && !sq; yy++) for (let xx = c.x - 20; xx < c.x + 20 && !sq; xx++) if (ok9(xx, yy)) sq = [xx, yy];
                const calm = () => { const P0 = st.ppl.map(q => [q.x, q.y]); let w = 0; for (let k = 0; k < 120; k++) { const P1 = st.ppl.map(q => [q.x, q.y]); C.update(1 / 60); st.ppl.forEach((q, i) => w = Math.max(w, Math.hypot(q.x - P1[i][0], q.y - P1[i][1]))); } return w < 0.01 && st.ppl.every(q => !q.path || !q.path.length); };
                if (sq) { const [X, Y] = sq; st.ppl.forEach(q => { q.job = null; q.path = null; q.cmd = null; });
                    st.ppl.forEach((q, i) => { q.x = X + (i % 3) * 4 + 0.5; q.y = Y + Math.floor(i / 3) * 8 + 0.5; C.order(q, { k: 'move', x: X + 4, y: Y + 4, stay: true }); }); C.step(12, 1 / 60); out.crowd = calm();
                    const dirs = [[0, 4, 8, 4], [8, 4, 0, 4], [4, 0, 4, 8], [4, 8, 4, 0]]; st.ppl.slice(0, 4).forEach((q, i) => { const d = dirs[i]; q.x = X + d[0] + 0.5; q.y = Y + d[1] + 0.5; C.order(q, { k: 'move', x: X + d[2], y: Y + d[3], stay: true }); });
                    st.ppl.slice(4).forEach((q, i) => { q.x = X + 1.5 + i; q.y = Y + 1.5; C.order(q, null); q.job = { k: 'idle' }; q.path = null; }); C.step(12, 1 / 60);
                    out.cross = st.ppl.slice(0, 4).every((q, i) => Math.floor(q.x) === X + dirs[i][2] && Math.floor(q.y) === Y + dirs[i][3]); }
                // ボタン: 押す → 画面が作り直される → はなす
                C.tab = 'ppl'; C.sel = null; C.renderPanel(); st.coin = 9999; const n0 = st.ppl.length;
                const btn = () => C.el.panel.querySelector('.cl-hire'), ev = (t, el, r) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse' }));
                let b0 = btn(), rc = b0.getBoundingClientRect(); ev('pointerdown', b0, rc); st.coin += 7; C.renderPanel(true); out.hold = btn() === b0; // 押している間は作り直さない
                C.renderPanel(); out.rebuilt = btn() !== b0; ev('pointerup', document.elementFromPoint(rc.left + rc.width / 2, rc.top + rc.height / 2), rc);
                await new Promise(f => setTimeout(f, 50)); out.hired = st.ppl.length === n0 + 1 && !UIPress.down;
                // ふつうに押せたときは、2回にならない
                b0 = btn(); rc = b0.getBoundingClientRect(); ev('pointerdown', b0, rc); ev('pointerup', b0, rc); b0.click(); await new Promise(f => setTimeout(f, 50)); out.once = st.ppl.length === n0 + 2;
                C.close(); return JSON.stringify(out);
            } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 正面からすれちがっても止まらない・何人で集まってもぐるぐる回らない・🖱 押している間にボタンが作り直されても押せる ' + r);
        }
        {   // 📖 ガイド: ホームの「📖 ガイド」で始まり、押して進む・次へで進む・最後まで行くと記録される
            const r = await A(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); BlockGame.close();
                const btn = document.querySelector('.home-big-btn.hb-guide'); if (!btn) return 'nobtn'; localStorage.removeItem('inamu_tut_guide'); btn.click(); await w(300);
                const out = { on: Coach.isActive() && Coach.i === 0 };
                const nx = () => document.querySelector('#coach .coach-next').click();
                const t4 = []; nx(); for (let k = 0; k < 4; k++) { nx(); await w(50); t4.push(Coach.i === k + 2 && /キング|農園|いなむ～|灯の底/.test(document.querySelector('#coach').textContent)); } nx(); await w(100); out.worlds = t4.every(Boolean); Hub.select('farm'); await w(400); out.pick = Coach.i === 7;
                nx(); nx(); await w(100); out.daily = Coach.i === 9 && !!document.querySelector('#hub-popup .daily-box'); nx(); nx(); await w(100);
                document.querySelector('#top-right .tr-skin').click(); await w(400); out.skin = Coach.i === 12; document.querySelector('#hub-popup .hub-popup-title button').click(); await w(400);
                nx(); nx(); nx(); await w(100); document.getElementById('dm-fab').click(); await w(400); out.chat = Coach.i === 17; DM.close(); await w(400);
                nx(); nx(); nx(); await w(200); out.done = !Coach.isActive() && localStorage.getItem('inamu_tut_guide') === '1';
                return JSON.stringify(out); })()`);
            ok(/"on":true,"worlds":true,"pick":true,"daily":true,"skin":true,"chat":true,"done":true/.test(r), '📖 ガイド: このサイトの全部を案内・いなむー系の4つの世界をくわしく（押して進む・次へで進む・終わると記録） ' + r);
        }
        await A(`BlockGame.close(); TowerDefense.open(); document.getElementById('td-btn-start').click(); 1`);
        await A(`(() => { const T = TowerDefense, st = T.st; st.pick = 'TRI_FIRE'; const r = T.el.canvas.getBoundingClientRect(); T.clickCanvas({ clientX: r.left + 4.5 * r.width / 16, clientY: r.top + 2.5 * r.height / 9 }); st.pick = null; T.nextWave(true); T.speed = 3; })(); 1`); await sleep(2500);
        ok(await A(`TowerDefense.st.towers.length === 1 && TowerDefense.st.wave === 1 && TowerDefense.st.enemies.length + TowerDefense.st.spawnQ.length >= 0`), 'タワーディフェンス: 塔を置いてウェーブが始まる');
        // ⚡ 軽く（2026-12-06）: 上の 字は 変わったときだけ 書きなおす・塔の 中身が 同じなら 作りなおさない
        ok(await A(`(() => { const T = TowerDefense, st = T.st, h = T.el.hud; T.draw(); const n0 = h.firstChild; T.draw(); T.draw(); const same = h.firstChild === n0 && h.textContent.includes('ウェーブ');
            st.sel = st.towers[0]; T.renderPanel(); const p0 = T.el.panel.firstChild; T.renderPanel(); const keep = T.el.panel.firstChild === p0; st.sel.lv++; T.renderPanel(); const redo = T.el.panel.firstChild !== p0; st.sel.lv--; st.sel = null; T.renderPanel();
            return same && keep && redo; })()`), 'タワーディフェンス: 上の字・塔の中身は 変わったときだけ 書きなおす（軽く）');
        ok(await A(`(() => { const T = TowerDefense; T.toSetup(); T.tab = 'gacha'; const s = T.meta(); s.coins = 2000; T.writeSave(s); const out = T.doPull(10) || T.lastPull; const s2 = T.meta(); return out.length === 10 && out.some(o => o.rar >= 2) && s2.coins === 1100 && s2.deck.length >= 5 && s2.deck.length <= 6 && document.querySelectorAll('.td-gcard').length === 10; })()`), 'キングディフェンス: 10回ガチャ（★★以上1体・デッキは6体まで）');
        ok(await A(`(() => { const T = TowerDefense, s = T.meta(); s.coins = 5000; s.units.TRI_FIRE.shards = 5; T.writeSave(s); T.tab = 'book'; T.bookSel = 'TRI_FIRE'; T.renderSetup(); T.upUnit('TRI_FIRE'); T.buyGup({ id: 'atk', max: 20, base: 120 }); const s2 = T.meta(); T.tab = 'up'; T.renderSetup(); const ups = document.querySelectorAll('.td-gup').length; T.tab = 'stage'; T.renderSetup(); return s2.units.TRI_FIRE.lv === 1 && s2.gups.atk === 1 && ups === 7 && document.querySelectorAll('.td-map').length === 10; })()`), 'キングディフェンス: ユニット強化・全体強化・タブ');
        // 👑 コインの使いみち（2026-12-07）: 🌟 覚醒・王の力
        {
            const r = await A(`(() => { const T = TowerDefense, D = T.DATA, out = {}, keep = localStorage.getItem('inamu_td_save'), $ = q => document.querySelector(q), U = Object.keys(D.UNITS), spec = (k, l, g) => D.upgradedSpec(k, l, g || {});
                out.all = U.every(k => D.AWAKE[k] && D.AWAKE[k].desc && !/[（(]/.test(D.AWAKE[k].desc)) && Object.keys(D.AWAKE).length === U.length;
                out.up = U.every(k => { const a = spec(k, 10), b = spec(k, 11), q = s => s.kind === 'block' ? s.hp : s.kind === 'aura' ? s.power : s.dmg; return b.awake && !a.awake && Math.abs(q(b) / q(a) - 1.2) < 0.01 && Object.keys(Object.assign({}, D.AWAKE[k].set, D.AWAKE[k].mul, D.AWAKE[k].add)).every(f => JSON.stringify(b[f]) !== JSON.stringify(a[f]) && b[f] === b[f]); }) && !D.UNITS.PRISM.awake && D.UNITS.PRISM.bad.length === 2 && spec('TRI_FIRE', 99).dmg === spec('TRI_FIRE', 11).dmg;
                const s = T.meta(); s.coins = 50000; s.gups = {}; s.units.TRI_FIRE = { lv: 10, shards: 12 }; s.deck = ['TRI_FIRE']; T.writeSave(s); T.tab = 'book'; T.bookSel = 'TRI_FIRE'; T.renderSetup(); out.btn = /覚醒/.test($('.td-uup').textContent) && /爆発/.test($('.td-awake').textContent); $('.td-uup').click(); { const m = T.meta(); out.buy = m.units.TRI_FIRE.lv === 11 && m.coins === 42000 && m.units.TRI_FIRE.shards === 2 && !$('.td-uup') && !!$('.td-detail.awake') && !!m.ach.awake1; T.upUnit('TRI_FIRE'); out.once = T.meta().units.TRI_FIRE.lv === 11; }
                T.tab = 'up'; T.renderSetup(); out.lock = document.querySelectorAll('.td-gup').length === 7 && !!$('.td-xup-lock'); T.buyGup(D.XUPS[0]); out.no = !T.meta().gups.xatk; { const m = T.meta(); D.GUPS.forEach(g => { m.gups[g.id] = g.max; }); T.writeSave(m); } T.renderSetup(); out.open = document.querySelectorAll('.td-gup').length === 10 && !$('.td-xup-lock'); const B = () => [...document.querySelectorAll('.td-gup-buy')].slice(7); B()[0].click(); B()[0].click(); B()[1].click(); B()[2].click(); { const m = T.meta(); out.x = m.gups.xatk === 2 && m.gups.xlife === 1 && m.gups.xthunder === 1 && m.coins === 42000 - 4000 - 5000 - 3000 - 3000; }
                const g = T.meta().gups; out.atk = Math.abs(spec('TRI_FIRE', 11, g).dmg / spec('TRI_FIRE', 11, Object.assign({}, g, { xatk: 0 })).dmg - 1.04) < 0.001; T.mapIdx = 0; T.start(); const st = T.st; out.life = st.maxLives === 15 + 10 + 1 && st.lives === st.maxLives; st.mana = 999; st.pick = 'TRI_FIRE'; T.clickCell(4.5, 2.5); out.put = st.towers.length === 1 && st.towers[0].spec.splash === 0.8; st.sel = st.towers[0]; st.pick = null; T.renderPanel(); out.panel = T.el.panel.textContent.includes('覚醒'); T.draw();
                st.wave = 0; T.spawn('normal', 9999, 2, 'fire'); const e = st.enemies[0]; e.armor = 0; e.x = 5; e.y = 5; st.aiming = 'thunder'; T.clickCell(5, 5); out.thunder = Math.abs(9999 - e.hp - 132) < 0.01; T.toSetup(); localStorage.setItem('inamu_td_save', keep); T.tab = 'stage'; T.renderSetup(); return JSON.stringify(out); })()`);
            ok(/^\{/.test(r) && !/false/.test(r), 'キング 👑 コインの使いみち: ユニットの覚醒・王の力 ' + r);
        }
        // 🔥💧🌿 属性・マップの難しさ★・前のマップをクリアすると次が開く（2026-11-29 作り直し）
        ok(await A(`(() => { const T = TowerDefense, D = T.DATA, fire = D.towerSpec('TRI_FIRE'); const s = T.meta(); s.maps = {}; T.writeSave(s); T.tab = 'stage'; T.mapIdx = 1; T.renderSetup(); const locked = document.querySelectorAll('.td-map.locked').length, sel = T.mapIdx, lv = document.getElementById('td-diffs').textContent; s.maps = { 0: { stars: 1 } }; T.writeSave(s);
            return D.elMul(fire, 'grass') === 2 && D.elMul(fire, 'water') === 0.4 && D.elMul(fire, 'dark') === 1 && D.MAPS.map(m => m.lv).join() === '1,2,3,4,5,2,3,4,5,5' && locked === 9 && sel === 0 && lv.includes('難しさ') && lv.includes('★') && T.unlocked(1) && !T.unlocked(2) && T.unlocked(5) && !T.unlocked(6) && Object.keys(D.UNITS).length === 14 && !document.querySelector('#td-diffs button'); })()`), 'キング: 属性の相性（×2・×0.4）・マップの難しさ★・クリアで次のマップが開く');
        // 🗺 仕掛けのある5つのステージ（2026-12-07）: 道が2本・置けないマス・力の石・泥・赤い道・どの道も城まで歩ける・部屋の一覧とサーバーも同じ
        {
            const r = await A(`(() => { try { const T = TowerDefense, D = T.DATA, out = {}, go = m => { T.mapIdx = m; T.start(); cancelAnimationFrame(T.raf); return T.st; };
                out.walk = D.MAPS.map((m, i) => { const st = go(i), P = new Set([...st.pathCells]); let good = st.routes.every(R => { const e = R.pts[R.pts.length - 1], z = st.pts[st.pts.length - 1]; return e.x === z.x && e.y === z.y; }); [...st.rocks, ...st.pow].forEach(c => { if (P.has(c)) good = false; }); [...st.mud, ...st.hot].forEach(c => { if (!P.has(c)) good = false; });
                    T.spawn('normal', 1e9, 0, 'fire'); T.spawn('normal', 1e9, 0, 'fire'); const L = st.lives; for (let k = 0; k < 3000 && st.enemies.length; k++) T.update(0.05); T.draw(); return good && st.lives === L - 2; }).join();
                out.walk = /^(true,){9}true$/.test(out.walk) || out.walk + false;
                { const st = go(5); for (let i = 0; i < 4; i++) T.spawn('normal', 50, 0, 'fire'); out.two = st.enemies.map(e => e.r).join() === '0,1,0,1'; for (let i = 0; i < 20; i++) T.update(0.05); out.sides = st.enemies[0].y < 3 && st.enemies[1].y > 6; }
                { const st = go(7); st.mana = 999; st.pick = 'TRI_FIRE'; T.clickCell(7.5, 2.5); out.rock = st.towers.length === 0 && st.mana === 999; T.clickCell(5.5, 3.5); out.put = st.towers.length === 1; T.update(0.05); st.pick = null; st.sel = st.towers[0]; T.renderPanel(); out.pow = st.towers[0].power === 0.5 && T.el.panel.textContent.includes('力の石') && T.el.panel.textContent.includes('攻撃 ' + Math.round(st.towers[0].spec.dmg * 1.5)); }
                { const sp = (m, d, t) => { const st = go(m); T.spawn(t || 'normal', 1e9, d, 'fire'); const e = st.enemies[0]; e.speed = 1; T.update(0.05); return Math.round((e.d - d) * 1000) / 50; }; out.mud = sp(6, 1) === 1 && sp(6, 7) === 0.6 && sp(6, 7, 'crow') === 1; out.hot = sp(8, 5) === 1.5 && sp(8, 1) === 1; }
                const s = T.meta(); s.maps = { 0: { stars: 1 }, 4: { stars: 2 } }; T.writeSave(s); out.after = T.unlocked(1) && T.unlocked(5) && T.unlocked(9) && !T.unlocked(6) && !T.unlocked(8); T.toSetup(); T.mapIdx = 5; T.renderSetup(); out.gim = document.getElementById('td-diffs').textContent.includes('2つの道'); s.maps = { 0: { stars: 1 } }; T.writeSave(s); T.mapIdx = 0; T.renderSetup();
                const L = RoomsUI.ROOM_GAMES.find(g => g.id === 'king').opts.find(o => o[0] === 'map')[1]; out.room = L.length === 10 && L.every(([i, n]) => n === D.MAPS[i].name + '★' + D.MAPS[i].lv); out.names = D.MAPS.map(m => m.name + m.lv).join('|'); return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const X = require('../server/extra-games-server'); ok(/^\{/.test(r) && !/false/.test(r), '🗺 キング: 仕掛けのある新しい5つのステージ ' + r);
            ok(/^\{/.test(r) && JSON.parse(r).names === X.MAP_JP.map((n, i) => n + X.MAP_LV[i]).join('|'), 'キング: マップの名前と難しさが サーバーと同じ');
        }
        ok(await A(`(() => { const T = TowerDefense, D = T.DATA; T.mapIdx = 0; T.start(); const st = T.st; st.mana = 999; st.pick = 'TRI_FIRE'; T.clickCell(4.5, 2.5); st.pick = null; T.nextWave(true); const els = st.spawnQ.map(q => q.el); st.sel = st.towers[0]; T.renderPanel(); const panel = document.getElementById('td-panel').textContent;
            T.spawn('normal', 100, 0, 'grass'); const e = st.enemies[st.enemies.length - 1]; T.hit(e, 10, D.towerSpec('TRI_FIRE'), null); const dmgGood = 100 - e.hp; T.spawn('normal', 100, 0, 'water'); const e2 = st.enemies[st.enemies.length - 1]; T.hit(e2, 10, D.towerSpec('TRI_FIRE'), null); const dmgBad = 100 - e2.hp; T.toSetup();
            return els.length > 0 && els.every(x => ['grass', 'fire'].includes(x)) && !panel.includes('覚醒') && panel.includes('強い') && dmgGood === 20 && dmgBad === 4 && !('awaken' in T); })()`), 'キング: 敵は全員に属性がある・弱点で2倍・苦手で0.4倍・覚醒はない');
        // 👑 中ボス・ボスの特殊能力（2026-12-04）: 👻 透明化（攻撃を受けない・ねらわれない）・🎲 属性チェンジ・💥 ユニット破壊（★2以上は★がへる）
        { const r = await A(`(() => { try { const T = TowerDefense, D = T.DATA, out = {}; T.open(); T.mapIdx = 0; T.start(); const st = T.st; st.mana = 9999; st.enemies = []; st.spawnQ = []; st.wave = 20;
            out.list = D.bossSkills('boss', 10).join() === 'ghost,shift' && D.bossSkills('boss', 30).length === 5 && D.bossSkills('mini', 20).length === 2 && D.bossSkills('normal', 20).length === 0;
            const b = T.spawn('boss', 5000, 1, 'fire'); out.has = b.sk.includes('smash') && b.sk.includes('ghost');
            b.ghostT = 2; const h0 = b.hp; T.hit(b, 500, D.towerSpec('TRI_FIRE'), null); T.damage(b, 500); out.ghost = b.hp === h0; b.ghostT = 0; T.damage(b, 500); out.ghost = out.ghost && b.hp < h0;
            Object.keys(b.skT).forEach(k => { b.skT[k] = 99; }); b.skT.shift = 0; const el0 = b.el; T.bossAct(b, 0.01); out.shift = b.el !== el0 && ['fire', 'water', 'grass', 'light', 'dark'].includes(b.el);
            const q = T.posAt(b.d); b.x = q.x; b.y = q.y;
            st.towers = [{ o: 0, key: 'TRI_FIRE', spec: D.towerSpec('TRI_FIRE'), x: Math.floor(b.x), y: Math.max(0, Math.floor(b.y) - 1), lv: 2, cd: 0, hp: 0, maxHp: 0, spent: 20, haste: 0, power: 0, recoil: 0, hitT: 0, placed: 0 }];
            const tw = st.towers[0]; b.skT.smash = 0; T.bossAct(b, 0.01); out.wind = !!b.smash && b.smash.tw === tw; T.bossAct(b, 2); out.down = tw.lv === 1 && st.towers.length === 1;
            b.skT.smash = 0; T.bossAct(b, 0.01); T.bossAct(b, 2); out.broken = st.towers.length === 0;
            b.skT.ghost = 0; T.bossAct(b, 0.01); out.ghostOn = b.ghostT > 0;
            st.towers = [{ o: 0, key: 'TRI_FIRE', spec: D.towerSpec('TRI_FIRE'), x: Math.floor(b.x), y: Math.max(0, Math.floor(b.y) - 1), lv: 1, cd: 0, hp: 0, maxHp: 0, spent: 20, haste: 0, power: 0, recoil: 0, hitT: 0, placed: 0 }];
            st.enemies = [b]; const hp1 = b.hp; Object.keys(b.skT).forEach(k => { b.skT[k] = 99; }); T.update(0.5); out.noAim = b.hp === hp1;
            T.draw && T.draw(); T.close(); return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
          ok(/^\{/.test(r) && !/false/.test(r), 'キングディフェンス: 中ボス・ボスの特殊能力（👻 透明化で攻撃を受けない・ねらわれない／🎲 属性チェンジ／💥 ユニット破壊・★2以上は★がへる）' + r); }
        await A(`TowerDefense.close(); localStorage.removeItem('inamu_idle'); IdleFarm.open(); 1`);
        await A(`(() => { const r = IdleFarm.el.scene.getBoundingClientRect(); for (let i = 0; i < 20; i++) IdleFarm.tap(r.left + 50, r.top + 50); IdleFarm.buy(0); })(); 1`);
        ok(await A(`IdleFarm.s.owned[0] === 1 && IdleFarm.rps() > 0`), '放置農園: タップしてお米をため、働き手を雇える');
        ok(await A(`(() => { const F = IdleFarm; Object.assign(F.s, { rice: 5e9, total: 5e10, owned: [50, 40, 30, 20, 10, 5, 2, 0, 0, 0], seeds: 4000, spent: 10, rebirths: 6 }); F.tick();
            F.startResearch('prod'); F.s.resCur.end = Date.now() - 1; F.tick(); const res = F.s.res.prod === 1;
            const keep = F.s.owned[0]; F.askChallenge('c4'); document.querySelector('#if-dialog-body button').click(); const fresh = F.s.chal === 'c4' && F.s.rice === 0;
            F.s.rice = 1e9; F.buyN = 0; F.buy(0); const cap = F.s.owned[0] === 10; F.s.total = 2e7; F.tick(); const won = !!F.s.chals.c4 && !F.s.chal && F.s.owned[0] === keep; F.el.dialog.hidden = true;
            const e0 = F.gainOf(1); F.askTenchi(); const ten = e0 > 5 && F.s.ears === e0 && F.s.seeds === 0 && F.s.res.prod === 1 && F.s.tenchis === 1;
            F.s.auto.reb = true; F.s.lastReb = 1; F.s.auto.rebP = 10; F.s.total = 1e11; F.tick(); const reb = F.s.rebirths === 7 && F.s.seeds > 0;
            return res && fresh && cap && won && ten && reb; })()`), '農園: 研究・チャレンジ（終わると前の農園にもどる）・天地返し・自動で転生');
        {
            const r = await A(`(() => { const F = IdleFarm; let s = F.s; const out = {};
                const c0 = s.clicks; F._taps = []; for (let i = 0; i < 35; i++) F.tap(10, 10); out.cps = s.clicks - c0;
                s.resCur = null; F.startResearch('tap'); s.resCur.end -= s.resCur.dur * 600; F.pauseResearch(); const f = s.resProg.tap; F.startResearch('tap'); out.pause = f > 0.55 && f < 0.65 && Math.abs((s.resCur.end - Date.now()) / 1000 / s.resCur.dur - (1 - f)) < 0.02; F.pauseResearch();
                s.auto.buy = true; s.auto.skipW = { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true }; s.rice = 1e12; const before = s.owned.join(); F.tick(); out.skip = s.owned.join() === before; s.auto.buy = false; s.auto.skipW = {};
                out.ach = F.ACH_LIST.length >= 124 && Meta.list('farm').some(a => a.id === 'x_rice9' && a.tier === 4);
                Object.assign(s, { tenchis: 3, ears: 1450, earsSpent: 50 }); F.tick(); const g = F.gemsAvailable(); F.doSousei(g); out.sousei = g >= 2 && F.s.gems === g && F.s.ears === 0 && F.s.souseis === 1 && F.s.res.prod === 1;
                F.spawnGolden(); out.gold = Math.abs(F.golden.v - 3.2 * Math.min(innerWidth - 16, 1000) / 11) < 0.01 && F.golden.y >= 70 && F.golden.y <= innerHeight; F.catchGolden();
                // 種もみの強化は何回でも・値段が上がる（20こ・どの段も20こ）
                s = F.s; s.seeds = 1000; const c1 = s.seeds; F.buyLay('S:sd_harvest'); const p1 = c1 - s.seeds; F.buyLay('S:sd_harvest'); const p2 = c1 - s.seeds - p1; out.perk = F.lv('S', 'sd_harvest') === 2 && p1 === 300 && p2 === 495 && F.DATA.ORDER.every(T => F.DATA.LAYERS[T].items.length === 20);
                // 天地返しは種もみを合わせて1000から（900では0）・何回しても必要な量は同じ・📈 段ごとに 段の数² 倍（天地返し ×4・創世 ×9）
                Object.assign(s, { seeds: 900, spent: 0, tenchis: 0 }); const e9 = F.earsRaw(); Object.assign(s, { seeds: 1600 }); const e0 = F.earsRaw(); s.tenchis = 5; const e1 = F.earsRaw(); out.expo = e9 === 0 && e0 === Math.floor(Math.pow(1600 / 100, 0.7)) && e1 === e0 && F.tenchiBase() === 100 && F.soushiBase() === 50;
                // チャレンジ中はキメラが来ない・追加のチャレンジ（タップできない）
                F.askChallenge('c6'); document.querySelector('#if-dialog-body button').click(); F.spawnGolden(); F.update(0.016); const k0 = s.clicks; F._taps = []; F.tap(5, 5);
                out.chal = !F.golden && F.s.chal === 'c6' && F.s.clicks === k0 && F.s.rice >= 500 && document.querySelectorAll('.if-chal').length >= 0; F.endChallenge(false); F.tab = 'chal'; F.renderPanel(true); out.chal = out.chal && document.querySelectorAll('.if-chal').length >= 15;
                return out; })()`);
            ok(r.perk, '農園: 転生の強化は6つの段に20こずつ・どれも何回でも買え、そのたびに高くなる');
            ok(r.expo, '農園: 天地返し・創世は、何回しても必要な量は同じ・段が上がるほど 段の数² 倍（放物線）');
            ok(r.chal, '農園: チャレンジは15こ・チャレンジ中はシークレットキメラが来ない');
            const r2 = await A(`(() => { const F = IdleFarm, out = {};
                // ツリーは95こ（スキルの道はなくなり、使ったスターは返る）
                const w = Meta.wallet(); const st0 = w.stars; localStorage.setItem('inamu_idle_tree', JSON.stringify({ P0: 1, P1: 1 })); F.load();
                out.tree = Meta.stars() - st0 === 9 && !JSON.parse(localStorage.getItem('inamu_idle_tree')).P0 && F.ACH_LIST.length >= 127;
                let s = F.s; Object.assign(s, { tenchis: 3, souseis: 1, rebirths: 10, chal: null, seeds: 300, spent: 0, infS: {} }); F.bump();
                // 種もみの強化を自動で
                s.auto.perk = true; s.auto.skipP = { 'S:sd_pray': true }; F.tick(); out.autoPerk = s.seeds < 300 && Object.keys(s.infS).length >= 3 && !s.infS.sd_pray; s.auto.perk = false; s.auto.skipP = {};
                // 📈 転生の必要量は何回しても同じ・段が上がるほど 段の数² 倍（放物線）
                { const r0 = s.rebirths; s.rebirths = 0; const b0 = F.rebBase(); s.rebirths = 20; const b20 = F.rebBase(); s.rebirths = r0; out.reb = b0 === 1e10 && b20 === 1e10 && F.DATA.UQ.length === 6; }
                // 天地返しのチャレンジ: 種もみも最初から・転生できる・終わるともどる
                const keepSeeds = s.seeds; F.askChallenge('t1'); document.querySelector('#if-dialog-body button').click(); s = F.s;
                out.tier = s.chal === 't1' && s.seeds === 0 && F.canReb() && !F.canTen() && F.layerOff('S');
                s.seeds = 30; F.tick(); s = F.s; out.tierWin = !s.chal && !!s.chals.t1 && s.seeds === keepSeeds && F.chalRw('seed') === 1.25; F.el.dialog.hidden = true; localStorage.setItem('inamu_idle_tree', '{}'); F._tree = null;
                return out; })()`);
            ok(r2.tree, '農園: スキルの道はなくなり（使ったスターは返る）、ツリーが95こに');
            ok(r2.autoPerk, '農園: 種もみの強化を自動で買える（くわしい設定で選べる）');
            ok(r2.reb, '農園: 転生などの必要な量は、するたびに上がらない・段ごとに ×1・×4・×9・×16・×25・×36（放物線）');
            // 🎉 イベント・♾ 無制限の強化・自動化の数・確認なしの転生
            ok(await A(`(() => { const F = IdleFarm, s = F.s, out = {}; const keepChal = s.chal; s.chal = null; F.nextEvent = Infinity; s.ev = null;
                const m0 = F.allMultRaw(); F.startEvent('harvest'); out.ev = Math.abs(F.allMultRaw() / m0 - 3) < 0.01 && !!F.evNow(); s.ev = null;
                const r0 = s.rice; F.startEvent('star'); out.star = s.rice >= r0; s.ev = null;
                s.seeds = 1000; s.spent = s.spent || 0; s.infS = {}; F.bump(); const m1 = F.allMultRaw(); F.buyLay('S:sd_sun'); out.inf = F.lv('S', 'sd_sun') === 1 && s.seeds === 997 && Math.abs(F.allMultRaw() / m1 - 1.2) < 0.001;
                s.gems = 13; s.infG = {}; F.bump(); F.buyLay('G:st_all'); out.infG = F.lv('G', 'st_all') === 1 && s.gems === 1;
                delete s.auto.tenP; s.souseis = Math.max(1, s.souseis || 0); F.tab = 'auto'; F.renderPanel(true); const b = document.querySelector('[data-pct="tenP:1"]'); if (b) b.click(); out.tenN = F.s.auto.tenP === 110;
                s.chal = keepChal; return out; })()`).then(r => r.ev && r.star && r.inf && r.infG && r.tenN), '農園: イベント（大豊作で生産×3・流れ星）・転生の強化（種もみ・宝石）・自動化の数が null にならない');
            // 🦄 キメラが同時に・🤖 自動の転生は前回の○%（1回目はしない）・🌟 特別なスキル（研究を2つ同時に・研究の予約）
            ok(await A(`(() => { const F = IdleFarm, s = F.s, out = {}; const keep = JSON.stringify(s), keepT = localStorage.getItem('inamu_idle_tree'); s.chal = null; s.ev = null;
                F.goldens.forEach(g => g.el.remove()); F.goldens = []; const gr = F.goldenRate; F.goldenRate = () => 6; F.spawnGolden(); out.multi = F.goldens.length === 3 && document.querySelectorAll('.if-goldx').length >= 3; F.catchGolden(F.goldens[1]); out.catch1 = F.goldens.length === 2; F.goldens.forEach(g => g.el.remove()); F.goldens = []; F.goldenRate = gr;
                s.auto.rebP = 100; out.first = F.autoOK(50, 0, 'rebP', 0) && F.autoOK(1, undefined, 'rebP', 0) && !F.autoOK(50, 0, 'rebP', 60) && F.autoOK(60, 0, 'rebP', 60) && !F.autoOK(0, 0, 'rebP', 0); s.auto.rebP = 150; out.pct = !F.autoOK(14, 10, 'rebP') && F.autoOK(15, 10, 'rebP');
                const t = JSON.parse(keepT || '{}'); t.sp_lab2 = 1; t.sp_labq = 1; localStorage.setItem('inamu_idle_tree', JSON.stringify(t)); F._tree = null;
                s.resCur = null; s.resMore = []; s.res = {}; s.resProg = {}; F.startResearch('prod'); F.startResearch('tap'); F.startResearch('golden'); out.two = F.activeRes().length === 2 && F.resSlots() === 2;
                s.resCur.end = Date.now() - 1; F.tick(); out.queue = F.activeRes().length === 2 && s.res.prod === 1 && F.activeRes().some(c => c.id === 'prod');
                out.tree = IdleFarm.DATA.STREE.length === 181 && IdleFarm.DATA.ROADS.length === 6 && IdleFarm.DATA.ROADS.every(R => R.nodes.length === 30);
                if (keepT === null) localStorage.removeItem('inamu_idle_tree'); else localStorage.setItem('inamu_idle_tree', keepT); F._tree = null;
                F.s = JSON.parse(keep); return JSON.stringify(out); })()`).then(r => !/false/.test(r) && /^\{/.test(r)), '農園: キメラがよく来ると同時に何体も・自動の転生は前回の○%（前回がないときは今持っている数の○%・0こでも動く）・特別なスキル（研究を2つ同時に・研究の予約）');
            // ⚙ 数字の書き方・🌙 閉じている間（種もみ なども増える・おかえりボーナス）・🌲 深い森（2026-12-03）
            ok(await A(`(() => { try { const F = IdleFarm, s = F.s, out = {}; const keep = JSON.stringify(s), keepT = localStorage.getItem('inamu_idle_tree'), keepO = localStorage.getItem('inamu_idle_opts'); s.chal = null;
                document.getElementById('if-btn-opt').click(); out.opt = !F.el.dialog.hidden && F.el.dialogBody.querySelectorAll('.if-opt').length === 2;
                F.el.dialogBody.querySelector('[data-num="sci"]').click(); s.rice = 1.234e15; F.renderPanel(true); out.sci = JSON.parse(localStorage.getItem('inamu_idle_opts')).num === 'sci';
                F.el.dialogBody.querySelector('[data-num="jp"]').click(); F.el.dialog.hidden = true;
                const t = Date.now(); F._sess = 7; s.rh = []; for (let k = 0; k < 10; k++) s.rh.push([t - (10 - k) * 60000, 100 + k * 60, 0, 0, 0, 7]);
                out.rate = Math.abs(F.rates()[0] - 1) < 1e-9; const sd = s.seeds, sa = s.seedsAll || 0; F.offline(3600);
                out.off = s.seeds - sd === Math.floor(3600 * F.awayEff()) && (s.seedsAll || 0) - sa === s.seeds - sd && F.boost.mult === 3 && /おかえりボーナス/.test(F.el.dialogBody.textContent); F.el.dialog.hidden = true; F.boost = { mult: 1, until: 0 };
                s.rh = [[t, 1, 0, 0, 0, 1], [t + 1000, 2, 0, 0, 0, 2]]; out.noRate = F.rates() === null;
                const D = F.DATA.STREE, Dt = F.DATA, road = D.filter(n => n.road === 'K').reduce((a, n) => a + n.cost, 0); out.forest = Dt.ROOT_COST + 3 * road <= Dt.LEAF_ALL && Dt.ROOT_COST + 4 * road > Dt.LEAF_ALL && D.filter(n => n.fin).length === 6;
                const tt = {}; D.forEach(n => { tt[n.id] = 1; }); localStorage.setItem('inamu_idle_tree', JSON.stringify(tt)); F._tree = null;
                out.lab4 = F.resSlots() === 4 && F.awayCapH() >= 8 + 24 && Math.abs(F.awayEff() - Math.min(5, F.eff('offE') * (1 + 0.01 * F.rl('offE')))) < 1e-9;
                if (keepT === null) localStorage.removeItem('inamu_idle_tree'); else localStorage.setItem('inamu_idle_tree', keepT); F._tree = null;
                if (keepO === null) localStorage.removeItem('inamu_idle_opts'); else localStorage.setItem('inamu_idle_opts', keepO);
                F.s = JSON.parse(keep); return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`).then(r => { if (!/^\{/.test(r) || /false/.test(r)) console.log('    ', r); return !/false/.test(r) && /^\{/.test(r); }), '農園: ⚙ 数字の書き方（1.00e○○）・閉じている間に種もみなども増える（開いている間の速さ×50%）・おかえりボーナス・スキルの道は3つまでしか最後まで行けない値段');
            // 🪐 新宇宙（4段目）・使わない通貨では強くならない
            ok(await A(`(() => { const F = IdleFarm, s = F.s, out = {}; const keep = JSON.stringify(s); F.nextEvent = Infinity; s.ev = null; s.chal = null;
                const m0 = F.allMult(); s.seeds += 1000; s.ears = (s.ears || 0) + 100; s.gems = (s.gems || 0) + 50; out.noBonus = Math.abs(F.allMult() - m0) < 1e-9;
                Object.assign(s, { souseis: 3, gems: 1300, gemsSpent: 0, infG: { st_all: 2 }, infU: {} }); F.bump(); F.tick();
                const g = F.kakeraAvailable(); F.tab = 'cosmos'; F.renderPanel(true); document.getElementById('if-btn-cosmos').click(); const n = F.s;
                out.cosmos = g === 8 && n.kakera === 8 && n.cosmos === 1 && n.gems === 0 && !(n.infG || {}).st_all && n.souseis === 3;
                const m1 = F.allMultRaw(); F.buyLay('U:co_prod'); out.uperk = F.lv('U', 'co_prod') === 1 && F.s.kakera === 5 && Math.abs(F.allMultRaw() / m1 - 9) < 0.01;
                localStorage.setItem('inamu_idle', keep); F.load(); return out; })()`).then(r => r.noBonus && r.cosmos && r.uperk), '農園: 使わない種もみ・稲穂・宝石では強くならない・新宇宙（4段目の転生）で宇宙のかけら・宇宙の強化');
            // 🍀 スキルの6つの道（2026-12-04）: 道の最後は3つまで・振り直し・特別な力。🌀 次元越え・🕳 特異点。研究20こ・Lv100。数字は単位で
            ok(await A(`(() => { try { const F = IdleFarm, s = F.s, out = {}; const keep = JSON.stringify(s), keepT = localStorage.getItem('inamu_idle_tree'), keepL = localStorage.getItem('inamu_idle_leaf'); F.nextEvent = Infinity; s.ev = null; s.chal = null;
                s.auto = Object.assign({}, s.auto, { reb: false, ten: false, sou: false, cos: false, perk: false, eup: false, sup: false, uup: false, buy: false, ups: false });
                const D = F.DATA, fins = D.STREE.filter(n => n.fin);
                const t = { root: 1 }; D.STREE.filter(n => n.road && 'KRA'.includes(n.road)).forEach(n => { t[n.id] = 1; }); D.STREE.filter(n => n.road === 'T' && !n.fin).forEach(n => { t[n.id] = 1; }); localStorage.setItem('inamu_idle_tree', JSON.stringify(t)); F._tree = null;
                out.cap = !F.treeCan(fins.find(n => n.road === 'T')) && F.treeCan(D.STREE.find(n => n.road === 'F' && n.k === 0));
                const w = JSON.parse(keepL || '{}'); w.n = 100; w.spent = 400; w.got = w.got || {}; localStorage.setItem('inamu_idle_leaf', JSON.stringify(w)); F.respec(true);
                out.respec = F.leaves() === 500 && !JSON.parse(localStorage.getItem('inamu_idle_tree')).root && F.s.respecs >= 1;
                const set = ids => { const o = {}; ids.forEach(i => { o[i] = 1; }); localStorage.setItem('inamu_idle_tree', JSON.stringify(o)); F._tree = null; };
                set(['k_chal', 'k_gift', 'f_two', 'r_god', 'a_res', 't_sand', 'h_ups']);
                s.chal = 'c1'; out.kchal = F.chimOk(); s.chal = null;
                s.total = 1e14; s.seeds = 0; s.spent = 0; s.seedFree = 0; F.bump(); F.goldens.forEach(x => x.el.remove()); F.goldens = []; F.spawnGolden(); F.catchGolden(); F.goldens.forEach(x => x.el.remove()); F.goldens = [];
                out.gift = s.seeds >= 1 && s.seedFree === s.seeds && F.seedRun() === 0;
                s.ev = { id: 'harvest', until: Date.now() + 9999 }; out.two = F.evMul('prod') === 5; s.ev = { id: 'sale', until: Date.now() + 9999 }; out.two = out.two && F.evMul('price') === 0.25; s.ev = null;
                s.res = { prod: 50 }; out.god = Math.abs(F.resTime(D.RESEARCH[0]) - D.RESEARCH[0].base * 0.7 / F.labSpeed()) < 1e-6 && D.RESEARCH.length === 20 && D.RESEARCH.every(r => r.max === 100);
                s.resCur = null; s.resMore = []; s.resProg = {}; F.tick(); out.ares = F.activeRes().length === 1;
                s.sand = 7200; F.useSand(); out.sand = s.sand === 3600 && s.sandUsed === 1;
                s.rup = { r_prod: 3 }; s.clickUps = 4; s.total = 1e14; F.doRebirth(F.seedGain(), true); out.hups = F.s !== s && F.s.rup.r_prod === 3 && F.s.clickUps === 4;
                set([]);
                let n = F.s; Object.assign(n, { cosmos: 10, kakera: 3e5, kakeraSpent: 0, infU: { co_prod: 5 }, gems: 7, crys: 0, crysAll: 0, dims: 0, sings: 0 }); F.bump();
                out.dimOpen = F.unlocked('dim') && !F.unlocked('sing') && F.crysAvailable() === 3;
                F.tab = 'dim'; F.renderPanel(true); document.getElementById('if-btn-dim').click(); n = F.s;
                out.dim = n.dims === 1 && n.crys === 3 && n.kakera === 0 && n.gems === 0 && !(n.infU || {}).co_prod && n.cosmos === 10;
                Object.assign(n, { dims: 5, crys: 30000, crysSpent: 0 }); F.bump(); out.sing = F.unlocked('sing') && F.lightAvailable() === 6; F.doSing(F.lightAvailable()); out.sing = out.sing && F.s.sings === 1 && F.s.light === 6 && F.s.crys === 0;
                F.s.seeds = 123456789; F.tab = 'seeds'; F.renderPanel(true); out.fmt = /1\.23億/.test(document.querySelector('.if-seed-big').textContent);
                out.ach = F.ACH_LIST.length === 210 && new Set(F.ACH_LIST.map(a => a[0])).size === 210;
                if (keepT === null) localStorage.removeItem('inamu_idle_tree'); else localStorage.setItem('inamu_idle_tree', keepT); F._tree = null;
                if (keepL === null) localStorage.removeItem('inamu_idle_leaf'); else localStorage.setItem('inamu_idle_leaf', keepL);
                F.tab = 'workers'; localStorage.setItem('inamu_idle', keep); F.load(); F.renderPanel(true); return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`).then(r => { if (!/^\{/.test(r) || /false/.test(r)) console.log('    ', r); return !/false/.test(r) && /^\{/.test(r); }), '農園: スキルの6つの道（最後は3つまで・振り直し・挑戦のキメラ・おみやげ・もりあがり・研究の神・自動の研究・時の砂・強化の記憶）・🌀 次元越え・🕳 特異点・研究20こLv100・数字は単位で・実績200');
            // ⬆ 強化を足した・転生以外の値段を下げた
            ok(await A(`(() => { const F = IdleFarm, s = F.s; F.nextEvent = Infinity; s.ev = null; const keep = JSON.stringify({ owned: s.owned, ups: s.ups, clickUps: s.clickUps, chal: s.chal });
                s.chal = null; s.owned = s.owned.map(() => 0); s.owned[0] = 500; s.ups = {}; s.clickUps = 3;
                const ids = F.upgrades(true).map(u => u.id); s.owned = s.owned.map(() => 0); const cp0 = F.clickPower(); s.ups.g_glove = true; const cp1 = F.clickPower();
                const cheap = F.upgrades(true).find(u => u.id === 'click').cost === 25 * Math.pow(5, 3);
                const rups = F.upgrades().filter(u => /^rup:/.test(u.id)).length === 6; s.rice = 1e4; const mr0 = F.allMultRaw(); F.buyUp('rup:r_prod'); const rup = rups && s.rup.r_prod === 1 && s.rice === 9000 && Math.abs(F.allMultRaw() / mr0 - 1.2) < 1e-9; s.rup = {};
                const o = JSON.parse(keep); Object.assign(s, { owned: o.owned, ups: o.ups, clickUps: o.clickUps, chal: o.chal });
                return ids.includes('0:500') && ids.includes('0:250') && ids.includes('g_rain') && ids.includes('g_glove') && Math.abs(cp1 / cp0 - 2) < 0.2 && cheap && rup; })()`), '農園: 強化がふえた（働き手500人までの×2・生産・タップ・キメラ・♾ 何回でも買える強化）・タップの力アップが安くなった');
            // 🎁 段ごとのしくみ（2026-12-11）: 関所はなく、転生は通貨だけでできる。苗床・天気・星座・探査・共鳴・はじまりの木
            {
                const r = await A(`(() => { try { const F = IdleFarm, D = F.DATA, out = {}; if (!F.isOpen()) F.open(); const keep = JSON.stringify(F.s); let s = F.s; s.chal = null;
                    Object.assign(s, { total: 1e14, rup: {}, owned: s.owned.map(() => 0), seeds: 0, spent: 0, seedFree: 0, rebirths: 0, tenchis: 0, souseis: 0, cosmos: 0, dims: 0, sings: 0, nae: null, sky: null, stars: 0, cons: {}, probe: null, reso: null, ring: 0, ringAt: 0 }); F.bump();
                    out.reb0 = F.seedGain() > 0 && F.canUp(0) && !F.uqOn(0); F.tab = 'seeds'; F.renderPanel(true);
                    out.lock = /苗床/.test(document.querySelector('.if-uniq').textContent) && /1回すると使える/.test(document.querySelector('.if-uniq').textContent) && !document.querySelector('.if-gate');
                    F.askRebirth(); s = F.s; out.reb = s.rebirths === 1 && F.uqOn(0);
                    s.owned[2] = 10; const r0 = F.rpsOf(2); out.nae = F.uqDo('nae', '2') && Math.abs(F.rpsOf(2) / r0 - 1) < 0.01; s.nae.t = Date.now() - 600000; out.nae10 = Math.abs(F.rpsOf(2) / r0 - 3) < 0.01;
                    F.renderPanel(true); out.naeUi = document.querySelectorAll('.if-uniq [data-uq^="nae:"]').length === 10;
                    s.tenchis = 1; F.bump(); const m0 = F.allMult(), t0 = F.clickPower(); out.sky = F.uqDo('sky', 'rain') && Math.abs(F.allMult() / m0 - 2) < 0.01 && !F.uqDo('sky', 'sun'); s.sky.at -= 61000; out.sky2 = F.uqDo('sky', 'sun') && Math.abs(F.allMult() / m0 - 0.7) < 0.01; s.sky = null;
                    s.souseis = 1; s.stars = 2; F.bump(); const m1 = F.allMult(); out.star0 = !F.uqDo('star', 'c_cow'); s.stars = 9; out.star = F.uqDo('star', 'c_cow') && s.stars === 6 && Math.abs(F.allMult() / m1 - 2) < 0.01 && !F.uqDo('star', 'c_chim') && F.uqDo('star', 'c_ear') && s.stars === 0;
                    s.starT = 599; F._stT = Date.now() - 2000; F.tick(); out.starTime = s.stars === 1;
                    s.cosmos = 1; s.lastCos = 40; s.kakera = 0; out.probe = F.uqDo('probe', '1') && !F.uqDo('probe', '0') && !F.uqDo('take', '0'); s.probe.until = Date.now() - 1; out.take = F.uqDo('take', '0') && s.kakera === 10 && !s.probe;
                    s.dims = 1; F.bump(); const g0 = F.goldenMult(); out.reso = F.uqDo('reso', 'gold') && Math.abs(F.goldenMult() / g0 - 2) < 0.01 && !F.uqDo('reso', 'prod'); s.dims = 2; out.reso2 = F.uqDo('reso', 'prod') && Math.abs(F.goldenMult() / g0 - 1) < 0.01; s.reso = null;
                    s.sings = 1; F.bump(); const f0 = F.seedF(); out.ring = F.uqDo('water', '0') && !F.uqDo('water', '0') && s.ring === 1 && Math.abs(F.seedF() / f0 - 1.05) < 1e-6;
                    F.tab = 'sing'; F.renderPanel(true); out.ringUi = /年輪 1/.test(document.querySelector('.if-uniq').textContent);
                    out.texts = [...document.querySelectorAll('.if-uniq')].every(e => !/[（）()]/.test(e.textContent));
                    localStorage.setItem('inamu_idle', keep); F.load(); return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
                ok(/^\{/.test(r) && !/false/.test(r), '農園: 🎁 関所なしで転生・段ごとのしくみ 苗床・天気・星座・探査・共鳴・はじまりの木 ' + r);
            }
            // 🔢 農園: e300 より先（2026-12-05 その3）・🗼 米の塔・お知らせは実績だけ
            {
                const r = await A(`(() => { try { const F = IdleFarm, B = F.B, out = {}; if (!F.isOpen()) F.open(); const keep = localStorage.getItem('inamu_idle'), keepL = localStorage.getItem('inamu_idle_leaf'); F.nextEvent = Infinity; F.s.ev = null;
                    const a = B.fromL(500), b = B.add(a, B.fromL(499)); out.add = B.isBig(b) && Math.abs(b.l - (500 + Math.log10(1.1))) < 1e-9 && B.add(1, 2) === 3 && B.cmp(a, 1e300) > 0 && a >= 1e52;
                    out.sub = B.sub(a, a) === 0 && B.cmp(B.sub(a, B.fromL(499)), B.fromL(499)) > 0 && B.sub(5, 9) === 0;
                    out.fmt = B.fmt(B.fromL(1234.5)) === '3.16e1234';
                    const s = F.s; s.chal = null; s.infS = Object.assign({}, s.infS, { sd_start: 400 }); F.bump(); s.rice = 0; F.applyStart(0);
                    out.start = B.isBig(s.rice) && s.rice.l >= 402 && /e40[0-9]/.test(F.DATA.KIND.startExp(400));
                    F.tick(); F.checkAch(); out.tower = F.towerLv() >= 11 && F.towerMult() >= 2.1 && !!s.ach.x_tw0 && !!s.ach.x_tw2;
                    const o0 = s.owned[0]; F.buyN = 0; F.buy(0); out.buy = s.owned[0] === o0 + 1000 && B.isBig(s.rice);
                    const lv0 = (s.rup || {}).r_prod || 0; F.buyUp('rup:r_prod'); out.rup = s.rup.r_prod === lv0 + 1;
                    s.rup.r_prod = 600; const u = F.upgrades(true).find(x => x.id === 'rup:r_prod'); out.rupCost = B.isBig(u.cost) && Math.abs(u.cost.l - (3 + 600 * Math.log10(5))) < 1;
                    const r0 = s.rice.l; F.earn(1e20); out.earn = B.isBig(s.rice) && s.rice.l === r0 && !B.isBig(s.total);
                    F.save(); const raw = JSON.parse(localStorage.getItem('inamu_idle')); out.saved = typeof raw.rice === 'string' && /^e4/.test(raw.rice) && typeof raw.bestL === 'number';
                    F.load(); out.load = B.isBig(F.s.rice) && F.s.rice.l > 400 && F.towerLv() >= 11;
                    F.tab = 'ups'; F.renderPanel(true); out.ups = /米の塔 [0-9]+段/.test(F.el.root.textContent) && !/NaN|Infinity|∞/.test(F.el.root.textContent);
                    F.tab = 'workers'; F.renderPanel(true); out.workers = !/NaN|Infinity|∞/.test(F.el.root.textContent);
                    F.tab = 'stats'; F.renderPanel(true); out.stats = /🗼 米の塔/.test(F.el.root.textContent);
                    F._tq = []; F.startEvent('fest'); F.s.ev = null; F.useSand && F.useSand(); out.quiet = F._tq.length === 0;
                    F.s.ach = Object.assign({}, F.s.ach); delete F.s.ach.rice1; F.s.allTime = Math.max(F.s.allTime, 1e4); F.checkAch(); out.achToast = F._tq.some(x => /実績/.test(x));
                    localStorage.setItem('inamu_idle', keep); if (keepL === null) localStorage.removeItem('inamu_idle_leaf'); else localStorage.setItem('inamu_idle_leaf', keepL); F.load(); F.s.ev = null; F.tab = 'workers'; F.renderPanel(true);
                    return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
                const o = /^\{/.test(r) ? JSON.parse(r) : {};
                ok(o.add && o.sub && o.fmt, '農園: 大きな数（e300 より先）のたし算・ひき算・表示 ' + r);
                ok(o.start && o.load && o.saved && o.earn, '農園: 「はじめのお米」が e300 をこえる（保存・読みこみもできる） ' + r);
                ok(o.buy && o.rup && o.rupCost && o.ups && o.workers, '農園: 大きな数のお米で働き手・強化が買える（表示がこわれない） ' + r);
                ok(o.tower && o.stats, '農園: 🗼 米の塔（一度に持ったお米で段が上がる・実績） ' + r);
                ok(o.quiet && o.achToast, '農園: お知らせは実績だけ ' + r);
            }
            // 🛤 農園: スキルの道を30こまで（2026-12-05 その4）・🍀 は実績だけ
            {
                const r = await A(`(() => { try { const F = IdleFarm, D = F.DATA, out = {}; if (!F.isOpen()) F.open(); const keep = localStorage.getItem('inamu_idle'), keepT = localStorage.getItem('inamu_idle_tree'), keepL = localStorage.getItem('inamu_idle_leaf'); F.nextEvent = Infinity; F.s.ev = null; F.s.chal = null;
                    out.shape = D.ROADS.every(R => D.STREE.filter(n => n.road === R.id).length === 30 && D.STREE.filter(n => n.road === R.id && n.fin).length === 1 && D.STREE.find(n => n.road === R.id && n.k === 29).sp) && D.EXT_NODES.length === 144 && new Set(D.STREE.map(n => n.id)).size === 181 && D.EXT_NODES.every(n => n.cost > 0 && n.desc && !/undefined|NaN/.test(n.desc));
                    const set = ids => { const o = {}; ids.forEach(i => { o[i] = 1; }); localStorage.setItem('inamu_idle_tree', JSON.stringify(o)); F._tree = null; };
                    const core = R => D.STREE.filter(n => n.road === R && !n.ext).map(n => n.id), K = D.STREE.filter(n => n.road === 'K');
                    set(['root'].concat(core('K'))); out.need = F.treeCan(K[6]) && !F.treeCan(K[7]);
                    set(['root'].concat(core('R'))); out.lock = !F.treeCan(K[6]);
                    const w = JSON.parse(keepL || '{}'); w.n = 1e9; w.got = w.got || {}; localStorage.setItem('inamu_idle_leaf', JSON.stringify(w));
                    set(['root'].concat(core('K'))); const g0 = F.eff('gold'), l0 = F.leaves(); F.buyTree(K[6].id); out.buy = F.tree(K[6].id) && Math.abs(F.eff('gold') / g0 - 1.5) < 1e-9 && l0 - F.leaves() === K[6].cost;
                    const H = D.STREE.filter(n => n.road === 'H'); set(['root'].concat(H.map(n => n.id))); out.start = F.eff('startExp') >= 42 + 16;
                    F.tab = 'tree'; F.renderPanel(true); const nodes = document.querySelectorAll('.if-tnode'); const tops = [...document.querySelectorAll('[data-tree^="kx"]')].map(b => b.getBoundingClientRect().top); out.render = nodes.length === 181 && document.querySelectorAll('.if-tnode.ext').length === 144 && tops.every((y, i) => !i || y > tops[i - 1] + 20) && document.querySelector('[data-tree="hx30"]').textContent.includes('30/30');
                    F.s.bestL = 325; const lf = F.leaves(); F.checkAch(); out.noTowerLeaf = F.leaves() >= lf && typeof F.grantTowerLeaves === 'undefined';
                    out.budget = D.ROOT_COST + 3 * D.STREE.filter(n => n.road === 'K').reduce((a, n) => a + n.cost, 0) <= D.LEAF_ALL;
                    localStorage.setItem('inamu_idle_leaf', JSON.stringify({ n: 0, earned: 20000, spent: 99999, tw: 5, got: {}, v4: 1 })); localStorage.setItem('inamu_idle_tree', JSON.stringify({ root: 1 })); F.load(); const lw = JSON.parse(localStorage.getItem('inamu_idle_leaf'));
                    out.refit = lw.v5 === 1 && !lw.tw && lw.earned === 20000 - 5 * 609 && lw.spent === D.ROOT_COST && lw.n === lw.earned - D.ROOT_COST;
                    if (keepT === null) localStorage.removeItem('inamu_idle_tree'); else localStorage.setItem('inamu_idle_tree', keepT); F._tree = null;
                    if (keepL === null) localStorage.removeItem('inamu_idle_leaf'); else localStorage.setItem('inamu_idle_leaf', keepL);
                    localStorage.setItem('inamu_idle', keep); F.load(); F.s.ev = null; F.tab = 'workers'; F.renderPanel(true);
                    return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
                const o = /^\{/.test(r) ? JSON.parse(r) : {};
                ok(o.shape && o.render, '農園: スキルの道が6本とも30こ（👑 の先に24こ・道ごとに1列で下へ） ' + r);
                ok(o.need && o.lock && o.buy && o.start, '農園: 道の先は 👑 を覚えた道だけ・覚えると力がつく ' + r);
                ok(o.noTowerLeaf && o.budget && o.refit, '農園: 🍀 は実績だけ（実績を全部とると3本を30こまで）・使った 🍀 を今の値段で数え直す ' + r);
            }
            ok(r2.tier && r2.tierWin, '農園: 天地返しのチャレンジ（種もみも最初から・転生できる・終わるともどる・ごほうび）');
            ok(r.cps === 20, `農園: タップは1秒に20回まで（${r.cps}回）`);
            ok(r.pause, '農園: 研究を中断でき、続きから進む');
            ok(r.skip, '農園: 自動化で雇わない働き手を選べる');
            ok(r.ach, '農園: むずかしい実績が100個ふえ、★の数が決まっている');
            ok(r.sousei, '農園: 創世（3段目の転生）で星の宝石がもらえ、研究は残る');
            ok(r.gold, '農園: シークレットキメラは1.6倍の速さで、ランダムな高さを横切る');
        }
        // 🏕 いなむ～: しまう場所がいっぱい → 止まらずにほかの仕事を手伝う・本当にやることがない → 時間を止めて大きく知らせる（2026-12-05 その6）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {};
                C.ASK = true; // 聞かずに かたづける・売ると この テストの 形が かわるので、ここは 前の しくみ（聞く）で
                st.t = 10; st.piles = []; st.ppl.forEach(q => { q.role = 'gather'; q.pri = { gather: 1 }; C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); });
                const fill = () => { c.inv = { stone: Colony.DATA.B.core.cap }; }; fill(); out.full = C.storeFull();
                const p = st.ppl[0]; p.inv = { wood: 3 }; out.place = C.place('box', c.x + 2, c.y) === ''; const box = st.blds.find(b => b.type === 'box');
                const j = C.findJob(p); out.help = !!j && j.help === true && j.k === 'deliver' && j.item === 'wood' && j.to === box.id;
                C.remove(box); st.piles = []; p.inv = {}; st.ppl.forEach(q => C.order(q, null));
                C.speed = 2; C.step(1); out.wait = C.speed === 2 && C.el.dialog.hidden;
                C.step(3); out.stop = C.speed === 0 && !C.el.dialog.hidden && C.el.dbody.classList.contains('cl-stop') && C.el.dbody.textContent.includes('時間を止めました') && !!C.el.dbody.querySelector('.cl-dic');
                const btn = t => [...C.el.dbody.querySelectorAll('button')].find(b => b.textContent.includes(t));
                btn('つづける').click(); C.step(5); out.once = C.speed === 2 && C.el.dialog.hidden;
                c.inv = {}; C.step(0.3); out.reset = !C._fullStop; fill(); st.ppl.forEach(q => { C.order(q, null); q.inv = {}; }); C.step(4); out.again = C.speed === 0 && !C.el.dialog.hidden;
                btn('売りに行く').click(); out.sell = C.tab === 'store' && C.speed === 2 && C.el.dialog.hidden;
                C.dialog('x', '', [['ok', () => {}]]); out.plain = !C.el.dbody.classList.contains('cl-stop'); C.el.dialog.hidden = true;
                C.ASK = false; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.full && o.place && o.help, '🏕 いなむ～: しまう場所がいっぱいでとれない人は、止まらずにほかの仕事を手伝う（持っているものを建てる場所へ運ぶ など） ' + r);
            ok(o.wait && o.stop && o.once && o.reset && o.again && o.sell && o.plain, '🏕 いなむ～: 本当にやることがないと、時間を止めて大きく知らせる（1回だけ・あいたらもとにもどる） ' + r);
        }
        // 🏕 いなむ～: 人も とばないモンスターも 水を わたれない（コウモリだけ こえる）・水の むこうの島には 出ない（2026-12-05）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, N = Colony.DATA.N;
                const ter0 = st.ter.slice(), cx = c.x + 0.5, cy = c.y + 0.5; st.ppl.forEach(q => { C.order(q, { k: 'hold', x: c.x, y: c.y + 1 }); q.x = cx; q.y = cy + 1; q.hp = C.maxHp(q); q.sleeping = false; }); const pp = st.ppl[0]; // 👾 ねらうのは 人（2026-12-07）
                for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > 5 && d < 7) st.ter[y * N + x] = 2; }
                C.flow(); const at = (x, y) => C.fdist[Math.floor(y) * N + Math.floor(x)];
                out.flowOut = at(cx + 10, cy) >= 1e9 && at(cx + 2, cy) < 1e9;
                st.mons = []; const sl = { id: 1, k: 'slime', x: cx + 10, y: cy + 0.2, hp: 999, maxHp: 999, cd: 0, anim: 0 }, bat = { id: 2, k: 'bat', x: cx - 10, y: cy, hp: 999, maxHp: 999, cd: 0, anim: 0 };
                const hp0 = st.ppl.reduce((a, q) => a + q.hp, 0); let wet = false, minD = 99;
                for (let i = 0; i < 400; i++) { C.monster(sl, 0.05); C.monster(bat, 0.05); if (C.wet(sl.x, sl.y)) wet = true; minD = Math.min(minD, Math.hypot(sl.x - cx, sl.y - cy)); }
                out.slimeDry = !wet && minD > 6; out.minD = +minD.toFixed(2) + (wet ? 1000 : 0); out.batCross = Math.hypot(bat.x - pp.x, bat.y - pp.y) < 1.3 && st.ppl.reduce((a, q) => a + q.hp, 0) < hp0; st.ppl.forEach(q => { q.hp = C.maxHp(q); q.down = false; C.order(q, null); });
                out.ppl = !C.walk(Math.floor(cx + 6), Math.floor(cy)) && C.path(cx + 10, cy, (x, y) => x === c.x + 1 && y === c.y, c.x + 1, c.y, 9000) === null && !!C.path(cx + 3, cy, (x, y) => x === c.x + 1 && y === c.y, c.x + 1, c.y, 9000);
                st.ter.set(ter0); C.flow();
                let good = 0; for (let i = 0; i < 20; i++) { C.spawn({ k: 'slime', a: i * 0.9, r: Math.random() }); const m = st.mons[st.mons.length - 1]; if (!C.wet(m.x, m.y) && at(m.x, m.y) < 1e9) good++; }
                out.spawn = good === 20; st.mons = [];
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 人も とばないモンスターも 水を わたれない・コウモリは こえる・人まで行けない島には出ない ' + r);
        }
        // 🛡 いなむ～: マップ 144・コア → 旗・夜は 👾が 人を おそう・人は 家へ 帰る（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                out.big = N === 144 && st.ter.length === 144 * 144 && c.x === 72 && D.B.core.name === '旗';
                st.t = 10; st.mons = []; st.spawnQ = []; st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); q.eq.weapon = null; q.job = null; q.path = null; });
                while (st.ppl.length < 3) C.addPerson(c.x + 0.5, c.y + 1.5);
                const at = C.fitSpot([['house', 0, 0]]); C.place('house', at[0], at[1]); const hs = st.blds[st.blds.length - 1]; hs.done = true; hs.hp = hs.maxHp; C.rebuildOcc();
                const [a, b, g] = st.ppl, ab = C.assignBeds; C.assignBeds = () => {}; st.ppl.forEach(q => { q.bed = 0; }); a.bed = hs.id; // 寝床の 数は 気にしない g.eq.weapon = 'wsword'; g.fight = 'near';
                st.t = D.DAY - 0.05; C.step(0.2); out.night = C.isNight(); st.spawnQ = []; st.mons = [];
                for (let i = 0; i < 300 && !(a.sleeping && C.safe(a)); i++) C.step(0.2);
                out.home = a.sleeping && C.safe(a) && a.shelter;
                for (let i = 0; i < 150; i++) C.step(0.2);
                out.stay = a.sleeping && a.hp >= C.maxHp(a);
                out.camp = Math.max(Math.abs(Math.floor(b.x) - c.x), Math.abs(Math.floor(b.y) - c.y)) <= 2 && !b.sleeping && (!b.job || b.job.k === 'camp');
                out.guard = Math.max(Math.abs(Math.floor(g.x) - c.x), Math.abs(Math.floor(g.y) - c.y)) <= 3 && (!g.job || (g.job.k === 'camp' && g.job.arm));
                const tg = C.monTargets(); out.targets = tg.includes(hs.y * N + hs.x) && tg.includes(Math.floor(b.y) * N + Math.floor(b.x)) && !tg.includes(Math.floor(a.y) * N + Math.floor(a.x)) || (Math.floor(a.y) * N + Math.floor(a.x) === hs.y * N + hs.x);
                const m = { id: 901, k: 'slime', x: b.x + 6, y: b.y, hp: 999, maxHp: 999, cd: 0, anim: 0 }; st.mons = [m]; C.flow();
                const dd = () => Math.min(Math.hypot(m.x - b.x, m.y - b.y), Math.hypot(m.x - g.x, m.y - g.y)), d0 = dd(); for (let i = 0; i < 40; i++) C.monster(m, 0.05); out.hunt = dd() < d0 - 0.5 || (out.hd = [d0, dd(), m.x, m.y, b.x, b.y]) && false;
                st.mons = []; st.t = D.DAY + D.NIGHT - 0.05; C.step(0.2); out.dawn = !C.isNight() && !a.sleeping && !a.shelter;
                st.ppl.forEach(q => { q.down = true; }); C.update(0.1); out.over = st.over && /みんな たおれた/.test(C.el.dialog.textContent);
                C.assignBeds = ab; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🛡 いなむ～: マップ 144・旗・夜は 家の 寝床の 人は 家で 朝まで 寝る・ない人は 旗に 集まる・👾は 外の 人と 家を ねらう・みんな たおれたら 終わり ' + r);
        }
        { // 🚩 旗の まわりが 罠で うまっても、夜は 止まらずに 近くへ 集まる（2026-12-10）
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony'); C.open(true); C.el.dialog.hidden = true; C.REPORT = false; const st = C.st, c = C.core(), D = C.DATA, out = {};
                while (st.ppl.length < 8) C.addPerson(c.x + 0.5 + (st.ppl.length % 4) * 3 - 6, c.y + 9.5 + Math.floor(st.ppl.length / 4) * 2);
                st.ppl.forEach(p => { p.eq.weapon = null; p.bed = 0; }); const ab = C.assignBeds; C.assignBeds = () => {};
                for (let y = c.y - 5; y <= c.y + 5; y++) for (let x = c.x - 5; x <= c.x + 5; x++) C.place('trap', x, y);
                st.blds.forEach(b => { if (b.type === 'trap') { b.done = true; b.hp = b.maxHp; } }); C.rebuildOcc(); C.accCache = new Map();
                const p0 = st.ppl.map(p => [p.x, p.y]); st.t = D.DAY - 3; for (let i = 0; i < 40; i++) C.step(0.1); st.spawnQ = [];
                for (let i = 0; i < 200; i++) C.step(0.1);
                const dist = p => Math.max(Math.abs(Math.floor(p.x) - c.x), Math.abs(Math.floor(p.y) - c.y));
                out.moved = st.ppl.filter((p, i) => Math.hypot(p.x - p0[i][0], p.y - p0[i][1]) > 1).length >= 5;
                out.near = st.ppl.every(p => dist(p) <= 9) || st.ppl.map(dist).join(',');
                out.goal = typeof C.campGoal(st.ppl[0], c.x, c.y, 0, 2) === 'function';
                C.assignBeds = ab; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false|"near":"/.test(r), '🚩 いなむ～: 旗の まわりが うまっても 夜は 近くへ 集まる ' + r);
        }
        // 📣 いなむ～: 司令官・班（帽子の 色・班長と 同じ 仕事・後ろに ならんで 歩く）・📜 朝の 報告（時間を 止める・⭐で くせが 変わる）（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                st.t = 10; st.mons = []; st.spawnQ = []; while (st.ppl.length < 8) C.addPerson(c.x + 0.5, c.y + 1.5);
                st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); q.role = 'gather'; q.pri = { gather: 1 }; q.job = null; q.path = null; q.x = c.x + 0.5; q.y = c.y + 1.5; });
                const v = C.squads(); out.sq = v.length === 2 && v[0].length === 5 && v[1].length === 3 && st.ppl.every(q => q.sq === (v[0].includes(q) ? 0 : 1));
                const L = v[0][0], F = v[0][1]; out.leader = C.leaderOf(F) === L && C.leaderOf(L) === L;
                // 🚶 班長が 遠くの 木へ → 班の 人は 後ろに ならぶ
                const far = [...st.obj.keys()].filter(i => st.obj[i] === 1 && st.amt[i] > 0).map(i => [i, Math.hypot(i % N - L.x, Math.floor(i / N) - L.y)]).filter(a => a[1] > 14 && a[1] < 30).sort((a, b) => a[1] - b[1])[0][0];
                L.job = { k: 'node', i: far, src: 'gather' }; C.goTo(L, C.nodeAccess(far), far % N, Math.floor(far / N));
                for (let i = 0; i < 10; i++) C.person(L, 0.1);
                F.job = null; const j = C.findJob(F); out.follow = !!j && j.fol === L.id && j.src === 'gather' && F.mar === L.id;
                F.job = j; let walked = false; const d0 = Math.hypot(F.x - L.x, F.y - L.y); for (let i = 0; i < 6; i++) { C.person(L, 0.1); C.person(F, 0.1); walked = walked || F.marW === true; } // 追いつくと 少し 待つので、とちゅうで 歩いたかを 見る
                out.march = walked && F.mar === L.id && !F.path && Math.hypot(F.x - L.x, F.y - L.y) < d0 + 1;
                // 📣 司令官が 言う（吹き出し・線）・記録
                st.ppl.forEach(q => { q.job = null; q.path = null; q.mar = 0; }); C.say = null; C.cmdLines = [];
                let said = false, lines = false; for (let i = 0; i < 60; i++) { C.step(0.5); if (C.say && /班/.test(C.say.text)) said = true; if (C.cmdLines && C.cmdLines.length) lines = true; }
                const R = C.rep(); out.say = said && lines; out.rec = R.n > 0 && R.sq[0] && Object.keys(R.sq[0].ord).length > 0 && R.tl.length > 0 && R.sq[0].walk > 0;
                out.got = Object.values(R.sq).some(S => Object.keys(S.got).length > 0);
                // 🧢 帽子を 描く（司令官も）
                C.cam = { x: c.x + 0.5, y: c.y + 0.5, z: 3 }; C.draw(); out.draw = true;
                // 📜 朝の 報告
                C.REPORT = true; st.t = D.DAY + D.NIGHT - 0.05; st.spawnQ = []; st.mons = []; C.step(0.2);
                const body = C.el.dbody; out.report = !C.el.dialog.hidden && body.classList.contains('cl-rep') && body.querySelectorAll('.cl-rp-card').length === 2 && body.querySelectorAll('.cl-rp-cell').length >= 2 && body.querySelectorAll('.cl-rp-it').length === 6 && body.querySelectorAll('.cl-rp-stars button').length === 30 && /指図/.test(body.textContent) && !!st.lastRep;
                out.stop = !C.el.dialog.hidden; // 出ている あいだは 時間が 止まる（loop は dialog が 出ていると update しない）
                // ★1〜5: 決定するまで変えられる・★1は力を入れる（+2）・★4は腕が上がる
                const pr = (k, v) => body.querySelector('.cl-rp-it[data-rate="' + k + '"] [data-star="' + v + '"]').click(), fo = C.cmdr().f; for (const k in fo) fo[k] = 0; L.sk = { build: 5 }; const b0 = L.sk.build, cap0 = C.stockCap();
                pr('gather', 5); pr('gather', 1); pr('build', 4); pr('guard', 3); out.wait = !st.lastRep.stars && !fo.gather && body.querySelectorAll('[data-rate="gather"] .on').length === 1 && /決定/.test(body.querySelector('.cl-rp-go').textContent);
                body.querySelector('.cl-rp-go').click(); out.go = C.el.dialog.hidden;
                out.rate = st.lastRep.stars.gather === 1 && st.lastRep.stars.build === 4 && st.lastRep.stars.craft === undefined && C.foc('gather') === 2 && !C.foc('build') && !C.foc('guard') && L.sk.build > b0 && C.cmdr().hist.length === 1 && C.stockCap() > cap0;
                { const all = {}; D.RATE.forEach(q => { all[q[0]] = 1; }); for (let i = 0; i < 4; i++) C.rate(st.lastRep, all); out.max = D.RATE.reduce((n, q) => n + C.foc(q[0]), 0) === D.FOC_MAX && D.RATE.every(q => C.foc(q[0]) <= 3); st.cmdr = { tr: { gc: 2, gw: 1, sk: -1 }, stars: [3] }; out.old = C.foc('gather') === 2 && C.foc('guard') === 1 && C.foc('sell') === 0 && !C.cmdr().tr; }
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '📣 いなむ～: 5人ずつの 班・班長と 同じ 仕事・後ろに ならんで 歩く・司令官の 吹き出しと 線・記録・📜 朝の 報告（班の カード・時間の 表・⭐で くせが 変わる・つづける） ' + r);
        }
        // 🙌 いなむ～: みんなで 動く（朝の 集まり・夜は 走って 帰る・敵が 来たら 横 1列・できたら ジャンプ）（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.REPORT = false; st.t = 10; st.mons = []; st.spawnQ = []; while (st.ppl.length < 6) C.addPerson(c.x + 0.5, c.y + 1.5);
                st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); q.job = null; q.path = null; q.eq.weapon = null; q.x = c.x + 0.5 + (q.id % 5) - 2; q.y = c.y + 4.5; });
                // 🙌 朝の 集まり
                st.t = D.DAY + D.NIGHT - 0.05; C.step(0.1); out.meetOn = st.meet > 0 && /集まり/.test(C.say.text);
                C.step(4); const inRing = st.ppl.filter(q => q.job && q.job.k === 'meet' && q.job.at && Math.hypot(q.x - c.x - 0.5, q.y - c.y - 0.5) < 5).length; out.ring = inRing >= 4;
                C.step(3.5); out.meetEnd = !(st.meet > 0) && st.ppl.some(q => q.jumpT > 0) && !st.ppl.some(q => q.job && q.job.k === 'meet');
                // 🏃 夜は 走って 帰る
                const a = st.ppl[0]; const day = C.speedOf(a); a.job = { k: 'camp' }; st.t = D.DAY + 1; out.run = C.running(a) && C.speedOf(a) > day * 1.3; a.job = null;
                // ⚔ 横 1列
                st.ppl.slice(0, 4).forEach(q => { q.eq.weapon = 'wsword'; q.fight = 'near'; q.job = null; q.path = null; q.x = c.x + 0.5; q.y = c.y + 1.5; });
                const m = { id: 951, k: 'slime', x: c.x + 0.5 + 14, y: c.y + 0.5, hp: 9999, maxHp: 9999, cd: 99, anim: 0, tgT: 99, tg: { x: c.x + 30, y: c.y + 0.5, i: -1 } }; st.mons = [m]; st.spawnQ = [];
                C._rally = 0; for (let i = 0; i < 40; i++) { m.x = c.x + 0.5 + 14; m.y = c.y + 0.5; C.step(0.25); }
                const arm = st.ppl.slice(0, 4);
                out.line = arm.length >= 3 && arm.every(q => q.x > c.x + 1.2 && q.x < c.x + 4.6 && Math.abs(q.y - c.y - 0.5) < 3.5) && new Set(arm.map(q => Math.floor(q.y))).size >= 3 && C._rally === st.day || (out.lineDbg = arm.map(q => [q.x.toFixed(1), q.y.toFixed(1)]).join(' ')) && false;
                st.mons = []; st.t = 10; st.ppl.forEach(q => { q.job = null; q.path = null; q.jumpT = 0; });
                // 🎉 できたら ジャンプ
                const at = C.fitSpot([['box', 0, 0]]); C.place('box', at[0], at[1]); const bx = st.blds[st.blds.length - 1]; bx.got = Object.assign({}, D.B.box.cost); bx.prog = D.B.box.work - 0.01;
                const w = st.ppl[1]; w.x = bx.x + 1.5; w.y = bx.y + 0.5; const f2 = st.ppl[2]; f2.x = bx.x - 1.5; f2.y = bx.y + 1.5; w.job = { k: 'build', b: bx.id }; C.person(w, 0.5); C.person(w, 0.5);
                out.jump = bx.done && f2.jumpT > 0 && w.jumpT > 0;
                C.draw(); C.REPORT = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🙌 いなむ～: 朝は 旗の まわりに 集まって ジャンプ・夜は 走って 帰る・敵が 来たら 戦える人は 横 1列・建物が できたら まわりの 人が ジャンプ ' + r);
        }
        // 🔗 いなむ～: 遠くへ 運ぶ ときは 班の 人が 道に ならんで リレーで 手わたす（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.REPORT = false; st.t = 10; st.mons = []; st.spawnQ = [];
                while (st.ppl.length < 5) C.addPerson(c.x + 0.5, c.y + 1.5);
                st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); q.job = null; q.path = null; q.role = 'build'; q.pri = { build: 1 }; q.x = c.x + 0.5; q.y = c.y + 1.5; q.eq.weapon = null; });
                c.inv = { wood: 60, stone: 30 }; st.blds.filter(b => b.type !== 'core').forEach(b => C.remove(b)); C.rebuildOcc();
                let spot = null; for (let r = 16; r < 24 && !spot; r++) for (let a = 0; a < 6.28 && !spot; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), y = Math.round(c.y + Math.sin(a) * r); if (!C.canPlace('house', x, y) && C.path(c.x + 0.5, c.y + 1.5, (u, v) => (u === x - 1 || u === x + 2) && v >= y && v <= y + 1, x, y, 9000)) spot = [x, y]; }
                C.place('house', spot[0], spot[1]); const box = st.blds[st.blds.length - 1]; C.rebuildOcc();
                const L = C.squads()[0][0]; const j = C.command(L); L.job = j;
                out.start = !!j && j.k === 'fetch' && (st.relays || []).length === 1 && st.ppl.filter(q => q.job && q.job.k === 'chain').length >= 2 && /リレー/.test(C.say ? C.say.text : '');
                let pass = false; for (let i = 0; i < 300 && !box.done; i++) { C.step(0.25); if (st.fx.some(f => f.k === 'pass')) pass = true; }
                out.pass = pass; out.done = box.done || ((box.got || {}).wood || 0) >= 20; out.end = !(st.relays || []).length && !st.ppl.some(q => q.job && q.job.k === 'chain');
                C.draw();
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🔗 いなむ～: 遠い 建てる 所へは 班が 道に ならんで リレーで 運ぶ（手わたしの 絵・おわると もどる） ' + r);
        }
        // 🛤 いなむ～: よく 通る マスが 道に なる・道は はやく 歩ける・保存される・朝ごとに 数は へる（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.REPORT = false; st.t = 10; st.mons = []; st.spawnQ = [];
                const a = st.ppl[0]; C.order(a, null); a.job = null; a.path = null;
                let i0 = -1; for (let r = 3; r < 10 && i0 < 0; r++) for (let d = 0; d < 8 && i0 < 0; d++) { const x = c.x + Math.round(Math.cos(d) * r), y = c.y + Math.round(Math.sin(d) * r), i = y * N + x; if (C.walk(x, y) && C.walk(x, y + 1) && !C.occ[i] && !st.obj[i] && st.ter[i] !== 2 && st.ter[i + N] === 0) i0 = i; }
                const x0 = i0 % N, y0 = (i0 - x0) / N; a.x = x0 + 0.5; a.y = y0 + 0.5; const sp0 = C.speedOf(a);
                st.trf[i0] = 27; C.tread(i0); out.road = st.ter[i0] === 4 && C.onRoad(a) && Math.abs(C.speedOf(a) / sp0 - 1.3) < 0.01;
                const t1 = st.trf[(y0 + 1) * N + x0]; a.path = [[x0, y0 + 1]]; for (let i = 0; i < 10; i++) C.person(a, 0.1); out.count = st.trf[(y0 + 1) * N + x0] === t1 + 1 || st.ter[(y0 + 1) * N + x0] !== 0;
                C.save(); C.st = null; out.load = C.load() && C.st.ter[i0] === 4 && C.st.trf instanceof Uint8Array && C.st.trf.length === N * N;
                const st2 = C.st; st2.trf[5] = 100; st2.t = D.DAY + D.NIGHT - 0.05; st2.mons = []; st2.spawnQ = []; C.step(0.1); out.decay = st2.trf[5] === 60;
                C.draw();
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🛤 いなむ～: よく 通る マスが 道に なる（1.3倍 はやい）・歩くと 数える・保存・朝に へる ' + r);
        }
        // 👀 いなむ～: 見る（欄を かくして にぎやかな 所へ・人を 押すと ついて いく）（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.REPORT = false; st.t = 10; st.mons = []; st.spawnQ = [];
                while (st.ppl.length < 6) C.addPerson(c.x + 0.5, c.y + 1.5);
                st.ppl.forEach((q, i) => { C.order(q, { k: 'hold', x: c.x + 20, y: c.y }); q.x = c.x + 20 + (i % 3) * 0.6; q.y = c.y + 0.5 + Math.floor(i / 3) * 0.6; q.working = true; });
                C.cam = { x: c.x - 20, y: c.y - 20, z: 2 };
                document.getElementById('cl-watch').click(); out.on = !!C.watch && C.el.root.classList.contains('cl-watching') && getComputedStyle(document.getElementById('cl-bar')).display === 'none' && !document.getElementById('cl-wexit').hidden;
                for (let i = 0; i < 30; i++) C.watchCam(0.2); out.hot = Math.hypot(C.cam.x - c.x - 20.6, C.cam.y - c.y - 0.8) < 3;
                const p = st.ppl[4]; p.x = c.x + 26; p.y = c.y + 6; C.watch.t = 99; for (let i = 0; i < 5; i++) C.watchCam(0.2);
                const [sx, sy] = C.toScreen(p.x, p.y - 0.2); C.tap(sx, sy); out.follow = C.watch.f === p.id;
                for (let i = 0; i < 30; i++) C.watchCam(0.2); out.cam = Math.hypot(C.cam.x - p.x, C.cam.y - p.y) < 1 && C.cam.z > 3;
                C.draw(); out.draw = true;
                document.getElementById('cl-wexit').click(); out.off = !C.watch && !C.el.root.classList.contains('cl-watching') && getComputedStyle(document.getElementById('cl-bar')).display !== 'none';
                st.ppl.forEach(q => C.order(q, null));
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '👀 いなむ～: 見る（欄が かくれる・にぎやかな 所へ・人を 押すと ついて いく・もどる） ' + r);
        }
        // 👋 いなむ～: すれちがうと 手を ふる・夜は たき火を かこむ・雨の 日は 走る（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.REPORT = false; st.t = 10; st.mons = []; st.spawnQ = [];
                while (st.ppl.length < 7) C.addPerson(c.x + 0.5, c.y + 1.5);
                st.ppl.forEach(q => { C.order(q, null); q.job = null; q.path = null; q.eq.weapon = null; q.waveT = 0; q.wvCD = 0; q.hp = C.maxHp(q); });
                const v = C.squads(), a = v[0][0], b = v[1][0]; a.x = c.x + 8.5; a.y = c.y + 8.5; b.x = c.x + 9.5; b.y = c.y + 8.5; a.path = [[c.x + 9, c.y + 9]]; b.path = [[c.x + 8, c.y + 9]];
                C.waves(); out.wave = a.waveT > 0 && b.waveT > 0; a.waveT = b.waveT = 0; C.waves(); out.cd = !(a.waveT > 0); a.path = null; b.path = null;
                st.t = D.DAY + 1; st.spawnQ = []; st.mons = []; st.ppl.forEach(q => { q.bed = 0; q.job = { k: 'camp' }; q.path = null; });
                for (let i = 0; i < 60; i++) { C.step(0.25); st.ppl.forEach(q => { q.bed = 0; }); }
                const F = C.fireAt(), around = st.ppl.filter(q => { const d = Math.max(Math.abs(Math.floor(q.x) - F.x), Math.abs(Math.floor(q.y) - F.y)); return d >= 1 && d <= 2; }).length;
                out.fire = C.fireOn() && around >= 4; C.draw();
                st.t = 10; st.ppl.forEach(q => { q.job = null; }); const sp0 = C.speedOf(a); st.rain = { d: st.day, a: 0, b: D.DAY - 5 }; out.rain = C.isRain() && C.speedOf(a) > sp0 * 1.1; C.step(0.2); out.rainEv = C.rep().ev.some(e => /雨/.test(e[1])); C.draw();
                st.t = D.DAY + D.NIGHT - 0.05; C.step(0.1); out.newDay = 'rain' in st && (st.rain === null || st.rain.d === st.day);
                { let wet = 0, bad = 0; for (let n = 0; n < 40 && !st.over; n++) { C.dawn(); C.el.dialog.hidden = true; if (st.rain) { if (st.rain.d !== st.day) bad++; st.t = (st.rain.a + st.rain.b) / 2; if (C.isRain()) wet++; } } out.newDay = out.newDay && wet > 0 && bad === 0; } // 40日の うちに 本当に ふる
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '👋 いなむ～: ちがう 班の 人と すれちがうと 手を ふる・夜は たき火を かこんで すわる・雨の 日は 走る ' + r);
        }
        // 📣 いなむ～: 端からでも帰れる・手があいた班も見回りか整列・30人まで（2026-12-07・12-08に60人から）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, N = Colony.DATA.N; C.REPORT = false; st.mons = []; st.coin = 0;
                { const a = C.regs().a, m = C.mainReg(), g = (x, y) => Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) <= 2 && C.walk(x, y); let bad = 0, n = 0; for (let i = 0; i < N * N; i += 53) { if (a[i] !== m) continue; n++; if (!C.path(i % N + 0.5, Math.floor(i / N) + 0.5, g, c.x, c.y)) bad++; } out.edge = n > 40 && bad === 0; out.n = [n, bad];
                  const p = st.ppl[0]; let far = null; for (let i = 0; i < N * N; i++) if (a[i] === m) { const d = Math.hypot(i % N - c.x, Math.floor(i / N) - c.y); if (!far || d > far[1]) far = [i, d]; }
                  const b = { id: st.nextId++, type: 'bed', x: 0, y: 0, hp: 50, maxHp: 50, done: true, prog: 1, got: {}, inv: {}, cd: 0 }, P = C.openNear(st.ppl[1], c.x + 4, c.y, 4); b.x = P[0]; b.y = P[1]; st.blds.push(b); C.rebuildOcc(); p.bed = b.id; p.x = far[0] % N + 0.5; p.y = Math.floor(far[0] / N) + 0.5; p.hp = 5; C.order(p, { k: 'sleep' }); p.think = 0; C.update(0.05); C.update(0.05); out.rest = !!p.cmd && p.cmd.k === 'sleep' && p.job && p.job.b === b.id && p.path && p.path.length > 40; C.order(p, null); p.hp = C.maxHp(p); p.x = c.x + 0.5; p.y = c.y + 2.5; p.path = null; p.job = null; }
                while (st.ppl.length < 20) C.addPerson(c.x + 0.5, c.y + 2.5);
                { const oj = C.jobOf0, os = C.autoSell; C.jobOf0 = () => null; st.t = 20; st.meet = 0; let tour = 0, line = 0, none = 0, n = 0, near = 0, tn = 0; for (let s = 0; s < 900; s++) { st.mons = []; st.t = Math.min(st.t, 120); C.update(1 / 20); if (s > 300 && s % 20 === 0) st.ppl.forEach(p => { n++; const k = C.jobCat(p.job); if (k === 'tour') { tour++; const L = C.leaderOf(p); if (L !== p) { tn++; if (Math.hypot(L.x - p.x, L.y - p.y) < 9) near++; } } else if (k === 'line') line++; else none++; }); }
                  C.jobOf0 = oj; out.drill = [tour, line, none, n, near, tn]; out.drillOk = tour > n * 0.2 && line > n * 0.2 && none < n * 0.12 && near > tn * 0.8; st.t = 20; st.ppl.forEach(p => { p.think = 0; }); C.step(6); out.back = st.ppl.filter(p => p.job && p.job.k !== 'drill').length > 10; }
                while (st.ppl.length < 29) C.addPerson(c.x + 0.5, c.y + 2.5); st.coin = 1e9; out.hire30 = C.hire() === true && st.ppl.length === 30; const c0 = st.coin; out.max = C.hire() === false && C.doHire(3) === 0 && C.autoHire() === null && st.ppl.length === 30 && st.coin === c0;
                C.tab = 'ppl'; C._pk = ''; C.renderAll(); const hb = document.querySelector('[data-hire]'); out.btn = !!hb && hb.disabled && /30人まで/.test(hb.textContent);
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep); return JSON.stringify(out); } catch (e) { return e.stack; } })()`);
            ok(/^\{/.test(r) && !/false|null/.test(r), '📣 いなむ～: 端からでも帰って休める・手があいた班は見回りか整列・雇えるのは30人まで ' + r);
        }
        // 🍲 いなむ～: 腕前・畑・鶏小屋・釣り場・台所・夕ごはん・行商人・お祭り（2026-12-08）
        {
            const r = await A(`(() => { try {
                const C = Colony, keep = localStorage.getItem('inamu_colony'), out = {}; localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; C.REPORT = false; const st = C.st, c = C.core(), D = C.DATA; Object.assign(st.research.done, { farm: 1, fish: 1, cook: 1, fest: 1, saw: 1, loom: 1 });
                const N = D.N, free = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (y + j) * N + x + i; if (!C.walk(x + i, y + j) || C.occ[q] || st.obj[q]) return false; } return true; };
                const put = (t, o) => { const w = D.B[t].w || 1, h = D.B[t].h || 1; for (let r = 3; r < 60; r++) for (let a = 0; a < 40; a++) { const x = Math.round(c.x + Math.cos(a / 40 * 6.283 + (o || 0)) * r), y = Math.round(c.y + Math.sin(a / 40 * 6.283 + (o || 0)) * r); if (!free(x, y, w, h) || C.canPlace(t, x, y)) continue; C.place(t, x, y); const b = st.blds[st.blds.length - 1]; b.done = true; b.hp = b.maxHp; b.got = {}; C.rebuildOcc(); return b; } return null; };
                st.mons = []; st.spawnQ = []; st.t = 10; const p = st.ppl[0], q = st.ppl[1], g = C.gift(p);
                // 💪 腕前: 仕事をすると上がる・得意は2倍・仕事が早くなる
                p.sk = {}; const o = D.SK.map(s => s[0]).find(k => k !== g), m0 = C.workMul(p, o); C.addSk(p, o, 12); C.addSk(p, g, 6); out.sk = C.skLv(p, o) === 1 && C.skLv(p, g) === 1 && C.workMul(p, o) > m0; C.addSk(p, o, 1e6); out.skMax = C.skLv(p, o) === 5 && /名人/.test(C.title(p));
                // 🥕 畑: 育つ → とる・🐔 鶏小屋: 朝に卵
                const F = put('field'), H = put('coop', 1), K = put('kitchen', 2); F.grow = 0; C.lifeTick(D.DAY * 0.3); out.grow = F.grow > 0.3 && F.grow < 1; F.grow = 1; const j = C.jobOf('farm', p); out.farm = !!j && j.b === F.id; C.morningLife(); out.egg = H.out.egg === 3;
                // 🎣 釣り場は水のとなりだけ
                { let dry = null, wet = null; for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { if (C.occ[y * N + x]) continue; const w = C.canPlace('dock', x, y); if (w === '' && !wet) wet = [x, y]; if (/水/.test(w) && !dry) dry = [x, y]; } out.dock = !!dry && !!wet && C.place('dock', wet[0], wet[1]) === '' && st.blds[st.blds.length - 1].wd.length === 2; }
                // 🍲 台所は自分でごはんを作る・夕方に食べると次の日まで元気
                c.inv.veg = 10; C.autoCook(); out.cook = K.q.length > 0 || !!K.batch; c.inv.meal = 5; p.fed = q.fed = 0; const w0 = C.workMul(p); C.eat(); out.eat = p.fed === st.day + 1 && c.inv.meal === 3 && (st.day++, C.workMul(p) > w0); st.day--;
                // 🛒 行商人: 買う・売る・足りないと断る
                const T = st.trader = C.newTrader(); out.deals = T.deals.length === 4; T.deals = [{ k: 'buy', item: 'iron', n: 2, coin: 50, left: 1 }, { k: 'sell', item: 'wood', n: 3, coin: 30, left: 1 }]; st.coin = 10; out.poor = !C.trade(0) && st.coin === 10; st.coin = 60; c.inv.wood = 5; out.trade = !!C.trade(0) && st.coin === 10 && c.inv.iron === 2 && !C.trade(0) && !!C.trade(1) && st.coin === 40 && c.inv.wood === 2; out.tdlg = C.openTrader() && document.querySelectorAll('[data-deal]').length === 2; C.el.dialog.hidden = true; st.trader = null;
                // 🎪 お祭り: ごちそうを1つ使う・3日に1回・終わると次の日まで元気
                put('stage', 3); out.noFeast = !C.festStart(); c.inv.feast = 2; out.fest = !!C.festStart() && c.inv.feast === 1 && !!st.fest && !C.festOk(); for (let i = 0; i < 240 && st.fest; i++) C.festStep(0.1); out.festEnd = !st.fest && p.joy === st.day + 1; st.day += 3; out.fest3 = C.festOk(); C.draw();
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep); return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false|null/.test(r), '🍲 いなむ～: 腕前・畑・卵・釣り場・台所・夕ごはん・行商人・お祭り ' + r);
        }
        // 👑 いなむ～: 都づくり（30人で開く・6つの強化・記念の建物とにぎわい・ごほうび）（2026-12-08）
        {
            const r = await A(`(() => { try {
                const C = Colony, keep = localStorage.getItem('inamu_colony'), out = {}; localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; C.REPORT = false; const st = C.st, c = C.core(), D = C.DATA; Object.assign(st.research.done, { farm: 1, fish: 1, cook: 1, fest: 1, saw: 1, loom: 1 });
                const N = D.N, free = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (y + j) * N + x + i; if (!C.walk(x + i, y + j) || C.occ[q] || st.obj[q]) return false; } return true; };
                const put = (t, o) => { const w = D.B[t].w || 1, h = D.B[t].h || 1; for (let r = 3; r < 60; r++) for (let a = 0; a < 40; a++) { const x = Math.round(c.x + Math.cos(a / 40 * 6.283 + (o || 0)) * r), y = Math.round(c.y + Math.sin(a / 40 * 6.283 + (o || 0)) * r); if (!free(x, y, w, h) || C.canPlace(t, x, y)) continue; C.place(t, x, y); const b = st.blds[st.blds.length - 1]; b.done = true; b.hp = b.maxHp; b.got = {}; C.rebuildOcc(); return b; } return null; };
                st.mons = []; st.spawnQ = []; st.t = 10; st.coin = 1e6; const p = st.ppl[0];
                out.lock = !C.cityOpen() && C.cityUp('work') === false && C.openCity() === false && !C.treat() && /30人/.test(C.place('flower', c.x + 2, c.y + 2)) && st.coin === 1e6;
                while (st.ppl.length < 30) C.addPerson(c.x + 0.5, c.y + 1.5); C.checkTown(); C.el.dialog.hidden = true; out.open = C.cityOpen();
                // 強化: 払う・効く・高くなる・10段まで
                const v = () => [C.workMul(p), C.speedOf(p), C.maxHp(p), C.city('atk'), 2 - C.city('wall'), C.capB(c)], v0 = v(); st.coin = 1000; out.pay = C.cityUp('work') && st.coin === 700 && C.cityCost('work') === 390; st.coin = 1e6; D.CITY.slice(1).forEach(q => C.cityUp(q[0])); const v1 = v(); out.work = v1.every((x, i) => x > v0[i]); out.cap = C.totalCap()[1] === C.capB(c) && C.capB(c) === 108;
                for (let i = 0; i < 9; i++) C.cityUp('work'); const k0 = st.coin; out.max = C.cityLv('work') === 10 && C.cityUp('work') === false && st.coin === k0; st.coin = 0; out.poor = C.cityUp('hp') === false && C.cityLv('hp') === 1;
                // 画面
                st.coin = 1000; C.tab = 'ppl'; C._pk = ''; C.renderAll(); document.querySelector('[data-citybtn]').click(); out.dlg = !C.el.dialog.hidden && document.querySelectorAll('[data-city]').length === 6 && document.querySelector('[data-city="work"]').disabled; document.querySelector('[data-city="walk"]').click(); out.click = C.cityLv('walk') === 2 && st.coin === 610;
                document.querySelector('[data-treat]').click(); out.treat = st.coin === 10 && p.joy === st.day + 1 && document.querySelector('[data-treat]').disabled && !C.treat(); document.querySelector('[data-mon]').click(); out.mon = C.el.dialog.hidden && C.tab === 'build' && C.bcat === 'city' && ['flower', 'statue', 'fount', 'bell', 'palace'].every(t => document.querySelector('[data-b="' + t + '"]'));
                // 記念の建物: お金で置く・やめると全部、建てたあとは半分戻る・にぎわい・こわされても建て直せる
                st.coin = 100; out.few = /お金/.test(C.place('flower', c.x + 2, c.y + 2)); st.coin = 1e5; const A0 = put('statue'); out.coin = st.coin === 1e5 - 600; C.remove(A0); out.half = st.coin === 1e5 - 300; const s1 = put('statue'); s1.done = false; C.remove(s1); out.full = st.coin === 1e5 - 300;
                st.t += 0.1; const w0 = C.workMul(p), P = put('palace', 2); st.t += 0.1; out.charm = C.charm() === 40 && C.workMul(p) > w0; for (let i = 0; i < 12; i++) put('flower', i * 0.5); st.t += 0.1; out.chN = C.charm() === 50;
                C.destroy(P); st.t += 0.1; out.break = st.blds.includes(P) && !P.done && C.charm() === 10 && C.coinWhy('flower') === ''; const k1 = st.coin; C.remove(P); out.breakHalf = st.coin === k1 + 10000;
                // 建てる人がちゃんと建てる・保存して開ける
                const X = put('bell', 4); X.done = false; X.prog = 0; let n = 0; while (!X.done && n++ < 3000) { st.t = 60; st.mons = []; C.update(0.1); C.el.dialog.hidden = true; } out.build = X.done; C.draw(); C.save(); C.load(); out.save = C.cityLv('work') === 10 && C.st.blds.some(b => b.type === 'bell');
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep); return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false|null/.test(r), '👑 いなむ～: 都づくり（30人で開く・6つの強化・記念の建物・にぎわい・ごほうび・返金・保存） ' + r);
        }
        // 🏘 いなむ～: 人が10・20・30人になると 名前と 旗が 変わる（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.REPORT = false; st.t = 10; st.mons = []; st.spawnQ = [];
                const nm0 = C.townName(), col0 = C.flagCol(); out.vil = /村$/.test(nm0) && !(st.tlv > 0);
                while (st.ppl.length < 9) C.addPerson(c.x + 0.5, c.y + 1.5); out.not = C.checkTown() === false;
                C.addPerson(c.x + 0.5, c.y + 1.5); out.up = C.checkTown() === true && st.tlv === 1 && /町$/.test(C.townName()) && C.flagCol() !== col0 && !C.el.dialog.hidden && /町に なった/.test(C.el.dbody.textContent);
                C.el.dialog.hidden = true; out.once = C.checkTown() === false; C.renderTop(); out.top = C.el.res.textContent.includes(C.townName());
                while (st.ppl.length < 30) C.addPerson(c.x + 0.5, c.y + 1.5); C.checkTown(); out.city = [...C.el.dbody.querySelectorAll('button')].some(b => /都づくり/.test(b.textContent)); out.miyako = st.tlv === 3 && /都$/.test(C.townName()); C.el.dialog.hidden = true; C.draw();
                C.REPORT = true; C.el.dialog.hidden = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏘 いなむ～: 10人で町・30人で都（名前と 旗の 色と 星・大きく 知らせる・1回だけ） ' + r);
        }
        // 🏘 いなむ～: ほかの人の 町を 見る（一覧 → 見る 画面で 動く・自分の 町と 保存は そのまま・もどる）（2026-12-07）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.REPORT = false; st.coin = 777; C.save(); const mine = localStorage.getItem('inamu_colony');
                // 見本の 町（自分の 町を 作りかえた もの）
                const o = JSON.parse(mine); o.coin = 5; o.day = 6; o.seed = 3; o.tlv = 1; o.ppl = o.ppl.concat(o.ppl.map((p, i) => Object.assign({}, p, { id: 900 + i, x: p.x + 1 }))); const raw = JSON.stringify(o);
                C.tab = 'info'; C._pk = ''; C.renderPanel(); out.btn = [...C.el.panel.querySelectorAll('button')].some(b => /ほかの 町/.test(b.textContent));
                C.onServer({ type: 'town_list', ok: true, list: [{ pid: 'p1', name: 'まちぬし', day: 6, ppl: 4, tlv: 1, seed: 3 }] });
                out.list = !C.el.dialog.hidden && C.el.dbody.classList.contains('cl-towns') && /まちぬし/.test(C.el.dbody.textContent) && /町/.test(C.el.dbody.textContent);
                C.onServer({ type: 'town_data', ok: true, pid: 'p1', name: 'まちぬし', raw });
                out.visit = !!C.visit && C.st !== st && C.st.coin === 5 && C.el.dialog.hidden && !!C.watch && C.el.root.classList.contains('cl-watching') && document.getElementById('cl-wexit').textContent.includes('自分の 町');
                C.step(20); C.st.t = D.DAY + D.NIGHT - 0.05; C.step(0.2); out.run = C.st.day === 7; C.draw();
                out.noSave = C.save() === false && localStorage.getItem('inamu_colony') === mine;
                C.onServer({ type: 'town_data', ok: false, text: 'この 町は 見られない' }); out.bad = C.visitTown('{bad', 'x') === false && !!C.visit;
                document.getElementById('cl-wexit').click(); out.back = !C.visit && C.st === st && st.coin === 777 && !C.watch;
                out.saveAgain = C.save() === true;
                C.REPORT = true; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏘 いなむ～: ほかの人の 町の 一覧 → 見る 画面で 動く（保存しない）→ 自分の 町へ もどる ' + r);
        }
        // 🗺 いなむ～: 行けない 所の 建物に 同じ 指図を くりかえさない（水の 向こう）・ほかの 建物は できる・とじこめられた 人は 出る・同じ ことばを つづけて 言わない
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'), oc = C.command; localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, N = C.DATA.N;
                st.t = 5; st.meet = 0; st.mons = []; while (st.ppl.length < 5) C.addPerson(c.x + 0.5, c.y + 1.5);
                for (let y = c.y - 14; y <= c.y + 14; y++) for (let x = c.x - 14; x <= c.x + 14; x++) { const i = y * N + x; if (!C.occ[i]) { st.obj[i] = 0; st.ter[i] = 0; } }
                const W0 = [c.x + 9, c.y], ring = (cx, cy, r, f) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r) f(y * N + x); };
                const water = [...Array(5).keys()].find(v => { const i = (c.y + 9) * N + c.x, o = st.ter[i]; st.ter[i] = v; const w = !C.walk(c.x, c.y + 9); st.ter[i] = o; return w; }); out.water = water !== undefined;
                ring(W0[0], W0[1], 3, i => { st.ter[i] = water; }); C.rebuildOcc();
                c.inv = { wood: 60, stone: 30 }; out.put = C.place('box', W0[0], W0[1]) === '' && C.place('box', c.x - 5, c.y) === '';
                const bad = st.blds.find(b => b.x === W0[0] && b.type === 'box'), good = st.blds.find(b => b.x === c.x - 5 && b.type === 'box');
                out.noWay = C.noWay(bad) && !C.noWay(good) && C.access(bad).size > 0;
                bad.got = Object.assign({}, C.DATA.B.box.cost); // 材料は そろっている（前は ここで「建てる」を 1秒ごとに 出しつづけた）
                let toBad = 0; const says = []; C.command = function (p) { const s0 = this.say, j = oc.call(this, p); if (j && (j.b === bad.id || j.to === bad.id)) toBad++; if (this.say && this.say !== s0) says.push([st.t, this.say.text]); return j; };
                C.step(60); C.command = oc; out.toBad = toBad === 0; out.good = good.done && !bad.done; out.warn = bad.nw === true;
                out.say = says.every((a, i) => !says.slice(i + 1).some(b => b[1] === a[1] && b[0] - a[0] < 19.9));
                ring(W0[0], W0[1], 3, i => { st.ter[i] = 0; }); C.rebuildOcc(); st.t = 20; C.step(50); out.open = bad.done; // 道が できたら 建てる
                const q = st.ppl[0]; ring(c.x, c.y + 9, 2, i => { st.ter[i] = water; st.obj[i] = 0; }); C.rebuildOcc(); C.order(q, null); q.job = null; q.path = null; q.x = c.x + 0.5; q.y = c.y + 9.5; st.t = 20; const t0 = C.regAt(q.x, q.y) !== C.mainReg(); C.step(5); out.trap = t0 && C.regAt(q.x, q.y) === C.mainReg();
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.water && o.put && o.noWay && o.toBad && o.good && o.warn && o.say && o.open && o.trap, '🗺 いなむ～: 行けない 建物に 同じ 指図を くりかえさない・ほかは できる・道が できたら 建てる・とじこめられたら 出る・同じ ことばを つづけて 言わない ' + r);
        }
        // 🏕 いなむ～: 製造の材料が たりないと、人が自分で とりに行く・作るもの（布 など）は 作る順番に 自分で入れる（2026-12-05）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA;
                st.t = 10; st.mons = []; st.piles = []; C.stores().forEach(b => { b.inv = {}; }); st.ppl.forEach(q => { q.role = 'craft'; q.pri = { craft: 1 }; C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); });
                if (!st.blds.some(b => b.type === 'bench')) { C.place('bench', c.x + 3, c.y - 3); const b0 = st.blds.find(b => b.type === 'bench'); b0.done = true; b0.hp = b0.maxHp; C.rebuildOcc(); }
                const bench = st.blds.find(b => b.type === 'bench'), p = st.ppl[0], c0 = st.stats.crafted;
                C.queueCraft(bench, 'waxe', 1); C.step(0.5);
                out.lack = (C.lacks().wood || 0) >= 3; const j = C.findJob(p); out.go = !!j && j.k === 'node' && j.lack === 'wood' && st.obj[j.i] === 1;
                const g = st.ppl[1]; g.role = 'gather'; g.pri = { gather: 1 }; C.order(g, null); bench.q = [{ r: 'bagS', n: 1 }]; bench.batch = null;
                const fill = o => { C.stores().forEach(b => { b.inv = {}; }); c.inv = Object.assign({}, o); st.ppl.forEach(q => { q.inv = {}; }); C.step(0.05); };
                fill({ wood: 25, stone: 25, coal: 25 }); C.step(0.2); const jg = C.findJob(g); out.gatherFiber = !!jg && jg.lack === 'fiber' && st.obj[jg.i] === 2 && C.craftFirst().first === 'craft';
                // 🧠 製造か 採取か（2026-12-06）: ふだんの材料が すくないと 採取を先に・1つだけなら 半分ずつ・建てるのに いるなら 製造を先に・製造の人は いつも とりに行く
                fill({}); const cfG = C.craftFirst(), jn = C.findJob(g); out.cfGather = !!cfG && cfG.first === 'gather' && !(jn && jn.lack) && C.logs.some(t => t.startsWith('🧠') && t.includes('採取を 先に'));
                p.role = 'craft'; p.pri = { craft: 1 }; const jc = C.findJob(p); out.crafterGoes = !!jc && jc.lack === 'fiber';
                const tab0 = C.tab; C.tab = 'prod'; C.sel = null; C.renderAll(); const note = document.querySelector('.cl-cf'); out.note = !!note && note.dataset.first === 'gather' && note.textContent.includes('採取を 先に'); C.tab = tab0; C.renderAll();
                fill({ wood: 25, stone: 25 }); const cfH = C.craftFirst(), jh = C.findJob(g); out.cfHalf = !!cfH && cfH.first === 'half' && (g.id % 2 ? !(jh && jh.lack) : !!(jh && jh.lack));
                fill({}); bench.q = [{ r: 'bagS', n: 1, auto: true }]; bench.batch = null; C.step(0.2); const cfB = C.craftFirst(), jb = C.findJob(g); out.cfBuild = !!cfB && cfB.first === 'craft' && cfB.why === '建てるのに いる' && !!jb && jb.lack === 'fiber';
                bench.q = []; bench.batch = null; C.queueCraft(bench, 'waxe', 1); g.role = 'craft'; g.pri = { craft: 1 };
                C.step(60); out.made = st.stats.crafted > c0;
                const rl = !!st.research.done.loom; st.research.done.loom = true; out.placeLoom = C.place('loom', c.x - 3, c.y + 3) || 'ok'; const loom = st.blds.find(b => b.type === 'loom'); loom.done = true; loom.hp = loom.maxHp; C.rebuildOcc();
                C.stores().forEach(b => { b.inv = {}; }); C.queueCraft(loom, 'shirt', 1); C.step(0.3); const g0 = Object.assign({}, (loom.batch || {}).got);
                C.step(1.2); out.cloth = loom.q[0].r === 'cloth' && loom.q[0].auto && loom.q[0].n === 4 && loom.q[1].r === 'shirt';
                C.step(1.2); out.once = loom.q.filter(q => q.r === 'cloth').length === 1;
                st.blds.filter(b => b.type === 'loom' || b.type === 'bench').forEach(b => C.remove(b)); st.piles = []; if (!rl) delete st.research.done.loom;
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 製造の材料が たりないと 人が自分で とりに行く・製造か 採取か 自分で 決める・布 などは 作る順番に 自分で入れる ' + r);
        }
        // 🏕 いなむ～: 🏹 弓も つける・🌑 暗やみの敵は 見えない・⚔ 敵を押すと 1人ずつ 向かう／長押しで 全員（2026-12-05）
        {
            const r = await A(`(async () => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA;
                st.t = 10; st.mons = []; st.piles = []; C.stores().forEach(b => { b.inv = {}; }); st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); q.eq.weapon = 'ssword'; });
                const p = st.ppl[0]; c.inv = { bow: 1 }; const j = C.findJob(p); out.bow = !!j && j.k === 'equip' && j.item === 'bow';
                c.inv = { bow: 1 }; p.eq.weapon = 'isword'; const j2 = C.findJob(p); out.noDown = !(j2 && j2.k === 'equip'); c.inv = { ibow: 1 }; const j3 = C.findJob(p); out.ibow = !!j3 && j3.k === 'equip' && j3.item === 'ibow'; c.inv = {}; p.eq.weapon = 'ssword';
                // 🌑 夜: 光の外の敵は 見えない
                st.t = D.DAY + 5; const far = { id: 801, k: 'slime', x: c.x + 0.5 + 25, y: c.y + 0.5, hp: 999, maxHp: 999, cd: 0, anim: 0 };
                st.ppl.forEach(q => { q.x = c.x + 0.5 + (q.id % 3) - 1; q.y = c.y + 2.5; });
                const near = { id: 802, k: 'slime', x: c.x + 0.5 + 4, y: c.y + 0.5 - 2, hp: 999, maxHp: 999, cd: 0, anim: 0 }; st.mons = [far, near];
                out.dark = !C.seenMon(far) && C.seenMon(near); st.t = 10; out.day = C.seenMon(far); st.t = D.DAY + 5;
                const fm = { id: 803, k: 'slime', x: near.x, y: near.y, hp: 9, maxHp: 9, cd: 0, anim: 0 }; C.fadeMon(fm, 0.1); const v1 = fm.vis; fm.x = far.x; C.fadeMon(fm, 0.5); const v2 = fm.vis; C.fadeMon(fm, 1); out.fade = v1 === 1 && v2 > 0.3 && v2 < 0.8 && fm.vis === 0;
                out.wide = C.seenMon({ id: 804, k: 'slime', x: c.x + 0.5 + 9, y: c.y + 0.5, hp: 1, maxHp: 1 });
                // ⚔ 押すと 1人ずつ・暗やみの敵は 押せない
                C.cam.x = near.x; C.cam.y = near.y; C.cam.z = 2; const on = m => st.ppl.filter(q => q.cmd && q.cmd.k === 'attack' && q.cmd.m === m.id).length;
                let [sx, sy] = C.toScreen(near.x, near.y); C.tap(sx, sy); out.tap1 = on(near) === 1; C.tap(sx, sy); out.tap2 = on(near) === 2;
                const p1 = st.ppl.find(q => q.cmd && q.cmd.m === near.id); const jf = C.findJob(p1); out.job = !!jf && jf.k === 'fight' && jf.m === near.id;
                C.cam.x = far.x; C.cam.y = far.y; [sx, sy] = C.toScreen(far.x, far.y); C.tap(sx, sy); out.darkNo = on(far) === 0;
                // 長押し → 全員
                C.cam.x = near.x; C.cam.y = near.y; [sx, sy] = C.toScreen(near.x, near.y); const cv = C.el.cv, R = cv.getBoundingClientRect(), ev = (t) => new PointerEvent(t, { clientX: R.left + sx, clientY: R.top + sy, button: 0, pointerId: 5, bubbles: true });
                st.ppl.forEach(q => C.order(q, null)); cv.dispatchEvent(ev('pointerdown')); await new Promise(f => setTimeout(f, 600)); cv.dispatchEvent(ev('pointerup'));
                out.all = on(near) === st.ppl.filter(q => !q.down).length && st.ppl.length > 1;
                near.hp = 0; st.mons = [far]; C.findJob(p1); out.clear = !p1.cmd;
                st.mons = []; st.t = 10; st.ppl.forEach(q => C.order(q, null));
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 弓も つける・暗やみの敵は 見えない・敵を押すと 1人ずつ 向かう／長押しで 全員 ' + r);
        }
        // 🏕 いなむ～: 🧠 頭の良さ（指示を見て学ぶ・Lv1 で 指示が なくても動く・建てた形を おぼえて Lv3 で 自分で建てる）（2026-12-05）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA;
                st.t = 10; st.mons = []; st.piles = []; st.brain = null; st.iq = 0; st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.hp = C.maxHp(q); q.role = 'auto'; q.pri = {}; });
                C.stores().forEach(b => { b.inv = {}; }); c.inv = { wood: 25, stone: 25, fiber: 20, coal: 5 };
                const p = st.ppl[0], q2 = st.ppl[1]; out.lv0 = C.iqLv(p) === 0;
                // 指示を見て 学ぶ: 石炭の岩を とらせる
                const coal = [...st.obj.keys()].filter(i => st.obj[i] === 8).sort((a, b) => Math.hypot(a % Colony.DATA.N - c.x, (a / Colony.DATA.N | 0) - c.y) - Math.hypot(b % Colony.DATA.N - c.x, (b / Colony.DATA.N | 0) - c.y))[0];
                for (let i = 0; i < 4; i++) C.order(p, { k: 'gather', i: coal }); C.order(p, null);
                const k = C.sit(); out.learn = (st.brain.acts[k] || {})['g:coal'] === 4 && C.iqLv(p) >= 1 && st.iq >= 8;
                // 指示が なくても 学んだことを する（Lv0 の人は しない）
                st.iq = 10; const sp = { equip: 1 }; const jp = C.habitJob(p, 2); out.habit = !!jp && jp.k === 'node' && st.obj[jp.i] === 8 && jp.smart;
                // 建てた形を おぼえる → Lv3 で 自分で建てる
                st.research.done.saw = true; const fake = (list) => { C._rec = null; list.forEach(([t, x, y]) => C.learnPlace(t, x, y)); C.flushRec(); };
                fake([['wall', 0, 0], ['wall', 1, 0], ['wall', 2, 0]]); fake([['wall', 10, 5], ['wall', 11, 5], ['wall', 12, 5]]);
                const tp = st.brain.tpl.find(t => t.items.length === 3); out.tpl = !!tp && tp.n === 2 && tp.items.every(([t, dx, dy], i) => t === 'wall' && dx === i && dy === 0);
                C.brain().ask = false; st.iq = 60; const nb = st.blds.length; out.build = C.autoBuild() === true && st.blds.length === nb + 3 && st.blds.slice(-3).every(b => b.ai && b.type === 'wall' && !b.done);
                out.once = C.autoBuild() === false;
                st.iq = 10; st.blds.filter(b => b.ai).forEach(b => C.remove(b)); out.lowNo = C.autoBuild() === false; st.blds.filter(b => b.ai).forEach(b => C.remove(b));
                // 🧠 しつけ（2026-12-06）: 建てる前に 聞く・✅で 建てて 👍・すぐ こわすと 👎・❌で 👎 と その場所を さける・夜を こえると 👍・だめ は 建てない・設計図・0より下は わすれる
                const q0 = st.brain.tpl.find(t => t.items.length === 3); out.delOnce = q0.s === 1; // 3こ こわしても 👎 は 1回
                // 🕐 時と まわりを 軽く おぼえる（2026-12-06）: 昼の どのころ・何日目・まわりの 木・岩・水・建物・コアからの 遠さ。ちがう ころには 建てない
                out.ctx = q0.cn === 2 && !!q0.env && typeof q0.env.dist === 'number' && q0.tod <= 0.1 && q0.last === st.day;
                st.iq = 60; q0.s = 2; st.t = 150; out.timeNo = C.autoBuild() === false && !st.prop; st.t = 10;
                { const sp = C.fitSpot([['bed', 0, 0], ['bed', 1, 0], ['bed', 2, 0]]); [0, 1, 2].forEach(i => C.place('bed', sp[0] + i, sp[1])); const beds = st.blds.slice(-3);
                  const tq = { id: 999, items: [['wall', 0, 0]], n: 1, s: 3 }; C.learnCtx(tq, sp[0] + 1, sp[1] + 1); const at = C.fitSpot(tq.items, tq);
                  out.near = tq.env.b.life === 3 && !!at && Math.abs(at[0] - (sp[0] + 1)) <= 3 && Math.abs(at[1] - sp[1]) <= 3; beds.forEach(b => C.remove(b)); }
                C.brain().ask = true; st.iq = 60; q0.s = 2; const nb2 = st.blds.length;
                out.ask = C.autoBuild() === true && !!st.prop && st.prop.q === q0.id && st.blds.length === nb2;
                { const fav = C.favDir(q0), o = C.octOf(st.prop.x + 1.5, st.prop.y + 0.5), d = Math.abs(o - fav); out.dir = fav >= 0 && Math.min(d, 8 - d) <= 1; }
                C.tab = null; C.sel = null; C._hk = null; C.renderHint(); out.askUi = !!document.querySelector('#cl-toolbar[data-prop] [data-ans="yes"]') && /建てて いい/.test(C.el.tb.textContent);
                const P1 = Object.assign({}, st.prop); out.yes = C.propAns(true) && !st.prop && st.blds.length === nb2 + 3 && st.blds.slice(-3).every(b => b.tq === q0.id && b.ai && b.y === P1.y) && q0.s === 3;
                st.blds.filter(b => b.tq === q0.id).forEach(b => C.remove(b)); out.delBad = q0.s === 2;
                C.autoBuild(); const P2 = Object.assign({}, st.prop); C.propAns(false); out.no = !st.prop && q0.s === 0 && q0.bad.length === 1;
                q0.s = 2; out.avoid = C.autoBuild() === true && Math.max(Math.abs(st.prop.x - P2.x), Math.abs(st.prop.y - P2.y)) > 2;
                C.propAns(true); st.blds.filter(b => b.tq === q0.id).forEach(b => { b.done = true; }); const s3 = q0.s; C.dawn(); out.night = q0.s === s3 + 1 && st.blds.filter(b => b.tq === q0.id).every(b => b.aiOk);
                st.blds.filter(b => b.tq).forEach(b => C.remove(b)); out.noPen = q0.s === s3 + 1;
                q0.ok = false; out.deny = C.autoBuild() === false && !st.prop; q0.ok = true;
                const bq = C.makeBp([{ type: 'wall', x: 40, y: 40 }, { type: 'door', x: 41, y: 40 }, { type: 'wall', x: 42, y: 40 }]);
                out.bp = !!bq && bq.bp && bq.s === 3 && bq.n === 0 && JSON.stringify(bq.items) === '[["wall",0,0],["door",1,0],["wall",2,0]]' && C.tab === 'brain';
                // 2026-12-06「人に 建築を できないように」: 自分で 建てるのは やめた → しつけの 画面に 形の 一覧・設計図・建てて いい？ は 出ない・ふだんは autoBuild を よばない
                st.prop = { q: bq.id, x: 40, y: 40, by: p.id, age: 0 }; C._pk = ''; C.renderPanel(); out.noTpl = !document.querySelector('#cl-panel .cl-tpl') && !document.querySelector('#cl-panel [data-bp]') && !document.querySelector('#cl-panel .cl-prop') && !/設計図/.test(document.getElementById('cl-panel').textContent);
                C.update(0.1); out.noProp = !st.prop; C._abT = 0; const nb3 = st.blds.length; for (let i = 0; i < 20; i++) C.update(0.7); out.noSelf = !st.prop && !st.blds.slice(nb3).some(b => b.ai);
                out.askOff = !document.querySelector('#cl-panel [data-ask]') && !document.querySelector('#cl-panel .cl-trust'); // 2026-12-06 して いい？は 消した
                out.tab = !!document.querySelector('#cl-bar [data-t="brain"]') && !!document.querySelector('#cl-panel .cl-iqcan');
                q0.s = 0; C.tplScore(q0.id, -1, 'test'); out.forget = !st.brain.tpl.includes(q0) && st.brain.tpl.includes(bq);
                bq.ok = true; C.tplScore(bq.id, -5, 'test'); out.bpKeep = st.brain.tpl.includes(bq) && bq.ok === false && bq.s === 0;
                C.tab = null; C._pk = ''; C.renderPanel();
                // 夜を こえると かしこく・かしこいと 少し はやい
                const i0 = st.iq || 0; C.dawn(); out.dawn = st.iq > i0; st.iq = 300; out.fast = Math.abs(C.workMul(p) / C.workMul() - 1.21) < 0.001;
                // 人の画面に 頭の良さ
                C.sel = { p: p.id }; C.tab = 'sel'; C._pk = ''; C.renderPanel(); out.panel = !!document.querySelector('.cl-iq') && document.querySelector('.cl-iq').textContent.includes('頭の良さ Lv7');
                C.tab = 'brain'; C._pk = ''; C.renderPanel(); const cr = [...document.querySelectorAll('#cl-panel .cl-iqrow')]; out.can = cr.length === 3 && cr.every(r => r.classList.contains('on')) && cr[2].textContent.includes('+21%') && !/自分で 建てる/.test(cr.map(r => r.textContent).join()); // 🧠 いま できること（Lv7）
                st.iq = 30; C._pk = ''; C.renderPanel(); const cr2 = [...document.querySelectorAll('#cl-panel .cl-iqrow')]; out.can2 = cr2.filter(r => r.classList.contains('on')).length === 2 && cr2[1].textContent.includes('🔒'); st.iq = 300; C.tab = null;
                C.save(); out.save = JSON.parse(localStorage.getItem('inamu_colony')).brain.tpl.length >= 1 && C.load() && C.st.iq === 300;
                C.sel = null; C.tab = null; C.st.brain = null; C.st.iq = 0;
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 🧠 頭の良さ・指示を見て学ぶ・指示が なくても 動く・建てた形を おぼえて 自分で建てる・夜を こえると かしこく ' + r);
        }
        // 🔧 いなむ～（2026-12-06「ぜんぜん製造をしてくれません・必要なものを判断してくれない・塊と個の建築」）: 建てるのに いる 板を 自分で 作って 建てる・たりない 材料を 先に とる・ひとつの 建物も おぼえる
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {};
                st.t = 10; st.mons = []; st.spawnQ = []; st.brain = null; st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.role = 'auto'; q.pri = {}; q.job = null; q.path = null; q.hp = C.maxHp(q); });
                C.stores().forEach(b => { b.inv = {}; }); c.inv = { wood: 30, stone: 10, cloth: 4, fiber: 30, coal: 30 };
                st.research.done.saw = true; st.research.done.bunk = true; st.research.done.kiln = true;
                const at = C.fitSpot([['saw', 0, 0]]); C.place('saw', at[0], at[1]); const saw = st.blds[st.blds.length - 1]; saw.done = true; saw.hp = saw.maxHp; C.rebuildOcc();
                const at2 = C.fitSpot([['bunk', 0, 0]]); C.place('bunk', at2[0], at2[1]); const bunk = st.blds[st.blds.length - 1];
                out.lack = (C.lacks().plank || 0) === 4; C.autoCraft(); out.queued = saw.q.some(q => q.r === 'plank' && q.auto);
                for (let k = 0; k < 60 * 120 && !bunk.done; k++) C.update(1 / 60);
                out.built = bunk.done; out.day = !C.isNight(); // しまう場所が いっぱいでも 作った 板を そのまま 運ぶ
                // たりない 材料を 先に: 石が ない・かまどを 建てる → おまかせの人は 岩へ
                st.blds.filter(b => b.type !== 'core').forEach(b => C.remove(b)); st.piles = []; C.stores().forEach(b => { b.inv = {}; }); c.inv = { wood: 20, fiber: 5, coal: 5 }; st.ppl.forEach(q => { q.inv = {}; q.job = null; });
                const at3 = C.fitSpot([['kiln', 0, 0]]); C.place('kiln', at3[0], at3[1]); const p = st.ppl[0];
                const j = C.jobOf('need', p); out.need = !!j && j.lack === 'stone'; const jg = C.jobOf('gather', p); out.gatherSkip = !jg || jg.lack !== 'stone';
                // ひとつの 建物も おぼえる（壁など なぞって 置くもの は ひとつでは おぼえない）
                st.brain = null; C._rec = null; C.learnPlace('bed', 5, 5); C.flushRec();
                out.one = C.brain().tpl.some(q => q.items.length === 1 && q.items[0][0] === 'bed');
                C.learnPlace('wall', 20, 20); C.learnPlace('wall', 21, 20); C.learnPlace('bed', 22, 20); C.flushRec();
                const T = C.brain().tpl; out.both = T.some(q => q.items.length === 3) && T.find(q => q.items.length === 1 && q.items[0][0] === 'bed').n === 2 && !T.some(q => q.items.length === 1 && q.items[0][0] === 'wall');
                out.wantBed = !!C.wantOne('bed'); // 2回 建てたのに 0こ → また 建てる
                st.brain = null; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 建てるのに いる 板を 自分で 作って 建てる・たりない 材料を 先に とる・ひとつの 建物も おぼえる ' + r);
        }
        // 🧰 いなむ～（2026-12-06「人が一応すべてできるように・木は要らないのにずっと木を取って・グレードアップや建築をしてくれない」）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {};
                C.ASK = true; st.t = 10; st.mons = []; st.spawnQ = []; st.piles = []; st.brain = null; st.blds.filter(b => b.type !== 'core').forEach(b => C.remove(b)); st.piles = [];
                st.ppl.forEach(q => { C.order(q, null); q.inv = {}; q.role = 'gather'; q.pri = { gather: 1 }; q.job = null; q.path = null; q.hp = C.maxHp(q); });
                C.stores().forEach(b => { b.inv = {}; }); c.inv = { wood: 60, fiber: 30, stone: 10 }; const p = st.ppl[0];
                // いらないものは とらない（木も 繊維も たりている・しまう場所が いっぱい）
                out.noGather = C.jobOf('gather', p) === null && C.jobOf('need', p) === null;
                // だれの 役わりにも ない 建てる・研究は みんなが する
                const u = C.uncovered(); out.uncovered = u.includes('build') && u.includes('deliverB') && u.includes('research') && u.includes('craft');
                const at = C.fitSpot([['swall', 0, 0]]); C.place('swall', at[0], at[1]); const sw = st.blds[st.blds.length - 1];
                const j = C.findJob(p); out.help = !!j && j.k === 'fetch' && j.item === 'stone' && j.to === sw.id;
                // 手が いっぱいで しまえない → その場に おいて 運ぶ
                p.inv = { fiber: C.capP(p) }; const j2 = C.jobOf('deliverB', p); out.drop = !!j2 && j2.k === 'fetch' && j2.item === 'stone' && !Object.keys(p.inv).length && st.piles.some(q => q.inv.fiber > 0);
                p.inv = {}; st.piles = []; st.ppl.forEach(q => { q.job = null; q.path = null; });
                for (let k = 0; k < 60 * 60 && !sw.done; k++) C.update(1 / 60);
                out.built = sw.done && (c.inv.wood || 0) <= 60;
                // 🗡 武器・防具・道具を 自分で 作る（2026-12-06）: いちばん よわい 人より 強くて、材料が そろっているものを 1つずつ
                st.blds.filter(b => b.type !== 'core').forEach(b => C.remove(b)); st.piles = []; C.stores().forEach(b => { b.inv = {}; }); c.inv = { wood: 10, stone: 10 }; st.ppl.forEach(q => { q.eq.weapon = null; q.inv = {}; });
                const bt = C.fitSpot([['bench', 0, 0]]); C.place('bench', bt[0], bt[1]); const bench = st.blds[st.blds.length - 1]; bench.done = true; bench.hp = bench.maxHp; C.rebuildOcc();
                // 🙋 して いい？（2026-12-06）: はじめは 聞く → ♾ で これからは 聞かずに
                st.ask = null; st.prop = null; C.brain().trust = {}; C.brain().ask = true;
                const a0 = C.autoGear(), ask0 = !!st.ask && st.ask.k === 'gear' && st.ask.key === 'gear:ssword' && !bench.q.length;
                C.tab = null; C.sel = null; C._hk = null; C.renderHint(); const ui = document.querySelectorAll('#cl-toolbar [data-ans]').length === 4 && /作って いい/.test(document.getElementById('cl-toolbar').textContent);
                C.askAns('always');
                out.gear = a0 === null && ask0 && ui && !st.ask && bench.q.some(q => q.r === 'ssword' && q.gear) && C.brain().trust['gear:ssword'] === 'ok' && C.autoGear() === null;
                bench.q = []; out.gearTrust = C.autoGear() === 'ssword' && !st.ask; bench.q = [];
                // 💰 人が 売る: つかわない ゼリーを 聞いてから 運んで 売る・🚫 は もう 聞かない・❌ は しばらく 聞かない
                st.ask = null; st.sellQ = []; C.stores().forEach(b => { b.inv = {}; }); c.inv = { gel: 6, wood: 5 }; const coin0 = st.coin;
                const s0 = C.autoSell(), askS = !!st.ask && st.ask.key === 'sell:gel'; C.askAns('yes'); const q1 = st.sellQ.some(q => q.item === 'gel' && q.n === 6);
                st.ppl.forEach(q => { C.order(q, null); q.down = false; q.sleeping = false; }); C.step(40);
                out.sell = s0 === null && askS && q1 && !(c.inv.gel > 0) && st.coin >= coin0 + 6 * C.sellPrice('gel') && !st.sellQ.length && (c.inv.wood || 0) >= 5;
                if (!out.sell) out.sellInfo = [s0, askS, q1, c.inv.gel, st.coin - coin0, JSON.stringify(st.sellQ), st.ppl.map(q => q.job && q.job.k).join('/')].join();
                st.ask = null; c.inv.fang = 3; C.autoSell(); const askF = !!st.ask && st.ask.key === 'sell:fang'; C.askAns('never');
                out.never = askF && C.brain().trust['sell:fang'] === 'no' && C.autoSell() === null && !st.ask && c.inv.fang === 3;
                delete C.brain().trust['sell:fang']; C.autoSell(); C.askAns('no'); out.nope = !st.ask && C.autoSell() === null && !st.ask && st.askCD['sell:fang'] > 0;
                C.brain().ask = true; c.inv = {};
                C.ASK = false; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: いらない 材料は とらない・だれの 役わりにも ない 仕事は みんなが する・手が いっぱいでも 建てる 材料を 運ぶ・武器や 防具を 自分で 作る ' + r);
        }
        // 🏕 いなむ～（2026-12-06 その3）: 🔺 建てるのは いる 建物から（寝床が たりない・夕方の 守り）
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                st.t = 10; st.mons = []; st.spawnQ = []; st.ask = null; st.prop = null; C.brain().ask = false;
                const spot = (t, r0, r1) => { for (let r = r0; r <= r1; r++) for (let dx = -r; dx <= r; dx++) for (const dy of [-r, r]) { const x = c.x + dx, y = c.y + dy; if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1 || st.obj[y * N + x] || C.canPlace(t, x, y)) continue; if (C.place(t, x, y) === '') return st.blds[st.blds.length - 1]; } return null; };
                const w = spot('wall', 2, 4), bd = spot('bed', 9, 14), tc = spot('torch', 5, 8);
                out.pri = C.bNeed().bed && C.bPri(bd) === 5 && C.bPri(w) === 1 && C.bPri(tc) === 1;
                const p = st.ppl[0]; C.order(p, null); p.x = c.x; p.y = c.y; p.inv = {};
                c.inv = { wood: 30, fiber: 10, coal: 5 }; let j = C.jobOf('deliverB', p); out.deliver = !!j && j.to === bd.id;
                w.got = Object.assign({}, D.B.wall.cost); bd.got = Object.assign({}, D.B.bed.cost); j = C.jobOf('build', p); out.build = !!j && j.b === bd.id;
                st.blds = st.blds.filter(b => b !== bd); C.rebuildOcc(); st.t = D.DAY * 0.7; j = C.jobOf('build', p);
                out.late = C.bPri(w) === 3 && C.bPri(tc) === 2 && !!j && j.b === w.id;
                // 🙋 して いい？は 消した（2026-12-06）: 聞かずに 売る・やとう・休む・かたづける
                st.ask = null; c.inv = Object.assign(c.inv || {}, { gel: 6 }); st.sellQ = []; C.autoSell(); out.sellNoAsk = !st.ask && (st.sellQ || []).length > 0;
                const rp = st.ppl[0]; rp.restOK = false; out.restNoAsk = C.restOk(rp) === true && !st.ask;
                                // 👥 多く やとえる（2026-12-06）: やとう 値段の ふえ方を ひくく・人が 多いと かんたんな 絵・はなす 計算は となりの マスだけ
                const h0 = st.hires; st.hires = 19; out.cheap = C.hireCost() < 250; st.hires = h0;
                while (st.ppl.length < 42) C.addPerson(c.x + 0.5, c.y + 1.5); st.ppl.forEach(q => { q.x = c.x + 0.5 + (q.id % 7) * 0.3; q.y = c.y + 1.5 + (q.id % 5) * 0.3; }); C.cam.x = c.x; C.cam.y = c.y; C.draw(); out.lite = C._lite === true;
                const A = st.ppl[0], Bq = st.ppl[1]; A.path = null; Bq.path = null; A.x = Bq.x = c.x + 3.5; A.y = Bq.y = c.y + 3.5; for (let i = 0; i < 30; i++) C.separate(0.016); out.sep = Math.hypot(A.x - Bq.x, A.y - Bq.y) > 0.2;
                st.t = 10; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 👥 やとう 値段は ゆっくり 上がる・人が 多いと かんたんな 絵・🔺 建てるのは いる 建物から（寝床が たりない → 寝床・夕方 → 守りと 明かり） ' + r);
        }
        // 🏕 いなむ～（2026-12-06 その2）: 木や 岩の 上に おける・研究まちの 予定地・🌱 苗・ドラッグで 一気に・🙋 やとう・休む・かたづける
        {
            const r = await A(`(() => { try { const C = Colony, keep = localStorage.getItem('inamu_colony'); localStorage.removeItem('inamu_colony_mind'); C.open(true); C.el.dialog.hidden = true; const st = C.st, c = C.core(), out = {}, D = Colony.DATA, N = D.N;
                C.ASK = true; st.t = 10; st.mons = []; st.spawnQ = []; st.piles = []; st.ask = null; st.prop = null; st.askCD = {}; C.brain().trust = {}; C.brain().ask = false;
                st.ppl.forEach(q => { C.order(q, null); q.down = false; q.sleeping = false; q.hp = C.maxHp(q); });
                // 🪓 木の 上に おく → 人が 木を とってから 建てる（🌱 苗が 落ちる）
                let ti = -1; for (let rr = 3; rr < 30 && ti < 0; rr++) for (let dx = -rr; dx <= rr && ti < 0; dx++) for (const dy of [-rr, rr]) { const x = c.x + dx, y = c.y + dy, i = y * N + x; if (x >= 0 && y >= 0 && x < N && y < N && st.obj[i] === 1 && !C.occ[i]) { ti = i; break; } }
                const tx = ti % N, ty = (ti - tx) / N;
                out.onTree = ti >= 0 && C.place('torch', tx, ty) === '' && st.obj[ti] === 1; const site = st.blds[st.blds.length - 1];
                out.marked = C.nodesUnder(site).length === 1 && !C.jobOf('build', st.ppl[0]);
                c.inv = { wood: 40, coal: 10 }; const R0 = Math.random; Math.random = () => 0.1; try { C.step(90); } finally { Math.random = R0; }
                const sap = (c.inv.sapling || 0) + st.ppl.reduce((a, q) => a + (q.inv.sapling || 0), 0) + st.piles.reduce((a, q) => a + ((q.inv || {}).sapling || 0), 0) + C.stores().reduce((a, b) => a + ((b.inv || {}).sapling || 0), 0) - (c.inv.sapling || 0);
                out.cleared = !C.nodesUnder(site).length && st.obj[ti] === 0 && site.done && sap + (c.inv.sapling || 0) >= 1;
                if (!out.cleared) out.clInfo = [C.nodesUnder(site).length, st.obj[ti], site.done, sap, JSON.stringify(c.inv), st.ppl.map(q => q.job && q.job.k).join('/')].join();
                // 🧪 研究が まだでも 予定地は おける・研究が おわるまで 運ばない
                const lockT = Object.keys(D.B).find(t => D.B[t].need && !C.done(D.B[t].need) && !D.B[t].plant && (D.B[t].w || 1) === 1);
                const at = C.fitSpot([[lockT, 0, 0]]); out.lockPlace = !!at && C.place(lockT, at[0], at[1]) === ''; const ls = st.blds[st.blds.length - 1];
                out.lockWait = C.needRes(ls) && !C.sites().some(q => q.b === ls); st.research.done[D.B[lockT].need] = true; out.lockGo = !C.needRes(ls) && C.sites().some(q => q.b === ls); C.remove(ls);
                // 🌱 苗を 植える → 苗 → 1日で 木・苗は 売れる
                c.inv = { sapling: 3 }; const sp = C.fitSpot([['sapling', 0, 0]]), si = sp[1] * N + sp[0]; C.place('sapling', sp[0], sp[1]); C.step(40);
                out.sprout = st.obj[si] === 17 && !st.blds.some(b => b.type === 'sapling'); C.dawn(); out.grown = st.obj[si] === 1;
                out.sellSap = C.sell('sapling', 1) === C.sellPrice('sapling') && C.sellPrice('sapling') > 0;
                // ✋ ドラッグで 一気に おく（どの 建物も）
                const row = C.fitSpot([['torch', 0, 0], ['torch', 1, 0], ['torch', 2, 0], ['torch', 3, 0]]); C.cam.x = row[0] + 2; C.cam.y = row[1] + 0.5; C.setTool('torch'); const nb = st.blds.length;
                const ev = (t, X, Y) => { const sc = C.toScreen(X + 0.5, Y + 0.5), RR = C.el.cv.getBoundingClientRect(); C.el.cv.dispatchEvent(new PointerEvent(t, { clientX: RR.left + sc[0], clientY: RR.top + sc[1], pointerId: 7, button: 0, bubbles: true })); };
                ev('pointerdown', row[0], row[1]); for (let i = 1; i < 4; i++) ev('pointermove', row[0] + i, row[1]); ev('pointerup', row[0] + 3, row[1]);
                out.drag = st.blds.length - nb === 4 && st.blds.slice(-4).every(b => b.type === 'torch'); C.setTool(null);
                // 🙋 やとって いい？・休んで いい？・かたづけて いい？
                C.brain().ask = true; st.ask = null;
                const bd = C.fitSpot([['bed', 0, 0], ['bed', 1, 0], ['bed', 2, 0], ['bed', 3, 0]]); for (let i = 0; i < 4; i++) { C.place('bed', bd[0] + i, bd[1]); const b = st.blds[st.blds.length - 1]; b.done = true; b.hp = b.maxHp; } C.rebuildOcc(); C.assignBeds();
                st.coin = 5000; const h0 = st.ppl.length; C.autoHire(); out.hireAsk = !!st.ask && st.ask.k === 'hire' && /2人 やとって いい/.test(st.ask.text) && st.ppl.length === h0; C.askAns('yes'); out.hired = st.ppl.length === h0 + 2;
                const rp = st.ppl[0]; st.restPct = 30; rp.hp = 1; rp.restCD = 0; rp.restOK = false; rp.job = null;
                const j1 = C.findJob(rp); out.restAsk = !!st.ask && st.ask.k === 'rest' && st.ask.data.pid === rp.id && !(j1 && j1.k === 'sleep'); C.askAns('yes'); const j2 = C.findJob(rp); out.rest = !!j2 && j2.k === 'sleep';
                st.ask = null; let k6 = 0; for (let rr = 2; rr < 12 && k6 < 3; rr++) for (let dx = -rr; dx <= rr && k6 < 3; dx++) { const x = c.x + dx, y = c.y + rr, i = y * N + x; if (!C.occ[i] && !st.obj[i] && st.ter[i] !== 2) { st.obj[i] = 6; k6++; } }
                C.autoTidy(); out.tidyAsk = !!st.ask && st.ask.key === 'tidy:6' && /切り株を/.test(st.ask.text); C.askAns('always'); out.tidy = st.tidy.length >= 3 && C.brain().trust['tidy:6'] === 'ok' && C.trustName('tidy:6').includes('切り株');
                st.ppl.forEach(q => { q.hp = C.maxHp(q); C.order(q, null); }); C.step(40); out.tidied = st.tidy.filter(i => st.obj[i] === 6).length === 0;
                // 🌙 夜でも 聞く・夜になっても 消えない（2026-12-06）
                st.t = D.DAY + 5; st.mons = []; st.spawnQ = []; st.ask = null; st.prop = null; delete C.brain().trust['sell:fang']; st.askCD = {}; c.inv.fang = 2; C.autoSell(); const nK = st.ask && st.ask.k === 'sell' ? st.ask.key : ''; C.update(0.1); out.nightAsk = C.isNight() && !!nK && !!st.ask && st.ask.key === nK; C.askAns('yes'); st.t = 10;
                // 🧠 みんなで 1つの 頭の良さ・しつけは みんな たおれても 次の 回へ（2026-12-06）
                st.iq = 150; const l5 = C.iqLv(st.ppl[0]) === C.iqLv(st.ppl[1]) && C.iqLv() === 5; C.brain().tpl.push({ id: 777, items: [['wall', 0, 0], ['wall', 1, 0]], n: 2, s: 3, bad: [[1, 1]] });
                st.ppl.forEach(q => { q.down = true; }); C.update(0.1); const mind = JSON.parse(localStorage.getItem('inamu_colony_mind') || '{}'); C.el.dialog.hidden = true;
                C.open(true); C.el.dialog.hidden = true; const st2 = C.st, t2 = (st2.brain.tpl || []).find(q => q.id === 777);
                out.carry = l5 && mind.iq === 150 && st2 !== st && st2.iq === 150 && C.iqLv() === 5 && !!t2 && !t2.bad && st2.brain.trust['tidy:6'] === 'ok' && st2.ppl.length === 2 && Account.snapshot().hasOwnProperty('inamu_colony_mind');
                C.dawn(); out.shareGain = st2.iq > 150; localStorage.removeItem('inamu_colony_mind');
                C.ASK = false; C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏕 いなむ～: 木の上にも おける（人が どける）・研究まちの 予定地・🌱 苗を 植えると 木・ドラッグで 一気に・やとう／休む／かたづける 前に 聞く ' + r);
        }
        // 🌙 いなむ～ 夜の知らせ・守り方で分かれる敵（2026-12-11）: 夜の前に方角と敵と弱いところ・守る場所・あなほり（罠で出る・盗む・たおすと返る）・カラス（畑・光をきらう）・よろいガメ（矢が効きにくい）
        {
            const r = await A(`(async () => { try { const C = Colony, D = C.DATA, o = {}, keep = localStorage.getItem('inamu_colony'); C.open(true); C.el.dialog.hidden = true; C.ASK = false; C.REPORT = false; const st = C.st, c = C.core();
                st.day = 7; st.t = D.DAY - D.FORE - 0.3; C.step(0.5); C.renderTop(); const el = C.el.night, P = st.plan;
                o.fore = !!P && P.day === 7 && P.q.length > 5 && !el.hidden && /今夜の知らせ/.test(el.textContent) && /から/.test(el.textContent) && el.querySelectorAll('.cl-nhint').length >= 2 && !/[（）]/.test(el.textContent) && P.q.some(q => ['crow', 'digger', 'turtle'].includes(q.k));
                C.draw(); st.t = D.DAY - 0.05; C.step(0.1); o.dusk = st.spawnQ.length === P.q.length && st.spawnQ.every((q, i) => q.k === P.q[i].k);
                // 守る場所
                el.querySelector('[data-guard="1"]').click(); o.tool = C.tool === 'guardat'; let gx = 0, gy = 0; for (let k = 6; k < 20 && !gx; k++) if (C.walk(c.x + k, c.y)) { gx = c.x + k; gy = c.y; } const [sx, sy] = C.toScreen(gx + 0.5, gy + 0.5); C.tap(sx, sy); o.guard = st.guardAt && st.guardAt.x === gx && !C.tool;
                st.spawnQ = []; st.mons = []; st.under = []; const arm = st.ppl[0]; arm.eq.weapon = arm.eq.weapon || 'wsword'; arm.fight = 'near'; arm.job = null; arm.cmd = null; C.step(12); o.camp = Math.hypot(arm.x - gx, arm.y - gy) < 4.5;
                // あなほり: 地中から箱へ・罠で出て目を回す・盗む・たおすと返る
                c.inv = { wood: 30 }; C.spawn({ k: 'digger', a: 0, r: 0 }); const m = st.under[0]; o.under = !!m && !st.mons.includes(m);
                m.x = c.x + 0.5 + 0.9; m.y = c.y + 0.5; C.updUnder(0.05); o.steal = st.mons.includes(m) && (m.loot.wood || 0) === 8 && c.inv.wood === 22;
                C.step(3); o.back = st.under.includes(m) && !st.mons.includes(m); m.hp = 0; C.updUnder(0.1); st.under = [];
                C.spawn({ k: 'digger', a: 0, r: 0 }); const m2 = st.under[0]; let tp = null; for (let k = 3; k < 12 && !tp; k++) if (!C.place('trap', c.x + k, c.y + 3)) { tp = st.blds[st.blds.length - 1]; tp.done = true; tp.hp = tp.maxHp; } C.rebuildOcc(); m2.x = tp.x + 0.5; m2.y = tp.y + 0.5 - 0.02; const h2 = m2.hp; C.updUnder(0.01); o.trap = st.mons.includes(m2) && m2.hp === h2 - D.B.trap.trap * 2 && m2.upT > 4;
                m2.loot = { stone: 3 }; m2.hp = 0; const pl0 = st.piles.length; C.step(0.2); o.give = st.piles.length > pl0;
                // カラス: 畑を食べる・光をきらう
                st.mons = []; let fd = null; for (let k = 8; k < 30 && !fd; k++) if (!C.place('field', c.x - k, c.y + 6)) { fd = st.blds[st.blds.length - 1]; fd.done = true; fd.grow = 1; } C.rebuildOcc();
                o.field = !!fd && !C.litBy(fd.x + 0.5, fd.y + 0.5); C.spawn({ k: 'crow', a: 0, r: 0 }); const cw = st.mons[st.mons.length - 1]; cw.x = fd.x + 0.5; cw.y = fd.y + 0.5; for (let i = 0; i < 20; i++) C.monster(cw, 0.1); o.eat = fd.grow < 0.5;
                let tc = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) if (!tc && !C.place('torch', fd.x + dx, fd.y + dy)) { tc = st.blds[st.blds.length - 1]; tc.done = true; } C.rebuildOcc(); fd.grow = 1; const x0 = cw.x; cw.scare = 0; C.monster(cw, 0.1); C.monster(cw, 0.3); o.scare = !!tc && cw.fear === 1 && Math.hypot(cw.x - tc.x, cw.y - tc.y) > Math.hypot(x0 - tc.x, fd.y + 0.5 - tc.y);
                // よろいガメ: 矢は 0.2倍
                st.mons = []; C.spawn({ k: 'turtle', a: 0, r: 0 }); const tu = st.mons[0]; let tw = null; for (let k = 3; k < 12 && !tw; k++) if (!C.place('tower', Math.floor(tu.x) + k, Math.floor(tu.y))) { tw = st.blds[st.blds.length - 1]; tw.done = true; tw.cd = 0; } C.rebuildOcc(); tu.x = tw.x + 2.5; tu.y = tw.y + 0.5; tu.hp = tu.maxHp = 9999; const ht = tu.hp; C.defense(0.01); o.armor = !!tw && Math.abs((ht - tu.hp) - D.B.tower.dmg * C.city('atk') * 0.2) < 0.01;
                C.draw(); o.draw = true;
                // 朝に 消える
                st.t = D.DAY + D.NIGHT - 0.05; C.step(0.1); C.renderTop(); o.dawn = !st.plan && !(st.under || []).length && el.hidden;
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep); return JSON.stringify(o); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🌙 いなむ～ 夜の知らせ: 方角と敵と弱いところ・守る場所・あなほりは罠で出て盗んでたおすと返る・カラスは畑を食べて光をきらう・よろいガメは矢が効きにくい・朝に消える ' + r);
        }
        // 🏭 いなむ～ 運び道（2026-12-11「工場ゲーっぽく・人をベルトコンベヤーの代わりに」）: ずっと作る・決めた1人が A → B へ運びつづける・つまると止まる・夜は休む
        {
            const r = await A(`(async () => { try { const C = Colony, o = {}, keep = localStorage.getItem('inamu_colony'); C.open(true); C.el.dialog.hidden = true; C.ASK = false; C.REPORT = false; const st = C.st, c = C.core();
                st.research.done.saw = true; c.inv = { wood: 80 }; st.t = 20;
                const put = (t, dx0) => { for (let r = 3; r < 14; r++) for (let a = 0; a < 16; a++) { const x = Math.round(c.x + dx0 * r * 0.5 + Math.cos(a / 16 * 6.28) * r), y = Math.round(c.y + Math.sin(a / 16 * 6.28) * r); if (!C.place(t, x, y)) { const b = st.blds[st.blds.length - 1]; b.done = true; b.hp = b.maxHp; C.rebuildOcc(); return b; } } return null; };
                const S = put('saw', 1), X = put('box', -1); o.placed = !!S && !!X;
                o.noLoop = /作る物を/.test(C.makeBelt(c, S)); S.loop = 'plank';
                o.same = C.makeBelt(S, S) !== ''; const m1 = C.makeBelt(c, S), m2 = C.makeBelt(S, X), m3 = C.makeBelt(S, X); o.mk = m1 === '' && m2 === '' && m3 !== ''; if (!o.mk) return JSON.stringify([m1, m2, m3, S.type, X.type]);
                const [L1, L2] = st.belts; o.items = L1.item === 'wood' && L2.item === 'plank'; o.men = L1.p && L2.p && L1.p !== L2.p && st.ppl.filter(p => p.belt).length === 2;
                C.step(90); o.flow = (X.inv.plank || 0) > 0 && L1.n > 0 && L2.n > 0 && C.beltRate(L2) > 0 && !(c.inv.plank > 0); o.st = L1.st + '/' + L2.st; if (!o.flow) o.dbg = JSON.stringify([S.batch, S.out, c.inv.wood, L1.n, L2.n, st.ppl.map(p => (p.role || '') + ':' + (p.job ? p.job.k : '-') + (p.belt ? 'B' : ''))]);
                const w2 = st.ppl.find(p => p.id === L2.p); o.status = false; for (let i = 0; i < 40 && !o.status; i++) { C.step(0.1); o.status = /運び道/.test(C.statusOf(w2)); }
                C.tab = 'prod'; C._pk = ''; C.renderPanel(); const P = C.el.panel; o.panel = P.querySelectorAll('.cl-belt').length === 2 && /1分に/.test(P.textContent) && !!P.querySelector('[data-loop="plank"].on');
                C.draw(); o.draw = true;
                // 押してつなぐ: 箱 → 製材所 は 材料にならないので つながらない・建物の欄から
                C.sel = { b: S.id }; C.tab = 'sel'; C._pk = ''; C.renderPanel(); o.btn = !!P.querySelector('[data-cmd="belt"]'); P.querySelector('[data-cmd="belt"]').click(); o.tool = C.tool === 'belt';
                const [sx, sy] = C.toScreen(S.x + 0.5, S.y + 0.5); C.tap(sx, sy); o.tapNo = st.belts.length === 2 && C.tool === 'belt'; C.setTool(null);
                // 夜は休む
                st.t = 164; C.step(3); o.night = st.belts.every(L => L.st === 'night') && !st.ppl.some(p => p.job && p.job.belt); st.t = 20;
                // 保存して読みなおしても 残る
                C.save(); C.load(); o.save = C.st.belts.length === 2 && C.st.ppl.filter(p => p.belt).length === 2;
                // こわすと 消える
                const S2 = C.st.blds.find(b => b.type === 'saw'); C.destroy(S2); C.step(1.2); o.gone = C.st.belts.length === 0 && !C.st.ppl.some(p => p.belt);
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep); return JSON.stringify(o); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🏭 いなむ～ 運び道: ずっと作る・決めた1人が運びつづける・作る所のできたものは ほかの人がとらない・欄と地図に出る・夜は休む・保存できる・こわすと消える ' + r);
        }
        // 📊 いなむ～ 重さの表示（2026-12-11・管理者だけ）
        {
            const r = await A(`(async () => { try { const C = Colony, o = {}, keep = localStorage.getItem('inamu_colony'), ia = Debug.isAdmin; C.open(true); C.el.dialog.hidden = true;
                Debug.isAdmin = () => false; C.renderTop(); o.hide = C.el.perfb.hidden; Debug.isAdmin = () => true; C.renderTop(); o.show = !C.el.perfb.hidden;
                C.el.perfb.click(); await new Promise(r => setTimeout(r, 1300)); const t = C.el.perf.textContent; o.text = !C.el.perf.hidden && /計算/.test(t) && /道さがし/.test(t) && /人の考え/.test(t) && !/NaN|undefined/.test(t) && !/[（）]/.test(t);
                Debug.isAdmin = () => false; C.renderTop(); o.off = !C.perfOn && C.el.perf.hidden; Debug.isAdmin = ia;
                C.close(); if (keep === null) localStorage.removeItem('inamu_colony'); else localStorage.setItem('inamu_colony', keep); return JSON.stringify(o); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '📊 いなむ～: 重さの表示は管理者だけ・計算と絵と道さがしの時間が出る ' + r);
        }
        // 🕯 灯の底（2026-12-07 その6）: 灯もりの強み・灯の欠片・最大の灯・カメラ・弾は斬れない・着地・📜 灯の書・10体・新しい敵
        {
            const r = await A(`(() => { try { const W = DeepWorld, D = W.DATA, out = {}; const keep = localStorage.getItem('inamu_deep'); localStorage.removeItem('inamu_deep'); W._d = null; W.open();
                const st = c => { W.data().char = c; W.start(); W.stop(); const g = W.g; g.spawnT = g.mobT = 1e9; g.foes = []; g.ladder = []; W.keys = {}; W.press = {}; return g; }; let g, p, e;
                out.maxHp = D.DIFFS.map((X, i) => { W.data().diff = i; return st('akari').p.maxHp; }).join() === '9,7,6,5,4'; W.data().diff = 1;
                // 弱い所は なし・1人に1つ とびぬけた強み
                const L = D.CHARS, dm = (c, fn) => { g = st(c); p = g.p; e = W.addFoe('mantis', p.x + 60); e.hp = e.max = 99999; e.face = -1; e.cd = 99; fn(); return Math.round(99999 - e.hp); };
                out.noBad = Object.values(L).every(C => C.hp >= 0 && C.spd >= 1 && C.parry >= 0 && C.back >= 0);
                const back = c => dm(c, () => { e.face = 1; W.strike(e, D.ATK * W.might()); }), ctr = c => dm(c, () => { p.mikiri = 1; W.counter(e); }), par = c => dm(c, () => { p.parryT = p.parryMax = 0.2; W.incoming(e, 1); }), lun = c => dm(c, () => { p.lungeHit = new Set(); p.x = e.x; W.lunge(); }), dod = c => dm(c, () => { W.press.dodge = performance.now(); W.keys = { right: true }; for (let i = 0; i < 14; i++) W.updatePlayer(1 / 60); W.keys = {}; });
                const top = (fn, c) => Object.keys(L).every(q => q === c || fn(q) < fn(c)); out.chars = top(back, 'kage') && top(ctr, 'akari') && top(par, 'tate') && top(lun, 'yari') && top(dod, 'kaze') && dod('akari') === 0;
                g = st('kaze'); p = g.p; let jumps = 0; W.updatePlayer(1 / 60); W.updatePlayer(1 / 60); p.y = 300; p.onGround = false; p.coyote = 0; for (let i = 0; i < 4; i++) { p.vy = 0; W.press.jump = performance.now(); const a = p.airJ; W.updatePlayer(1 / 60); if (p.airJ < a) jumps++; } out.air = jumps === 2;
                // 🕯 欠片: 倒すと落ちる → 3つで 灯 +1（癒し手は 2つで +2）・斬っても たまらない
                g = st('akari'); p = g.p; p.hp = 3; for (let i = 0; i < 3; i++) W.killFoe(W.addFoe('crawl', p.x + 40)); out.drop = g.gems.length === 3 && p.oil === 0; for (let i = 0; i < 90; i++) W.update(1 / 60); out.take = p.oil === 3 && !g.gems.length; W.draw();
                const heal = () => { W.keys = { heal: true }; for (let i = 0; i < 80; i++) W.update(1 / 60); W.keys = {}; }; heal(); out.heal = p.hp === 4 && p.oil === 0; p.oil = 2; heal(); out.healNo = p.hp === 4 && p.oil === 2;
                e = W.addFoe('shell', p.x + 40); e.hp = e.max = 9999; W.strike(e, 14); p.parryT = 0.2; W.incoming(e, 1); out.noOil = p.oil === 2; g.gems = []; W.killFoe(W.addFoe('mantis', 900)); const duelN = g.gems.length; W.killFoe(W.addFoe('boss1', 900)); out.big = duelN === 3 && g.gems.length === 8;
                g = st('iya'); p = g.p; p.hp = 3; p.oil = 2; heal(); out.iya = p.hp === 5 && p.oil === 0;
                // 🔮 弾は 斬っても 消えない
                g = st('akari'); p = g.p; g.orbs.push({ x: p.x + 60, y: p.y - 20, vx: 0, vy: 0, r: 7, foe: true, life: 5 }); p.atkHit = new Set(); p.face = 1; W.thrust(); out.orb = !g.orbs[0].dead;
                // 📷 カメラ: いつも 自分が まん中・ゆれない・寄らない
                { p.x = 700; const v = W.view; let bad = 0, ok = v.w < D.WORLD_W; for (let i = 0; i < 80; i++) { if (i === 20) W.addFoe('boss1', 1000).cd = 99; g.shake = 12; g.zoom = 0.2; p.hp = 5; p.inv = 1; W.keys = { right: i < 30, left: i > 45 }; W.update(1 / 60); const c = Math.max(0, Math.min(D.WORLD_W - v.w, p.x - v.w / 2)); if (Math.abs(W.camX() - c) > 0.5) bad++; } W.keys = {}; out.cam = ok && !bad && !g.zoom; }
                // 🦘 とびかかる番人の 着地の下にいると 当たる
                g = st('akari'); p = g.p; p.x = 800; e = W.addFoe('boss1', 1150); e.st = 'jwind'; e.stT = 0.1; { const h = p.hp; let on = false; for (let i = 0; i < 200 && p.hp === h; i++) { e.cd = 99; W.update(1 / 60); on = e.st === 'land'; } out.land = p.hp === h - 1 && on; }
                // ⚔ 10体・場所ごとに ぬし・みんな ちがう／新しい敵の わざは 全部 最後まで動く・形（pose）が ある
                out.ten = true; { const g0 = W.g; for (let dv = 0; dv < 5; dv++) { const R = D.ROSTER[dv]; W.g = { diff: dv }; for (let k = 0; k < 20; k++) { const X = W.makeLadder(); if (X.length !== 5 || D.LADDER_N !== 5 || X.filter(q => q.t === R.mid).length !== 1 || X[4].t !== R.last || new Set(X.map(q => q.t)).size !== 5 || !X.every(q => q.t === R.mid || q.t === R.last || R.tiers[q.ai].includes(q.t))) out.ten = false; } } W.g = g0; }
                out.pose = Object.keys(D.MOVES).every(t => { const P = D.DPOSE[D.FOES[t].body || t]; return P && D.MOVES[t].concat(t === 'hollow' ? D.RETORT : []).every(m => m.steps.every(s => !s.pose || P[s.pose])); });
                // 🏮 受けの構え: 正面から 斬ると 斬り返し・溜め突きで くずれる
                g = st('akari'); p = g.p; e = W.addFoe('hollow', p.x + 60); e.hp = e.max = 9999; e.face = -1; e.mv = { m: D.MOVES.hollow[0], i: 0 }; e.par = 1; W.strike(e, 20); out.par = e.hp === 9999 && e.mv.m === D.RETORT && !(e.par > 0); e.mv = { m: D.MOVES.hollow[0], i: 0 }; e.par = 1; W.strike(e, 20, true); out.parBreak = !(e.par > 0) && e.stun > 0;
                // 📜 灯の書: 倒すと 読める・練習では 数えない・敵の絵が全部 出る
                W.g.over = true; localStorage.removeItem('inamu_deep'); W._d = null; g = st('akari'); W.killFoe(W.addFoe('moth', 900)); out.slain = W.data().slain.moth === 1; W.finish(false); W.startPrac('moth', 1); W.stop(); W.killFoe(W.addFoe('moth', 900)); out.pracNo = W.data().slain.moth === 1; W.g.over = true; W.toMenu();
                document.getElementById('dp-bookb').click(); const dl = document.getElementById('dp-dialog'), tab = k => dl.querySelector('.dp-btabs [data-tab="' + k + '"]').click(); out.world = dl.textContent.includes('灯の国') && dl.querySelectorAll('.dp-brow').length >= 6;
                tab('big'); const row = t => dl.querySelector('.dp-brow[data-foe="' + t + '"]'); out.book = dl.querySelectorAll('.dp-brow').length === 40 && row('moth').textContent.includes('灯喰い蛾') && !row('moth').classList.contains('lock') && row('boss2').classList.contains('lock') && !row('boss2').textContent.includes('底の主');
                const inked = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n > 200 && !c.dataset.err; }; out.art = [...dl.querySelectorAll('canvas')].every(inked); tab('small'); out.art = out.art && dl.querySelectorAll('canvas').length === 5 && [...dl.querySelectorAll('canvas')].every(inked); tab('area'); out.area = dl.querySelectorAll('canvas').length === 3 && [...dl.querySelectorAll('canvas')].every(inked); tab('char'); out.area = out.area && dl.querySelectorAll('.dp-brow').length === 6;
                const LO = window.DeepLore; out.lore = Object.keys(D.FOES).every(t => LO.foes[t] && LO.foes[t].ep && LO.foes[t].text && (!(D.FOES[t].duel || D.FOES[t].boss) || LO.foes[t].last)) && Object.keys(L).every(c => LO.chars[c] && LO.endChar[c]) && !/[（）]/.test(JSON.stringify(LO)) && !/ゲーム|プレイ|試合/.test(JSON.stringify(LO));
                // 登場と 倒した時の 1行
                dl.hidden = true; g = st('akari'); g.ladder = [{ t: 'boss1', ai: 0 }]; g.stage = 0; g.duelRest = 0; g.spawnT = 1; W.spawn(0.1); out.ep = g.bannerText === D.FOES.boss1.name && g.bannerSub === LO.foes.boss1.ep; W.draw(); W.killFoe(g.foes.find(q => q.t === 'boss1')); out.last = g.bannerSub === LO.foes.boss1.last; W.draw(); g.p.char = 'akari'; W.finish(true); out.end = dl.textContent.includes('初めての朝');
                W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`), o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.maxHp && o.noBad && o.chars && o.air && o.iya, '灯の底: 灯もりに弱い所はなく、1人ずつ とびぬけた強み・最大の灯は 難しさごと ' + r);
            ok(o.drop && o.take && o.heal && o.healNo && o.noOil && o.big, '灯の底: 敵が 灯の欠片を落とす・3つで 灯 +1・斬っても たまらない ' + r);
            ok(o.orb && o.cam && o.land, '灯の底: 弾は斬っても消えない・カメラは自分に固定・番人の着地も当たる ' + r);
            ok(o.ten && o.pose && o.par && o.parBreak, '灯の底: 10体を順番に・新しい敵の形・受けの構え ' + r);
            ok(o.slain && o.pracNo && o.world && o.book && o.art && o.area && o.lore && o.ep && o.last && o.end, '灯の底: 📜 灯の書・登場と倒した時の1行・終わりの話 ' + r);
            await A(`(() => { const C = DeepWorld.DATA.CHARS.akari; C.atk = C.ctr = 1; C.mik = 0; return 1; })()`); // ここから下は もとの強さの計算を見る
        }
        // 🕯 灯の底（2026-12-05 その5）: ふいうち・パリィ・回避・宝箱だけで強くなる・記録
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}, D5 = W.DATA; const keep = localStorage.getItem('inamu_deep'), prevHub = Hub.current; localStorage.removeItem('inamu_deep'); W._d = null;
                W.open(); out.open = W.isOpen() && !document.getElementById('dp-menu').hidden && document.getElementById('dp-rec').textContent.includes('出発 0回');
                W.start(); const g = W.g, p = g.p; W.stop(); g.spawnT = 1e9;
                const hit = (e, face) => { e.hp = 9999; e.face = face; e.stun = e.stun || 0; p.atkHit = new Set(); W.thrust(); return 9999 - e.hp; };
                const e1 = W.addFoe('crawl', p.x + 40); g.foes = [e1]; e1.x = p.x + 40; p.face = 1;
                const front = hit(e1, -1), back = hit(e1, 1); out.back = front === 14 && back === 42 && g.backs === 1;
                p.parryT = 0.2; const rp = W.incoming(e1, 1); out.parry = rp === 'parry' && e1.stun > 1 && p.hp === p.maxHp && g.parries === 1;
                out.stun = hit(e1, -1) === 28 && hit(e1, 1) === 28; e1.stun = 0;
                const o = { foe: true, x: p.x + 5, y: p.y - 20, vx: -200, vy: 0, r: 6, life: 3 }; g.orbs = [o]; p.parryT = 0.2; p.parryCD = 0; W.updateOrbs(0.001); out.reflect = !o.foe && o.vx > 0 && g.parries === 2;
                p.inv = 0; p.parryT = 0; p.dodgeT = 0.2; p.mikiriShown = false; const hp0 = p.hp; out.dodge = W.incoming(e1, 1) === 'dodge' && p.hp === hp0 && p.mikiri > 0 && g.mikiris === 1;
                out.mikiri = hit(e1, -1) === 28 && p.mikiri === 0;
                p.dodgeT = 0; p.inv = 0; p.dodgeCD = 0; out.hurt = W.incoming(e1, 1) === 'hit' && p.hp === hp0 - 1;
                const s1 = W.addFoe('shell', p.x + 40); g.foes = [s1]; s1.x = p.x + 40; out.shell = hit(s1, -1) <= 2 && hit(s1, 1) === 42;
                // 🐛 ざこの 上限（2026-12-06）: 自然に出る ざこ MOB_MAX・ぬしが よぶ ざこ SUMMON_MAX（べつべつ）
                { const big = W.addFoe('mantis', p.x + 600); g.foes = [big]; g.ladder = [{ t: 'mantis', ai: 0 }]; g.stage = 1; g.stageArea = 0; g.areaI = 2;
                  for (let i = 0; i < 20; i++) W.summon('crawl', p.x + 300 + i);
                  const sp0 = g.spawnT; g.spawnT = 1; for (let i = 0; i < 40; i++) { g.mobT = 0; W.spawn(0.01); } g.spawnT = sp0;
                  const nat = W.mobCount(false), sum = W.mobCount(true); g.foes.filter(e => e.sum).slice(0, 2).forEach(e => { e.dead = true; }); const again = !!W.summon('wing', p.x + 200);
                  out.cap = D5.MOB_MAX === 4 && D5.SUMMON_MAX === 5 && nat === D5.MOB_MAX && sum === D5.SUMMON_MAX && again && W.mobCount(true) === D5.SUMMON_MAX - 1 && !!W.summon('crawl', p.x) && !W.summon('crawl', p.x) && W.mobCount(true) === D5.SUMMON_MAX && D5.STA_H >= 16;
                  if (!out.cap) out.capInfo = [nat, sum, again, W.mobCount(true)].join(); g.foes = []; g.ladder = null; g.stage = 0; g.areaI = 0; }
                const k1 = W.addFoe('crawl', p.x + 300); g.foes = [k1]; g.gems = []; for (let i = 0; i < 40; i++) { k1.dead = false; W.killFoe(k1); } out.lv = g.gems.length === 40 && g.gems.every(q => q.shard) && !('lv' in g) && !('xp' in g) && typeof W.levelUp !== 'function' && !D5.PERMS && !D5.PASSIVES.magnet; g.foes = []; g.gems = [];
                out.free = typeof W.choices !== 'function' && typeof W.openChest !== 'function' && !('boxes' in g) && !D5.WEAPONS && !D5.EVOS;
                out.choose = true; out.pick = !('weapons' in g);
                out.full = !Object.keys(g.passives).length;
                g.passives = {}; p.face = 1; const B0 = W.thrustBox(); g.passives = { reach: 5, haste: 5 }; const B1 = W.thrustBox(); p.atkCD = 0; p.atkBuf = 0.1; p.dodgeT = 0; p.lungeT = 0; W.updatePlayer(0.001); out.stat = D5.REACH === 128 && Math.abs((B1.x2 - p.x) - 128 * 1.6) < 0.5 && Math.abs((B0.x2 - p.x) - 128) < 0.5 && B0.y2 - B0.y1 >= 46 && Math.abs(p.atkCD - 0.28 * Math.pow(0.9, 5)) < 0.01; g.passives = {};
                g.t = 200; g.kills = 12; W.finish(false); const d = JSON.parse(localStorage.getItem('inamu_deep')), G = Meta.G('deep');
                out.finish = d.runs === 1 && !('ember' in d) && d.best === 200 && d.kills === 12 && G.played >= 1 && G.parries >= 2 && G.backs >= 1 && document.getElementById('dp-dialog').textContent.includes('灯が消えた');
                const got = id => !!(Meta.list('deep').find(a => a.id === id) || {}).got; out.ach = Meta.list('deep').length === 25 && got('play1') && got('parry1') && got('back1') && Meta.GAME_ORDER.includes('deep');
                W.toMenu(); out.unlock = typeof W.openUnlock !== 'function' && !document.getElementById('dp-unlock') && !document.getElementById('dp-menu').textContent.includes('ひらく') && Object.keys(D5.PASSIVES).every(id => W.unlocked(id));
                out.unlockPick = !document.getElementById('dp-dialog').textContent.includes('ひらく');
                W.close(); out.close = !W.isOpen() && !W.g;
                Hub.select('deep'); out.hub = [...document.querySelectorAll('#game-home .hub-btn')].map(b => b.textContent).join('|') === '▶ 出発する|📘 チュートリアル|📖 戦い方|👥 みんなで' && document.getElementById('hub-recbox').textContent.includes('難しさ') && !document.getElementById('hub-recbox').textContent.includes('灯のかけら');
                localStorage.setItem('inamu_first_deep', '1'); document.querySelector('#game-home .hub-btn').click(); out.hubGo = W.isOpen() && !W.g && document.getElementById('dp-game').hidden && !document.getElementById('dp-menu').hidden && document.querySelectorAll('#dp-menu .dp-depth').length === 5; W.close();
                if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null; Hub.select(prevHub);
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.open && o.back && o.shell, '灯の底: 後ろからさすと ふいうち ×3（こうらむしは前からほとんど効かない） ' + r);
            ok(o.parry && o.stun && o.reflect, '灯の底: パリィで敵にすき（×2）・弾ははね返る ' + r);
            ok(o.dodge && o.mikiri && o.hurt, '灯の底: 回避中は当たらず「見切り」（次のさす ×2）・ふつうは当たる ' + r);
            ok(o.lv && o.free && o.choose && o.pick && o.full && o.stat, '灯の底: たましい・Lv・宝箱はない・武器はない・長い剣と速い手が効く ' + r);
            ok(o.cap, '灯の底: 自然に出る ざこ 4ひき・ぬしが よぶ ざこ 5ひきまで（べつべつに 数える）・スタミナの バーが 大きい ' + (o.capInfo || ''));
            ok(o.finish && o.ach && o.unlock && o.unlockPick, '灯の底: 終わると記録・実績／🔓 ひらく はない・力は はじめから全部出る ' + r);
            ok(o.close && o.hub && o.hubGo, '灯の底: ホームのボタンから出発できる ' + r);
        }
        // 🕯 灯の底（2026-12-05 その7）: 灯もり・進化と宝箱・いやす・溜め突き・場所・深さ・体の動き
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}, D = W.DATA; const keep = localStorage.getItem('inamu_deep'); localStorage.removeItem('inamu_deep'); W._d = null;
                W.open(); out.chars = document.querySelectorAll('#dp-chars .dp-pick').length === 6 && document.querySelectorAll('#dp-chars .dp-pick.lock').length === 0 && !document.getElementById('dp-depths').hidden && document.querySelectorAll('#dp-depths .dp-depth').length === 5;
                W.start(); let g = W.g, p = g.p; W.stop(); g.spawnT = 1e9; out.akari = g.char === 'akari' && !Object.keys(g.passives).length && !('weapons' in g) && p.maxHp === 7;
                // 🎁 宝箱: 力が 2つ 上がる・Lv5 で きわめた力・全部 Lv5 なら 灯のかけら
                // 🎁 宝箱は ない（2026-12-05）
                out.chest = !document.querySelector('.dp-chest'); out.maxed = true; out.chestFull = true;
                // 🫙 いやす: 欠片 3つで 灯 +1
                g.foes = []; g.passives = {}; p.hp = 2; p.oil = 4; W.keys = { heal: true }; for (let i = 0; i < 70; i++) W.updatePlayer(0.016); W.keys = {};
                out.heal = p.hp === 3 && p.oil === 1; p.oil = 2; W.keys = { heal: true }; for (let i = 0; i < 70; i++) W.updatePlayer(0.016); W.keys = {}; out.healNo = p.hp === 3;
                // ⚡ 溜め突き: おしつづけて はなす → とびこんで ×2.5
                const e2 = W.addFoe('crawl', p.x + 90); g.foes = [e2]; e2.x = p.x + 90; e2.face = -1; e2.hp = e2.max = 9999; p.face = 1; p.atkCD = 0; p.atkT = 0;
                W.press.attack = performance.now(); W.keys = { attack: true }; let early = false; for (let i = 0; i < 35; i++) { W.updatePlayer(0.016); if (p.atkT > 0) early = true; } out.charge = p.charge >= D.CHARGE_SEC && !early;
                W.keys = {}; const x0 = p.x; for (let i = 0; i < 12; i++) W.updatePlayer(0.016); out.lunge = p.x > x0 + 60 && 9999 - e2.hp === 35;
                out.oil = p.oil === 2; // さしても たまらない
                // 🎁 光るむし → たおすと宝箱
                const el = W.makeElite(W.addFoe('hop', p.x + 300)); g.foes = [el]; out.eliteHp = el.elite && el.max >= 5 * 28; W.killFoe(el); out.eliteBox = !('boxes' in g) && g.eliteKills === 1 && g.dead.length >= 1;
                // 🗺 場所が変わる
                g.stageArea = 1; W.update(0.02); out.area = g.areaI === 1 && g.areaT > 0; g.stageArea = 2; W.update(0.02); out.area2 = g.areaI === 2;
                // 🎨 体の動き（マント・腰の灯）・絵がこわれない
                out.cape = Array.isArray(p.cape) && p.cape.length === 5 && Number.isFinite(p.cape[4].x); g.foes = ['crawl','hop','lance','wing','shell','boss1','boss2'].map((t, i) => W.addFoe(t, p.x - 200 + i * 60)); g.foes[2].st = 'act'; g.foes[3].st = 'wind'; g.foes[6].st = 'slash';
                for (const k of [{}, { dodgeT: 0.1 }, { healT: 0.3 }, { parryT: 0.1 }, { atkT: 0.1 }, { charge: 0.5 }, { lungeT: 0.1 }, { hurtT: 0.3 }, { onGround: false, vy: -100 }]) { Object.assign(p, { dodgeT: 0, healT: 0, parryT: 0, atkT: 0, charge: 0, lungeT: 0, hurtT: 0, onGround: true, vy: 0 }, k); W.draw(); }
                out.draw = true;
                W.finish(true); let d = W.data(); out.depthOpen = d.bestDiff === 1 && d.clears === 1 && Meta.G('deep').bestDiff >= 1 && Meta.G('deep').elites >= 1;
                // 👤 影ぬい（速い・灯 −1・はね返る刃）・⚖ むずかしさ
                W.toMenu(); out.depthRow = !document.getElementById('dp-depths').hidden && document.querySelectorAll('#dp-depths .dp-depth').length === 5 && document.getElementById('dp-depths').textContent.includes('地獄');
                out.unlockChar = W.hasChar('kage');
                document.querySelector('#dp-chars .dp-pick[data-char="kage"]').click(); document.querySelector('#dp-depths .dp-depth[data-diff="2"]').click();
                W.start(); g = W.g; p = g.p; W.stop(); g.spawnT = 1e9; out.kage = g.char === 'kage' && !Object.keys(g.passives).length && p.maxHp === 6 && g.diff === 2;
                const e3 = W.addFoe('crawl', p.x + 40); out.depthHp = e3.max === Math.round(20 * D.DIFFS[2].hp); g.foes = [e3]; e3.x = p.x + 40; e3.hp = 9999; e3.face = 1; p.face = 1; p.atkHit = new Set(); W.thrust(); out.kageBack = 9999 - e3.hp === 56;
                out.kageStat = !Object.keys(g.passives).length;
                g.t = 30; g.kills = 0; W.finish(false); W.data().diff = 1; W.saveData(); W.close();
                if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.chars && o.akari && o.unlockChar && o.kage && o.kageBack && o.kageStat, '灯の底: 灯もりを はじめから選べる・影ぬいは ふいうち ×4・はじめの武器はない ' + r);
            ok(o.chest && o.maxed && o.chestFull && o.eliteHp && o.eliteBox, '灯の底: 宝箱は ない・光るむしは 体力が多い ' + r);
            ok(o.heal && o.healNo && o.charge && o.lunge && o.oil, '灯の底: 灯の欠片でいやす・溜め突き ×2.5 ' + r);
            ok(o.area && o.area2 && o.cape && o.draw && o.depthOpen && o.depthRow && o.depthHp, '灯の底: 場所が変わる・体の動き・むずかしさを選べる・夜明けで いちばんの むずかしさを 記録 ' + r);
        }
        // 🕯 灯の底（2026-12-05 その8）: 📘 チュートリアル（1つずつ・できたら次へ）・🟥 攻撃のとどく所
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}; const keep = localStorage.getItem('inamu_deep'); localStorage.removeItem('inamu_deep'); W._d = null;
                W.open(); out.menuNew = document.getElementById('dp-tutgo').classList.contains('dp-new');
                document.getElementById('dp-go').click(); out.first = document.getElementById('dp-dialog').textContent.includes('初めてですか');
                [...document.querySelectorAll('#dp-dialog button')].find(b => b.textContent.includes('チュートリアルを始める')).click();
                let g = W.g, p = g.p; W.stop(); const tut = document.getElementById('dp-tut');
                out.start = !!g.tut && g.tut.i === 0 && !tut.hidden && tut.textContent.includes('動く') && tut.textContent.includes('1 / 13') && tut.textContent.includes('チュートリアル') && !('weapons' in g);
                const run = n => { for (let i = 0; i < n; i++) W.update(0.016); };
                W.keys = { right: true }; run(100); W.keys = {}; out.move = g.tut.ok > 0 && tut.classList.contains('ok'); run(90); out.next = g.tut.i === 1 && tut.textContent.includes('ジャンプ');
                const tg = W.tutSteps()[1].target(g); p.x = tg[0]; p.y = tg[1] + 10; p.vy = 0; run(3); out.jump = g.tut.ok > 0; run(90);
                W.press.jump = performance.now(); W.keys = { jump: true }; run(2); W.keys = {}; for (let i = 0; i < 40 && !(g.tut.dj >= 1); i++) { run(1); if (!p.onGround && p.airJ > 0 && !(g.tut.dj >= 1) && i % 5 === 0) W.press.jump = performance.now(); } out.dj = g.tut.dj >= 1 && g.tut.ok > 0; run(90); const P0 = W.tutSteps()[1].target(g); p.x = P0[0]; p.y = P0[1] + 10; p.vy = 0; run(3);
                W.keys = { down: true }; run(60); W.keys = {}; out.drop = g.tut.ok > 0 || g.tut.i === 3; run(90);
                const dm = g.foes[0]; out.dummy = g.tut.i === 4 && dm && dm.dummy && dm.tut;
                for (let i = 0; i < 3; i++) { dm.x = p.x + p.face * 40; dm.y = 440; p.atkHit = new Set(); W.thrust(); } run(2); out.atk = g.tut.ok > 0;
                dm.hp = 1; p.atkHit = new Set(); dm.x = p.x + p.face * 40; W.thrust(); out.undying = !dm.dead && dm.hp === dm.max && g.foes.includes(dm);
                run(90); out.back = g.tut.i === 5 && g.foes.length === 1 && !g.foes[0].dummy && g.foes[0].tame; W.tutNext();
                const ln = g.foes.find(e => e.t === 'lance'); out.lance = g.tut.i === 6 && !!ln && tut.textContent.includes('赤い範囲');
                ln.face = 1; ln.x = 500; ln.st = 'wind'; ln.stT = 0.3; let z = W.dangerZones(ln); out.zone = z.length === 1 && z[0].k === 'rect' && z[0].x1 === 500 && z[0].x2 >= 500 + 17 + 78 && z[0].a > 0.25 && z[0].a < 1;
                ln.st = 'act'; ln.hitDone = false; z = W.dangerZones(ln); out.zoneAct = z[0].a === 1; ln.hitDone = true; out.zoneDone = W.dangerZones(ln).length === 0; ln.st = 'walk'; out.zoneWalk = W.dangerZones(ln).length === 0;
                p.parryT = 0.2; W.incoming(ln, 1); run(2); out.parry = g.tut.ok > 0;
                p.parryT = 0; p.inv = 0; p.dodgeT = 0; p.hp = 1; W.hurtPlayer(3); out.noDie = p.hp === 1 && !g.over;
                const b1 = W.addFoe('boss1', p.x + 300); b1.st = 'jwind'; b1.stT = 0.4; z = W.dangerZones(b1); out.boss1 = z.some(q => q.k === 'land') && z.some(q => q.k === 'rect');
                const wg = W.addFoe('wing', p.x + 200); wg.y = p.y - 120; wg.st = 'wind'; wg.stT = 0.2; z = W.dangerZones(wg); out.wing = z.some(q => q.k === 'ray' && q.shot && q.len > 300);
                const b2 = W.addFoe('boss2', p.x + 200); b2.st = 'fwind'; b2.stT = 0.3; out.boss2 = W.dangerZones(b2).filter(q => q.k === 'ray' && q.shot).length === 5;
                W.draw(); out.draw = true;
                document.getElementById('dp-tut-skip').click(); out.skip = g.tut.i === 7;
                for (let i = 0; i < 20 && !g.over; i++) W.tutNext();
                const d = W.data(); out.end = g.over && document.getElementById('dp-dialog').textContent.includes('チュートリアル完了') && d.tut === 1 && !d.ember && d.runs === 0 && tut.hidden;
                W.toMenu(); out.menuDone = !document.getElementById('dp-tutgo').classList.contains('dp-new');
                document.getElementById('dp-go').click(); out.noAsk = !!W.g && !W.g.tut && document.getElementById('dp-dialog').hidden; W.stop();
                W.startTutorial(); W.stop(); W.close(); out.closeNoRec = W.data().runs === 0 && W.data().tut === 1 && !W.g;
                if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.menuNew && o.first && o.start && o.move && o.next && o.jump && o.dj && o.drop && o.dummy && o.atk && o.undying && o.back, '灯の底 📘 チュートリアル: はじめての人にすすめる・1つずつできたら次へ・わらのむしはたおれない ' + r);
            ok(o.lance && o.parry && o.noDie && o.skip && o.end && o.menuDone && o.noAsk && o.closeNoRec, '灯の底 📘 チュートリアル: パリィ・とばす・記録はしない ' + r);
            ok(o.zone && o.zoneAct && o.zoneDone && o.zoneWalk && o.boss1 && o.wing && o.boss2 && o.draw, '灯の底 🟥 攻撃のとどく所が赤く光る（かまえ → 当たる瞬間に強く）・弾の ねらいも 長い 赤い帯 ' + r);
        }
        // 🎯 灯の底 練習場（2026-12-07）: 敵と 強さを えらぶ・たおすと また出る・ほかの むしは 出ない・底の主を たおしても おわらない・記録しない・えらびなおす
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}; const keep = localStorage.getItem('inamu_deep'); W._d = null;
                W.open(); const runs0 = W.data().runs, F = W.DATA.FOES, dlg = () => document.getElementById('dp-dialog'), btn = t => [...document.querySelectorAll('#dp-dialog button:not(.dp-mark)')].find(b => b.textContent.includes(t));
                const run = n => { for (let i = 0; i < n; i++) W.update(0.016); };
                document.getElementById('dp-pracgo').click();
                out.list = !dlg().hidden && dlg().textContent.includes('練習場') && document.querySelectorAll('#dp-dialog .dp-prac-foe').length === Object.keys(F).length && document.querySelectorAll('#dp-dialog .dp-prac-tier button').length === 5;
                btn('古き').click(); document.querySelector('#dp-dialog .dp-prac-foe[data-t="mantis"]').click();
                let g = W.g; W.stop(); out.start = !!g && g.prac.t === 'mantis' && g.prac.tier === 3 && dlg().hidden && g.foes.length === 0;
                g.p.hp = g.p.maxHp = 99; run(100);
                const e = g.foes.find(f => f.prac); out.spawn = !!e && e.t === 'mantis' && e.tier === 3 && e.name.includes('古き') && g.foes.length === 1;
                W.killFoe(e); run(60); out.rest = g.foes.filter(f => !f.dead).length === 0 && g.prac.n === 1; run(100);
                out.again = g.foes.filter(f => !f.dead && f.prac && f.t === 'mantis').length === 1 && g.foes.length === 1;
                W.draw(); out.draw = true;
                W.pause(); out.pause = !!btn('選び直す'); btn('選び直す').click(); out.repick = !W.g && !dlg().hidden && document.querySelector('#dp-dialog .dp-prac-foe.on').dataset.t === 'mantis' && document.querySelector('#dp-dialog .dp-prac-tier button.on').dataset.tier === '3';
                btn('ふつう').click(); document.querySelector('#dp-dialog .dp-prac-foe[data-t="boss2"]').click(); g = W.g; W.stop(); g.p.hp = g.p.maxHp = 99; run(100);
                const b2 = g.foes.find(f => f.prac && f.t === 'boss2'); out.boss = !!b2 && g.areaI === 2 && g.prac.tier === 1; W.killFoe(b2); run(10); out.bossNoEnd = !g.over && !g.clear && g.prac.n === 1;
                W.startPrac('sandking', 1); W.stop(); out.area = W.g.areaI === 2; W.startPrac('rhino', 1); W.stop(); out.area = out.area && W.g.areaI === 1; W.startPrac('crawl', 2); g = W.g; W.stop(); run(100); out.mobs = g.foes.filter(f => f.prac && f.t === 'crawl').length === 3 && g.foes.every(f => f.max > F.crawl.hp);
                g.p.hp = 0; run(2); out.end = g.over && dlg().textContent.includes('練習場') && !!btn('もう一度') && !!btn('ほかの敵') && W.data().runs === runs0;
                btn('もう一度').click(); out.retry = !!W.g && W.g !== g && W.g.prac.t === 'crawl' && W.g.prac.tier === 2; W.stop();
                W.g.p.hp = 0; run(2); btn('ほかの敵').click(); out.other = !W.g && !dlg().hidden && !!document.querySelector('#dp-dialog .dp-prac-foe');
                btn('戻る').click(); out.back = dlg().hidden && !document.getElementById('dp-menu').hidden;
                W.net = { n: 2, seat: 1, names: ['a', 'b'], ready: {}, left: {}, diff: 1 }; W.renderTeam(W.net); out.team = document.getElementById('dp-pracgo').hidden; W.openPrac(); W.startPrac('hop', 1); out.team = out.team && dlg().hidden && !W.g; W.net = null; W.renderTeam(null); out.team = out.team && !document.getElementById('dp-pracgo').hidden;
                W.startPrac('hop', 1); W.stop(); W.finish(false, true); out.quit = !W.g && W.data().runs === runs0;
                W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.list && o.start && o.spawn && o.rest && o.again && o.draw && o.pause && o.repick, '灯の底 🎯 練習場: 敵と 強さを えらぶ・たおすと 少し休んで また出る・えらびなおす ' + r);
            ok(o.area && o.team && o.boss && o.bossNoEnd && o.mobs && o.end && o.retry && o.other && o.back && o.quit, '灯の底 🎯 練習場: 底の主でも おわらない・ざこは 3びき・たおれたら もう一度 / ほかの敵・記録しない ' + r);
        }
        // 🗡 灯の底 わざを ふやす・🔖 しるし（2026-12-07）: どの強いむしも 5つ いじょう・全部 最後まで うごく・全体攻撃は かならず よけられる・紫は パリィできない・無敵の から・しるし 10こ
        {
            const r = await A(`(() => { try { const W = DeepWorld, D = W.DATA, out = {}, bad = []; const keep = localStorage.getItem('inamu_deep'); W._d = null; W.open(); W.startPrac('mantis', 1); W.stop(); const DT = 1 / 60;
                const fresh = (marks) => { const g = W.g; g.prac = { t: 'mantis', tier: 1, n: 0, wait: 1e9 }; g.foes = []; g.orbs = []; g.waves = []; g.fx = []; g.texts = []; g.over = false; g.slowT = 0; g.stop = 0; g.t = 100; g.diff = 1; g.areaI = g.stageArea = 0; g.ter = null; g.wall = null; g.evt = null; g.mine = []; W.bounds(); g.platSt = null; g.marks = marks || []; Object.assign(g.p, { x: 1200, y: D.GROUND, vx: 0, vy: 0, hp: 99, maxHp: 99, inv: 0, dodgeT: 0, dodgeCD: 0, parryT: 0, sta: 100, face: 1, onGround: true, ward: false, wardAt: 0, rallyAt: 0, rallyT: 0, hasteT: 0, mikiri: 0, echoT: 0, lungeT: 0, hold: false, charge: 0, airJ: 1 }); W.keys = {}; W.press = {}; return g; };
                const foe = (t, dx, tier) => { const e = W.addFoe(t, W.g.p.x + dx), F = D.FOES[t]; e.tier = tier || 1; e.cd = 99; e.face = dx > 0 ? -1 : 1; if (F.hang) e.y = D.HANG; if (F.hover) e.y = D.HOVER; return e; };
                const go = (e, m) => { e.mv = { m, i: -1 }; W.nextStep(e); };
                // 5つ いじょう（体力が まんたん・強さ1 でも）。ぬしは もとからの わざも ある
                fresh(); const few = []; for (const t of Object.keys(D.MOVES)) { W.g.foes = []; const e = foe(t, 200), s = new Set(); for (const d of [60, 160, 300, 500]) D.MOVES[t].forEach(m => { if (W.canMove(e, m, d)) s.add(m.name); }); const big = D.MOVES[t].filter(m => m.big); if (s.size < (D.FOES[t].boss ? 4 : 5) || !big.length || (!D.FOES[t].boss && big.some(m => s.has(m.name))) || (D.FOES[t].boss && (big.length < 5 || !big.every(m => s.has(m.name))))) few.push(t + s.size); e.hp = e.max * 0.5; if (!big.every(m => W.canMove(e, m, 300))) few.push(t + 'big'); }
                out.five = few.length === 0; if (few.length) out.few = few.join();
                // 全部の わざが 最後まで うごいて 絵も 出る
                let orb = 0; for (const t of Object.keys(D.MOVES)) for (const m of D.MOVES[t]) { const g = fresh(), e = foe(t, 200, 3); go(e, m); let n = 0; while (e.mv && n < 900) { W.update(DT); e.cd = 99; orb = Math.max(orb, g.orbs.length); if (n % 9 === 0) W.draw(); n++; } if (n >= 900 || e.hide || e.iv > 0 || !isFinite(e.x + g.p.x + g.p.y)) bad.push(t + m.name); }
                out.run = bad.length === 0; out.orbs = orb <= D.ORB_MAX && orb > 12; if (bad.length) out.bad = bad.slice(0, 5).join();
                // 🟪 マップ全体: いちばん むずかしくても、正しく うごけば 当たらない
                let tx = null; const toSafe = (p, ok3) => { const okx = x => x > 24 && x < D.WORLD_W - 24 && ok3(x) && ok3(x - 10) && ok3(x + 10); if (tx === null || !okx(tx)) { tx = null; for (let s = 0; s < 420 && tx === null; s += 4) for (const k of [1, -1]) if (tx === null && okx(p.x + k * s)) tx = p.x + k * s; } if (tx !== null && Math.abs(tx - p.x) > 5) W.keys[tx > p.x ? 'right' : 'left'] = true; }; // 行き先を決めたら、そこが あぶなくなるまで 変えない
                const hit = []; for (const t of Object.keys(D.MOVES)) for (const m of D.MOVES[t]) if (m.big) for (let q = 0; q < 3; q++) { const g = fresh(), p = g.p; g.diff = 4; g.areaI = g.stageArea = 2; p.x = 60 + Math.random() * (D.WORLD_W - 120); const e = foe(t, 200, 10); go(e, m); let n = 0; tx = null;
                    while ((e.mv || g.ter || g.wall) && n < 1500) { const S = e.mv ? m.steps[e.mv.i] : {}, N = S.st === 'wind' ? m.steps[e.mv.i + 1] : S.st === 'act' ? S : null; W.keys = {};
                        if (m.kind === 'grow' && N && N.zone) { if (S.st === 'act' || e.stT < 0.16) { if (p.onGround) W.press.jump = performance.now(); W.keys.jump = true; } }
                        else if (g.ter) { const T = g.ter, all = T.segs.length === 1 && T.segs[0][1] - T.segs[0][0] > 1000; if (all) { const L = D.PLATS.filter((q, i) => !W.platDown(i)).concat(T.pl), q = L.map(a => a[0] + a[2] / 2).sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0], on = p.onGround && p.y < D.GROUND - 10; if (!on || Math.abs(q - p.x) > 50) { if (Math.abs(q - p.x) > 10) W.keys[q > p.x ? 'right' : 'left'] = true; if (Math.abs(q - p.x) < 50 && T.W - T.w > 0.5) { if (p.onGround) W.press.jump = performance.now(); W.keys.jump = true; } } }
                            else toSafe(p, x => !W.terBad(x, D.GROUND, true)); }
                        else if (N && m.kind === 'sweep') { const z = N.zone(e, p)[0], c = (z.x1 + z.x2) / 2; if (S.st === 'act' && Math.abs(c - p.x) < 200) { if (p.onGround && p.y >= D.GROUND) W.press.jump = performance.now(); W.keys.jump = true; } }
                        else if (N && N.zone) { const z = N.zone(e, p);
                        if (m.kind === 'layers') { if (z[0].y2 < D.GROUND) { if (p.y < D.GROUND - 10) W.keys.down = true; } else if (S.st === 'act' || e.stT < 0.16) { if (p.onGround) W.press.jump = performance.now(); W.keys.jump = true; } }
                        else toSafe(p, x => !z.some(a => W.zoneHit(a, { x, y: p.y }))); }
                        e.cd = 99; W.update(DT); n++; } if (p.hp < 99) hit.push(t + m.name); }
                out.avoid = hit.length === 0; if (hit.length) out.hit = hit.join();
                // 🟪 紫は パリィ できない・ざこにも 当たる・つかれて 何度も 出さない
                { const g = fresh(), m = D.MOVES.rhino.find(q => q.big), e = foe('rhino', 200), mob = foe('crawl', -300); mob.hp = mob.max = 100; go(e, m); while (e.st === 'wind') { W.update(DT); e.cd = 99; } const h = g.p.hp; g.p.inv = 0; g.p.parryT = 0.2; const a = W.incoming(e, 1, null, null); out.np = a === 'hit' && g.p.hp < h && mob.hp < 100;
                  const e2 = foe('mantis', 100); go(e2, D.MOVES.mantis[0]); while (e2.st === 'wind') W.nextStep(e2); g.p.inv = 0; g.p.parryT = 0.2; out.canPar = W.incoming(e2, 1, null, null) === 'parry'; }
                { const g = fresh(), e = foe('rhino', 200); e.hp = e.max * 0.5; let n = 0, k = 0; for (let i = 0; i < 60; i++) { W.pickMove(e, 200); if (e.mv.m.big) n++; } out.gap = n <= 1; g.t += D.BIG_GAP + 1; for (let i = 0; i < 80; i++) { W.pickMove(e, 200); if (e.mv.m.big) k++; } out.gap = out.gap && k === 1; }
                // 🛡 無敵: さす・溜め突きは きかない → はね返した 弾・影返しで われて すき
                { const g = fresh(), e = foe('rhino', 60), h = e.hp; e.iv = 4; W.strike(e, 50); W.strike(e, 50, true); out.iv = e.hp === h && e.iv > 0; W.hurtFoe(e, 10, 'はね返し'); out.ivBreak = !(e.iv > 0) && e.stun >= D.IV_STUN - 0.01 && e.hp < h; e.iv = 4; e.stun = 0; W.counter(e); out.ivBreak = out.ivBreak && !(e.iv > 0); }
                // 🔖 しるし
                const M = {};
                { let g = fresh(['mantis']), e = foe('rhino', 60); e.hp = e.max = 9999; g.p.mikiri = 1; W.strike(e, 10); const h = e.hp; for (let i = 0; i < 20; i++) { e.cd = 99; W.update(DT); } M.mantis = e.hp < h && h - e.hp <= 9999 - h; }
                { const g = fresh(['rhino']), e = foe('mantis', 60); g.p.parryT = 0.1; W.incoming(e, 1); g.p.inv = 0; const w = g.p.ward, h = g.p.hp; W.hurtPlayer(1); const s = g.p.hp === h; g.p.inv = 0; g.p.parryT = 0.1; W.incoming(e, 1); M.rhino = w && s && !g.p.ward; }
                { const g = fresh(['spider']), e = foe('mantis', 60); e.face = 1; e.hp = e.max = 9999; W.strike(e, 5); const b = foe('boss1', 60); b.face = 1; W.strike(b, 5); M.spider = e.slowT > b.slowT && b.slowT > 0; }
                { const g = fresh(['hornet']), e = foe('mantis', 60); g.p.onGround = false; g.p.airJ = 0; g.p.sta = 50; g.p.dodgeT = 0.28; g.p.mikiriShown = false; W.incoming(e, 1); M.hornet = g.p.airJ === 1 && g.p.sta > 50; }
                { const g = fresh(['scorpion']), e = foe('shell', 60); e.hp = e.max = 9999; W.strike(e, 100); const a = 9999 - e.hp; W.strike(e, 100, true); const h = e.hp; W.strike(e, 100); M.scorpion = a < 30 && h - e.hp > 90; }
                { const g = fresh(['blademantis']), e = foe('mantis', 60); g.p.parryMax = 0.2; g.p.parryT = 0.2; W.incoming(e, 1); const a = g.p.hasteT; g.p.hasteT = 0; g.p.inv = 0; g.p.parryT = 0.04; W.incoming(e, 1); M.blademantis = a > 1 && !(g.p.hasteT > 0); }
                { const go2 = mk => { const g = fresh(mk); g.p.hold = true; g.p.charge = 0.4; W.keys.attack = true; W.press.dodge = performance.now(); W.update(DT); return g.p.dodgeT > 0 ? g.p.charge : -1; }; M.steelbeetle = go2(['steelbeetle']) >= 0.39 && go2([]) < 0.1; }
                { const g = fresh(['poisonspider']), e = foe('mantis', 60); e.hp = e.max = 9999; g.p.hp = 50; W.hurtPlayer(1); for (let i = 0; i < 3; i++) W.strike(e, 5); const a = g.p.hp; g.p.inv = 0; W.hurtPlayer(1); for (let i = 0; i < 3; i++) W.strike(e, 5); M.poisonspider = a === 50 && g.p.hp === 49; }
                { const go3 = mk => { const g = fresh(mk), p = g.p; g.orbs.push({ x: p.x + 14, y: p.y - 20, vx: -200, vy: 0, r: 7, life: 2, foe: true, dmg: 1 }); p.parryT = 0.2; p.parryMax = 0.2; W.update(DT); return g.orbs.filter(o => !o.foe && !o.dead).length; }; M.queenbee = go3(['queenbee']) === 3 && go3([]) === 1; }
                { const g = fresh(['moth']); for (let i = 0; i < 5; i++) { if (g.p.oil) break; W.doMikiri(null); } M.moth = g.p.oil === 1; g.p.oil = 0; }
                { const go5 = mk => { const g = fresh(mk), e = foe('crawl', 40); e.hp = e.max = 9999; W.press.dodge = performance.now(); W.keys = { right: true }; for (let i = 0; i < 12; i++) W.updatePlayer(DT); W.keys = {}; return g.p.sta; }; M.centi = go5(['centi']) >= go5([]) + 20; }
                { const go6 = mk => { const g = fresh(mk); g.p.hp = 1; return W.might(); }; M.hollow = go6(['hollow']) > go6([]) * 1.15; }
                { const go4 = mk => { const g = fresh(mk), e = foe('mantis', 60), q = foe('crawl', 160); for (let i = 0; i < 6; i++) g.orbs.push({ x: g.p.x + i * 20, y: 300, vx: 0, vy: 0, r: 7, life: 2, foe: true, dmg: 1 }); W.counter(e); return g.orbs.filter(o => o.dead).length + (q.stun > 0 ? 10 : 0); }; M.sandking = go4(['sandking']) === 16 && go4([]) === 0; }
                out.marks = Object.keys(M).length === 13 && Object.values(M).every(v => v === true); if (!out.marks) out.M = M;
                // もらう・3つまで・練習場では もらわない・ためせる・チュートリアルでは なし
                W.finish(false, true); const d = W.data(); d.marks = []; d.eqM = []; W.start(); W.stop(); const rd = W.rollDrop; W.rollDrop = t => D.DROPS[t][0]; { const g = W.g; g.foes = []; ['mantis', 'rhino', 'spider', 'hornet', 'scorpion'].forEach(t => { const e = W.addFoe(t, 1200); W.killFoe(e); }); out.gain = d.marks.length === 5 && d.eqM.length === 4 && g.marks.length === 4 && JSON.parse(localStorage.getItem('inamu_deep')).marks.length === 5; W.draw(); W.finish(false, true); }
                document.querySelectorAll('#dp-dialog').forEach(q => { q.hidden = true; }); W.openMarks(); const card = t => document.querySelector('#dp-dialog .dp-mark[data-mark="' + t + '"]'); out.own = !card('m_togi') && !card('sandking') && document.querySelectorAll('#dp-dialog .dp-mark').length === 5 && document.getElementById('dp-dialog').textContent.includes('5 / ' + Object.keys(D.MARKS).length); card('scorpion').click(); out.max = d.eqM.length === 4 && !d.eqM.includes('scorpion'); card('rhino').click(); card('scorpion').click(); out.swap = d.eqM.join() === 'mantis,spider,hornet,scorpion' && document.getElementById('dp-markb').textContent.includes('4 / 4'); document.getElementById('dp-dialog').hidden = true;
                W._pm = null; W.openPrac(); out.prac = !!card('rhino') && !card('m_togi'); W.startPrac('queenbee', 1); W.stop(); { const g = W.g, e = W.addFoe('queenbee', 1200); W.killFoe(e); out.prac = out.prac && g.marks.length === 4 && d.marks.length === 5; W.finish(false, true); } W.rollDrop = rd;
                W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null; W._pm = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.five && o.run && o.orbs, '灯の底 🗡 わざ: 強いむし・ぬしは 5つ いじょう・全部 最後まで うごく・弾は 多すぎない ' + r);
            ok(o.avoid && o.np && o.canPar && o.gap, '灯の底 🟪 マップ全体の 攻撃: かならず よけられる・パリィできない・ざこにも 当たる・つづけて 出さない ' + r);
            ok(o.iv && o.ivBreak, '灯の底 🛡 無敵の からは はね返した 弾・影返しで われる ' + r);
            ok(o.marks && o.gain && o.own && o.max && o.swap && o.prac, '灯の底 🔖 しるし: もとの13この 効きめ・たおすと もらう・4つまで・持っているものだけ出る・練習場で ためせる ' + r);
        }
        // 🧱 灯の底（2026-12-07 その3）: ぬしは5体・地上のぬしも空へ攻撃・足場を落とす／生やす・まん中の大きな壁・めったに起きない出来事と ひみつのしるし
        {
            const r = await A(`(() => { try { const W = DeepWorld, D = W.DATA, out = {}, DT = 1 / 60, G = D.GROUND; const keep = localStorage.getItem('inamu_deep'); W._d = null; W.open(); W.startPrac('mantis', 1); W.stop();
                const fresh = marks => { const g = W.g; g.prac = { t: 'mantis', tier: 1, n: 0, wait: 1e9 }; g.foes = []; g.orbs = []; g.waves = []; g.fx = []; g.texts = []; g.over = false; g.slowT = 0; g.stop = 0; g.t = 100; g.diff = 1; g.areaI = g.stageArea = 0; g.ter = g.wall = g.evt = null; g.mine = []; g.reborn = false; W.bounds(); g.platSt = null; g.marks = marks || []; Object.assign(g.p, { x: 600, y: G, vx: 0, vy: 0, hp: 20, maxHp: 20, inv: 0, dodgeT: 0, dodgeCD: 0, parryT: 0, sta: 100, face: 1, onGround: true, wasGround: true, ward: false, mikiri: 0, lungeT: 0, atkT: 0, atkCD: 0, hold: false, charge: 0, airJ: 1, oil: 0, fury: 0, tri: null, mrN: 0, hitN: 0, shade: 0, shadeAt: 0, slamAt: 0, healT: 0 }); W.keys = {}; W.press = {}; return g; };
                const foe = (t, x, hp) => { const e = W.addFoe(t, x), F = D.FOES[t]; e.x = x; e.cd = 99; e.face = -1; if (hp) e.hp = e.max = hp; if (F.hang) e.y = D.HANG; if (F.hover) e.y = D.HOVER; return e; };
                const go = (e, m) => { e.mv = { m, i: -1 }; W.nextStep(e); }, step = (n, e) => { for (let i = 0; i < n; i++) { W.update(DT); if (e) e.cd = 99; } }, mv = (t, k) => D.MOVES[t].find(m => m.kind === k);
                // 地上のぬしは みんな 空への攻撃を 持っている・相手が上にいると 出やすい
                const land = Object.keys(D.MOVES).filter(t => !D.FOES[t].hang && !D.FOES[t].hover && (D.FOES[t].body || t) !== 'boss2'); out.land = land.length >= 9 && land.filter(t => !D.MOVES[t].some(m => m.air)).join();
                { const g = fresh(), e = foe('rhino', 900), cnt = () => { let n = 0; for (let i = 0; i < 400; i++) { e.mv = null; W.pickMove(e, 300); if (e.mv && e.mv.m.air) n++; } return n; }; const a = cnt(); g.p.y = D.PLATS[1][1]; const b = cnt(); out.up = b > a * 1.5; e.mv = null; }
                // 足場を落とす: 上の人に当たる・足場が落ちる・もどる
                { const t = land.find(q => mv(q, 'drop')), g = fresh(), e = foe(t, 1100), P = D.PLATS[1]; g.p.x = P[0] + P[2] / 2; g.p.y = P[1]; g.p.inv = 0; go(e, mv(t, 'drop')); let n = 0; while (e.mv && n++ < 300) { step(1, e); if (n % 9 === 0) W.draw(); if (D.PLATS.every((q, i) => W.platDown(i))) out.fall = true; } out.fall = out.fall && g.p.hp < 20 && g.p.y === G; g.p.inv = 9; step(400, e); out.fallBack = !W.platDown(0); }
                // 足場が生える: 上にいれば 当たらない
                { const t = land.find(q => mv(q, 'grow')), g = fresh(), e = foe(t, 1100); go(e, mv(t, 'grow')); step(50, e); const q = g.ter.pl[1]; g.p.x = q[0] + q[2] / 2; g.p.y = q[1] - 10; let n = 0; while (e.mv && n++ < 400) { step(1, e); if (n % 9 === 0) W.draw(); } out.grow = g.p.hp === 20 && g.p.y === q[1]; }
                // 大きな壁: 敵のいる側に せまくなる・反対の人は 当たらずに 引きこまれる・まん中は 当たる・時間で もどる・たおすと 消える
                { const t = land.find(q => mv(q, 'gate')), M = D.WORLD_W / 2, w = x => { const g = fresh(), e = foe(t, 1100); e.hp = 9999; g.p.x = x; go(e, mv(t, 'gate')); let n = 0; while (e.mv && n++ < 300) { step(1, e); if (n % 9 === 0) W.draw(); } return [g, e]; };
                  let [g, e] = w(200); out.wall = g.p.hp === 20 && g.p.x > M; W.keys = { left: true }; for (let i = 0; i < 120; i++) { g.p.inv = 1; step(1, e); } out.wall = out.wall && g.p.x > M && g.p.x < M + 80; W.keys = {}; { W._last = new Map(); const s = JSON.parse(JSON.stringify(W.snap())), q = { foes: [], orbs: [], waves: [], dead: [], t: 0, rev: 1e9 }; W.g = q; W.applySnap(s); out.snap = !!q.wall && q.wall.lo === g.wall.lo && q.wall.hi === g.wall.hi; W.g = g; W.bounds(); } for (let i = 0; i < 1500 && g.wall; i++) { g.p.inv = 1; step(1, e); } out.wallBack = !g.wall; W.keys = { left: true }; for (let i = 0; i < 90; i++) { g.p.inv = 1; step(1, e); } out.wallBack = out.wallBack && g.p.x < M;
                  [g, e] = w(M - 10); out.wallHit = g.p.hp === 19; W.hurtFoe(e, 1e6); step(5); out.wallDie = !g.wall; }
                // 🤫 出来事: 確率は 0.1〜2%・全部 始まって 終わる・しるしが もらえる・2回めは 灯が もどる・進みぐあいは 変わらない
                const E = D.EVENTS, ids = Object.keys(E), R = Object.keys(D.MARKS).filter(k => D.MARKS[k].rare); out.n = ids.length === 10 && ids.every(k => E[k].p >= 0.1 && E[k].p <= 2 && D.MARKS['x_' + k]) && R.length === 10;
                { let s = 0, good = true; for (const k of ids) { const q = W.rollEvent(s + E[k].p / 2); if (!q || q.id !== k || q.at < E[k].at[0] || q.at > E[k].at[1] || q.at >= D.LADDER_N) good = false; s += E[k].p; } out.roll = good && s < 11 && W.rollEvent(s + 0.01) === null; }
                W.finish(false, true); const d = W.data(); d.marks = []; d.eqM = []; W.openMarks(); const dlg = document.getElementById('dp-dialog'); out.secret = !dlg.querySelector('[data-mark^="x_"]') && !R.some(k => dlg.textContent.includes(D.MARKS[k].name)); dlg.hidden = true; W._pm = null; W.openPrac(); out.secret = out.secret && !dlg.querySelector('[data-mark^="x_"]'); dlg.hidden = true;
                const rev0 = W.rollEv; W.rollEv = id => 'x_' + id; const badE = []; let size = 0; for (const id of ids) { W.start(); W.stop(); const g = W.g; g.ladder = W.makeLadder(); g.plan = { id, at: 1 }; g.stage = 1; g.cleared = 1; g.stageArea = g.ladder[1].ai; g.duelRest = 0; g.p.hp = 3; let n = 0, most = 0, bars = 0; const c0 = d.marks.length;
                    while (!g.evDone && n++ < 6000) { g.p.inv = 1; W.update(DT); if (n % 40 === 0) W.draw(); if (n === 90) bars = g.foes.filter(e => e.ev).length; most = Math.max(most, g.foes.length); size = Math.max(size, JSON.stringify(W.meState()).length); if (n > 200 && n % 20 === 0) { const e = g.foes.find(q => q.ev && !q.dead); if (e) { e.iv = 0; e.hide = 0; W.hurtFoe(e, 1e6); } } }
                    if (g.evDone !== id || g.evt || g.over || g.clear || g.cleared !== 1 || g.stage !== 1 || !d.marks.includes('x_' + id) || most < (E[id].flee ? 1 : 2)) badE.push(id + [g.evDone, g.over, g.clear, g.cleared, g.stage, most, n].join('/'));
                    g.p.hp = 1; W.evtStart(id); W.gainRare(id); if (g.p.hp !== g.p.maxHp) badE.push(id + '2回め'); W.finish(false, true); }
                out.ev = badE.length === 0; if (badE.length) out.evBad = badE.join(); out.size = size;
                { W.start(); W.stop(); const g = W.g; g.ladder = W.makeLadder(); g.evDone = null; W.evtStart('gold'); let n = 0; while (g.evt && n++ < 3000) { g.p.inv = 1; W.update(DT); } out.flee = !g.evt && !g.evDone; W.finish(false, true); }
                dlg.hidden = true; W.openMarks(); out.own = dlg.querySelectorAll('[data-mark^="x_"]').length === 10; dlg.hidden = true; W.rollEv = rev0;
                // 🤫 しるしの力
                W.startPrac('mantis', 1); W.stop(); const M = {};
                { const f = mk => { const g = fresh(mk), e = foe('mantis', 650, 9999); W.strike(e, 100); const a = e.hp; step(20, e); return a - e.hp; }; M.twin = f(['x_twin']) > 20 && f([]) === 0; }
                { const g = fresh(['x_swarm']), e = foe('mantis', 900, 9999); for (let i = 0; i < 3; i++) W.strike(e, 1); const a = g.mine.length; W.strike(e, 1); const b = g.mine.length, h = e.hp; W.draw(); for (let i = 0; i < 120; i++) { g.p.inv = 1; step(1, e); } M.swarm = a === 0 && b === 3 && h - e.hp > 10 && g.mine.length === 0; }
                { const f = mk => { const g = fresh(mk); let k = 0; g.p.y = G - 100; g.p.onGround = g.p.wasGround = false; for (let i = 0; i < 5; i++) { const v = g.p.vy = 100; W.press.jump = performance.now(); W.updatePlayer(DT); if (g.p.vy < 0) k++; W.press = {}; } return k; }; M.wings = f(['x_wings']) === 5 && f([]) === 1; }
                { const g = fresh(['x_march']), e = foe('mantis', 660, 9999), s = []; for (let i = 0; i < 6; i++) { g.p.inv = 0; const h = g.p.hp; W.hurtPlayer(1); s.push(h - g.p.hp); } M.march = s.join() === '1,1,0,1,1,0' && e.stun > 0; }
                { const f = mk => { const g = fresh(mk), e = foe('mantis', 680, 9999); g.p.y = G - 200; g.p.vy = 500; g.p.onGround = g.p.wasGround = false; for (let i = 0; i < 60; i++) { g.p.inv = 1; step(1, e); } return 9999 - e.hp; }; M.clash = f(['x_clash']) > 10 && f([]) === 0; }
                { const f = mk => { const g = fresh(mk), e = foe('crawl', 900); g.gems = []; W.killFoe(e); const n = g.gems.length; return n; }; M.gold = f(['x_gold']) === f([]) * 2; }
                { const g = fresh(['x_trio']), a = W.might(); W.trio('par'); W.trio('mik'); const b = W.might(); W.trio('back'); const c = W.might(); M.trio = a === b && Math.abs(c / a - 2) < 0.01 && g.p.fury === 12; for (let i = 0; i < 730; i++) { g.p.inv = 1; step(1); } M.trio = M.trio && Math.abs(W.might() - a) < 0.01; }
                { const f = mk => { const g = fresh(mk), e = foe('mantis', 1000, 9999), q = foe('rhino', 1200, 9999); g.p.hold = true; g.p.charge = 5; W.keys = {}; for (let i = 0; i < 50; i++) { g.p.inv = 1; step(1, e); q.cd = 99; } return (e.hp < 9999) + (q.hp < 9999); }; M.queen = f(['x_queen']) === 2 && f([]) === 0; }
                { const f = mk => { const g = fresh(mk), e = foe('mantis', 660, 9999); W.press.dodge = performance.now(); W.updatePlayer(DT); g.p.dodgeT = 0; g.p.x = 600; g.p.face = 1; g.backs = 0; e.face = -1; W.strike(e, 10); const a = g.backs; W.strike(e, 10); return [a, g.backs].join(); }; M.night = f(['x_night']) === '1,1' && f([]) === '0,0'; }
                { const g = fresh(['x_abyss']); g.p.hp = 1; W.hurtPlayer(1); const a = g.p.hp; g.p.inv = 0; g.p.hp = 1; W.hurtPlayer(1); M.abyss = a === 20 && g.p.hp <= 0; }
                out.rare = ids.every(k => M[k] === true); if (!out.rare) out.M = M; W.finish(false, true);
                W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null; W._pm = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.land === '' && o.up && o.fall && o.fallBack && o.grow, '灯の底 地上のぬし: 空へ攻撃・足場を落とす・足場を生やす ' + r);
            ok(o.wall && o.snap && o.wallBack && o.wallHit && o.wallDie, '灯の底 🧱 大きな壁: せまくなる・引きこまれる間は当たらない・もどる・倒すと消える ' + r);
            ok(o.n && o.roll && o.secret && o.ev && o.flee && o.own && o.size > 0 && o.size < 1400, '灯の底 めったに起きない出来事: 10個・確率・しるし・持つまで見えない ' + r);
            ok(o.rare, '灯の底 ひみつのしるし: 10個の効きめ ' + r);
        }
        // 💨 灯の底（2026-12-07 その2）: 見切り・影返しのスローは同じ長さ・攻撃が届く場所だけ見切り・遠くの敵にも影返し・パリィでとてもゆっくり・マップは 1600・🌋 地形（溶岩・奈落・浮き島）
        {
            const r = await A(`(() => { try { const W = DeepWorld, D = W.DATA, out = {}; const keep = localStorage.getItem('inamu_deep'); W._d = null; W.open(); W.startPrac('mantis', 1); W.stop(); const DT = 1 / 60, G = D.GROUND;
                const fresh = () => { const g = W.g; g.prac = { t: 'mantis', tier: 1, n: 0, wait: 1e9 }; g.foes = []; g.orbs = []; g.waves = []; g.slowT = 0; g.stop = 0; g.t += 50; g.ter = null; g.platSt = null; g.marks = []; Object.assign(g.p, { x: 200, y: G, vx: 0, vy: 0, hp: 20, maxHp: 20, inv: 0, dodgeT: 0, dodgeCD: 0, parryT: 0, parryCD: 0, sta: 100, face: 1, onGround: true, mikiri: 0, mikiriSrc: null, mikiriShown: false, lungeT: 0, hold: false, atkBuf: 0, atkCD: 0, atkT: 0, airJ: 1 }); W.keys = {}; W.press = {}; return g; };
                out.map = D.WORLD_W === 1360 && D.PLATS.every(q => q[0] >= 0 && q[0] + q[2] <= D.WORLD_W);
                // 攻撃が届く場所で、当たる寸前に回避 → 見切り。届かない場所・早すぎ・攻撃していないときは ならない
                const mv = (t, name, x, wait, dir) => { const g = fresh(), e = W.addFoe(t, 600); g.p.x = x; e.cd = 99; e.face = x < 600 ? -1 : 1; e.y = D.FOES[t].hover ? D.HOVER : e.y; e.mv = { m: D.MOVES[t].find(q => q.name === name), i: -1 }; W.nextStep(e); let n = 0; while (e.st === 'wind' && e.stT > wait && n++ < 200) W.update(DT); if (dir) W.keys = { [dir < 0 ? 'left' : 'right']: true }; W.press.dodge = performance.now(); for (let i = 0; i < 12; i++) { W.update(DT); W.keys = {}; } return [g, e]; };
                const M0 = D.MOVES.mantis[0].name;
                { const a = mv('mantis', M0, 540, 0.04, -1)[0].p, b = mv('mantis', M0, 540, 0.04, 1)[0].p; out.near = a.mikiri > 0 && b.mikiri > 0 && a.hp === 20; out.far = [100, 250, 1100].every(x => !(mv('mantis', M0, x, 0.04, 0)[0].p.mikiri > 0)); out.early = !(mv('mantis', M0, 540, 0.3, -1)[0].p.mikiri > 0); const g2 = fresh(); W.addFoe('mantis', 260).cd = 99; W.press.dodge = performance.now(); for (let i = 0; i < 12; i++) W.update(DT); out.idle = !(g2.p.mikiri > 0); }
                // 遠くからの弾・波: 元の場所に当たるものだけ。よける向きは どちらでもよい → 影返しは遠くの敵にも届く
                { const shot = (o, dir, w) => { const g = fresh(), e = W.addFoe('mantis', 1280); g.p.x = 600; e.cd = 99; (w ? g.waves : g.orbs).push(Object.assign({ src: e }, o)); W.keys = { [dir < 0 ? 'left' : 'right']: true }; W.press.dodge = performance.now(); for (let i = 0; i < 12; i++) { W.update(DT); W.keys = {}; } return [g, e]; }, orb = (x, y) => ({ x, y: G - y, vx: -250, vy: 0, r: 8, foe: true, life: 4 }), wave = x => ({ x, dir: -1, life: 2 });
                  out.orb = [-1, 1].every(d => shot(orb(645, 20), d)[0].p.mikiri > 0 && !(shot(orb(645, 90), d)[0].p.mikiri > 0)) && !(shot(orb(900, 20), -1)[0].p.mikiri > 0) && !(shot(orb(560, 20), -1)[0].p.mikiri > 0);
                  out.wave = [-1, 1].every(d => shot(wave(650), d, 1)[0].p.mikiri > 0) && !(shot(Object.assign(wave(700), { life: 0.1 }), 1, 1)[0].p.mikiri > 0);
                  const [g, e] = shot(orb(645, 20), -1); out.slow = g.p.mikiriSrc === e && g.slowT > 0 && g.slowK === D.SLOW.k; e.mv = null; e.st = 'walk'; e.hp = e.max = 9999; g.slowT = 0; g.p.dodgeT = 0; g.p.atkBuf = 0.2; g.p.atkCD = 0; W.updatePlayer(DT); const d = (9999 - e.hp) / (D.ATK * D.CTR_K * W.might() * (W.ch().ctr || 1)), want = 2 * (3 + 0.6 * W.pl('shadow') + W.ch().back); out.farCtr = Math.abs(g.p.x - e.x) < 90 && Math.abs(d - want) < want * 0.15 && g.slowT === D.SLOW.t && g.slowK === D.SLOW.k; }
                // 一度受けた攻撃では見切りにならない
                { const g = fresh(), e = W.addFoe('mantis', 600), p = g.p; p.x = 560; e.st = 'act'; e.stAt = 1; e.hitDone = false; W.hitAll(e, 1, () => true); p.inv = 0.5; p.dodgeT = 0.19; p.dx0 = p.x; p.dy0 = p.y; W.hitAll(e, 1, () => true); out.once = p.hp === 19 && !(p.mikiri > 0); }
                // 👥 倒れたら自分の体も薄い
                { const g = fresh(), dk = W.drawKnight, al = []; W.drawKnight = (c, q, ch, a) => { if (q === g.p) al.push(a); }; W.draw(); W.net = { seat: 0, host: true, names: ['A', 'B'], n: 2, diff: 1, ready: {}, left: {}, bots: [] }; g.p.hp = 0; W.draw(); W.net = null; g.p.hp = 20; delete W.drawKnight; if (W.drawKnight !== dk) W.drawKnight = dk; out.body = al.length === 2 && al[0] === 1 && al[1] === 0.3; }
                // 🛡 パリィは みじかく とても ゆっくり・🗡 強さ
                { const g = fresh(), e = W.addFoe('mantis', 240); g.p.parryT = 0.2; W.incoming(e, 1); out.parry = g.slowT === D.PARRY_SLOW.t && g.slowK === D.PARRY_SLOW.k && D.PARRY_SLOW.k < D.SLOW.k && D.PARRY_SLOW.t < D.SLOW.t && D.SLOW.k < 0.2; out.atk = D.ATK > 12 && D.ATK * D.CTR_K < 12 * 1.6; }
                // 🌋 溶岩の床・🏝 浮き島: 予告のあいだは いたくない → 乗ると灯 −1 で はね上がる → 足場の上は安全 → もとにもどる
                const ter = (t, name) => { const g = fresh(), e = W.addFoe(t, 1200), m = D.MOVES[t].find(q => q.name === name); e.cd = 99; e.mv = { m, i: -1 }; W.nextStep(e); return [g, e]; };
                { const [g, e] = ter('boss1', '溶岩の床'), s = g.ter.segs.find(q => q[1] - q[0] > 150), p = g.p; p.x = (s[0] + s[1]) / 2; let n = 0; while (g.ter.w > 0 && n++ < 200) { p.inv = 0; W.update(DT); p.x = (s[0] + s[1]) / 2; } const h = p.hp; e.mv = null; e.st = 'walk'; e.cd = 99; W.draw(); for (let i = 0; i < 4; i++) { W.update(DT); e.cd = 99; } out.lava = h === 20 && p.hp === 19 && p.vy < -300 && !!g.ter && g.ter.segs.length >= 4; p.inv = 0; p.x = s[1] + 60; p.y = G; p.vy = 0; for (let i = 0; i < 30; i++) { W.update(DT); e.cd = 99; } out.safe = p.hp === 19; for (let i = 0; i < 600; i++) { p.inv = 1; W.update(DT); e.cd = 99; e.st = 'walk'; e.mv = null; } out.back = !g.ter; }
                { const [g, e] = ter('boss2', '浮き島'), p = g.p; for (let i = 0; i < 40; i++) W.update(DT); out.isle = g.ter.pl.length === 5 && D.PLATS.every((q, i) => W.platDown(i)) && W.terPl().length === 5; W.draw(); const q = g.ter.pl[2]; p.x = q[0] + q[2] / 2; p.y = q[1] - 20; p.vy = 0; let n = 0; while (g.ter && n++ < 700) { p.inv = 0; g.orbs = []; W.update(DT); e.cd = 99; if (e.st === 'walk') e.mv = null; if (g.ter) out.on = p.y === q[1]; } out.isle = out.isle && out.on && p.hp === 20 && n < 700; for (let i = 0; i < 30; i++) { W.update(DT); e.cd = 99; } out.ret = !W.platDown(0); }
                { const [g, e] = ter('boss2', '浮き島'); for (let i = 0; i < 20; i++) W.update(DT); e.stun = 1; e.st = 'stun'; e.mv = null; for (let i = 0; i < 60; i++) W.update(DT); out.cancel = !g.ter && !W.platDown(0); }
                // 👥 みんなで: 地形も送る
                { const [g] = ter('boss1', '溶岩の海'); W._last = new Map(); const s = JSON.parse(JSON.stringify(W.snap())), q = { foes: [], orbs: [], waves: [], dead: [], t: 0, rev: 1e9 }; W.g = q; W.applySnap(s); out.sync = !!q.ter && q.ter.pl.length === g.ter.pl.length && q.ter.segs.length === 1 && q.ter.k === 0; W.g = g; g.ter = null; W.g = q; W.applySnap({ f: [], g: { tr: 0 } }); out.sync = out.sync && !q.ter; W.g = g; }
                W.finish(false, true); W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.map && o.near && o.far && o.orb && o.wave && o.slow && o.once && o.body && o.farCtr && o.early && o.idle && o.parry && o.atk, '灯の底 💨 攻撃が届く場所だけ見切り → 影返し（どちらも同じスロー）・倒れた体は薄い・パリィでとてもゆっくり・攻撃力・マップの幅 ' + r);
            ok(o.lava && o.safe && o.back && o.isle && o.ret && o.cancel && o.sync, '灯の底 🌋 地形変化: 溶岩の床・浮き島・ひるませると止まる・みんなにも送る ' + r);
        }
        // 👥 灯の底 みんなで（2026-12-10「部屋を作った人以外の操作感が変わる」）: ほかの人の画面は host の時間どおりに再生・当たりは自分の画面で・はね返し・体力・とどめの演出・軽い送り方
        {
            const r = await A(`(() => { try { const W = DeepWorld, D = W.DATA, out = {}, sent = []; const keep = localStorage.getItem('inamu_deep'); W._d = null; W.open(); W.startPrac('mantis', 1); W.stop(); const DT = 1 / 60, G = D.GROUND, ns = W.netSend, nn = W.netNow; let clock = 100;
                W.netSend = o => sent.push(JSON.parse(JSON.stringify(o))); W.netNow = () => clock;
                const fresh = host => { const g = W.g; g.prac = null; g.tut = null; g.foes = []; g.orbs = []; g.waves = []; g.dead = []; g.fx = []; g.texts = []; g.slowT = 0; g.stop = 0; g.ter = null; g.wall = null; g.evt = null; g.spawnT = 1e9; g.mobT = 1e9; g.platSt = null; g.marks = []; g.pb = null; g.ua = []; g.ak = null; g.cut = {}; g.pkd = {}; g.mates = {}; g.over = false; g.kills = 0; W.bounds();
                    Object.assign(g.p, { x: 300, y: G, vx: 0, vy: 0, hp: 20, maxHp: 20, inv: 0, dodgeT: 0, dodgeCD: 0, parryT: 0, parryCD: 0, sta: 100, face: 1, onGround: true, mikiri: 0, lungeT: 0, atkT: 0 });
                    W.net = { seat: host ? 0 : 1, host, names: ['A', 'B'], n: 2, diff: 1, ready: {}, left: {}, bots: [] }; W._last = new WeakMap(); W.keys = {}; W.press = {}; sent.length = 0; clock = 100; return g; };
                // 送るのは 変わったところだけ・何も変わらない敵と弾は番号だけ・動きが変わったら すぐ送る
                { const g = fresh(true), e = W.addFoe('crawl', 800); e.cd = 99; g.orbs.push({ x: 500, y: G - 100, vx: -100, vy: 0, r: 8, foe: true, life: 4, src: e }); const s1 = W.snap(), s2 = W.snap();
                  out.delta = typeof s1.f[0] === 'object' && s2.f[0] === e.id && Array.isArray(s1.o[0]) && s2.o[0] === s1.o[0][0] && !!s1.g && !s2.g && s1.R === 100 && JSON.stringify(s2).length < 120; out.now = !W.snapNow(); e.st = 'wind'; out.now = out.now && W.snapNow(); }
                // ほかの人の画面: とどいた ようすの間を線でつなぐ・host が ゆっくりなら 敵も ゆっくり
                { const g = fresh(false), mk = (R, T, x) => ({ R, T, f: [{ id: 7, t: 'crawl', x, y: G, hp: 500, max: 500, r: 14, face: -1, st: 'walk' }], o: [], w: [], d: [] });
                  W.pushSnap(mk(100, 10, 800)); clock = 100.05; W.pushSnap(mk(100.05, 10.05, 810)); clock = 100.11; W.update(DT); const e = g.foes.find(q => q.id === 7); out.lerp = !!e && e.x > 800.5 && e.x < 809.5;
                  clock = 100.3; W.update(DT); out.lerp = out.lerp && Math.abs(e.x - 810) < 0.5;
                  W.pushSnap(mk(100.1, 10.075, 810)); W.pushSnap(mk(100.15, 10.1, 810)); const wd = W.playSnaps(DT); out.slow = wd > 0.004 && wd < 0.6 * DT * 1.2; }
                // 敵の攻撃は 自分の画面で当たる（1回だけ）・パリィ → host に伝わるまで ひるんだまま・体力は 届いていない分を引いて見せる
                { const g = fresh(false); W.applySnap({ f: [{ id: 3, t: 'lance', x: 340, y: G, hp: 900, max: 900, r: D.FOES.lance.r, face: -1, st: 'act' }], o: [], w: [], d: [] }); const e = g.foes[0];
                  W.guestFoes(DT, DT); out.ghit = g.p.hp === 19; g.p.inv = 0; W.guestFoes(DT, DT); out.ghit = out.ghit && g.p.hp === 19;
                  e.st = 'rec'; W.guestFoes(DT, DT); g.t += 0.5; e.st = 'act'; g.p.parryT = 0.2; g.p.inv = 0; sent.length = 0; W.guestFoes(DT, DT); const ev = sent.filter(m => m.type === 'dp_ev').map(m => m.e), dm = ev.find(v => v.k === 'dmg');
                  out.gpar = g.p.hp === 19 && e.stun > 0 && e.lkN > 0 && ev.some(v => v.k === 'stun') && !!dm && e.hp === 900 - dm.d && ev.every(v => v.n > 0);
                  W.applySnap({ f: [{ id: 3, st: 'act', x: 360 }], o: [], w: [], d: [] }); g.p.inv = 0; W.guestFoes(DT, DT); out.lock = e.st === 'stun' && g.p.hp === 19;
                  W.applySnap({ ak: { 1: Math.max(...ev.map(v => v.n)) }, f: [{ id: 3, st: 'stun', stun: 0.8, hp: 900 - dm.d }], o: [], w: [], d: [] }); out.lock = out.lock && !e.lkN && e.st === 'stun' && e.hp === 900 - dm.d && !g.ua.length;
                  W.applySnap({ f: [{ id: 3, hp: 900 - dm.d - 40 }], o: [], w: [], d: [] }); out.other = g.texts.some(q => q.text === '40'); }
                // 弾: 自分の画面で当たる → 消したことを送る・パリィ → はね返して送る（host の返事まで はね返したまま）
                { const g = fresh(false), sn = (o, ak) => W.applySnap({ ak, f: [], o, w: [], d: [] }), orb = (id, x, vx, f) => [id, x, G - 20, vx, 0, 8, f, 0, 0, 0, 0, 0];
                  sn([orb(5, 310, -150, 1)]); W.updateOrbs(DT); out.orbHit = g.p.hp === 19 && !g.orbs.length && sent.some(m => m.e && m.e.k === 'cut' && m.e.id === 5); sn([5]); out.orbHit = out.orbHit && !g.orbs.length;
                  g.p.inv = 0; g.p.parryT = 0.2; sn([orb(6, 310, -150, 1)]); W.updateOrbs(DT); const o = g.orbs.find(q => q.id === 6), rf = sent.find(m => m.e && m.e.k === 'ref');
                  out.ref = !!o && !o.foe && o.vx > 0 && !!rf && o.lkN === rf.e.n && g.p.hp === 19; sn([orb(6, 290, -150, 1)]); out.ref = out.ref && g.orbs.length === 1 && !g.orbs[0].foe;
                  sn([orb(6, 330, 240, 0)], { 1: rf.e.n }); out.ref = out.ref && g.orbs.length === 1 && !g.orbs[0].foe && !g.orbs[0].lkN && g.orbs[0].x === 330; }
                // host: はね返しを受ける・どこまで入れたかを返す・ほかの人には当てない（CPU には当てる）
                { const g = fresh(true); g.orbs.push({ x: 600, y: G - 30, vx: -100, vy: 0, r: 8, foe: true, life: 4 }); W.snap(); const id = g.orbs[0].id; W.onEv(1, { k: 'ref', id, x: 640, y: G - 30, vx: 200, vy: 0, d: 50, sp: 10, n: 4 });
                  out.href = !g.orbs[0].foe && g.orbs[0].x === 640 && g.orbs.length === 3 && W.snap().ak[1] === 4;
                  const m = W.newPlayer('akari'); Object.assign(m, { mate: true, seat: 1, x: 800, tx: 800, y: G, ty: G, hp: 5, maxHp: 5 }); g.mates[1] = m; const e = W.addFoe('lance', 830); e.face = -1; e.st = 'act'; e.stAt = 1; g.p.x = 100; sent.length = 0; W.hitNow(e);
                  out.hmate = !sent.some(q => q.type === 'dp_hit') && m.hp === 5; Object.assign(m, { bot: true, keys: {}, press: {}, ai: { t: 0, atk: 0 } }); e.stAt = 2; W.hitNow(e); out.hbot = m.hp === 4; }
                // とどめの演出は ほかの人の画面にも・ざこは 返事を待たずに倒れる（host で生きていたら もどる）
                { const g = fresh(false); W.applySnap({ f: [], o: [], w: [], d: [{ id: 9, t: 'mantis', x: 500, y: G, r: 20, life: 0.6, max: 0.6, vx: 0, vy: 0, spin: 1 }] }); out.kfx = g.slowT === 0.8 && g.fx.some(f => f.k === 'shard') && g.kills === 1; }
                { const g = fresh(false); W.applySnap({ f: [{ id: 11, t: 'crawl', x: 340, y: G, hp: 10, max: 10, r: 14, face: -1, st: 'walk' }], o: [], w: [], d: [] }); const e = g.foes[0]; W.hurtFoe(e, 30, ''); out.pk = e.dead && e.pk > 0 && g.dead.length === 1;
                  W.applySnap({ ak: { 1: e.pk }, f: [11], o: [], w: [], d: [] }); out.pk = out.pk && !e.dead && e.hp === 10;
                  W.hurtFoe(e, 30, ''); W.applySnap({ ak: { 1: e.pk }, f: [], o: [], w: [], d: [{ id: 11, t: 'crawl', x: 340, y: G, r: 14, life: 0.6, max: 0.6, vx: 0, vy: 0, spin: 1 }] }); out.pk = out.pk && !g.foes.length && g.dead.length === 2 && g.kills === 1; }
                // dp_me も 変わったところだけ（マントなどは送らない）
                { const g = fresh(false); W._meL = null; const a = W.meDelta(g.p), b = W.meDelta(g.p); g.p.x += 5; const c = W.meDelta(g.p); out.me = 'char' in a && !('anim' in a) && !Object.keys(b).length && Object.keys(c).join() === 'x'; }
                W.netSend = ns; W.netNow = nn; W.net = null; W.g.over = true; W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(!/false|ERR/.test(r) && /"pk":true/.test(r), '灯の底 みんなで: ほかの人の画面も host の時間どおりに動く・攻撃と弾は自分の画面で当たる・パリィとはね返しが host に届く・体力とどめの演出も同じ・送るのは変わったところだけ ' + r);
        }
        // 🕯 灯の底（2026-12-05 その9）: さすは はなしたときに出る（溜めのとき先に出ない）・スペース / クリックで さす・二段ジャンプ・小さく速く
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}; const keep = localStorage.getItem('inamu_deep'); W._d = null;
                W.open(); W.start(); const g = W.g, p = g.p; W.stop(); g.spawnT = 1e9; g.weapons = {};
                const step = n => { for (let i = 0; i < n; i++) W.updatePlayer(0.016); };
                W.press.attack = performance.now(); W.keys = { attack: true }; step(3); out.notOnPress = p.atkT <= 0 && p.hold; W.keys = {}; step(1); out.onRelease = p.atkT > 0 && !p.hold;
                p.atkT = 0; p.atkCD = 0; W.press.attack = performance.now(); W.keys = {}; step(1); out.tap = p.atkT > 0;
                p.atkT = 0; p.atkCD = 0; W.press.attack = performance.now(); W.keys = { attack: true }; let early = false; for (let i = 0; i < 40; i++) { step(1); if (p.atkT > 0) early = true; } W.keys = {}; step(1); out.chargeNoTap = !early && p.lungeT > 0 && p.atkT <= 0; step(20);
                W.keys = {}; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); out.space = W.keys.jump === true && !W.keys.attack; window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); out.spaceUp = !W.keys.jump;
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK' })); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); out.ke = W.keys.attack === true && W.keys.parry === true; window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyK' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); W.keys = {}; W.press = {};
                const cv = document.getElementById('dp-canvas'); cv.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 7, bubbles: true })); out.click = W.keys.attack === true; cv.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 7, bubbles: true })); out.clickUp = !W.keys.attack;
                cv.dispatchEvent(new PointerEvent('pointerdown', { button: 2, pointerId: 8, bubbles: true })); out.rclick = W.keys.parry === true && !W.keys.attack; cv.dispatchEvent(new PointerEvent('pointerup', { button: 2, pointerId: 8, bubbles: true })); W.keys = {};
                p.y = 440; p.vy = 0; p.onGround = true; step(2); W.press.jump = performance.now(); W.keys = { jump: true }; step(10); const y1 = p.y, a0 = p.airJ; W.press.jump = performance.now(); step(1); out.dj = a0 === 1 && p.airJ === 0 && p.vy < -500 && p.flipT > 0; W.press.jump = performance.now(); step(1); out.noTriple = p.airJ === 0 && p.vy > -640; W.keys = {}; step(120); out.reset = p.onGround && p.airJ === 1;
                W.keys = { right: true }; const x0 = p.x; step(30); out.fast = (p.x - x0) / 0.48 > 280; W.keys = {};
                W.draw(); out.draw = true; W.stop(); W.g.over = true; W.close();
                if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.notOnPress && o.onRelease && o.tap && o.chargeNoTap, '灯の底: さすは はなしたときに出る（溜め突きの前に ふつうのさすが出ない） ' + r);
            ok(o.space && o.spaceUp && o.ke && o.click && o.clickUp && o.rclick, '灯の底: スペースで とぶ・K とクリックで さす・E と右クリックで パリィ ' + r);
            ok(o.dj && o.noTriple && o.reset && o.fast && o.draw, '灯の底: 二段ジャンプ（空中で1回）・速く走る ' + r);
        }
        // 🕯 灯の底（2026-12-06）: 突進は パリィで 止まる・番人の 突進も 当たる・弾の 通る所は 長い 赤い帯
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}, D = W.DATA; const keep = localStorage.getItem('inamu_deep'); localStorage.removeItem('inamu_deep'); W._d = null;
                W.open(); W.start(); const g = W.g, p = g.p; W.stop(); g.weapons = {}; g.spawnT = 1e9;
                const reset = () => { g.foes = []; g.orbs = []; g.waves = []; p.x = 700; p.y = D.GROUND; p.vx = 0; p.vy = 0; p.onGround = true; p.inv = 0; p.dodgeT = 0; p.lungeT = 0; p.parryT = 0; p.parryCD = 0; p.hurtT = 0; p.hp = p.maxHp = 9; };
                const charge = () => { const b = W.addFoe('boss1', 560); b.face = 1; b.st = 'cwind'; b.stT = 0.001; b.cd = 99; return b; };
                reset(); let b = charge(), hp0 = p.hp; out.zone = W.dangerZones(b).length === 1;
                for (let i = 0; i < 30; i++) W.foeStep(b, 0.016); out.bHit = p.hp === hp0 - 1 && W.dangerZones(b).length === 0;
                reset(); b = charge(); p.parryT = p.parryMax = 0.2; hp0 = p.hp; let xs = null;
                for (let i = 0; i < 60; i++) { W.foeStep(b, 0.016); if (b.st === 'stun' && xs === null) xs = b.x; }
                out.bStop = p.hp === hp0 && g.parries >= 1 && xs !== null && b.x <= xs + 1 && b.x < 700;
                reset(); const e = W.addFoe('mantis', 420); e.face = 1; e.pa = null; W.animFoe(e, 0.016); e.x0 = 420; e.mv = { m: D.MOVES.mantis[2], i: 1 }; W.nextStep(e); p.parryT = p.parryMax = 0.2; hp0 = p.hp; xs = null;
                for (let i = 0; i < 60; i++) { W.foeStep(e, 0.016); if (e.stun > 0 && xs === null) xs = e.x; }
                out.mStop = p.hp === hp0 && xs !== null && e.x <= xs + 1 && e.x < 700 && !e.mv;
                reset(); g.orbs.push({ x: 300, y: D.GROUND - 120, vx: 170, vy: 0, r: 8, foe: true, life: 4, src: null }); g.waves.push({ x: 400, dir: 1, life: 1, hit: false });
                const Z = W.shotZones(), o = Z.find(q => q.k === 'ray'), w = Z.find(q => q.k === 'rect');
                out.orb = !!o && o.shot && o.a === 1 && o.len > 900 && o.w >= 24; out.wave = !!w && w.x1 === 400 && w.x2 >= 800;
                g.orbs.push({ x: 300, y: D.GROUND - 120, vx: 0, vy: 170, r: 8, foe: true, life: 4 }); out.ground = W.shotZones().some(q => q.k === 'ray' && Math.abs(q.len - 130) < 2);
                W.draw(); out.draw = true;
                W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.zone && o.bHit && o.bStop && o.mStop, '灯の底 💥 番人の 突進も 当たる・突進は パリィで 止まる ' + r);
            ok(o.orb && o.wave && o.ground && o.draw, '灯の底 🟥 とんでいる 弾・波の 通る所に 長い 赤い帯 ' + r);
        }
        // 🕯 灯の底（2026-12-05 その11）: 強いむしが1体ずつ・わざの赤い所と当たりが同じ・見切りで ゆっくり → 影返し・ざこは ときどき・ぬしは 強いむしの あと
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}, D = W.DATA; const keep = localStorage.getItem('inamu_deep'); localStorage.removeItem('inamu_deep'); W._d = null;
                W.open(); W.start(); const g = W.g, p = g.p; W.stop(); g.weapons = {};
                const duels = () => g.foes.filter(e => !e.dead && D.FOES[e.t].duel);
                g.t = 30; g.duelRest = 0; for (let i = 0; i < 10; i++) W.spawn(0.5);
                out.one = duels().length === 1 && g.foes.length === 1;
                let most = 0; for (let i = 0; i < 400; i++) { W.spawn(0.5); most = Math.max(most, g.foes.length - 1); }
                out.mobs = most >= 1 && most <= 5 && duels().length === 1;
                // 赤い所と 当たり
                g.foes = []; p.x = 700; p.y = D.GROUND; p.vx = 0; p.vy = 0; p.onGround = true; p.inv = 0; p.dodgeT = 0; p.hp = p.maxHp = 9;
                const e = W.addFoe('mantis', 620); e.face = 1; e.pa = null; W.animFoe(e, 0.016);
                const go = (m, i) => { e.mv = { m, i: i - 1 }; W.nextStep(e); };
                go(D.MOVES.mantis[0], 0); const zw = W.dangerZones(e); out.zoneWind = zw.length === 1 && zw[0].a < 1 && zw[0].x1 < 700 && zw[0].x2 > 700;
                go(D.MOVES.mantis[0], 1); const za = W.dangerZones(e); out.zoneAct = za.length === 1 && za[0].a === 1;
                let hp0 = p.hp; W.duel(e, 0.016, D.FOES.mantis); out.hit = p.hp === hp0 - 1 && e.hitDone && W.dangerZones(e).length === 0;
                p.x = 860; p.inv = 0; p.hurtT = 0; go(D.MOVES.mantis[0], 1); hp0 = p.hp; W.duel(e, 0.016, D.FOES.mantis); out.miss = p.hp === hp0 && !e.hitDone;
                // 回避の さいちゅうに よける → 見切り（ゆっくり）→ さすと 影返し
                p.x = 700; p.inv = 0; p.dodgeT = 0.1; p.mikiriShown = false; p.mikiri = 0; g.slowT = 0; go(D.MOVES.mantis[0], 1); hp0 = p.hp; W.duel(e, 0.016, D.FOES.mantis);
                out.perfect = p.hp === hp0 && g.slowT > 0 && p.mikiriSrc === e && p.mikiri > 0;
                p.dodgeT = 0; p.atkCD = 0; p.lungeT = 0; p.atkBuf = 0.2; W.keys = {}; const ehp = e.hp; W.updatePlayer(0.016);
                out.counter = (p.x - e.x) * e.face < 0 && ehp - e.hp >= 85 && ehp - e.hp < 115 && e.stun > 0 && !e.mv && g.counters === 1 && p.ctrT > 0 && g.fx.some(f => f.k === 'streak');
                p.atkBuf = 0.2; p.atkCD = 0; p.mikiri = 0; W.updatePlayer(0.016); out.noCounter = g.counters === 1 && p.atkT > 0;
                // たおすと 宝箱・ゆっくり・次まで少し休む
                e.hp = 1; e.stun = 0; W.strike(e, 50); out.kill = e.dead && g.eliteKills === 1 && g.slowT > 0 && g.duelRest === D.DUEL_REST && D.DUEL_REST >= 8 && g.fx.some(f => f.k === 'shard');
                W.updateFoes(0.016); W.draw();
                // ぬしは 強いむしを たおしてから
                const LD = W.makeLadder(); out.ladder = LD.length === D.LADDER_N && LD.length === 5 && LD[LD.length - 1].t === W.roster().last && new Set(LD.map(x => x.t)).size === LD.length;
                g.foes = []; g.ladder = [{ t: 'mantis', ai: 0 }, { t: 'rhino', ai: 0 }, { t: 'boss1', ai: 0 }, { t: 'hollow', ai: 2 }, { t: 'boss2', ai: 2 }]; g.plan = null; g.stage = 2; g.stageArea = 0; g.duelRest = 0; W.spawnDuel('mantis'); W.spawn(0.1); out.bossWait = g.stage === 2 && !g.boss1 && !g.foes.some(f => f.t === 'boss1');
                g.foes = []; W.spawn(0.1); out.bossCome = g.boss1 && g.foes.some(f => f.t === 'boss1') && g.stage === 3;
                // 3しゅるいが こわれずに動く（わざを いくつも出す）
                const seen = {}; out.robust = true;
                for (const t of ['mantis', 'rhino', 'spider', 'hornet', 'scorpion', 'blademantis', 'steelbeetle', 'poisonspider', 'queenbee', 'sandking']) {
                    g.foes = []; g.orbs = []; g.waves = []; g.t = 60; g.spawnT = 1e9; g.over = false; p.x = 600; p.y = D.GROUND; p.hp = p.maxHp = 999; seen[t] = new Set();
                    const f = W.addFoe(t, 860); if (D.FOES[t].hang) f.y = D.HANG; if (D.FOES[t].hover) f.y = D.HOVER; f.cd = 0.3; f.hp = 1e6;
                    for (let i = 0; i < 1500 && !(i > 900 && seen[t].size >= 2); i++) { W.update(0.016); if (f.mv) seen[t].add(f.mv.m.name); if (i % 30 === 0) W.draw(); if (!isFinite(f.x) || !isFinite(f.y) || f.y > D.GROUND + 1 || f.y < D.HANG - 60 || f.x < 0 || f.x > D.WORLD_W) out.robust = false; }
                    seen[t] = seen[t].size;
                }
                out.seen = seen; out.moves = Object.values(seen).every(n => n >= 2);
                // 出るたびに強く・同じのが つづかない
                g.foes = []; g.duelN = 0; g.recentDuel = []; g.areaI = 1; const tiers = [];
                for (let i = 0; i < 6; i++) { g.foes = []; const d = W.spawnDuel(); tiers.push({ t: d.t, tier: d.tier, hp: d.hp, base: D.FOES[d.t].hp, name: d.name }); }
                out.tier = tiers[1].tier === 2 && tiers[1].name.startsWith('赤目の') && tiers[5].hp > tiers[5].base * 1.6 && tiers.every((x, i) => i < 2 || (x.t !== tiers[i - 1].t && x.t !== tiers[i - 2].t));
                g.areaI = 0;
                // 弾: 灯 −1（2026-12-06「敵の弾に ダメージがない」）
                g.foes = []; g.orbs = []; p.x = 500; p.y = D.GROUND; p.inv = 0; p.dodgeT = 0; p.parryT = 0; p.hp = 5; p.oil = 50; g.orbs.push({ x: 500, y: D.GROUND - 16, vx: 0, vy: 0, r: 8, foe: true, life: 2 }); W.updateOrbs(0.016);
                out.weakShot = p.hp === 4 && g.orbs.length === 0; p.hp = 5; p.inv = 0;
                // パリィでも ダメージ・ダメージは 数字だけ（細い字）
                const ln = W.addFoe('lance', 560); ln.face = -1; const lhp = ln.hp; p.parryT = 0.2; g.texts = []; W.incoming(ln, 1);
                out.parryDmg = ln.hp < lhp && ln.stun > 0 && g.texts.some(t => /^[0-9]+$/.test(t.text) && t.thin) && !g.texts.some(t => t.thin && !/^[0-9]+$/.test(t.text));
                // 弾の ねらいは 長い 赤い帯（2026-12-06）・弾は 速い
                g.foes = []; const spd2 = W.addFoe('spider', 700); spd2.y = D.HANG; spd2.mv = { m: D.MOVES.spider[1], i: -1 }; W.nextStep(spd2); const zw2 = W.dangerZones(spd2).filter(q => q.k === 'ray' && q.shot && q.len > 300).length; W.nextStep(spd2);
                const n3 = g.orbs.length, ob = { foe: true, x: p.x + 400, y: p.y - 200, vx: -100, vy: 0, r: 6, life: 3 }; g.foes = []; g.orbs = [ob]; W.updateOrbs(0.1);
                out.noShotZone = zw2 === 3 && W.dangerZones(spd2).length === 0 && n3 === 3 && D.ORB_K > 1 && Math.abs(ob.x - (p.x + 400 - 10 * D.ORB_K)) < 0.01; g.foes = []; g.orbs = [];
                // さや: しばらく たたかわないと しまう → さすと 抜き打ち
                g.foes = []; p.webT = 0; p.parryT = 0; p.parryFx = 0; p.hurtT = 0; p.atkT = 0; p.charge = 0; p.hold = false; W.keys = {}; W.press = {}; for (let i = 0; i < 200; i++) W.updatePlayer(0.016);
                const sh = p.sheath; p.atkCD = 0; p.atkBuf = 0.2; W.updatePlayer(0.016); out.sheath = sh === 1 && p.drawCut === true && p.sheath === 0 && p.atkT > 0; W.draw();
                // じゅんばんに 全部たおすと 夜明け（時間では おわらない）
                W.start(); W.stop(); const G3 = W.g; G3.weapons = {}; G3.p.hp = G3.p.maxHp = 999; G3.p.inv = 1e9; let fights = 0, guard = 0;
                while (!G3.clear && guard++ < 400) { W.spawn(4); G3.plan = null; const bg = G3.foes.find(f => !f.dead && (D.FOES[f.t].duel || D.FOES[f.t].boss)); if (bg) { fights++; W.hurtFoe(bg, 1e7); G3.foes = G3.foes.filter(f => !f.dead); G3.slowT = 0; } }
                out.run = G3.clear && fights === D.LADDER_N && G3.cleared === D.LADDER_N && G3.stageArea === 2 || ('fights ' + fights + ' cleared ' + G3.cleared + ' clear ' + G3.clear);
                G3.over = true;
                // チュートリアル 11（弾）: 消す と はね返す の 両方で できた
                W.startTutorial(); for (let i = 0; i < 10; i++) W.tutNext(); const G2 = W.g;
                out.tut11 = G2.tut.i === 10 && W.tutSteps()[10].title === '弾' && !W.tutSteps()[10].done(G2); G2.tut.pOrb = (G2.tut.pOrb || 0) + 1; out.tut11 = out.tut11 && W.tutSteps()[10].done(G2);
                W.g.over = true;
                // チュートリアル: 影返し
                W.startTutorial(); for (let i = 0; i < 9; i++) W.tutNext(); const tut = document.getElementById('dp-tut'), m = W.g.foes.find(f => f.t === 'mantis');
                out.tut = W.g.tut.i === 9 && !!m && tut.textContent.includes('影返し') && tut.textContent.includes('/ 13');
                const q = W.g.p; q.mikiri = 1; q.mikiriSrc = m; q.atkBuf = 0.2; q.atkCD = 0; q.dodgeT = 0; W.keys = {}; W.updatePlayer(0.016); W.tutUpdate(0.016); out.tutDone = W.g.tut.ok > 0 && !m.dead;
                out.howto = (W.openHowto(), document.querySelector('.dp-howto').textContent.indexOf('影返し') < document.querySelector('.dp-howto').textContent.indexOf('溜め突き')); W.el.dialog.hidden = true;
                W.stop(); W.g.over = true; W.close();
                if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.one && o.mobs && o.ladder && o.bossWait && o.bossCome && o.run === true, '灯の底: 強いむしと ぬしが じゅんばんに1体ずつ・みんな ちがう・底の主で 夜明け・ざこは ときどき（5ひきまで） ' + r);
            ok(o.zoneWind && o.zoneAct && o.hit && o.miss, '灯の底: わざの赤い所（かまえで うすく → 攻撃で こく）と 当たる所が同じ ' + r);
            ok(o.perfect && o.counter && o.noCounter && o.kill, '灯の底: 回避中に よけると 見切り（ゆっくり）→ さすと 影返し（後ろへ・大きな一撃・すき）／たおすと 宝箱 ' + r);
            ok(o.robust && o.moves && o.tier && o.weakShot && o.noShotZone && o.parryDmg && o.sheath && o.tut11 && o.tut && o.tutDone && o.howto, '灯の底: 5しゅるいの強いむしが いくつもの わざで動く・出るたびに強く・同じのが つづかない／弾は 灯 −1・パリィでもダメージ・数字だけ／さやから抜き打ち／練習に 影返し・弾は はね返したら ' + r);
        }
        // 🕯 灯の底（2026-12-05 その12・2026-12-06 当たったあとの パリィは なし）: 強いむしほど ひるみが短い・待ち時間の表示・先行入力・ざこの攻撃の動き
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}; const keep = localStorage.getItem('inamu_deep'); localStorage.removeItem('inamu_deep'); W._d = null;
                W.open(); W.start(); const g = W.g, p = g.p, D12 = W.DATA; W.stop(); g.spawnT = 1e9; W.press = {}; W.keys = {};
                const now = () => performance.now(), reset = () => { p.inv = 0; p.parryT = 0; p.parryCD = 0; p.dodgeT = 0; p.dodgeCD = 0; p.atkT = 0; p.sta = 100; p.staWait = 0; W.press = {}; };
                // 当たったあとの パリィ: 当たって すぐ E を おしても もどらない（2026-12-06）
                const e1 = W.addFoe('lance', p.x + 60); g.foes = [e1]; reset(); const hp0 = p.hp;
                out.hit = W.incoming(e1, 1) === 'hit' && p.hp === hp0 - 1 && !('late' in p);
                W.updatePlayer(0.016); W.press.parry = now(); W.updatePlayer(0.016);
                out.late = p.hp === hp0 - 1 && !(e1.stun > 0) && g.parries === 0;
                reset(); e1.stun = 0; const hp1 = p.hp; W.incoming(e1, 1); for (let i = 0; i < 12; i++) W.updatePlayer(0.016); W.press.parry = now(); W.updatePlayer(0.016);
                out.tooLate = p.hp === hp1 - 1 && g.parries === 0;
                // 灯が 0 になったら パリィしても もどらない
                reset(); p.hp = 1; W.incoming(e1, 1); out.wait = p.hp === 0;
                W.press.parry = now(); W.updatePlayer(0.016); out.saved = p.hp === 0 && g.parries === 0; p.hp = p.maxHp;
                // 当たる前の パリィは きく
                reset(); W.press.parry = now(); W.updatePlayer(0.016); out.before = W.incoming(e1, 1) !== 'hit' && g.parries === 1; e1.stun = 0;
                // ジャストな パリィほど ひるみが 長い（2026-12-06）
                const pj = late => { reset(); const e = W.addFoe('mantis', p.x + 500); W.press.parry = now(); W.updatePlayer(0.016); if (late) for (let i = 0; i < 10; i++) W.updatePlayer(0.016); W.incoming(e, 1); return e.stun / W.parryStun(e); };
                const sj = pj(false), sl = pj(true); out.justStun = sj > 1.25 && sl < 0.9 && sl > 0.55;
                // 💨 見切り（2026-12-06）: 回避の はじめ〜まんなか・回避を はじめた 所でも 当たっていた わざだけ（つっこんだだけは だめ）・見切ると ゆっくり
                const mk2 = () => { const e = W.addFoe('mantis', p.x + 500); e.st = 'act'; return e; };
                const mik = (dodgeLeft, x0, test) => { reset(); p.mikiriShown = false; p.mikiri = 0; g.slowT = 0; p.dodgeT = dodgeLeft; p.dx0 = x0; p.dy0 = p.y; const e = mk2(); const m0 = g.mikiris, r = W.incoming(e, 1, null, test); return { r, mik: g.mikiris === m0 + 1 && p.mikiri > 0 && g.slowT > 0 }; };
                const zoneR = q => q.x > p.x - 80; // わざは 灯もりの 左 80 から 右
                let M = mik(0.15, p.x - 20, zoneR); out.mikiriOK = M.r === 'dodge' && M.mik;
                M = mik(0.15, p.x - 200, zoneR); out.noRush = M.r === 'dodge' && !M.mik;
                M = mik(0.05, p.x, zoneR); out.lateDodge = M.r === 'dodge' && !M.mik;
                // 長い わざ（ころがる）でも 見切り: もう 出ていても、回避を はじめた 所に 来たら 見切り
                { reset(); const e = W.addFoe('rhino', p.x + 260); e.face = -1; g.foes = [e]; e.mv = { m: D12.MOVES.rhino[1], i: 0 }; W.nextStep(e); for (let i = 0; i < 10; i++) W.updateFoes(0.016);
                  p.mikiriShown = false; p.mikiri = 0; g.slowT = 0; p.inv = 0; p.dodgeT = 0.17; p.dx0 = p.x; p.dy0 = p.y; const m0 = g.mikiris; let n = 0; while (!e.hitDone && n++ < 90) { p.dodgeT = 0.17; p.inv = 0.2; W.updateFoes(0.016); } out.rollMikiri = e.hitDone && g.mikiris === m0 + 1 && g.slowT > 0; g.foes = []; }
                // 🟢 スタミナ: 回避で へる・たりないと 回避できない・まつと もどる
                reset(); const dg = () => { p.dodgeT = 0; p.dodgeCD = 0; W.press.dodge = now(); W.updatePlayer(0.001); return p.dodgeT > 0; };
                const d1 = dg(), d2 = dg(), s2 = p.sta, d3 = dg(), d4 = dg(); out.sta = D12.DODGE_STA * 3 <= 100 && d1 && d2 && d3 && !d4 && s2 === 100 - 2 * D12.DODGE_STA && p.staFlash > 0;
                p.dodgeT = 0; for (let i = 0; i < 120; i++) W.updatePlayer(0.016); out.staBack = p.sta >= 80 && dg(); reset();
                reset(); p.mikiriShown = false; p.mikiri = 0; p.lungeT = 0.1; const m1 = g.mikiris; out.lungeNo = W.incoming(mk2(), 1) === 'dodge' && g.mikiris === m1; p.lungeT = 0; g.slowT = 0;
                // 強いむしほど ひるみが短い
                const mk = (t, tier) => { const e = W.addFoe(t, p.x + 500); e.tier = tier; return e; }, st = e => W.parryStun(e);
                out.stun = st(mk('crawl')) === 1.4 && st(mk('mantis', 1)) === 1 && st(mk('mantis', 6)) < st(mk('mantis', 2)) && st(mk('boss1')) < st(mk('mantis', 1)) && st(mk('boss2')) < st(mk('boss1')) && st(mk('mantis', 40)) >= 0.45;
                g.foes = [];
                // 受けつけが長い・はずすと 待ち時間・ボタンにも 表示
                reset(); W.press.parry = now(); W.updatePlayer(0.016); const t0 = p.parryT; for (let i = 0; i < 20; i++) W.updatePlayer(0.016);
                out.window = t0 > 0.15 && t0 <= 0.2 && p.parryCD > 0.2 && Math.abs(p.parryCDMax - 0.35) < 0.01;
                W.draw(); const pb = document.querySelector('#dp-pad [data-k="parry"]'); out.padCd = pb.classList.contains('cd') && +pb.style.getPropertyValue('--cd') > 0;
                for (let i = 0; i < 30; i++) W.updatePlayer(0.016); W.draw(); out.padReady = p.parryCD === 0 && !pb.classList.contains('cd');
                g.passives = { guard: 2 }; W.setParryCD(0.35); out.guard = Math.abs(p.parryCD - 0.35 * 0.85 * 0.85) < 1e-6; g.passives = {};
                // さしている さいちゅうでも パリィ（さすは とりけし）
                reset(); p.atkT = 0.15; W.press.parry = now(); W.updatePlayer(0.016); out.cancel = p.atkT === 0 && p.parryT > 0;
                // どの操作も ほかの操作で とりけせる（同じ操作は とりけさない）
                reset(); p.dodgeT = 0.15; p.atkBuf = 0.1; p.atkCD = 0; p.mikiri = 0; W.updatePlayer(0.016); out.atkCancelsDodge = p.dodgeT === 0 && p.atkT > 0;
                reset(); p.atkCD = 1; p.lungeT = 0.1; p.dodgeCD = 0; W.press.dodge = now(); W.updatePlayer(0.016); out.dodgeCancelsLunge = p.lungeT === 0 && p.dodgeT > 0;
                reset(); p.parryT = 0.2; p.parryOK = false; W.press.dodge = now(); W.updatePlayer(0.016); out.dodgeCancelsParry = p.parryT === 0 && p.dodgeT > 0 && p.parryCD > 0;
                reset(); p.dodgeT = 0.15; p.dodgeCD = 0; W.press.dodge = now(); W.updatePlayer(0.016); out.sameKeeps = p.dodgeT > 0 && p.dodgeT < 0.15;
                reset(); p.onGround = true; p.y = 440; p.healT = 0.4; p.atkT = 0; W.press.jump = now(); W.updatePlayer(0.016); out.jumpCancelsHeal = p.healT === 0 && p.vy < 0;
                reset(); p.onGround = true; p.y = 440; p.vy = 0; for (let i = 0; i < 40; i++) W.updatePlayer(0.016); p.atkT = 0.15; p.hp = 2; p.oil = 60; W.keys = { heal: true }; W.press.heal = now(); W.updatePlayer(0.016); W.keys = {}; out.healCancelsAtk = p.atkT === 0 && p.healT > 0;
                // 先行入力: 待ち時間中に おしても 少しの間 おぼえている
                reset(); p.parryCD = 0.08; W.press.parry = now(); W.updatePlayer(0.016); out.bufWait = p.parryT <= 0 && W.press.parry > 0;
                for (let i = 0; i < 8; i++) W.updatePlayer(0.016); out.buf = p.parryT > 0;
                reset(); p.dodgeCD = 0.08; const d0 = g.dodges; W.press.dodge = now(); for (let i = 0; i < 8; i++) W.updatePlayer(0.016); out.dodgeBuf = g.dodges === d0 + 1;
                // ざこの攻撃: はいむしは かむ・とびむしは とびかかる・はねむしは つっこむ（かまえ → 攻撃 → すき）
                const run = (e, n) => { const seen = new Set(); let zone = false, kinds = new Set(); const h = p.hp; for (let i = 0; i < n; i++) { p.inv = 0; p.hp = 5; p.x = 300; p.y = 440; p.vx = 0; W.updateFoes(0.016); seen.add(e.st); const z = W.dangerZones(e); if (z.length) { zone = true; z.forEach(q => kinds.add(q.k)); } if (p.hp < 5) { seen.add('HIT'); } } return { seen, zone, kinds }; };
                reset(); p.x = 300; let e = W.addFoe('crawl', 350); e.face = -1; e.cd = 0; g.foes = [e]; let R1 = run(e, 60);
                out.crawl = R1.seen.has('wind') && R1.seen.has('act') && R1.seen.has('rec') && R1.seen.has('HIT') && R1.kinds.has('rect');
                reset(); e = W.addFoe('hop', 500); e.face = -1; e.cd = 0; g.foes = [e]; R1 = run(e, 120);
                out.hop = R1.seen.has('wind') && R1.seen.has('act') && R1.seen.has('rec') && R1.seen.has('HIT') && R1.kinds.has('land');
                reset(); e = W.addFoe('wing', 450); e.y = 270; e.kind = 'dive'; e.st = 'wind'; e.stT = 0.55; g.foes = [e]; R1 = run(e, 120);
                out.wing = R1.seen.has('act') && R1.seen.has('rec') && R1.seen.has('HIT') && R1.kinds.has('ray') && !e.kind;
                const pose = (t, k) => Object.assign(W.addFoe(t, p.x + 80), k);
                g.foes = [pose('crawl', { st: 'wind' }), pose('crawl', { st: 'act' }), pose('hop', { st: 'wind', lx: 300 }), pose('hop', { st: 'act', y: 380, lx: 300 }), pose('wing', { kind: 'dive', st: 'wind', dang: 2.2 }), pose('wing', { kind: 'dive', st: 'act', dang: 2.2, x0: 400, y0: 300, dlen: 200 })];
                W.draw(); out.draw = true;
                g.over = true; W.close();
                if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.hit && o.late && o.tooLate && o.wait && o.saved && o.before && o.justStun, '灯の底: 当たったあとの パリィでは もどらない・当たる前なら きく・ジャストほど ひるみが長い ' + r);
            ok(o.mikiriOK && o.noRush && o.lateDodge && o.lungeNo && o.rollMikiri, '灯の底: 見切りは 回避の はじめ〜まんなかで・わざに つっこんだだけでは 出ない・長い わざでも 出る・見切ると ゆっくり ' + r);
            ok(o.sta && o.staBack, '灯の底: 回避で スタミナが へる・たりないと 回避できない・まつと もどる ' + r);
            ok(o.stun, '灯の底: 強いむしほど パリィの ひるみが 短い ' + r);
            ok(o.window && o.padCd && o.padReady && o.guard && o.cancel, '灯の底: パリィの待ち時間が 頭の上と ボタンに出る・さす さいちゅうでも パリィ ' + r);
            ok(o.bufWait && o.buf && o.dodgeBuf, '灯の底: 先行入力 ' + r);
            ok(o.atkCancelsDodge && o.dodgeCancelsLunge && o.dodgeCancelsParry && o.sameKeeps && o.jumpCancelsHeal && o.healCancelsAtk, '灯の底: どの操作も ほかの操作で とりけして 次を出す ' + r);
            ok(o.crawl && o.hop && o.wing && o.draw, '灯の底: ざこにも かまえ → 攻撃 → すき の動き ' + r);
        }
        // 🕯 灯の底（2026-12-05 その13）: むずかしさ 5つ・体に ふれても いたくない・地面のむしは 足場を 落とす・ぬしと強いむしの体力 ×2
        {
            const r = await A(`(() => { try { const W = DeepWorld, out = {}, D = W.DATA; const keep = localStorage.getItem('inamu_deep'); localStorage.removeItem('inamu_deep'); W._d = null;
                W.open(); const d = W.data(); out.diffs = D.DIFFS.length === 5 && D.DIFFS[1].hp === 1 && D.DIFFS[4].hp > D.DIFFS[3].hp && D.DIFFS[4].wind < D.DIFFS[0].wind;
                d.diff = 0; W.start(); W.stop(); out.easy = W.g.diff === 0 && W.g.p.maxHp === 9; W.g.over = true;
                d.diff = 4; W.start(); W.stop(); out.hell = W.g.diff === 4 && W.g.p.maxHp === 4; W.g.over = true;
                d.diff = 1; W.start(); const g = W.g, p = g.p; W.stop(); g.spawnT = 1e9; g.mobT = 1e9;
                const m = W.addFoe('mantis', p.x + 300), fm = W.addFoe('firemantis', p.x + 300), wd = (k, e) => { e = e || m; g.diff = k; e.tier = 1; e.mv = { m: D.MOVES.mantis[0], i: -1 }; W.nextStep(e); while (e.st !== 'wind' && e.mv) W.nextStep(e); return e.stD; };
                const w1 = wd(1), w4 = wd(4), wf = wd(1, fm); out.wind = w4 > 0 && w4 === w1 && Math.abs(wf / w1 - D.LV[4].wind / D.LV[0].wind) < 0.02 && D.LV.every((L, i) => !i || (L.hp >= D.LV[i - 1].hp && L.hp - D.LV[i - 1].hp <= 0.31 && L.wind < D.LV[i - 1].wind && L.cd < D.LV[i - 1].cd)); if (!out.wind) out.windV = [w1, w4, wf].join('/'); g.diff = 1;
                out.bossHp = W.addFoe('boss1', p.x + 500).max === D.FOES.boss1.hp && W.addFoe('mantis', p.x + 500).max === D.FOES.mantis.hp && W.addFoe('crawl', p.x + 500).max === D.FOES.crawl.hp;
                // 🌋 範囲攻撃（2026-12-06）: 強いむしの 地ゆれ・番人の 地ならし・底の主の 光の輪。赤い所が出て、地面にいると 当たる・とぶと よけられる
                const G0 = D.GROUND, still = () => { p.inv = 0; p.parryT = 0; p.dodgeT = 0; p.hurtT = 0; p.hp = 9; p.maxHp = 9; };
                out.quakeAll = Object.keys(D.MOVES).filter(t => D.FOES[t] && D.FOES[t].duel && !D.FOES[t].fly && (D.FOES[t].body || t) !== 'hollow').every(t => D.MOVES[t].some(q => q.name === '地ゆれ'));
                const aoe = (e, far, air) => { g.foes = [e]; still(); p.x = e.x + far; p.y = air ? G0 - 160 : G0; let zone = 0; for (let i = 0; i < 90 && p.hp === 9; i++) { p.inv = 0; p.y = air ? G0 - 160 : G0; W.updateFoes(0.016); zone = Math.max(zone, ...W.dangerZones(e).map(z => z.k === 'circ' ? z.r * 2 : z.x2 - z.x1)); } return { hit: p.hp < 9, zone }; };
                const qm = e => { e.cd = 99; e.mv = { m: D.MOVES[e.t].find(q => q.name === '地ゆれ'), i: -1 }; W.nextStep(e); return e; };
                let Q = aoe(qm(W.addFoe('mantis', 900)), 150, false); out.quake = Q.hit && Q.zone >= 300;
                Q = aoe(qm(W.addFoe('mantis', 900)), 150, true); out.quakeJump = !Q.hit;
                const b1 = () => { const e = W.addFoe('boss1', 900); e.st = 'qwind'; e.stT = 0.3; e.cd = 99; return e; };
                Q = aoe(b1(), 220, false); out.b1 = Q.hit && Q.zone >= D.BOSS_AOE * 2;
                Q = aoe(b1(), 220, true); out.b1Jump = !Q.hit;
                const b2 = () => { const e = W.addFoe('boss2', 900); e.y = G0 - 160; e.st = 'nwind'; e.stT = 0.3; e.cd = 99; return e; };
                Q = aoe(b2(), 100, false); out.b2 = Q.hit && Q.zone >= D.BOSS_NOVA * 2;
                Q = aoe(b2(), 420, false); out.b2Far = !Q.hit;
                // わざの間が みじかい: 番人の なぎはらいの あと
                const b1c = W.addFoe('boss1', 900); g.foes = [b1c]; b1c.st = 'sweep'; b1c.stT = 0.001; b1c.hitDone = true; p.x = 300; W.updateFoes(0.016); out.gap = b1c.st === 'walk' && b1c.cd <= 0.65;
                g.foes = []; still(); p.x = 300; p.y = G0;
                // ⏳ 強いむし・ぬしの あと 休み（2026-12-06）: のこりが 画面に出る
                g.ladder = W.makeLadder(); g.stage = 1; g.duelRest = 5; out.rest = W.restLeft() === 5; const bk = W.addFoe('boss1', 900); g.foes = [bk]; out.restBig = W.restLeft() === 0; W.killFoe(bk); out.restBoss = g.duelRest === D.BOSS_REST && D.BOSS_REST >= 10 && W.restLeft() === D.BOSS_REST; W.draw(); g.foes = []; g.ladder = null; g.duelRest = 0; g.clear = false;
                // 体に ふれても いたくない
                const c1 = W.addFoe('crawl', p.x); g.foes = [c1]; p.inv = 0; const hp0 = p.hp; for (let i = 0; i < 30; i++) { c1.x = p.x; c1.cd = 9; c1.st = 'walk'; W.updateFoes(0.016); } out.noTouch = p.hp === hp0;
                // 足場の上にいて、下に 地面のむし → 足場が ゆれて 落ちる → 乗れない → しばらくで もどる
                const [px, py, pw] = D.PLATS[1]; p.x = px + pw / 2; p.y = py; p.vy = 0; p.onGround = true; g.platSt = null; g.ter = null;
                const c2 = W.addFoe('crawl', p.x); g.foes = [c2]; let t = 0; while (!W.platDown(1) && t < 40) { c2.x = p.x; c2.y = D.GROUND; c2.cd = 9; p.y = py; p.onGround = true; W.updatePlats(0.05); t++; }
                out.drop = W.platDown(1) && t * 0.05 >= D.PLAT_HP - 0.06 && t * 0.05 < D.PLAT_HP + 0.2;
                g.foes = []; p.y = py - 4; p.vy = 0; p.onGround = false; for (let i = 0; i < 20; i++) W.updatePlayer(0.016); out.fall = p.y > py + 10;
                W.updatePlats(6); out.back = !W.platDown(1);
                const w2 = W.addFoe('wing', p.x); g.foes = [w2]; p.x = px + pw / 2; p.y = py; p.onGround = true; for (let i = 0; i < 60; i++) { w2.x = p.x; W.updatePlats(0.05); } out.flyNo = !W.platDown(1);
                g.tut = { i: 0 }; const c3 = W.addFoe('crawl', p.x); g.foes = [c3]; for (let i = 0; i < 60; i++) { c3.x = p.x; c3.y = D.GROUND; p.y = py; p.onGround = true; W.updatePlats(0.05); } out.tutNo = !W.platDown(1); g.tut = null;
                W.draw(); out.draw = true; g.over = true; W.close();
                if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null;
                return JSON.stringify(out); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '灯の底: むずかしさ 5つ（体力・かまえの長さ・灯）・体に ふれても いたくない・地面のむしは 足場を 落とす・ぬしと強いむしの体力は ×1・範囲攻撃は とべば よけられる ' + r);
        }
        // 🔖 しるし 150（2026-12-11）: 4つまで・強敵とぬしと出来事から3種類ずつ（75 / 22 / 3%・出来事は難しさごと）・同じ効きめはない・難しさごとに顔ぶれが変わり、強さは そのボスで決まる
        {
            const r = await A(`(async () => { try { const W = DeepWorld, D = W.DATA, o = {}, keep = localStorage.getItem('inamu_deep'); W._d = null; W.open(); W.startPrac('mantis', 1); W.stop(); const DT = 1 / 60;
                const K = D.MARKS, ids = Object.keys(K); o.n = ids.length === 150 && D.MARK_N === 4 && ids.every(k => K[k].name && K[k].desc && K[k].icon && !/[（）()]/.test(K[k].name + K[k].desc));
                const R = D.ROSTER, bosses = R.flatMap(q => q.tiers.flat().concat(q.mid, q.last)); o.roster = R.length === 5 && R.every(q => q.tiers.length === 3 && q.tiers.every(L => L.length === 2)) && new Set(bosses).size === 40 && bosses.every(t => D.FOES[t] && (D.FOES[t].duel || D.FOES[t].boss) && D.MOVES[t] && D.FOES[t].lv != null);
                const all = bosses.flatMap(t => D.DROPS[t] || []).concat(Object.values(D.EV_DROPS).flat()); o.drops = bosses.every(t => (D.DROPS[t] || []).length === 3) && Object.keys(D.EV_DROPS).length === 10 && all.length === 150 && new Set(all).size === 150 && all.every(k => K[k]);
                o.p = D.DROP_P.join() === '75,22,3' && D.EV_ODDS.every((q, i) => q[0] + q[1] + q[2] === 100 && (!i || q[2] > D.EV_ODDS[i - 1][2]));
                o.roll = W.rollDrop('mantis', 10) === D.DROPS.mantis[0] && W.rollDrop('mantis', 80) === D.DROPS.mantis[1] && W.rollDrop('mantis', 99) === D.DROPS.mantis[2];
                { const g = W.g, c = d => { g.diff = d; return [0, 1, 2].map(i => W.rollEv('gold', D.EV_ODDS[d].slice(0, i).reduce((a, b) => a + b, 0) + 0.5)).join(); }; o.ev = c(0) === D.EV_DROPS.gold.join() && c(4) === D.EV_DROPS.gold.join() && W.rollEv('gold', 50) === D.EV_DROPS.gold[1] && (g.diff = 0, W.rollEv('gold', 50)) === D.EV_DROPS.gold[0]; g.diff = 1; }
                // 同じ効きめ（いつ・様子・何回ごと・起きること / いつもの力・その時だけ）は1つだけ
                const sig = {}; for (const k of ids) { const q = K[k]; if (!q.fx && !q.st) continue; const s = q.fx ? [q.on, q.if || '', q.n || '', q.fx.map(f => f[0]).sort().join('+')].join('|') : Object.keys(q.st).sort().join('+') + '|' + (q.when || ''); (sig[s] = sig[s] || []).push(k); }
                const dup = Object.values(sig).filter(v => v.length > 1); o.uniq = dup.length === 0; if (dup.length) o.dup = dup.map(v => v.join('=')).join();
                // 起きることは どれも 何かを変える
                const fresh = mk => { const g = W.g; g.foes = []; g.orbs = []; g.mine = []; g.fx = []; g.texts = []; g.marks = mk; g.t = 100; Object.assign(g.p, { x: 1200, y: D.GROUND, hp: 5, maxHp: 9, sta: 0, inv: 0, dodgeCD: 1, parryCD: 1, hasteT: 0, powT: 0, powK: 0, fury: 0, ward: false, shade: 0, oil: 0, mks: {}, onGround: true }); return g; };
                const snap = (g, e, q) => JSON.stringify([JSON.stringify(g.p, (k, v) => k === 'mks' ? undefined : v), e.hp, e.slowT, e.brk, e.stun, q.hp, q.slowT, q.stun, g.mine.length, g.orbs.filter(b => b.dead).length]);
                const mif0 = W.mif; W.mif = () => true; const dead = [];
                for (const k of ids) { const M = K[k]; if (!M.fx || M.on === 'tick' || M.on === 'start') continue; const g = fresh([k]), e = W.addFoe('mantis', 1250), q = W.addFoe('crawl', 1150); e.hp = e.max = q.hp = q.max = 9999; e.cd = q.cd = 99; for (let i = 0; i < 4; i++) g.orbs.push({ x: 1210 + i * 10, y: D.GROUND - 20, vx: 0, vy: 0, r: 7, life: 2, foe: true, dmg: 1 });
                    const a = snap(g, e, q); for (let i = 0; i < (M.n || 1); i++) W.mev(M.on, { e, m: 30 }); for (let i = 0; i < 40; i++) { g.p.inv = 1; W.updateMarks && W.updateMarks(DT); W.updateMine && W.updateMine(DT); } if (snap(g, e, q) === a) dead.push(k); }
                for (const k of ids) { const M = K[k]; if (M.on !== 'tick' && M.on !== 'start') continue; const g = fresh([k]), e = W.addFoe('mantis', 1250); e.hp = e.max = 9999; e.cd = 99; const a = snap(g, e, e); g.startAt = 0; for (let i = 0; i < 60 * 31; i++) { g.t += DT; W.updateMarks(DT); } if (snap(g, e, e) === a) dead.push(k); }
                for (const k of ids) { const M = K[k]; if (!M.st) continue; fresh([k]); const on = Object.keys(M.st).map(s => [W.msum(s), W.mmul(s)].join()); fresh([]); const off = Object.keys(M.st).map(s => [W.msum(s), W.mmul(s)].join()); if (on.join() === off.join() && !M.st.maxHp) dead.push(k); }
                W.mif = mif0; o.work = dead.length === 0; if (dead.length) o.dead = dead.join();
                // 強さは そのボスで決まる（難しさでは変わらない）・ざこは 難しさのまま
                { const g = W.g; g.diff = 4; const a = W.addFoe('mantis', 900), b = W.addFoe('lasthollow', 900), c = W.addFoe('crawl', 900); o.bk = W.bk(a) === D.LV[0] && W.bk(b) === D.LV[4] && W.bk(c) === W.dif() && a.max === D.FOES.mantis.hp; g.diff = 1; }
                // 持っていないしるしは出ない・数 / 150
                W.finish(false, true); const d = W.data(); d.marks = ['m_togi', 'x_gold', 'mantis']; d.eqM = ['m_togi']; W.openMarks(); const dl = document.getElementById('dp-dialog'); o.list = dl.querySelectorAll('.dp-mark').length === 3 && dl.textContent.includes('3 / 150') && dl.textContent.includes('4つまで'); dl.hidden = true;
                // 灯の書: 40体・まだ倒していない敵は どの難しさに出るか
                d.slain = {}; W.openBook('big'); o.book = dl.querySelectorAll('.dp-brow').length === 40 && dl.textContent.includes(D.DIFFS[4].name + 'に出る'); dl.hidden = true;
                // 新しいむしも 絵が出て 動く
                const nf = R.slice(2).flatMap(q => q.tiers.flat().concat(q.mid, q.last)).concat(R[1].last).filter(t => t !== 'hollow'); W.startPrac(nf[0], 1); W.stop(); const bad = []; for (const t of nf) { const g = W.g; g.foes = []; const e = W.addFoe(t, g.p.x + 300); e.hp = e.max = 1e6; for (let i = 0; i < 240; i++) { g.p.inv = 1; g.p.hp = 9; W.update(DT); if (i % 30 === 0) W.draw(); } if (!isFinite(e.x + e.y) || e.dead) bad.push(t); const cv = document.createElement('canvas'); cv.width = 240; cv.height = 180; W.portrait(cv, t, true); }
                o.newFoes = nf.length === 24 && bad.length === 0; if (bad.length) o.badFoe = bad.join();
                W.finish(false, true); W.close(); if (keep === null) localStorage.removeItem('inamu_deep'); else localStorage.setItem('inamu_deep', keep); W._d = null; W._pm = null;
                return JSON.stringify(o); } catch (e) { return 'ERR ' + e.stack; } })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '灯の底 🔖 しるし150: 4つまで・強敵とぬしと出来事から3種類ずつ・75/22/3%・出来事は難しさごと・同じ効きめはない・どれも効く・強さはボスで決まる・持っているものだけ出る・新しい24体も動く ' + r);
        }
        // 🪢 わすれ野（2026-12-10・1段め）: 管理者だけに出る・目をさます・歩く・掘る・作る・置く・保存・霧・わすれもの・相棒が覚える・寝る
        {
            const r = await A(`(async () => {
                const o = {}, W = Wasure, D = WasureData, G = WasureGen, T = D.T, wait = ms => new Promise(r => setTimeout(r, ms));
                const has = id => !!document.querySelector('.hub-item[data-id="' + id + '"]');
                Hub.setVis(['inamu', 'wasure']); Hub.render(); o.hidden = !has('wasure');
                const r0 = Debug.role; Debug.role = 'owner'; Hub.render(); o.admin = has('wasure') && /非公開/.test(document.querySelector('.hub-item[data-id="wasure"]').textContent); Debug.role = r0; Hub.render();
                localStorage.removeItem('inamu_wasure'); W.open(true); await wait(200);
                o.wake = !W.el.dlg.hidden && !W.st.awake && !!W.el.dlg.querySelector('.ws-name');
                W.el.dlg.querySelector('.ws-name').value = 'ムギ'; W.el.dlg.querySelectorAll('.ws-col')[2].click(); W.el.dlg.querySelector('.ws-btns button').click();
                o.awake = W.st.awake && W.st.pal.s.name === 'ムギ' && W.st.pal.s.color === 2 && W.hasSave();
                cancelAnimationFrame(W.raf); W.raf = 0; const st = W.st, p = st.p, run = (sec, f) => { for (let i = 0; i < sec / 0.05; i++) { if (f) f(); W.update(0.05); } };
                st.foes = []; st.spawnT = 1e9;
                // 歩く
                const x0 = p.x; W.keys.right = true; run(0.5); W.keys.right = false; run(0.3); o.walk = p.x > x0 + 1.5 && p.onG;
                // 掘る（足もとの右の土）
                const aim = (x, y) => { W.mouse.x = (x + 0.5 - W.cam.x) * W.S; W.mouse.y = (y + 0.5 - W.cam.y) * W.S; };
                const fx = Math.floor(p.x) + 1, fy = Math.floor(p.y); const v0 = st.w.t[G.idx(fx, fy)];
                aim(fx, fy); W.mouse.l = true; run(1.4, () => aim(fx, fy)); W.mouse.l = false;
                o.dig = (v0 === T.DIRT || v0 === T.GRASS) && st.w.t[G.idx(fx, fy)] === T.AIR && p.inv.dirt >= 1 && st.w.dug.length >= 1;
                // 石は素手では掘れない
                let sx = -1, sy = -1; for (let y = fy; y < fy + 30 && sx < 0; y++) for (let x = fx - 3; x <= fx + 3; x++) if (st.w.t[G.idx(x, y)] === T.STONE) { sx = x; sy = y; break; }
                if (sx >= 0) { const px = p.x, py = p.y; p.x = sx + 0.5; p.y = sy - 1.5; st.w.t[G.idx(sx, sy - 1)] = T.AIR; st.w.t[G.idx(sx, sy - 2)] = T.AIR; aim(sx, sy); W.mouse.l = true; run(1, () => { p.x = sx + 0.5; aim(sx, sy); }); W.mouse.l = false; o.stoneHand = st.w.t[G.idx(sx, sy)] === T.STONE && /つるはしがいる/.test(W.el.toast.textContent); p.x = px; p.y = py; p.vy = 0; run(0.5); } else o.stoneHand = 'nostone';
                // 作る → 置く
                W.give('wood', 30); W.openInv(); const row = [...W.el.panel.querySelectorAll('.ws-recipe')].find(e => /作業台/.test(e.textContent)); row.querySelector('button').click();
                o.make = p.inv.bench === 1 && p.inv.wood === 20 && st.made.bench; W.closePanel();
                p.sel = p.bar.indexOf('bench'); const bx = Math.floor(p.x) - 2, by = Math.floor(p.y) - 1; st.w.t[G.idx(bx, by)] = T.AIR; st.w.t[G.idx(bx, by + 1)] = T.DIRT; aim(bx, by); W.use();
                o.place = st.w.t[G.idx(bx, by)] === T.BENCH && !p.inv.bench && st.w.placed.has(G.idx(bx, by)) && /木のつるはし/.test(W.el.goal.textContent);
                W.openInv(); o.near = [...W.el.panel.querySelectorAll('.ws-recipe')].find(e => /木のつるはし/.test(e.textContent)).querySelector('button').disabled === false; W.closePanel();
                // 保存して、開き直す
                W.close(); o.closed = !W.isOpen() && /ムギ/.test(JSON.stringify(Hub.current === 'wasure' ? W.homeRecords() : W.homeRecords()));
                W.open(); await wait(150); cancelAnimationFrame(W.raf); W.raf = 0;
                const st2 = W.st; o.load = st2 !== st && st2.w.t[G.idx(bx, by)] === T.BENCH && st2.w.t[G.idx(fx, fy)] === T.AIR && st2.p.inv.wood === 20 && st2.pal.s.name === 'ムギ' && st2.made.bench;
                // 霧: 夕方、外にいると 3秒たえてから 体力がへる。口おおいで長くたえる
                const q = st2.p; q.x = 3.5; q.y = st2.w.surf[3]; q.vy = 0; st2.t = W.dayLen() + 30; st2.fogm = G.fogMask(st2.w); const h0 = q.hp;
                const run2 = (sec) => { for (let i = 0; i < sec / 0.05; i++) { st2.foes = []; W.update(0.05); } };
                run2(2); o.endure = q.hp === h0 && q.fogT > 1.5; run2(2); o.fogHurt = q.hp < h0;
                q.hp = q.max; q.fogT = 0; W.give('mask', 1); run2(4); o.mask = q.hp === q.max; W.take('mask', 1);
                // わすれもの: たおすと思い出して、品を落とす
                q.x = st2.w.room.x0 + 2.5; q.y = st2.w.room.y1 + 1; q.fogT = 0; q.hp = q.max; st2.t = 100; st2.spawnT = 1e9; run(0.2);
                const F = D.FOES.glove; st2.foes = [{ type: 'glove', x: q.x + 1.2, y: q.y, vx: 0, vy: 0, w: F.w, h: F.h, hp: 1, max: F.hp, dir: -1, tel: 0, cd: 9, stun: 9, flash: 0, die: 0 }];
                q.face = 1; W.mouse.x = (q.x + 1.2 - W.cam.x) * W.S; W.mouse.y = (q.y - 0.4 - W.cam.y) * W.S; W.mouse.l = true;
                for (let i = 0; i < 30; i++) { W.update(0.05); W.mouse.x = (q.x + 1.2 - W.cam.x) * W.S; W.mouse.y = (q.y - 0.4 - W.cam.y) * W.S; } W.mouse.l = false;
                o.foe = st2.foes.length === 0 && st2.stats.rem === 1 && q.inv.cloth >= 1;
                // 相棒が覚える: 石炭を12回 → しっぽの結び目・手帳
                for (let i = 0; i < 12; i++) WasurePal.note(st2.pal.s, 'ore', { ore: 'coal' }, st2.play);
                st2.secT = 0.99; W.update(0.05); o.learn = st2.pal.s.knots.length === 1 && st2.pal.s.knots[0].key === 'ore:coal' && /しっぽを結んだ/.test(W.el.toast.textContent);
                W.openSig(); W.openBook(); o.book = /石炭をよく掘る/.test(W.el.panel.textContent) && W.el.panel.querySelectorAll('.ws-line button').length === 3; W.closePanel();
                // 寝る: 夜に寝床で寝ると朝・2日目・土地が少し忘れる
                const bi = G.idx(st2.w.room.x0 + 4, st2.w.room.y1); st2.w.t[bi] = T.BED; st2.t = W.dayLen() + 100; st2.foes = []; W.sleep(bi);
                o.sleep = st2.day === 2 && st2.t === 0 && st2.bed === bi && W.phase() === 'morn';
                W.draw(); o.draw = true; W.close();
                return JSON.stringify(o); })()`);
            ok(!/false/.test(r), '🪢 わすれ野: 管理者だけに出る・目をさます・歩く・掘る・素手で石は掘れない・作る・置く・保存・霧・口おおい・わすれもの・相棒が覚える・手帳・寝る ' + r);
        }
        // 🪢 わすれ野 2段め（2026-12-10）: 古い保存を引っ越す・水と息・水が流れる・大わすれ（台・糸のかべ・夜が止まる・勝つ・逃げる）・扉・部屋と住人・お守り・帰り糸
        {
            const r = await A(`(async () => {
                const o = {}, W = Wasure, D = WasureData, G = WasureGen, T = D.T, wait = ms => new Promise(r => setTimeout(r, ms));
                localStorage.setItem('inamu_wasure', JSON.stringify({ v: 1, w: { seed: 12345, d: '' }, day: 3, t: 500, play: 900, p: { x: 5, y: 5, hp: 80, inv: { wood: 7, pick1: 1 }, bar: ['pick1'], sel: 0 }, pal: { s: Object.assign(WasurePal.create('ムギ', 1), { knots: [{ key: 'ore:coal', t: 1 }] }), x: 3, y: 5, hp: 60 }, chests: { '100': { coal: 4 } }, got: { wood: 7 }, made: {}, stats: { rem: 2, deaths: 0 } }));
                W.open(); await wait(150); cancelAnimationFrame(W.raf); W.raf = 0;
                const st = W.st, p = st.p, run = (sec, f) => { for (let i = 0; i < sec / 0.05; i++) { if (f) f(); W.update(0.05); } };
                o.migrate = /土地が広がった/.test(W.el.dlg.textContent) && st.w.w === 600 && p.inv.wood === 7 && p.inv.coal === 4 && st.pal.s.name === 'ムギ' && st.pal.s.knots.length === 1 && st.day === 3 && st.t <= 60 && JSON.parse(localStorage.getItem('inamu_wasure')).v === 2;
                W.el.dlg.querySelector('.ws-btns button').click(); st.spawnT = 1e9; st.t = 30;
                const go = (x, y) => { p.x = x; p.y = y; p.vx = p.vy = 0; p.peak = y; st.pal.x = x - 1; st.pal.y = y; st.foes = []; };
                // 水: 頭が水の中だと息が減る。なくなると痛い
                let lx = 45; for (let x = 30; x < 60; x++) if (st.w.surf[x] > st.w.surf[lx]) lx = x;
                go(lx + 0.5, G.WATER_Y + 5); run(2, () => { st.foes = []; }); o.air = p.air < 19 && p.air > 10 && p.wet;
                p.air = 0.1; const h0 = p.hp; run(1, () => { st.foes = []; }); o.drown = p.hp < h0;
                p.hp = p.max; W.keys.jump = true; run(3, () => { st.foes = []; }); W.keys.jump = false; o.swim = p.y < G.WATER_Y + 2;
                // 水が流れる: 下があいていれば落ちる
                const wx = 300, wy = st.w.surf[300] - 6, cnt = () => { let n = 0; for (const v of st.w.t) if (v === T.WATER) n++; return n; }; const n0 = cnt();
                for (let y = wy; y < st.w.surf[300]; y++) st.w.t[G.idx(wx, y)] = T.AIR; st.w.t[G.idx(wx, wy)] = T.WATER; W.wakeWater(wx, wy); run(1.5);
                o.flow = st.w.t[G.idx(wx, wy)] === T.AIR && st.w.t[G.idx(wx, st.w.surf[300] - 1)] === T.WATER && cnt() === n0 + 1;
                // 大わすれ: 台に呼ぶ品を置く → 糸のかべ・夜は進まない・BGM
                const S = st.w.sites.umbrella, B = D.BOSSES.umbrella, ax = S.altar % G.W, ay = Math.floor(S.altar / G.W); go(ax - 1.5, ay + 1); run(0.5);
                p.inv[B.summon] = 0; W.mouse.x = (ax + 0.5 - W.cam.x) * W.S; W.mouse.y = (ay + 0.5 - W.cam.y) * W.S; o.altarAt = W.tileAt(ax, ay) === T.ALTAR && W.inReach(ax, ay); W.use();
                o.noSummon = !st.boss && /置く台/.test(W.el.toast.textContent);
                W.give(B.summon, 1); W.use(); const f = st.boss && st.boss.f;
                o.boss = !!f && f.boss && st.boss.k === 'umbrella' && !p.inv[B.summon] && S.shut.every(i => st.w.t[i] === T.BARRIER) && W.bgm() === 'bgm_king';
                const t0 = st.t; run(2); o.timeStop = st.t === t0;
                W.save(); o.saveNoWall = !G.decode(JSON.parse(localStorage.getItem('inamu_wasure')).w).t.some(v => v === T.BARRIER) && S.shut.every(i => st.w.t[i] === T.BARRIER);
                // 逃げる: 部屋から出ると、呼ぶ品がもどる
                p.x = S.a.x1 + 6; run(0.1); o.flee = !st.boss && p.inv[B.summon] === 1 && S.shut.every(i => st.w.t[i] !== T.BARRIER) && !st.foes.some(x => x.boss);
                // 勝つ: 一度めはごほうび・相棒の札がふえる
                go(S.a.x0 + 4.5, S.a.y1 + 1); W.startBoss('umbrella'); const f2 = st.boss.f, ch0 = st.pal.s.ch || 0; p.hp = 1e9; p.max = 1e9;
                W.hitFoe(f2, f2.hp + 10, p.x); run(2); p.hp = p.max = 100;
                o.win = !st.boss && st.beaten.umbrella === 1 && p.inv.spearU === 1 && p.inv.rainbone === 1 && st.pal.s.ch === ch0 + 1 && /待ちぼうけの傘/.test(W.el.dlg.textContent) && WasurePal.slots(st.pal.s) === 3 + st.pal.s.ch;
                W.el.dlg.querySelector('.ws-btns button').click();
                W.give(B.summon, 1); W.startBoss('umbrella'); W.hitFoe(st.boss.f, 1e6, p.x); run(2); o.again = st.beaten.umbrella === 2 && p.inv.spearU === 1 && p.inv.ticket >= 20; W.el.dlg.querySelector('.ws-btns button').click();
                // 扉: 糸の扉は雨にぬれた骨でほどける・太い根ははさみで切る
                const Wh = st.w.sites.wheel, di = Wh.shut[0], dx = di % G.W, dy = Math.floor(di / G.W); o.tdoor0 = st.w.t[di] === T.TDOOR;
                go(dx - 1.5, dy + 1); run(0.2); W.mouse.x = (dx + 0.5 - W.cam.x) * W.S; W.mouse.y = (dy + 0.5 - W.cam.y) * W.S; W.use(); o.tdoor = o.tdoor0 && st.w.t[di] === T.AIR;
                const ty = 110; let tx = 300; go(tx + 0.5, ty); st.w.t[G.idx(tx, ty - 1)] = T.AIR; st.w.t[G.idx(tx, ty - 2)] = T.AIR; st.w.t[G.idx(tx, ty - 3)] = T.AIR;
                const aimT = () => { W.mouse.x = (tx + 0.5 - W.cam.x) * W.S; W.mouse.y = (ty + 0.5 - W.cam.y) * W.S; }; aimT(); W.mouse.l = true; run(1, () => { p.x = tx + 0.5; p.y = ty; p.vy = 0; aimT(); }); W.mouse.l = false; o.thick0 = st.w.t[G.idx(tx, ty)] === T.THICK;
                W.give('scissors', 1); p.bar[0] = 'scissors'; p.sel = 0; aimT(); W.mouse.l = true; run(2, () => { p.x = tx + 0.5; p.y = ty; p.vy = 0; aimT(); }); W.mouse.l = false; o.thick = o.thick0 && st.w.t[G.idx(tx, ty)] !== T.THICK;
                // 部屋と住人: 囲って扉・明かり・寝床 → 物売りが来る → わすれた品で思い出す → 切符で買う
                const x0 = 290, fl = st.w.surf[290] - 1;
                for (let x = x0; x <= x0 + 9; x++) for (let y = fl - 5; y <= fl + 1; y++) { const i = G.idx(x, y); st.w.t[i] = (x === x0 || x === x0 + 9 || y === fl - 5 || y === fl + 1) ? T.PLANK : T.AIR; st.w.placed.add(i); }
                st.w.t[G.idx(x0 + 9, fl)] = T.DOOR; st.w.t[G.idx(x0 + 9, fl - 1)] = T.DOOR; const bi = G.idx(x0 + 4, fl); st.w.t[bi] = T.BED; st.w.placed.add(bi);
                go(x0 + 6.5, fl + 1); W.townRooms(); o.noTorch = !st.res.seller;
                st.w.t[G.idx(x0 + 2, fl - 3)] = T.TORCH; W.townRooms(); o.room = st.roomN === 1 && st.res.seller && st.res.seller.bed === bi && !st.res.smith;
                const q = W.resPos('seller'); W.mouse.x = (q.x - W.cam.x) * W.S; W.mouse.y = (q.y - 1 - W.cam.y) * W.S; W.use(); o.stranger = /知らない人/.test(W.el.dlg.textContent) && W.el.dlg.querySelectorAll('.ws-btns button').length === 1;
                W.el.dlg.querySelector('.ws-btns button').click(); W.give('wallet', 1); W.use(); W.el.dlg.querySelector('.ws-btns button').click();
                o.remember = st.res.seller.mem && !p.inv.wallet;
                p.inv.ticket = 10; W.use(); const buy = [...W.el.panel.querySelectorAll('.ws-recipe')].find(e => /買う/.test(e.textContent)); const before = JSON.stringify(p.inv); buy.querySelector('button').click();
                o.shop = /物売り/.test(W.el.panel.textContent) && p.inv.ticket < 10 && JSON.stringify(p.inv) !== before; W.closePanel();
                // お守り: 3つまで・たこ糸で空中でもう1回跳べる
                for (const id of ['kitec', 'sweepc', 'rainc', 'bellc']) W.give(id, 1);
                o.charm3 = W.toggleCharm('kitec') && W.toggleCharm('sweepc') && W.toggleCharm('rainc') && !W.toggleCharm('bellc') && p.charms.length === 3;
                W.toggleCharm('rainc'); go(x0 - 6.5, st.w.surf[x0 - 7]); run(0.3); W.keys.jump = true; run(0.15); W.keys.jump = false; run(0.05); const y1 = p.y; W.keys.jump = true; run(0.2); W.keys.jump = false; o.dj = p.dj === 1 && p.y < y1 - 0.5;
                run(2);
                // 帰り糸: 寝床へもどる
                st.bed = bi; W.give('returnthread', 1); go(100.5, st.w.surf[100]); W.goHome(); o.home = Math.abs(p.x - (x0 + 4.5)) < 0.1 && !p.inv.returnthread;
                // 地図
                W.openMap(); o.map = !!W.el.panel.querySelector('canvas.ws-map'); W.closePanel();
                W.draw(); o.draw = true; W.close();
                return JSON.stringify(o); })()`);
            ok(!/false/.test(r), '🪢 わすれ野 2段め: 古い保存を引っ越す・息・泳ぐ・水が流れる・台・糸のかべ・夜が止まる・保存にかべを入れない・逃げる・勝つ・2度め・扉・太い根・部屋と住人・思い出す・買う・お守り3つ・空中でもう1回・帰り糸・地図 ' + r);
        }
        // 🪢 わすれ野 3段め（2026-12-11）: 2段めの保存を開く・湯気・浮かぶ庭・沈んだ町・白い所・大わすれ7つ・名前を呼ぶ・終わりのあと・釣り・畑・料理・住人3人
        {
            const r = await A(`(async () => {
                const o = {}, W = Wasure, D = WasureData, G = WasureGen, T = D.T, L = G.LAYER, wait = ms => new Promise(r => setTimeout(r, ms));
                localStorage.setItem('inamu_wasure', JSON.stringify({ v: 2, w: { seed: 4242, d: '' }, day: 4, t: 30, play: 2000, p: { x: 300.5, y: 66, hp: 100, inv: { wood: 9, pick6: 1 }, bar: ['pick6'], sel: 0 }, pal: { s: WasurePal.create('ムギ', 1), x: 299, y: 66, hp: 60 }, chests: {}, got: {}, made: {}, stats: { rem: 1, deaths: 0 }, beaten: { umbrella: 1, wheel: 1 }, res: {}, areas: { grass: 1 } }));
                W.open(); await wait(150); cancelAnimationFrame(W.raf); W.raf = 0;
                const st = W.st, p = st.p, run = (sec, f) => { for (let i = 0; i < sec / 0.05; i++) { if (f) f(); W.update(0.05); } };
                const dt = W.el.dlg.textContent;
                o.migrate = /土地がまた広がった/.test(dt) && /2つ/.test(dt) && p.inv.redumb === 1 && p.inv.kidcloth === 1 && !p.inv.oneway && Object.keys(st.chests).length > 10 && G.H === 240;
                W.el.dlg.querySelectorAll('.ws-btns button')[0].click(); st.spawnT = 1e9; st.t = 30;
                const go = (x, y) => { p.x = x; p.y = y; p.vx = p.vy = 0; p.peak = y; st.pal.x = x - 1; st.pal.y = y; st.foes = []; st.shots = []; };
                const fl = (x, y0) => { for (let y = y0; y < G.H; y++) if (G.solid(st.w.t[G.idx(x, y)]) && !G.solid(st.w.t[G.idx(x, y - 1)])) return y; return y0; };
                // 湯気: 蒸気の心がないと乗れない・あると上がる
                const sx = L.STEAM_X[0]; go(sx + 1, st.w.surf[sx]); const y0 = p.y; run(1.5); o.noSteam = p.y > y0 - 1;
                W.give('steamheart', 1); go(sx + 1, st.w.surf[sx]); run(3); o.steam = p.y < y0 - 10;
                // 浮かぶ庭に着くと、場所の名前
                go(L.ISL[1].x0 + 6.5, L.ISL[1].top); run(1.2); o.garden = !!st.areas.garden;
                // 大わすれ: 手紙（ふつうの台）・町の門（負けても呼ぶ品がのこる）
                const fight = (k, sec) => { const S = st.w.sites[k], B = D.BOSSES[k]; go((S.a.x0 + S.a.x1) / 2 - 3, S.a.y1 + 1); if (B.summons) B.summons.forEach(id => W.give(id, 1)); else W.give(B.summon, 1); W.startBoss(k); run(sec); return st.boss && st.boss.k === k; };
                o.letter = fight('letter', 2) && st.shots.length + st.foes.length > 0; st.boss.f.hp = 1; W.hitFoe(st.boss.f, 999, p.x); run(3); o.letterWin = !!st.beaten.letter && !st.boss;
                p.hp = p.max; o.gate = fight('gate', 1); const g0 = st.boss.f.hp; W.hitFoe(st.boss.f, 100, p.x); o.gateHard = g0 - st.boss.f.hp <= 10; W.endBoss(false); o.keep = p.inv.oldsong > 0;
                for (const k of ['windmill', 'snowman', 'bookshelf', 'organ']) { p.hp = p.max; o[k] = fight(k, 1.5); W.endBoss(false); }
                // 町: 屋根の下に入ると場所の名前
                go(L.SHAFTS[1] + 0.5, L.STREETS[0]); run(1.2); o.town = !!st.areas.town;
                // 名前のないもの: 倒れない。名前を呼ぶまちがい→首をふる。コト→終わり
                p.hp = p.max; o.nameless = fight('nameless', 2); const f = st.boss.f; f.hp = 5; W.hitFoe(f, 999, p.x); o.notDie = f.hp >= 1 && !f.die && st.naming;
                const btn = n => [...W.el.dlg.querySelectorAll('.ws-btns button')].find(b => b.textContent === n);
                const wrong = [...W.el.dlg.querySelectorAll('.ws-btns button')].find(b => b.textContent !== 'コト'); o.choices = W.el.dlg.querySelectorAll('.ws-btns button').length === 5 && !!btn('ムギ'); wrong.click(); o.wrong = !st.naming && !f.die;
                W.hitFoe(f, 999, p.x); btn('コト').click(); run(3);
                for (let i = 0; i < 4; i++) { const b = W.el.dlg.querySelector('.ws-btns button'); if (b) b.click(); }
                o.ended = st.ended === true && W.phase() === 'night' && W.fogFront() === -1 && !st.boss && Math.abs(p.x - st.w.spawn.x) < 1;
                run(61); o.results = /おわり/.test(W.el.dlg.textContent) && /結び目/.test(W.el.dlg.textContent); W.el.dlg.querySelector('.ws-btns button').click();
                // 釣り: 水に投げる→しずむ→引く
                st.t = 30; let x = 89; const wy = G.WATER_Y; while (st.w.t[G.idx(x, wy)] !== T.WATER && x > 5) x--;
                W.give('fishrod', 1); p.bar[0] = 'fishrod'; p.sel = 0; go(x + 2.5, fl(x + 2, 10)); W.cast3({ x: x - 3, y: wy + 1 }); o.cast = !!st.fish;
                st.fish.wait = 0.01; run(0.1); o.bite = st.fish && st.fish.bite > 0; const rnd = Math.random; Math.random = () => 0.5; W.reel(); Math.random = rnd; o.fish = st.fishN === 1 && p.inv.fish === 1 && Object.keys(st.fishBook).length === 1;
                W.cast3({ x: x - 3, y: wy + 1 }); W.reel(); o.early = !st.fish && st.fishN === 1;
                // 畑: 鍬で畑・種をまく・朝ごとに育つ・とる
                const fx = 300, fy = st.w.surf[fx]; go(fx - 2.5, fy); st.w.t[G.idx(fx, fy - 1)] = T.AIR; st.w.t[G.idx(fx, fy)] = T.GRASS; W.give('hoe', 1); W.give('seed_turnip', 2);
                p.bar[0] = 'hoe'; W.use3({ x: fx, y: fy }, T.GRASS, G.idx(fx, fy)); o.till = st.w.t[G.idx(fx, fy)] === T.SOIL;
                p.bar[0] = 'seed_turnip'; W.use3({ x: fx, y: fy }, T.SOIL, G.idx(fx, fy)); const ci = G.idx(fx, fy - 1); o.plant = st.w.t[ci] === T.CROP && st.crops[ci].k === 'turnip' && p.inv.seed_turnip === 1;
                W.use3({ x: fx, y: fy - 1 }, T.CROP, ci); o.notYet = st.w.t[ci] === T.CROP; st.wx = 'sun'; W.onNewDay(); W.use3({ x: fx, y: fy - 1 }, T.CROP, ci);
                o.harvest = st.w.t[ci] === T.AIR && p.inv.turnip === 2 && p.inv.seed_turnip >= 2 && st.stats.harv === 1;
                // 料理の力: もちで高く跳べる
                const j0 = W.jumpV(); W.give('mochi', 1); W.eat('mochi'); o.buff = W.jumpV() > j0 && W.foodBuffs().length === 1;
                // 住人3人: 庭師は3回とったあと・先生は町を見たあと・先生は思い出を読む
                st.stats.harv = 3; o.res = W.resWhen('gardener') && W.resWhen('teacher') && !W.resWhen('fisher');
                st.res.teacher = { bed: null, mem: true }; W.openShop('teacher'); const rd = [...W.el.panel.querySelectorAll('button')].find(b => b.textContent === '読む'); o.teach = !!rd; rd.click(); o.read = /コ/.test(W.el.dlg.textContent); W.el.dlg.querySelector('.ws-btns button').click(); W.closePanel();
                st.res.gardener = { bed: null, mem: true }; W.give('ticket', 20); W.openShop('gardener'); o.seeds = W.el.panel.querySelectorAll('.ws-recipe').length >= 8; W.closePanel();
                // 本棚: 1回だけ本が出る
                const sh = st.w.t.indexOf(T.SHELF); W.use3({ x: sh % G.W, y: Math.floor(sh / G.W) }, T.SHELF, sh); W.use3({ x: sh % G.W, y: Math.floor(sh / G.W) }, T.SHELF, sh); o.book = p.inv.book === 1;
                // 保存して開き直す: 終わり・畑・魚がのこる
                W.save(); W.close(); W.open(); await wait(150); cancelAnimationFrame(W.raf); W.raf = 0; const s2 = W.st;
                o.reload = s2.ended === true && s2.fishN === 1 && !!s2.read[sh] && !!s2.beaten.letter && !/また広がった/.test(W.el.dlg.textContent);
                W.draw(); o.draw = true; W.close();
                o.text = !/[（）]/.test(JSON.stringify(D.ITEMS) + JSON.stringify(D.BOSSES) + JSON.stringify(D.RESIDENTS));
                return JSON.stringify(o); })()`);
            ok(!/false/.test(r), '🪢 わすれ野 3段め: 2段めの保存を開く・思い出をわたす・湯気・浮かぶ庭・手紙・町の門は固い・呼ぶ品がのこる・風車・雪だるま・本棚・オルガン・町・名前のないものは倒れない・名前を呼ぶ・終わり・星・釣り・畑・料理の力・住人・本棚・保存 ' + r);
        }
        // 🔤 字体（2026-12-05）: キャンバスの字も ホームの タイトルと同じ ドットの DotGothic16・字の ふちどりは つけない
        {
            const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'client'), bad = [];
            for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'icons.js')) {
                const s = fs.readFileSync(path.join(dir, f), 'utf8');
                for (const m of s.matchAll(/\.font = ([^;]*)/g)) if (!/DotGothic|GAME_FONT|Mincho|Symbol|monospace/.test(m[1])) bad.push(f + ' ' + m[1]);
                if (/\.strokeText\(/.test(s)) bad.push(f + ' strokeText');
            }
            const css = fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');
            ok(!bad.length && !/font-family: (serif|system-ui)/.test(css), '字体: キャンバスの字も ドットの字・ふちどり なし ' + bad.slice(0, 5).join(' / '));
        }
        // 📖 読みやすく（2026-12-05 その10）: かっこは ふだにしない（メッセージにも効いてしまうので readable.js をやめた）・アイコンのない絵文字は おちついた色・改行は文節で
        {
            const r = await A(`new Promise(res => { try { const d = document.createElement('div'); d.innerHTML = '<p id="rd1">あ（いう）え</p><p id="rd5">灯 🕯 です</p>'; document.body.appendChild(d);
                setTimeout(() => { const out = {}, q = id => document.getElementById(id);
                    out.noChip = !document.querySelector('x-pr') && q('rd1').innerHTML === 'あ（いう）え' && !window.Readable && !document.querySelector('script[src*="readable"]');
                    out.raw = !!q('rd5').querySelector('x-ic.ic-raw') && q('rd5').textContent === '灯 🕯 です' && getComputedStyle(q('rd5').querySelector('x-ic.ic-raw')).filter.includes('saturate');
                    out.wb = getComputedStyle(document.body).wordBreak === 'auto-phrase' || CSS.supports('word-break', 'auto-phrase') === false;
                    d.remove(); res(JSON.stringify(out)); }, 50);
            } catch (e) { res('ERR ' + e.stack); } })`);
            const o = /^\{/.test(r) ? JSON.parse(r) : {};
            ok(o.noChip && o.raw && o.wb, '📖 読みやすく: かっこは そのまま（ふだにしない）・改行は文節で・アイコンのない絵文字も おちついた色 ' + r);
        }
        // 🌟 スター: 実績（★で数がちがう）・デイリーミッション・農園のスキルツリー・キングのシークレットガチャ
        {
            const r = await A(`(() => {
                const s0 = Meta.stars();
                Meta.emit('rhythm', 'result', { song: 'march', diff: 1, score: 960000, rank: 'S', fc: true, ap: false, maxCombo: 120 });
                const s1 = Meta.stars();
                const got = Meta.list('rhythm').filter(a => a.got).map(a => a.id);
                const D = Meta.dailyState(); D.list[0].done = true; D.list[0].prog = 99; localStorage.setItem('inamu_daily', JSON.stringify(D));
                Meta.claim(D.list[0].id); const s2 = Meta.stars();
                const w = Meta.wallet(); w.stars += 1000; localStorage.setItem('inamu_stars', JSON.stringify(w));
                const lw = JSON.parse(localStorage.getItem('inamu_idle_leaf') || '{}'); lw.n = (lw.n || 0) + 1000; lw.got = lw.got || {}; localStorage.setItem('inamu_idle_leaf', JSON.stringify(lw));
                IdleFarm.open(); IdleFarm.tab = 'tree'; IdleFarm.renderPanel(true); const m0 = IdleFarm.allMultRaw(), st0 = Meta.stars(), lf0 = IdleFarm.leaves(); IdleFarm.buyTree('root'); const m1 = IdleFarm.allMultRaw(), treeCost = { star: st0 - Meta.stars(), leaf: lf0 - IdleFarm.leaves(), root: IdleFarm.DATA.ROOT_COST }; IdleFarm.close();
                // 農園の実績: スターは少なめ（★1で🌟1）・🍀実りの葉（★1で🍀5）
                const F = IdleFarm, fs = F.s; F.grantLeaves(); Meta.scan(true); delete fs.ach.rice1; const w2 = Meta.wallet(); delete w2.got['farm:rice1']; localStorage.setItem('inamu_stars', JSON.stringify(w2));
                const lw2 = JSON.parse(localStorage.getItem('inamu_idle_leaf')); delete lw2.got.rice1; localStorage.setItem('inamu_idle_leaf', JSON.stringify(lw2));
                fs.ach.rice1 = Date.now(); const fst0 = Meta.stars(), fl0 = F.leaves(); Meta.scan(true); const farmAch = { star: Meta.stars() - fst0, leaf: F.grantLeaves(), leaf2: F.leaves() - fl0, again: F.grantLeaves() };
                // 🎨 スキン: スターで買う・つける・標準にもどす（全部のゲームに4つずつ）
                Skins.refundHalf(); { const w = Meta.wallet(); w.stars = 3000; localStorage.setItem('inamu_stars', JSON.stringify(w)); } const before = Meta.stars(); const okMono = Skins.buy('block', 'mono'), monoI = ((Skins.data('block') || {}).pal || {}).I, okWood = Skins.buy('chess', 'wood'), chessAttr = Skins.mine().chess, noJewel = Skins.buy('block', 'jewel');
                BoardGames.open && BoardGames.open('chess'); BoardGames.game = 'chess'; BoardGames.n = 2; BoardGames.startLocal('cpu'); const myPiece = !!document.querySelector('.bg-board-chess.skb-wood .bg-light') && /cb_wood_l/.test(getComputedStyle(document.querySelector('.bg-board-chess .bg-light')).backgroundImage), foePlain = !document.querySelector('.bg-piece-chess[class*="sk-"]'); BoardGames.close();
                // 🏰 キングのユニットのスキン: 買う・つける・はずす（いくつでも）
                { const w = Meta.wallet(); w.stars += 500; localStorage.setItem('inamu_stars', JSON.stringify(w)); } const kBuy = Skins.buy('king', 'TRI_FIRE'), kOn = Skins.kingOn('TRI_FIRE') && !Skins.kingOn('DIA_WATER'), kSp = (() => { const c = document.createElement('canvas'); c.width = 132; c.height = 60; TowerDefense.skinPreview(c, 'TRI_FIRE', 3); return c.getContext('2d').getImageData(100, 30, 1, 1).data[3] > 0 || c.getContext('2d').getImageData(90, 20, 20, 20).data.some(v => v > 0); })();
                Skins.equip('king', 'TRI_FIRE'); const kOff = !Skins.kingOn('TRI_FIRE'); Skins.equip('king', 'TRI_FIRE'); const king = kBuy && kOn && kSp && kOff && Skins.kingOn('TRI_FIRE') && Skins.CAT.king.items.length === 14;
                Skins.open('block'); const cards = document.querySelectorAll('.sk-card').length; const pv = document.querySelectorAll('.sk-pv').length; Skins.equip('chess', null); const skin = { okMono, monoI, okWood, chessAttr, noJewel, cards, pv, myPiece, foePlain, chessOff: !Skins.mine().chess, noInamu: !Skins.CAT.inamu && !Skins.CAT.farm, all: Skins.ORDER.every(g => Skins.CAT[g].items.length === (g === 'king' ? 14 : 4)), king, spent: before - Meta.stars() }; document.getElementById('hub-popup').classList.add('hidden');
                return { add1: s1 - s0, got: got.join(','), claim: s2 - s1, tree: m1 / m0, treeCost, farmAch, skin, score: Meta.score().total };
            })()`);
            ok(r.add1 >= 5 + 5 + 15 + 15 && /play1/.test(r.got) && /fc/.test(r.got) && /rankS/.test(r.got), 'スター: リズムの実績がとれて、★の数だけスターがもらえる (+' + r.add1 + ')');
            ok(r.claim > 0, 'デイリーミッション: 終わったミッションの報酬を受け取れる (+' + r.claim + ')');
            ok(Math.abs(r.tree - 1) < 1e-9 && r.treeCost.leaf === r.treeCost.root && r.treeCost.star === 0, '農園のスキル: 🍀実りの葉で覚える（スターは使わない・ふつうの生産の力はない）' + JSON.stringify(r.treeCost));
            ok(r.farmAch.star === 1 && r.farmAch.leaf === 5 && r.farmAch.leaf2 === 5 && r.farmAch.again === 0, '農園の実績: スターは少なめ（★1で🌟1）・🍀実りの葉がもらえる（★1で🍀5・1回だけ） ' + JSON.stringify(r.farmAch));
            ok(r.skin.okMono && r.skin.monoI === '#2f9bff' && r.skin.okWood && r.skin.chessAttr === 'wood' && !r.skin.noJewel && r.skin.cards === 5 && r.skin.pv === 5 && r.skin.myPiece && r.skin.foePlain && r.skin.chessOff && r.skin.noInamu && r.skin.all && r.skin.king && r.skin.spent === 1750 + 250 - 500, '🎨 スキン: スターで買って、つける・もどす（チェスは盤のスキン・キングはユニットごと・いなむーと農園にはない・高いものは買えない） ' + JSON.stringify(r.skin));
            ok(r.score > 0, 'ランキングの点が計算される (' + r.score + ')');
            ok(await A(`(() => { localStorage.removeItem('inamu_daily_bonus'); const s0 = Meta.stars(); const a = Meta.loginBonus(true); const s1 = Meta.stars(); const b = Meta.loginBonus(true);
                localStorage.removeItem('inamu_daily_reward'); Meta.emit('reversi', 'result', { win: true, mode: 'cpu' }); const got = JSON.parse(localStorage.getItem('inamu_daily_reward') || '{}').got;
                return a && !b && s1 - s0 === Meta.calPrize(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7), new Date(Date.now() + 9 * 3600e3).getUTCDate()) && Meta.loginState().days.length === 1 && got === 6; })()`), '🗓 ログインカレンダー（1日1回）・🎮 プレイ報酬（勝ちは🌟6・1日150まで）');
            // 🗓 ログインカレンダー: マスのごほうび・休んでも戻らない・来た日数のごほうび・月が変わる・前の形から（2026-12-08）
            const cal = await A(`(() => { const now = Date.now, K = 'inamu_daily_bonus', keep = localStorage.getItem(K), out = {}; try {
                const go = d => { Date.now = () => Date.parse(d + 'T03:00:00Z'); const s0 = Meta.stars(); return Meta.loginBonus(true) ? Meta.stars() - s0 : -1; };
                const P = Meta.calPrize; out.prize = P('2026-12', 8) === 50 && P('2026-12', 5) === 100 && P('2026-12', 6) === 100 && P('2026-12', 10) === 200 && P('2026-12', 20) === 200 && P('2026-12', 31) === 300 && P('2027-02', 28) === 300 && P('2028-02', 28) === 50 && P('2028-02', 29) === 300;
                localStorage.removeItem(K); out.day1 = go('2026-12-01') === 50 && go('2026-12-01') === -1; out.miss = go('2026-12-03') === 50 && Meta.loginState().days.join() === '1,3'; go('2026-12-05'); go('2026-12-08');
                out.five = go('2026-12-10') === 300 && Meta.loginState().got.join() === '5'; out.next = go('2026-12-11') === 50;
                document.querySelectorAll('[data-kind="login"]').forEach(e => e.remove()); Meta.openCal(); const q = s => document.querySelectorAll(s); out.view = q('.cal-d').length === 31 && q('.cal-d.got').length === 6 && q('.cal-d.miss').length === 5 && q('.cal-d.now').length === 1 && q('.cal-no').length === 2 && q('.cal-m').length === 5 && q('.cal-m.got').length === 1; const x = document.querySelector('#hub-popup .hub-popup-title button'); if (x) x.click();
                out.month = go('2027-01-01') === 50 && Meta.loginState().days.join() === '1' && Meta.loginState().got.length === 0;
                localStorage.setItem(K, JSON.stringify({ last: '2026-12-07', streak: 4, total: 300 })); out.old = go('2026-12-08') === 150 && Meta.loginState().days.join() === '4,5,6,7,8' && Meta.loginState().total === 450;
                localStorage.setItem(K, JSON.stringify({ last: '2026-12-02', streak: 9, total: 1 })); Date.now = () => Date.parse('2026-12-04T03:00:00Z'); out.old2 = Meta.loginState().days.join() === '1,2';
                } catch (e) { out.err = e.stack; } Date.now = now; if (keep === null) localStorage.removeItem(K); else localStorage.setItem(K, keep); out.btn = !!document.getElementById('btn-calendar'); return JSON.stringify(out); })()`);
            ok(/^\{/.test(cal) && !/false|err/.test(cal), '🗓 ログインカレンダー: マスのごほうび・休んでも戻らない・来た日数・月が変わる・前の形 ' + cal);
            // 🏅 実績を20こずつ追加（全部のゲーム）・キングは記録から取れる実績がある
            const ac = await A(`(() => { const n = {}; for (const g of Meta.GAME_ORDER) n[g] = Meta.list(g).length;
                const s = TowerDefense.meta(); s.coins = 20000; TowerDefense.writeSave(s); TowerDefense.checkAch();
                const k = Meta.list('king').find(a => a.id === 'coins10k'), f = Meta.list('farm').find(a => a.id === 'x_reb7');
                return { n, king: !!(k && k.got && k.tier === 2), farm: !!(f && f.tier === 4), mj: Meta.list('mahjong').some(a => a.id === 'haitei' && a.tier === 3) }; })()`);
            const want = { king: 35, farm: 210, shogi: 41, chess: 41, mahjong: 41, reversi: 40, block: 43, rhythm: 42 };
            ok(Object.keys(want).every(g => ac.n[g] === want[g]) && ac.king && ac.farm && ac.mj, '実績: どのゲームにも20こずつ増えた ' + JSON.stringify(ac.n));
            // 🎼 リズムの曲（2026-12-03 作り直し）: 楽譜に書きまちがいがない・12曲それぞれジャンルがある・難しいほどノーツが多い・長押し/同時押し/キメがある・譜面は毎回同じ
            ok(await A(`(() => { const ids = Object.keys(Music.SONGS).filter(id => !Music.SONGS[id].score.bgm); if (ids.length !== 12 || Music._warn.length) return 'warn ' + ids.length + ' ' + Music._warn.slice(0, 3);
                for (const id of ids) { const d = Music.SONGS[id]; if (!d.genre) return 'genre ' + id; const c = Music.compose(d); if (!c.events.some(e => e.ch === 'kime') && id !== 'lofi' && id !== 'techno') return 'kime ' + id;
                    const n = [0, 1, 3, 5].map(k => Music.chart(d, k)); if (!(n[0].notes.length < n[1].notes.length && n[1].notes.length < n[2].notes.length && n[2].notes.length < n[3].notes.length)) return 'count ' + id;
                    const ap = n[3].notes, tm = {}; ap.forEach(x => tm[x.t.toFixed(3)] = (tm[x.t.toFixed(3)] || 0) + 1); if (!Object.values(tm).some(v => v >= 2)) return 'chord ' + id;
                    if (JSON.stringify(Music.chart(d, 3).notes) !== JSON.stringify(n[2].notes)) return 'same ' + id; }
                return ids.some(id => Music.chart(Music.SONGS[id], 0).notes.some(x => x.type === 'hold')) ? 'ok' : 'hold'; })()`) === 'ok', 'リズム: 12曲の楽譜に書きまちがいがない・ジャンル・キメ・難しいほどノーツが多い・同時押し・譜面は毎回同じ');
            // 🎧 BGM だけの曲（2026-12-10）: 8曲・書きまちがいがない・リズムの一覧には出ない・世界ごとに曲が変わる・まだ決めていない人は ON
            { const r = await A(`(() => { const o = {}, B = Music.BGM, bg = Object.keys(Music.SONGS).filter(id => Music.SONGS[id].score.bgm); Music._warn.length = 0;
                o.n = bg.length === 8 && bg.every(id => { const c = Music.compose(Music.SONGS[id]); return c.len > 50 && c.events.some(e => e.isLead) && c.events.some(e => e.ch === 'bass'); }) && !Music._warn.length;
                o.notRhythm = !document.querySelector('#rh-root') || ![...document.querySelectorAll('#rh-root *')].some(e => /野の歌|霧の夜/.test(e.textContent));
                const on0 = B.on, v0 = B.vol; B.on = true; B.vol = 0.5; const pick = n => { const w = window[n], o0 = w.isOpen; w.isOpen = () => true; const id = B.pick(); w.isOpen = o0; return id; };
                o.pick = [['DeepWorld', 'bgm_deep'], ['Colony', 'bgm_colony'], ['Study', 'bgm_study'], ['TowerDefense', 'bgm_king'], ['IdleFarm', 'bgm_farm'], ['Mahjong', 'bgm_table'], ['Wasure', 'bgm_wsday']].every(([n, id]) => !window[n] || pick(n) === id);
                B.on = on0; B.vol = v0; const raw = localStorage.getItem('inamu_bgm'); localStorage.removeItem('inamu_bgm'); B.load(); o.def = B.on === true && B.vol === 0.4; if (raw) localStorage.setItem('inamu_bgm', raw); B.load();
                return JSON.stringify(o); })()`);
              ok(!/false/.test(r), '🎧 BGM: 世界ごとの8曲に書きまちがいがない・リズムの一覧に出ない・世界ごとに曲が変わる・はじめは ON ' + r); }
            // 🔊 効果音（2026-12-10）: 勉強は5問続けて正解で別の音・いなむ～は画面の外の音を鳴らさず左右にふる・わすれ野は掘る相手で音が変わる
            { const r = await A(`(() => { const o = {}, S = SoundManager, f0 = S.sfx, got = []; S.sfx = (g, k, op) => got.push([g, k, op || {}]);
                try {
                    const raw = localStorage.getItem('inamu_study'), St = window.Study, R0 = St.run, d0 = St._d, set = St.sets()[0];
                    St.run = { set, t: Date.now(), ok: 0, miss: [], qt: performance.now() };
                    for (let i = 0; i < 6; i++) St.grade(set.qs[0], i < 5); St.grade(set.qs[0], true);
                    o.study = got.filter(x => x[0] === 'st').map(x => x[1]).join() === 'ok,ok,ok,ok,combo,ng,ok';
                    St.run = R0; St._d = d0; if (raw == null) localStorage.removeItem('inamu_study'); else localStorage.setItem('inamu_study', raw);
                    got.length = 0; const C = window.Colony, cam0 = C.cam, W0 = C.W, H0 = C.H, io = C.isOpen; C.isOpen = () => true; C.cam = { x: 50, y: 50, z: 2.2 }; C.W = 800; C.H = 600;
                    const far = C.sfxAt('chop', 200, 200), left = C.sfxAt('chop', 45, 50), zoom = (C.cam = { x: 50, y: 50, z: 1 }, C.sfxAt('mine', 50, 50));
                    o.colony = far === false && left === true && got[0][2].pan < -0.3 && got[1][2].vol < 1;
                    C.cam = cam0; C.W = W0; C.H = H0; C.isOpen = io;
                } finally { S.sfx = f0; }
                return JSON.stringify(o); })()`);
              ok(!/false/.test(r), '🔊 効果音: 勉強は5問続けて正解で別の音・いなむ～は画面の外を鳴らさず左右にふる ' + r); }
            ok(await A(`(() => { const has = (id, chs) => { const c = Music.compose(Music.SONGS[id]).events; return chs.every(ch => c.some(e => e.ch === ch)); };
                return has('matsuri', ['koto', 'shami', 'shime', 'kane', 'taiko', 'wood']) && has('march', ['brass', 'bell', 'piano', 'str', 'tamb', 'ghost']) && has('rock', ['harmg', 'mute', 'gtr', 'tom']) && has('swing', ['clar', 'brass', 'scratch', 'snap']) && has('techno', ['acid', 'stab', 'rim', 'cow']) && has('trance', ['tim', 'horn', 'hit', 'riser', 'boom']); })()`), 'リズム: 曲ごとにジャンルに合った楽器（祭り: 琴・三味線・太鼓 / マーチ: ブラス・グロッケン / メタル: ツインギター / スウィング: クラリネット / テクノ: アシッド / トランス: ティンパニ）');
            ok(await A(`(() => { Meta.openDaily(); const n = document.querySelectorAll('.daily-row').length; Meta.openAch('shogi'); const a = document.querySelectorAll('.ach-row').length; document.querySelector('#hub-popup button').click(); return n === 12 && a >= 18; })()`), 'デイリーは10個・将棋の実績が出る');
            // 📅 ミッション: デイリー12個・ウィークリー8個（タブ）。デイリーを全部クリアすると、ウィークリーの「デイリーを3日」が進む
            ok(await A(`(() => { Meta.missionTab = 'daily'; Meta.openDaily(); const tabs = document.querySelectorAll('#hub-popup .daily-tabs button'); tabs[1].click();
                const wk = document.querySelectorAll('#hub-popup .daily-row').length, title = document.querySelector('#hub-popup .hub-popup-title').textContent;
                const W = Meta.dailyState('weekly'); const has = W.list.some(x => x.id === 'w_daily3'); const before = has ? W.list.find(x => x.id === 'w_daily3').prog : 0;
                const D = Meta.dailyState(); D.list.forEach(x => { x.done = true; x.claimed = true; }); localStorage.setItem('inamu_daily', JSON.stringify(D)); Meta.claimBonus();
                const after = has ? Meta.dailyState('weekly').list.find(x => x.id === 'w_daily3').prog : 1;
                document.querySelector('#hub-popup button').click(); Meta.missionTab = 'daily';
                return tabs.length === 2 && wk === 8 && /ミッション/.test(title) && !/デイリーミッション/.test(title) && after === before + (has ? 1 : 0) + (has ? 0 : 1) && Meta.dailyCount().n === 20 && !!document.querySelector('.daily-gift'); })()`), 'ミッション: デイリー（10個）とウィークリー（7個）のタブ・デイリーを全部クリアするとウィークリーが進む');
        }
        // ⏱ 遊んだ時間: 1秒ごとにちゃんと数える（前は10秒に1秒しか増えなかった）・ブロック/リバーシも数える・ホームにいる時間も
        ok(await A(`(() => { const M = Meta, cur = Presence.current; M.lastInput = Date.now();
            Presence.current = () => 'home'; const h0 = M.playTime('home'), all0 = M.playTime(); for (let i = 0; i < 25; i++) { M._tickAt = Date.now() - 1000; M.tickPlay(); } const home = M.playTime('home') - h0 === 25 && M.playTime() === all0;
            Presence.current = () => 'block-solo'; const b0 = M.playTime('block'); for (let i = 0; i < 3; i++) { M._tickAt = Date.now() - 1000; M.tickPlay(); } const blk = M.playTime('block') - b0 === 3;
            const rv = (Presence.current = () => 'reversi-cpu', M.activeGame()) === 'reversi';
            Presence.current = cur; return home && blk && rv && M.profile().play.home >= 0; })()`), '遊んだ時間: 1秒ずつ数える・ブロックとリバーシも・ホームにいる時間も');
        // ⏱ 遊んだ時間は時計の差で数える（タイマーがおくれても少なくならない・1回に5秒まで）・オートセーブ（flushPlay）で保存（2026-12-05）
        ok(await A(`(() => { const M = Meta, cur = Presence.current; M.lastInput = Date.now(); Presence.current = () => 'home'; M._acc = 0;
            const h0 = M.playTime('home'); M._tickAt = Date.now() - 3000; M.tickPlay(); const clock = M.playTime('home') - h0 === 3;
            M._tickAt = Date.now() - 60000; M.tickPlay(); const cap = M.playTime('home') - h0 === 8;
            M._tickAt = Date.now() - 2000; M.flushPlay(); const saved = JSON.parse(localStorage.getItem('inamu_playtime')).total.home === M.playTime('home') && M.playTime('home') - h0 === 10;
            Presence.current = cur; return clock && cap && saved; })()`), '遊んだ時間: 時計の差で数える（1回に5秒まで）・保存するときに計算する');
        // ☁ アカウントの記録: 受け取ったと言われたときだけ「送れた」・2回目からは変わったキーだけ・返事がなければ送り直す（2026-12-05）
        {
            const r = await A(`(async () => { const out = {}, A = Account, sleep = ms => new Promise(r => setTimeout(r, ms)); out.active = A.state === 'active';
                const orig = socket.send; let sent = null, drop = false; socket.send = function (m) { const o = JSON.parse(m); if (o.type === 'cloud_save') { sent = o; if (drop) return; } return orig.call(this, m); };
                try {
                    try { Meta.scan(true); } catch (e) {} // 30秒ごとの 実績しらべが とちゅうで 🌟 を 書かないように 先に すませる
                    A.setAcked(null); A.inflight = null; A.upload(false, true); out.full = !!sent && !!sent.data && !sent.patch;
                    for (let i = 0; i < 30 && A.inflight; i++) await sleep(100); out.acked = !A.inflight && !!A.acked && A.ackAt > 0;
                    sent = null; out.same = A.upload() === false && !sent; // 変わっていなければ送らない
                    localStorage.setItem('inamu_stats', JSON.stringify({ t: Date.now() })); A.upload(); out.patch = !!sent && !!sent.patch && 'inamu_stats' in sent.patch && !sent.data && sent.base === A.ackAt && Object.keys(sent.patch).length <= 3;
                    for (let i = 0; i < 30 && A.inflight; i++) await sleep(100);
                    drop = true; localStorage.setItem('inamu_stats', JSON.stringify({ t: Date.now() + 1 })); A.upload(); const s1 = sent && sent.seq; out.lost = !!A.inflight; drop = false;
                    sent = null; A.upload(); out.wait = !sent; // 返事を待っている間は送らない
                    A.inflight.t -= 11000; A.upload(); out.resend = !!sent && sent.seq > s1 && 'inamu_stats' in sent.patch;
                    for (let i = 0; i < 30 && A.inflight; i++) await sleep(100); out.acked2 = !A.inflight && JSON.parse(A.acked.inamu_stats).t === JSON.parse(localStorage.getItem('inamu_stats')).t;
                } finally { socket.send = orig; }
                return JSON.stringify(out); })()`);
            ok(!/false/.test(r), 'アカウント: 受け取ったと言われたときだけ送れたことにする・変わったキーだけ送る・届かなければ送り直す ' + r);
        }
        // 💤 おやすみ（AFK）: 5分なにもしないと専用の画面・通信を切る・画面の動きを止める・農園は計算だけ進む → 押すとすぐもどる・つなぎ直す（2026-12-05）
        {
            const r = await A(`(async () => { const out = {}, sleep = ms => new Promise(r => setTimeout(r, ms)); out.open = socket && socket.readyState === 1;
                gameState.isMatching = true; Afk.lastInput = Date.now() - 6 * 60000; Afk.check(); out.busy = !Afk.on; gameState.isMatching = false;
                let frames = 0, run = true; const cnt = () => { frames++; if (run) requestAnimationFrame(cnt); }; requestAnimationFrame(cnt); await sleep(200); out.raf = frames > 3;
                IdleFarm.open(); IdleFarm.el.dialog.hidden = true;
                Afk.lastInput = Date.now() - 6 * 60000; Afk.check(); for (let i = 0; i < 60 && socket.readyState === 1; i++) await sleep(100);
                const scr = document.getElementById('afk-screen'); out.on = Afk.on && !!scr && !scr.hidden && document.body.classList.contains('afk');
                out.closed = socket.readyState >= 2; connectToServer(); await sleep(50); out.stay = socket.readyState >= 2;
                const f0 = frames; await sleep(300); out.frozen = frames === f0;
                const p0 = IdleFarm.s.played; Afk.farmT = Date.now() - 60000; Afk.farmTick(); out.farm = IdleFarm.s.played - p0 > 59;
                let clicked = 0; const b = document.createElement('button'); b.onclick = () => clicked++; document.body.appendChild(b);
                scr.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); b.click();
                out.back = !Afk.on && scr.hidden && !document.body.classList.contains('afk'); out.eat = clicked === 0; b.remove();
                await sleep(300); out.resume = frames > f0; run = false;
                for (let i = 0; i < 80 && socket.readyState !== 1; i++) await sleep(100); out.reconnect = socket.readyState === 1;
                IdleFarm.close(); return JSON.stringify(out); })()`);
            ok(!/false/.test(r), 'おやすみ: 5分で専用の画面・通信を切って、つなぎ直さない・画面の動きを止める・農園は進む・押すとすぐもどる（その1回は下に伝えない）・つなぎ直す・対戦をさがしているときはならない ' + r);
            await sleep(1500);
        }
        await A(`IdleFarm.close(); RhythmGame.open(); RhythmGame.songIdx = 0; RhythmGame.diff = 0; RhythmGame.start(); 1`);
        await A(`window.__rh = setInterval(() => { const R = RhythmGame, P = R.play; if (!P) return; const t = R.now(); for (const n of P.notes) if (!n.done && !n.holding && Math.abs(n.t - t) < 0.02) { R.hit(n.lane, n.type === 'flick'); if (n.type === 'hold') setTimeout(() => R.release(n.lane), (n.end - n.t) * 1000 + 30); } }, 8); 1`);
        await sleep(5000);
        ok(await A(`RhythmGame.play.judge.perfect > 0 && RhythmGame.play.judge.miss === 0`), '音ゲー: タイミングよく押すと PERFECT になる');
        // ✏ クリエイト譜面: 置く・消す・もどす・共有コード・自動でつくる・遊ぶ（自己ベストには入らない）
        ok(await A(`(() => { const okc = window.confirm; window.confirm = () => true; RhythmGame.stop(); RhythmEdit.open(); const E = RhythmEdit, b = E.beat();
            E.chart = E.fresh('march'); E.renderBar(); E.addNote({ t: b, lane: 0, type: 'tap' }); E.push(); E.addNote({ t: b * 2, lane: 1, type: 'hold', end: b * 3 }); E.doUndo(); const undo = E.chart.notes.length === 1;
            E.addNote({ t: b * 2, lane: 1, type: 'hold', end: b * 3 }); const back = E.decode(E.code()); const share = back && back.notes.length === 2 && back.notes[1].type === 'hold';
            const opt = E.el.song.options[0].textContent.includes('田植え');
            E.tryPlay(); const p = RhythmGame.play, played = p && p.custom && p.notes.length === 2 && RhythmGame.el.title.textContent.includes('クリエイト譜面');
            RhythmGame.stop(); RhythmGame.toSetup(); window.confirm = okc; return undo && share && opt && played; })()`), '✏ クリエイト譜面: 置く・もどす・共有コード・自分の譜面で遊ぶ');
        ok(await A(`(() => { const P = { judge: { perfect: 2, great: 1, good: 1, miss: 0 }, points: 2 + 0.7 + 0.4 }; return Math.abs(RhythmGame.acc(P) - 77.5) < 0.01; })()`), '音ゲー: 精度（PERFECT 100%・GREAT 70%・GOOD 40%）');
        {
            const r = await A(`(() => {
                const R = RhythmGame; clearInterval(__rh);
                R.songIdx = 4; R.diff = 3; R.start(); const P = R.play;
                for (let i = 0; i < 30 && !P.ended; i++) R.mark('miss', 0);
                const songs = document.querySelectorAll('#rh-songs button').length;
                return { failed: !!P.failed, hp: P.hp, songs, title: R.el.title.textContent };
            })()`);
            ok(r.failed && r.hp === 0 && r.songs === 13 && /Lv\d+/.test(r.title), `音ゲー: 12曲＋ランダム・曲ごとのレベル・HPが0で失敗 (${r.title})`);
            await sleep(2200);
            ok(await A(`document.getElementById('rh-dialog-body').textContent.includes('FAILED')`), '音ゲー: 失敗の結果が出る');
            await A(`RhythmGame.start({ calib: true }); window.__cal = setInterval(() => { const R = RhythmGame, P = R.play; if (!P || !P.calib) return; const t = R.now(); for (const n of P.notes) if (!n.done && t - n.t >= 0.03 && t - n.t < 0.06) R.hit(0); }, 4); 1`);
            await sleep(6000);
            const cal = await A(`(() => { const d = RhythmGame.play.diffs; return { n: d.length, mean: d.reduce((a, b) => a + b, 0) / d.length }; })()`);
            ok(cal.n >= 5 && cal.mean > 0.025 && cal.mean < 0.07, `音ゲー: ずれを測ると平均が出る（${cal.n}回・平均 ${Math.round(cal.mean * 1000)}ms）`);
            await A(`clearInterval(__cal); RhythmGame.close(); 1`);
        }
        await A(`try { clearInterval(__rh); } catch (e) {} RhythmGame.close(); 1`);
        // 📚 勉強（2026-12-07）: 全部の問題が読める・採点・苦手・選ぶ問題・自分の問題・記録
        {
            const r = await A(`(async () => { const out = {}, $ = q => document.querySelector(q), S = Study, C = StudyCore, sleep = ms => new Promise(r => setTimeout(r, ms)); localStorage.removeItem('inamu_study');
                Hub.select('study'); out.hub = !!$('.hub-item[data-id="study"]') && [...document.querySelectorAll('.hub-how')].some(b => b.textContent === 'ℹ 使い方'); S.open(); out.open = S.isOpen() && !S.el.setup.hidden;
                out.data = STUDY_SETS.every(s => { const P = C.parse(s.csv); return !P.bad.length && P.qs.length >= 40 && new Set(P.qs.map(q => q.q)).size === P.qs.length && P.qs.every(q => C.judge(q, q.ord ? q.ans.map(g => g[0]) : q.ans.map(g => g[0]).reverse()) && C.judge(q, q.ans.map(g => g[g.length - 1])) && !C.judge(q, q.ans.map(() => 'zzz')) && !/[（(]/.test(q.q)); });
                const Q = C.parse('果物を2つ,りんご/林檎|みかん\\nＡは？,ＡＢＣ/エー\\n色は？,赤,赤|青|黄\\n"a,b",c\\nだめな行\\n選択肢に答えがない,赤,青|黄');
                out.parse = Q.qs.length === 4 && Q.bad.join() === '5,6' && Q.qs[3].q === 'a,b';
                out.judge = C.judge(Q.qs[0], ['ミカン', ' 林檎 ']) && !C.judge(Q.qs[0], ['りんご', '林檎']) && !C.judge(Q.qs[0], ['りんご', '']) && C.judge(Q.qs[1], ['abc']) && C.judge(Q.qs[1], ['えー']);
                const O = C.make('go', 'went>gone', ''), F = C.make('半分は？', '1/2', ''); out.ord = C.judge(O, ['Went', 'gone']) && !C.judge(O, ['gone', 'went']) && C.judge(F, ['１／２']) && C.judge(C.make('x', '1/2 / 0.5', ''), ['0.5']) && !C.judge(F, ['1']);
                // 科目 → 単元。江戸時代は社会の中・英語は過去形など3つ・問題のない科目は始められない
                const sj = k => $('#st-sj [data-sj="' + k + '"]').click(), names = () => [...document.querySelectorAll('#st-sets .st-set b')].map(b => b.textContent).join();
                out.soc = /江戸時代/.test(names()) && /関東地方/.test(names()); sj('sci'); out.sci = document.querySelectorAll('#st-sets .st-set').length === 7 && ['感覚器官', '神経と反射', '骨と筋肉', '消化と吸収', '血液と循環', '呼吸と内臓'].every(n => names().includes(n)) && (L => L[6].qs.length === L.slice(0, 6).reduce((a, s) => a + s.qs.length, 0))(S.sets().filter(s => s.sj === 'sci')); sj('en'); out.en = document.querySelectorAll('#st-sets .st-set').length === 3 && /過去分詞/.test(names()) && ['go', 'play', 'stop'].every(v => STUDY_SETS.some(s => s.id === 'verb_both' && s.csv.includes(v + '「'))); sj('math'); out.none = $('#st-go').disabled && !S.cur(); out.newSj = ['tech', 'pe', 'art', 'inamu'].every(k => { sj(k); return document.querySelectorAll('#st-sets .st-set').length === 1 && !!S.cur() && S.cur().qs.length >= 40; }) && $('#st-sj [data-sj="inamu"]').textContent.includes('稲歴') && C.SUBJECTS.findIndex(x => x[0] === 'etc') === C.SUBJECTS.length - 1; /* 🔧💪🎨🌾 2026-12-10 */
                sj('soc'); out.dunno = $('#st-show').textContent === 'わからない';
                // 入力して答え合わせ → Enter で次へ
                const submit = () => S.el.form.requestSubmit(); $('#st-go').click(); const R = S.run; out.ten = R.deck.length === 10 && S.el.count.textContent === '1 / 10';
                submit(); out.blank = !R.done; // 空のままでは答え合わせしない
                const put = ok => { const q = R.deck[R.i]; if (q.opt) { [...S.el.inp.querySelectorAll('.st-opt')].find(b => C.judge(q, [b.dataset.v]) === ok).click(); return; } S.el.inp.querySelectorAll('input').forEach((x, i) => { x.value = ok ? q.ans[i][0] : 'zzz'; }); submit(); };
                put(true); out.ok = R.done && R.ok === 1 && S.el.res.textContent.includes('正解！'); submit(); out.next = R.i === 1 && !R.done;
                put(false); out.ng = S.el.res.textContent.includes('不正解') && S.rec('history').weak[0] === R.deck[1].q; submit(); S.el.show.click(); out.show = R.miss.length === 2; submit();
                while (S.run) { put(true); submit(); } out.end = !S.el.end.hidden && S.el.end.textContent.includes('8 / 10問正解') && S.el.end.querySelectorAll('.st-row').length === 2;
                const sv = JSON.parse(localStorage.getItem('inamu_study')).rec.history; out.save = sv.c === 8 && sv.w === 2 && sv.weak.length === 2;
                // 苦手だけ: 正解すると消える
                S.toSetup(); $('#st-mode [data-v="weak"]').click(); $('#st-go').click(); { const R2 = S.run; out.weak = R2.deck.length === 2 && R2.review; const q = R2.deck[0]; S.answer(q.ans.map(g => g[0])); out.clear = S.rec('history').weak.length === 1; S.el.root.querySelector('#st-exit').click(); out.quit = S.el.end.textContent.includes('ここまで'); }
                // 自分の問題・選ぶ問題・数字キー・Shift_JIS
                S.toSetup(); out.err = /1行目/.test(S.addOwn('算数', 'だめ')) && !!S.addOwn('', 'a,b'); S.openAdd(); $('#st-own-name').value = '<b>色</b>'; $('#st-own-csv').value = '<img src=x>赤い色は？,赤,赤|青|黄'; S.el.body.querySelector('.bg-choice:last-child button').click();
                out.own = S.data().own.length === 1 && S.cur().own && S.el.dialog.hidden && !$('#st-root img') && !$('.st-set b b'); $('#st-go').click();
                const k = [...S.el.inp.querySelectorAll('.st-opt')].findIndex(b => b.dataset.v === '赤'); window.dispatchEvent(new KeyboardEvent('keydown', { key: String(k + 1) })); out.key = S.run.ok === 1 && S.el.inp.querySelectorAll('.st-opt')[k].classList.contains('ok'); submit();
                out.sjis = S.decode(new Uint8Array([0x93, 0xfa, 0x96, 0x7b]).buffer) === '日本' && S.decode(new TextEncoder().encode('日本').buffer) === '日本';
                S.toSetup(); $('#st-del').click(); S.el.body.querySelector('.bg-choice button').click(); out.del = !S.data().own.length && !S.cur().own; sj('soc'); $('#st-reset').click(); S.el.body.querySelector('.bg-choice button').click(); out.reset = !S.rec('history').c;
                // 📚 範囲（この単元・科目の全部・全部の科目）・問題数は入力・♾ 無限・順番はいつもばらばら・⏱ 始めた時間と平均（2026-12-10）
                S.toSetup(); out.noOrder = !$('#st-order') && !('order' in S.data()); $('#st-scope [data-v="sj"]').click(); { const P = S.pool(), soc = S.sets().filter(x => x.sj === 'soc'); out.scope = S.data().scope === 'sj' && P.sets.length === soc.length && P.qs.length === new Set([].concat(...soc.map(x => x.qs.map(q => q.q)))).size && P.set.multi && P.set.name === '社会の全部'; }
                { const x = $('#st-nin'); x.value = '3'; x.onchange(); out.nIn = S.data().n === 3 && $('#st-go').textContent.includes('3問') && $('#st-nin').classList.contains('on'); }
                $('#st-go').click(); { const R3 = S.run, q = R3.deck[0], s0 = S.setOf(q); out.three = R3.deck.length === 3 && S.el.title.textContent.includes('社会の全部') && /始めた時間 [0-9]+:[0-9][0-9]・1問の平均 －/.test(S.el.stat.textContent); S.answer(q.ans.map(g => g[0])); const L = S.data().log[S.data().log.length - 1]; out.logSet = !!s0 && L[1] === s0.id && L[2] === 1 && L[4] >= 0 && /1問の平均 [0-9.]+秒/.test(S.el.stat.textContent); S.el.root.querySelector('#st-exit').click(); out.endTime = /始めた時間.*1問の平均.*かかった時間/.test(S.el.end.textContent); }
                S.toSetup(); $('#st-scope [data-v="all"]').click(); out.all = S.pool().qs.length === new Set([].concat(...S.sets().map(x => x.qs.map(q => q.q)))).size && S.pool().qs.length < S.sets().reduce((a, x) => a + x.qs.length, 0); $('#st-scope [data-v="set"]').click();
                $('#st-n [data-v="-1"]').click(); out.inf = S.data().n === -1 && $('#st-go').textContent.includes('無限'); $('#st-go').click(); { const R4 = S.run, n = R4.deck.length; out.infDeck = !!R4.src && n === S.cur().qs.length && S.el.count.textContent === '1問目'; R4.i = n - 1; R4.done = true; S.next(); out.infMore = !!S.run && R4.deck.length === n * 2 && R4.i === n && S.el.count.textContent === (n + 1) + '問目'; S.answer(null, true); out.infBtn = S.el.check.textContent === '次の問題'; S.el.root.querySelector('#st-exit').click(); }
                $('#st-n [data-v="0"]').click(); S.data().n = 10; S.data().scope = 'set'; S.save();
                out.time = Meta.activeGame() === 'study' && 'study' in Meta.score().parts && 'study' in Meta.profile().play;
                { const k0 = Meta.score().raw.study || 0, d = S.data(); S.rec('zz_t').c += 50; d.vs = d.vs || { n: 0, w: 0 }; d.vs.w += 2; S.save(); out.score = (Meta.score().raw.study || 0) - k0 >= 16 && Meta.score().parts.study > 0 && Meta.genreScore('study') === Meta.score().parts.study; delete d.rec.zz_t; d.vs.w -= 2; S.save(); } /* 📚 勉強でも点がふえる（2026-12-10） */ S.close(); out.close = !S.isOpen(); Hub.select('king'); return JSON.stringify(out); })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '勉強: 全部の問題が読める・採点・苦手だけ・選ぶ問題・自分の問題・記録・範囲・問題数・♾・時間 ' + r);
        }
        // 🌟 意見箱のスター: ホームで1つずつ出る・意見の文・1回だけ増える・ほかのことをしている間は出ない
        {
            const r = await A(`(async () => { const out = {}, F = Feedback, $ = q => document.querySelector(q), sent = [], sleep = ms => new Promise(r => setTimeout(r, ms)), os = socket.send; socket.send = function (s) { if (/gift_ok/.test(s)) sent.push(JSON.parse(s).id); else os.call(socket, s); };
                const hp = $('#hub-popup'); if (hp) hp.classList.add('hidden'); const g1 = { id: 'gt1', n: 1200, text: '<b>新しい</b>曲がほしい' }, g2 = { id: 'gt2', n: 30, text: '2つ目' }, s0 = Meta.stars(), e0 = Meta.wallet().earned;
                const v = Home.visible; Home.visible = () => false; F.onServer({ type: 'star_gift', list: [g1, g2] }); out.wait = !$('#gift-pop') && F.gifts.length === 2; Home.visible = v; F.showGift();
                const t = $('#gift-pop') && $('#gift-pop').textContent; out.text = !!t && t.includes('<b>新しい</b>曲がほしい') && t.includes('1,200') && t.includes('スターが送られました') && t.includes('これからも意見を書いてほしいです') && !$('#gift-pop blockquote b'); out.notYet = Meta.stars() === s0;
                $('.gift-ok').click(); out.add = Meta.stars() === s0 + 1200 && Meta.wallet().earned === e0 + 1200 && sent.join() === 'gt1'; await sleep(400); out.second = !!$('#gift-pop') && $('#gift-pop').textContent.includes('2つ目'); $('.gift-ok').click(); out.both = Meta.stars() === s0 + 1230; await sleep(350);
                F.onServer({ type: 'star_gift', list: [g1] }); out.once = !$('#gift-pop') && Meta.stars() === s0 + 1230 && sent.join() === 'gt1,gt2,gt1' && !F.gifts.length; delete socket.send; return JSON.stringify(out); })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '🌟 意見箱: 送られたスターがホームに出る・1回だけ増える ' + r);
        }
        // 📈 勉強: 正答率の推移（1回・1日・1週間ごと・科目と単元・解くと増える・リセットで消える）
        {
            const r = await A(`(() => { const out = {}, $ = q => document.querySelector(q), S = Study; localStorage.removeItem('inamu_study'); S.open(); $('#st-tabs [data-t="graph"]').click(); out.empty = !$('#st-graph svg') && /グラフが出ます/.test($('#st-graph').textContent);
                $('#st-tabs [data-t="solve"]').click(); $('#st-go').click(); const R = S.run; for (let i = 0; i < 4; i++) { if (i < 3) S.answer(R.deck[R.i].ans.map(g => g[0])); else S.answer(null, true); if (i < 3) S.next(); } out.log = S.data().log.length === 1 && S.data().log[0].slice(1, 4).join() === 'history,3,4' && S.data().log[0][4] >= 0; S.finish(true);
                [...S.el.end.querySelectorAll('button')].find(b => /正答率の推移/.test(b.textContent)).click(); out.end = S.gf.set === 'history' && !S.el.graph.hidden && !!$('#st-graph svg') && $('.st-tile b').textContent === '75%';
                const now = new Date(); now.setHours(12, 0, 0, 0); const t = +now, D = S.data(); D.log = [[t - 9 * 864e5, 'history', 2, 10], [t - 864e5, 'history', 4, 10], [t - 864e5 + 6e4, 'verb_both', 10, 10], [t, 'history', 9, 10], ['x'], [t, 'history', 5, 2]]; S.save(); S._d = null; out.bad = S.data().log.length === 4;
                const P = (b, j, u) => S.points(b, j, u).map(p => p.pct).join(); out.run = P('run') === '20,40,100,90'; out.day = P('day') === '20,70,90'; out.sj = P('run', 'en') === '100' && P('day', 'soc', 'history') === '20,40,90'; out.week = S.points('week').reduce((a, p) => a + p.n, 0) === 40 && S.points('week').length <= 3;
                S.gf = null; S.renderGraph(); const sv = $('#st-graph svg'), b = sv.getBoundingClientRect(); sv.dispatchEvent(new PointerEvent('pointermove', { clientX: b.left + 50, clientY: b.top + 50 })); out.tip = !$('.st-tip').hidden && $('.st-tip b').textContent === '20%'; sv.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); out.key = $('.st-tip b').textContent === '40%';
                out.table = document.querySelectorAll('.st-table tr').length === 5 && document.querySelectorAll('.st-chart .bar:not(.t)').length === 4 && document.querySelectorAll('.st-chart .bar.t').length === 4; const se = $('[data-k="sj"]'); se.value = 'en'; se.onchange(); out.pick = document.querySelectorAll('.st-chart .bar:not(.t)').length === 1 && !!$('[data-k="set"]');
                { const D2 = S.data(); D2.log = [[t - 864e5, 'history', 2, 4, 20000], [t, 'history', 3, 4, 40000], [t, 'verb_both', 1, 2, 60000]]; S.save(); S.gf = null; S.renderGraph(); const tl = [...document.querySelectorAll('.st-tile')].map(e => e.textContent).join('|'); out.gTime = tl.includes('1問の平均') && tl.includes('12.0秒') && tl.includes('勉強した時間') && tl.includes('2分') && S.points('run').length === 2 && S.points('run')[1].name === '全部から' && $('.st-table').textContent.includes('16.7秒'); }
                S.setTab('solve'); $('#st-sj [data-sj="soc"]').click(); $('#st-sets [data-id="history"]').click(); $('#st-reset').click(); S.el.body.querySelector('.bg-choice button').click(); out.reset = S.data().log.length === 1; S.close(); localStorage.removeItem('inamu_study'); S._d = null; Hub.select('king'); return JSON.stringify(out); })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '📈 勉強: 正答率の推移のグラフ ' + r);
        }
        // ⚔ 勉強の対戦（CPU・部屋の画面）と 📅 デイリー
        {
            const r = await A(`(async () => { const out = {}, $ = q => document.querySelector(q), S = Study, C = StudyCore, B = C.BATTLE, sleep = ms => new Promise(r => setTimeout(r, ms)), R0 = Math.random; localStorage.removeItem('inamu_study');
                // 決まり
                const one = { ans: [['a']] }, two = { ans: [['a'], ['b']] }, hp = [5, 9]; let r = C.strike(hp, 0, one); out.hit = r.dmg === 1 && r.heal === 1 && !('crit' in r) && hp.join() === '6,8'; r = C.strike(hp, 1, two); out.two = r.dmg === 2 && r.heal === 2 && hp.join() === '4,10'; const full = [10, 3]; C.strike(full, 0, two, 10); out.max = full.join() === '10,1'; Math.random = R0;
                out.rule = B.HP === 20 && B.HIT === 1 && B.SEC === 60 && B.HEAL === 1 && !('CRIT' in B) && C.hpOf('7') === 7 && C.hpOf(0) === 20 && C.hpOf(300) === 99 && C.raceOf(2) === 10 && C.deck([{ q: 'a' }, { q: 'b' }], 5).length === 5 && C.winner([3, 2]) === 0 && C.winner([2, 3]) === 1 && C.winner([4, 4]) === -1; out.deck = C.deck(STUDY_SETS[1].csv ? C.parse(STUDY_SETS[1].csv).qs : []).length === B.DECK;
                // 📅 勉強のミッションは毎日入る・今日の一覧にまだないときは入れかえる
                const kd = localStorage.getItem('inamu_daily'); localStorage.removeItem('inamu_daily'); out.daily = Meta.dailyState().list.some(x => x.id === 'st_ok') && Meta.dailyState().list.length === 12 && new Set(Meta.dailyState().list.map(x => x.id)).size === 12;
                { const D = Meta.dailyState(), i = D.list.findIndex(x => x.id === 'st_ok'); D.list[i] = { id: 'online', prog: 1, done: true, claimed: false }; D.list = D.list.filter((x, j) => j === i || x.id !== 'online'); localStorage.setItem('inamu_daily', JSON.stringify(D)); const E = Meta.dailyState(); out.swap = E.list.some(x => x.id === 'st_ok') && E.list.some(x => x.id === 'online' && x.done) && E.list.length >= 11; }
                { const D = Meta.dailyState(); if (!D.list.some(x => x.id === 'st_vs')) { D.list[D.list.findIndex(x => x.id !== 'st_ok')] = { id: 'st_vs', prog: 0, done: false, claimed: false }; localStorage.setItem('inamu_daily', JSON.stringify(D)); } }
                const ms = id => Meta.dailyState().list.find(x => x.id === id);
                // CPU と対戦
                S.open(); $('#st-tabs [data-t="battle"]').click(); out.tab = !S.el.vs.hidden && S.el.weak.hidden && document.querySelectorAll('.sv-lv button').length === 4 && Lobby.game === 'study'; $('.sv-go').click(); const v = S.run.vs; out.wait = S.el.quiz.classList.contains('wait') && S.run.i === -1 && $('.sv-time').textContent === '3' && v.end - v.at === 60000 && Lobby.game !== 'study' && S.activityKey() === 'study-cpu';
                const good = () => S.answer(S.run.deck[S.run.i].ans.map(g => g[0])); v.at = performance.now() - 1; S.vsTick(); v.cpu.next = Infinity; out.go = S.run.i === 0 && !S.el.quiz.classList.contains('wait'); v.hp[0] = 5; const k = S.run.deck[0].ans.length; good(); out.ok = v.max === 20 && document.querySelectorAll('.sv-side.me .sv-hp i').length === 20 && v.hp[0] === 5 + k && v.hp[1] === 20 - k && $('.sv-side.me .sv-n').textContent === String(5 + k) && document.querySelectorAll('.sv-side.me .sv-hp i.on').length === 5 + k && $('.sv-f.op .sv-pop').textContent === String(k) && ms('st_ok').prog === 1 || (out.okd = [k, v.hp.join()]) && false;
                S.el.form.requestSubmit(); out.lock = S.run.i === 0; await sleep(B.OK_MS + 120); out.next = S.run.i === 1 && !S.run.done; { const h = v.hp.join(); S.answer(null, true); out.miss = v.hp.join() === h && S.el.res.textContent.includes('答え') && S.run.miss.length === 1; } await sleep(900); out.slow = S.run.i === 1; await sleep(B.NG_MS - 900 + 150); out.after = S.run.i === 2;
                v.hp[1] = 1; good(); out.ko = !S.run && !S.el.end.hidden && S.el.end.textContent.includes('勝ち') && S.data().vs.n === 1 && S.data().vs.w === 1 && ms('st_vs').done && S.rec('history').c === 2 && S.rec('history').w === 1;
                // 時間切れ: 体力の低いほうが負け
                $('#st-end .bg-big').click(); { const w = S.run.vs; w.at = performance.now() - 9; S.vsTick(); w.cpu.next = Infinity; w.hp = [4, 6]; w.end = performance.now() - 1; S.vsTick(); out.time = !S.run && S.el.end.textContent.includes('負け') && S.el.end.textContent.includes('時間切れ') && S.data().vs.n === 2 && S.data().vs.w === 1; }
                // CPU も解く・途中でやめると負け
                $('#st-end .bg-big').click(); { const w = S.run.vs; w.at = performance.now() - 9; w.cpu.acc = 1; S.vsTick(); w.cpu.next = performance.now() - 1; S.vsTick(); out.cpu = w.hp[0] < 20 && w.hp[1] === 20 && w.cpu.i === 1; $('#st-exit').click(); out.ask = !!S.run && !S.el.dialog.hidden; S.el.body.querySelector('.bg-choice button').click(); out.quit = !S.run && !S.el.setup.hidden && S.tab === 'battle' && S.data().vs.n === 3; } S.close();
                // ⏱ 制限時間を選ぶ: 覚えている・もう一度も同じ・部屋にも入る・解ききったら最初から
                S.open(); $('#st-tabs [data-t="battle"]').click(); { const bt = () => [...document.querySelectorAll('.sv-sec button')]; out.secs = bt().map(b => b.textContent).join() === '1分,2分,3分,5分,10分' && bt()[0].className === 'on'; bt()[3].click(); out.sec = bt()[3].className === 'on' && S.data().vsec === 300; const lc = Lobby.create; let made; Lobby.create = (g, o) => { made = o; }; $('.sv-lobby .lb-create').click(); Lobby.create = lc; out.mk = made && made.sec === 300 && made.set === S.cur().id && made.rule === 'hp' && made.hp === 20;
                    $('.sv-go').click(); const go = () => { const w = S.run.vs; w.end -= w.at - performance.now() + 9; w.at = performance.now() - 9; S.vsTick(); w.cpu.next = Infinity; return w; }; out.five = S.run.vs.end - S.run.vs.at === 300000; let w = go(); out.clock = /^(5:00|4:59)$/.test($('.sv-time').textContent); w.end = performance.now() + 58900; S.vsTick(); out.clock2 = $('.sv-time').textContent === '59';
                    const n = S.run.deck.length, q0 = S.run.deck[0]; S.run.i = n - 1; S.run.done = true; S.next(); out.loop = !!S.run && S.run.i === n && S.run.deck[n] === q0 && S.run.deck.length === n * 2 && S.el.q.textContent === q0.q; w.hp = [4, 6]; w.end = 0; S.vsTick(); $('#st-end .bg-big').click(); out.same = S.run.vs.sec === 300; S.close(); }
                // 部屋: 答えはサーバーから。相手の名前は文字のまま
                const sent = [], os = socket.send; socket.send = function (s) { if (/"sb_/.test(s)) sent.push(JSON.parse(s)); else os.call(socket, s); }; const dk = [{ q: '1つ目', n: 1, ord: false, opt: null }, { q: '2つ目', n: 2, ord: false, opt: null }];
                S.onBattle({ type: 'sb_start', seat: 1, names: ['<b>あ</b>', 'い'], set: 'history', deck: dk, ready: 0, sec: 60 }); S.vsTick(); out.net = S.isOpen() && S.run.i === 0 && $('.sv-side.op .sv-name').textContent === '<b>あ</b>' && S.activityKey() === 'study'; S.el.inp.querySelector('input').value = 'abc'; S.el.form.requestSubmit(); out.send = JSON.stringify(sent[0]) === '{"type":"sb_ans","i":0,"ins":["abc"]}' && S.run.done && S.run.ok === 0;
                S.onBattle({ type: 'sb_res', seat: 1, i: 0, ok: true, hp: [8, 10], dmg: 2, heal: 0, crit: false, ans: [['ABC']] }); out.res = S.run.ok === 1 && $('.sv-side.op .sv-n').textContent === '8'; S.onBattle({ type: 'sb_res', seat: 0, i: 0, ok: true, hp: [9, 8], dmg: 2, heal: 1, crit: false }); out.op = $('.sv-side.me .sv-n').textContent === '8'; await sleep(B.OK_MS + 120); out.fields = S.run.i === 1 && S.el.inp.querySelectorAll('input').length === 2;
                S.onBattle({ type: 'sb_end', win: 0, hp: [9, 8], why: 'time', last: { q: '2つ目', ans: [['XQ'], ['YQ']] } }); out.lose = S.el.end.textContent.includes('負け') && $('.sv-last').textContent.includes('2つ目') && $('.sv-last').textContent.includes('XQ'); $('.sv-again').click(); out.again = sent[1].type === 'sb_again' && $('.sv-again').disabled; S.onBattle({ type: 'sb_gone' }); out.gone = $('.sv-again').textContent === '相手が抜けました'; S.close(); out.leave = sent[2].type === 'sb_leave' && !S.net; delete socket.send;
                // ❤ 体力を 入力・🏁 タイムアタック（CPU）: 同じ N 問・間違えた 問題は うしろに・先に 全部 正解で 勝ち
                S.open(); $('#st-tabs [data-t="battle"]').click(); { const hi = $('.sv-hpin input'); hi.value = '7'; hi.dispatchEvent(new Event('change')); out.hpIn = S.data().vhp === 7 && !$('.sv-hpin').hidden && $('.sv-goal').hidden && $('.sv-how').textContent.includes('体力は7'); $('.sv-rules [data-r="race"]').click(); const gi = $('.sv-goal input'); gi.value = '3'; gi.dispatchEvent(new Event('change')); out.raceIn = S.data().vrule === 'race' && S.data().vgoal === 3 && $('.sv-hpin').hidden && !$('.sv-goal').hidden;
                    $('.sv-go').click(); const w = S.run.vs; w.at = performance.now() - 9; S.vsTick(); w.cpu.next = Infinity; out.race0 = w.rule === 'race' && S.run.deck.length === 3 && $('.sv-side.me .sv-n').textContent === '0 / 3'; const q0 = S.run.deck[0]; S.answer(Array(q0.ans.length).fill('zzqq')); out.race1 = S.run.deck.length === 4 && S.run.deck[3] === q0;
                    for (let j = 1; j <= 3; j++) { S.run.done = true; S.next(); S.answer(S.run.deck[S.run.i].ans.map(g => g[0])); } out.race2 = !S.run && S.el.end.textContent.includes('勝ち') && S.el.end.textContent.includes('3 / 3'); S.data().vrule = 'hp'; S.save(); S.close(); }
                out.room = RoomsUI.ROOM_GAMES.find(g => g.id === 'study').opts[0][1].length === STUDY_SETS.length && RoomsUI.ROOM_GAMES.find(g => g.id === 'study').opts[1][1].length === 5;
                if (kd) localStorage.setItem('inamu_daily', kd); else localStorage.removeItem('inamu_daily'); localStorage.removeItem('inamu_study'); S._d = null; const hp2 = $('#hub-popup'); if (hp2) hp2.classList.add('hidden'); Hub.select('king'); return JSON.stringify(out); })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '⚔ 勉強の対戦: 回復と攻撃・答えの数だけ・時間切れ・CPU・部屋の画面・体力の入力・🏁 タイムアタック・最後の問題の答え・📅 デイリー ' + r);
        }
        // 💬 みんなの問題: 投稿 → ほかの人が質問・回答（答えは送られてこない）→ 正解すると答えと回答が見える → 消す
        {
            const B = await br.open(url, { name: 'Toku', width: 900, height: 700 }); await sleep(1500);
            await A(`Study.open(); Study.setTab('board'); 1`); await sleep(300);
            await A(`(() => { document.querySelector('.st-post').click(); const b = Study.el.body, $ = q => b.querySelector(q); $('[data-sj="math"]').click(); $('#st-p-q').value = '<i>半分</i>を分数で書くと？'; $('.st-pa input').value = '1/2、0.5'; $('#st-p-note').value = '2つに分けた1つ分'; [...b.querySelectorAll('.bg-choice button')].find(x => x.textContent === '投稿する').click(); })(); 1`); await sleep(400);
            const id = await A(`Study.th && Study.th.id`);
            await B(`Study.open(); Study.setTab('board'); 1`); await sleep(300); await B(`document.querySelector('.st-th[data-id="${id}"]').click(); 1`); await sleep(300);
            const r1 = await B(`(() => { const t = Study.th; return { q: t.q.startsWith('<i>') && !document.querySelector('#st-board .st-tq i'), hide: !t.ans && !t.note && !t.open && !JSON.stringify(t).includes('0.5'), sj: t.sj === 'math' }; })()`);
            await B(`(() => { const f = document.querySelector('.st-say'); f.querySelector('textarea').value = '小数でもいいですか？'; f.requestSubmit(); })(); 1`); await sleep(1700);
            await A(`(() => { const f = document.querySelector('.st-say'); f.querySelector('textarea').value = 'いいですよ'; f.requestSubmit(); })(); 1`); await sleep(200);
            await B(`(() => { const f = document.querySelector('.st-tform'); f.querySelector('input').value = '2'; f.requestSubmit(); })(); 1`); await sleep(1700);
            const r2 = await B(`(() => { const t = Study.th; return { ng: !t.open && t.posts.length === 3 && t.posts[2].k === 'a' && !t.posts[2].ok, reply: t.posts[1].k === 'r' && t.posts[1].text === 'いいですよ', clear: document.querySelector('.st-say textarea').value === '' }; })()`);
            await B(`(() => { const f = document.querySelector('.st-tform'); f.querySelector('input').value = '１／２'; f.requestSubmit(); })(); 1`); await sleep(300);
            const r3 = await B(`(() => { const t = Study.th; return { ok: t.open && t.posts[3].ok, ans: document.querySelector('.st-tans').textContent.includes('0.5'), note: t.note === '2つに分けた1つ分', noDel: !t.del }; })()`), r4 = await A(`(() => ({ live: Study.th.posts.length === 4 && document.querySelectorAll('.st-p').length === 4 }))()`);
            await A(`(() => { [...document.querySelectorAll('#st-board .st-back')].find(b => b.textContent.includes('消す')).click(); Study.el.body.querySelector('.bg-choice button').click(); })(); 1`); await sleep(400);
            const r5 = await B(`(() => { const o = { gone: !Study.th && !document.querySelector('.st-th[data-id="${id}"]') }; Study.close(); return o; })()`); await A(`Study.close(); 1`);
            const r = JSON.stringify([r1, r2, r3, r4, r5]); ok(!/false|ERR/.test(r), '💬 みんなの問題: 投稿・質問・返事・回答・正解すると答えが見える・すぐ届く・消す ' + r);
        }
        // 💬 みんなの問題（2026-12-10）: 問題を足して まとめて投稿・全部選ぶ問題・✏ 編集・▶ 続けて解く
        {
            const r = await A(`(async () => { const out = {}, S = Study, sleep = ms => new Promise(r => setTimeout(r, ms)), D = () => S.el.body, $ = q => D().querySelector(q), btn = t => [...D().querySelectorAll('.bg-choice button')].find(x => x.textContent === t);
                S.open(); S.setTab('board'); await sleep(300); document.querySelector('.st-post').click(); $('[data-sj="art"]').click();
                out.one = D().querySelectorAll('.st-pcard').length === 1 && $('#st-p-title').hidden && $('.st-pgroup').hidden;
                [...D().querySelectorAll('.st-file')].find(x => x.textContent.includes('問題を足す')).click(); const C = D().querySelectorAll('.st-pcard'); out.two = C.length === 2 && !$('#st-p-title').hidden && !$('.st-pgroup').hidden && C[1].querySelector('.st-pno').textContent === '2問目';
                C[0].querySelector('textarea').value = '赤と黄をまぜると？'; C[0].querySelector('.st-prow.ans input').value = '橙、オレンジ';
                C[1].querySelector('textarea').value = '暖色を2つ選ぶと？'; C[1].querySelector('[data-k="opt"]').click(); const good = C[1].querySelector('.st-prow.good'); good.querySelector('.st-file').click(); const gi = good.querySelectorAll('input'); gi[0].value = '赤'; gi[1].value = 'オレンジ'; const bi = C[1].querySelectorAll('.st-prow.bad input'); bi[0].value = '青'; bi[1].value = '水色';
                btn('投稿する').click(); await sleep(100); out.needTitle = /まとめの名前/.test($('.st-msg').textContent); $('#st-p-title').value = '色のまとめ'; for (let k = 0; k < 12; k++) { btn('投稿する').click(); await sleep(500); if (!/続けて投稿/.test($('.st-msg') ? $('.st-msg').textContent : '')) break; await sleep(700); }
                const t = S.th; out.made = !!t && t.group && t.items.length === 2 && t.items[1].n === 2 && t.raw[1].o.split('|').length === 4 && document.querySelector('.st-gq').children.length === 2;
                [...document.querySelectorAll('#st-board .st-back')].find(b => b.textContent.includes('編集')).click(); const E = D().querySelectorAll('.st-pcard'); out.editOpen = E.length === 2 && E[0].querySelector('.st-prow.ans input').value === '橙、オレンジ' && [...E[1].querySelectorAll('.st-prow.good input')].map(x => x.value).join() === '赤,オレンジ' && E[1].querySelectorAll('.st-prow.bad input').length === 2 && $('#st-p-title').value === '色のまとめ';
                E[0].querySelector('textarea').value = '赤と黄をまぜると何色？'; btn('保存する').click(); await sleep(500); out.edited = S.th.items[0].q === '赤と黄をまぜると何色？' && S.el.dialog.hidden;
                [...document.querySelectorAll('#st-board .bg-big')].find(b => b.textContent.includes('続けて解く')).click(); await sleep(400); const R = S.run; out.quiz = !!R && R.deck.length === 2 && S.el.title.textContent.includes('色のまとめ') && !S.el.quiz.hidden;
                while (S.run && S.run.deck[S.run.i].opt == null) { S.answer(S.run.deck[S.run.i].ans.map(g => g[0])); S.next(); }
                const q = S.run.deck[S.run.i], ob = [...S.el.inp.querySelectorAll('.st-opt')]; out.multi = !S.el.check.hidden && /2つ選びます/.test(S.el.inp.textContent); ob.find(b => b.dataset.v === '赤').click(); S.check(); out.need2 = !S.run.done && /いま1つ/.test(S.el.inp.textContent); ob.find(b => b.dataset.v === 'オレンジ').click(); S.check(); out.multiOk = S.run.done && S.run.ok >= 1 && ob.filter(b => b.classList.contains('ok')).length === 2;
                S.next(); while (S.run && S.el.end.hidden && S.run.deck[S.run.i] && S.run.deck[S.run.i].opt == null) { S.answer(S.run.deck[S.run.i].ans.map(g => g[0])); S.next(); } /* 全部選ぶ問題が先に出たとき */ out.end = !S.el.end.hidden && [...S.el.end.querySelectorAll('button')].some(b => b.textContent.includes('みんなの問題へ'));
                [...S.el.end.querySelectorAll('button')].find(b => b.textContent.includes('みんなの問題へ')).click(); await sleep(300); out.back = S.tab === 'board' && !S.el.board.hidden;
                S.tell('del', { id: t.id }); await sleep(300); S.close(); return JSON.stringify(out); })()`);
            ok(/^\{/.test(r) && !/false/.test(r), '💬 みんなの問題: 問題を足してまとめて投稿・全部選ぶ問題・編集・続けて解く ' + r);
        }
        // 🎓 チュートリアル（農園）: できたら次へ進み、終わると記録される
        await A(`localStorage.removeItem('inamu_idle'); Coach.farm(); 1`); await sleep(300);
        await A(`(() => { const r = IdleFarm.el.scene.getBoundingClientRect(); for (let i = 0; i < 15; i++) IdleFarm.tap(r.left + 60, r.top + 60); })(); 1`); await sleep(400);
        await A(`IdleFarm.buy(0); 1`); await sleep(400);
        await A(`document.querySelector('#if-tabs button[data-t="ups"]').click(); 1`); await sleep(400);
        await A(`IdleFarm.buyUp('click'); 1`); await sleep(400);
        await A(`document.querySelector('.coach-next').click(); 1`); await sleep(200);
        ok(await A(`Coach.done('farm') && !Coach.isActive()`), 'チュートリアル: 遊びながら進み、終わると記録される');
        await A(`IdleFarm.close(); 1`);
        ok(br.errors.length === 0, 'ブラウザでエラーが出ない ' + JSON.stringify(br.errors.slice(0, 3)));
    } finally {
        br.close();
        srv.stop();
    }
};
