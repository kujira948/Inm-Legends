// すべてのテストを動かす:  npm test
//   ブラウザのテストには Chrome か Edge が要ります（場所は CHROME_PATH でも指定できる）
//   SKIP_BROWSER=1 のときはブラウザのテストをとばします
const { failCount } = require('./lib');

(async () => {
    const started = Date.now();
    try {
        require('./mahjong.test')();
        require('./wasure.test')(); // 🪢 わすれ野の土地・霧・忘れる夜・保存・相棒（2026-12-10）
        require('./sound.test')(); // 🔊 効果音の名前と形（2026-12-10）
        await require('./server.test')();
        if (!process.env.SKIP_BROWSER) await require('./browser.test')();
    } catch (e) {
        console.error('テストが止まりました:', e);
        process.exit(1);
    }
    const n = failCount();
    console.log(`\n${n ? `NG ${n}件` : 'すべて合格'}（${Math.round((Date.now() - started) / 1000)}秒）`);
    process.exit(n ? 1 : 0);
})();
