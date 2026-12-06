// テスト用の道具: サーバーを立てる・ブラウザ（Chrome / Edge）を画面なしで動かす
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');

const ROOT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

let fails = 0;
function ok(cond, msg) {
    console.log((cond ? '  OK  ' : '  NG  ') + msg);
    if (!cond) fails++;
}
const failCount = () => fails;

// サーバーを起動（データは使い捨てのフォルダに保存）
async function startServer(port, env = {}) {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inamu-test-'));
    const p = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], {
        cwd: ROOT, env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, MONGODB_URI: '', ...env }, stdio: ['ignore', 'pipe', 'pipe']
    });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    for (let i = 0; i < 80; i++) {
        try { const r = await fetch(`http://localhost:${port}/`); if (r.ok) return { proc: p, port, log: () => out, stop: () => { try { p.kill(); } catch (e) {} } }; } catch (e) {}
        await sleep(250);
    }
    p.kill();
    throw new Error('サーバーが起動しませんでした\n' + out);
}

function findBrowser() {
    const list = [process.env.CHROME_PATH,
        '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
    return list.find(p => p && fs.existsSync(p));
}

// ブラウザを起動して、ページを開く道具を返す
async function launchBrowser(debugPort) {
    const exe = findBrowser();
    if (!exe) throw new Error('Chrome / Edge が見つかりません（CHROME_PATH で指定できます）');
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'inamu-browser-'));
    const args = ['--headless=new', '--remote-debugging-port=' + debugPort, '--no-first-run', '--no-default-browser-check', '--mute-audio',
        '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows', '--user-data-dir=' + profile, 'about:blank'];
    if (process.platform === 'linux') args.unshift('--no-sandbox', '--disable-dev-shm-usage');
    const proc = spawn(exe, args, { stdio: 'ignore' });
    let ver;
    for (let i = 0; i < 80; i++) { try { ver = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json(); break; } catch (e) { await sleep(250); } }
    if (!ver) throw new Error('ブラウザにつながりませんでした');
    const cdp = new WebSocket(ver.webSocketDebuggerUrl, { maxPayload: 1 << 28 });
    await new Promise(r => cdp.on('open', r));
    let id = 0;
    const pending = new Map();
    const errors = [];
    cdp.on('message', m => {
        const d = JSON.parse(m);
        if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
        if (d.method === 'Runtime.exceptionThrown') {
            const ex = d.params.exceptionDetails;
            errors.push(ex.exception ? ex.exception.description : ex.text);
        }
    });
    const call = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; pending.set(i, r); cdp.send(JSON.stringify({ id: i, method, params, sessionId })); });
    // 別々の人として開く（localStorage が分かれる）
    async function open(url, { name = 'Tester', width = 1280, height = 720, keepGate = false } = {}) {
        const { result: { browserContextId } } = await call('Target.createBrowserContext');
        const { result: { targetId } } = await call('Target.createTarget', { url: 'about:blank', browserContextId });
        const { result: { sessionId } } = await call('Target.attachToTarget', { targetId, flatten: true });
        await call('Runtime.enable', {}, sessionId);
        await call('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
        await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
        await call('Page.navigate', { url }, sessionId);
        // 読みこみが終わるまで待つ
        const ev = async expr => {
            const r = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
            if (r.result && r.result.exceptionDetails) return 'ERR ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300);
            return r.result && r.result.result ? r.result.result.value : undefined;
        };
        for (let i = 0; i < 60; i++) { if (await ev(`typeof gameState !== 'undefined' && typeof Progress !== 'undefined'`) === true) break; await sleep(250); }
        // 🎁 デイリーボーナスの画面は、テストのじゃまになるので、今日はもらったことにする（ボーナスのテストは Meta.loginBonus を直接よぶ）
        await ev(`localStorage.setItem('inamu_survey', JSON.stringify({ off: 1 })); 1`); // 📊 アンケートも じゃまなので 出さない（アンケートの テストは 消してから）
        await ev(`localStorage.setItem('inamu_daily_bonus', JSON.stringify({ last: new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10), streak: 1 })); 1`);
        if (keepGate) await ev(`localStorage.setItem('inamu_tutorial_done', '1'); document.getElementById('tutorial-modal').classList.add('hidden'); 1`);
        else {
            await ev(`localStorage.setItem('inamu_tutorial_done', '1'); localStorage.setItem('inamu_tut_guide', '1'); document.getElementById('tutorial-modal').classList.add('hidden');
            document.getElementById('player-name').value = ${JSON.stringify(name)}; savePlayerName(); 1`);
            // 🔒 アカウントがないと遊べないので、アカウントを作る（名前_ランダム・2〜16文字）
            const acct = (name || 'T').slice(0, 8) + '_' + Math.random().toString(36).slice(2, 7);
            await ev(`(async () => { const w = ms => new Promise(r => setTimeout(r, ms));
                for (let i = 0; i < 60 && !(typeof socket !== 'undefined' && socket && socket.readyState === 1); i++) await w(100);
                await w(200); Account.send({ type: 'acct_create', name: ${JSON.stringify(acct)}, pass: 'testpass1' });
                for (let i = 0; i < 60 && !Account.info(); i++) await w(100);
                Account.gateCheck(); return !!Account.info(); })()`);
        }
        ev.sessionId = sessionId;
        return ev;
    }
    // Windows では子のプロセス（描く係など）が残ることがあるので、まとめて止める
    return { open, call, errors, close: () => { try { cdp.close(); } catch (e) {} try { if (process.platform === 'win32') require('child_process').spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); else proc.kill(); } catch (e) {} } };
}

module.exports = { ROOT, sleep, ok, failCount, startServer, launchBrowser };
