// ブラウザのテスト（Chrome / Edge を画面なしで動かす）: CPU戦・オンライン対戦・音とエフェクト・イベント戦・ボスラッシュ・実績・エラーが出ないこと
const { sleep, ok, startServer, launchBrowser } = require('./lib');

module.exports = async function browserTest() {
    console.log('■ ブラウザ');
    const srv = await startServer(3872);
    const br = await launchBrowser(9871);
    const url = 'http://localhost:3872/';
    try {
        const A = await br.open(url, { name: 'Aoi' });
        ok(await A(`document.title`) === 'いなむーレジェンズ', 'ホーム画面が開く');
        ok((await A(`document.getElementById('progress-summary').textContent`)).includes('ミッション'), 'ホームに称号・ミッションが出る');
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
        await A(`endGame('left'); Graphics.set('auto'); BoardTheme.set('classic'); document.getElementById('result-screen').classList.add('hidden'); 1`);
        // ボスラッシュ
        await A(`BossRush.start(); gameState.prepTimer = 0; 1`); await sleep(300);
        ok(await A(`gameState.bossStage === 1 && gameState.players.right.name.includes('1/10')`), 'ボスラッシュが始まる');
        await A(`gameState.players.right.hp = 0; 1`); await sleep(600);
        ok((await A(`document.getElementById('btn-result-again').textContent`)).includes('2/10'), 'ボスに勝つと次へ進める');
        await A(`document.getElementById('result-screen').classList.add('hidden'); 1`);
        // オンライン対戦（2人）
        const B = await br.open(url, { name: 'Ren' });
        await A(`sendRegisterPlayerName(); startMatchmaking(); 1`); await sleep(300);
        await B(`sendRegisterPlayerName(); startMatchmaking(); 1`); await sleep(2500);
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
        const ea = await A(`document.getElementById('result-rating') && document.getElementById('result-rating').textContent`);
        ok(typeof ea === 'string' && /→/.test(ea), 'サーバーが計算したレートが結果画面に出る ' + ea);
        ok(br.errors.length === 0, 'ブラウザでエラーが出ない ' + JSON.stringify(br.errors.slice(0, 3)));
    } finally {
        br.close();
        srv.stop();
    }
};
