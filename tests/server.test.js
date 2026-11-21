// サーバーのテスト（ブラウザなし）: レートの計算・ずる対策・切断と再接続・イベント戦・版の番号
const WebSocket = require('ws');
const { sleep, ok, startServer } = require('./lib');

module.exports = async function serverTest() {
    console.log('■ サーバー');
    const srv = await startServer(3871);
    const base = 'http://localhost:3871';
    const client = (name, token) => new Promise(res => {
        const ws = new WebSocket('ws://localhost:3871');
        ws.msgs = [];
        ws.on('message', m => ws.msgs.push(JSON.parse(m.toString())));
        ws.on('open', () => { ws.send(JSON.stringify({ type: 'register_player', name, token })); res(ws); });
    });
    const last = (ws, type) => [...ws.msgs].reverse().find(m => m.type === type);
    const elo = async t => (await (await fetch(base + '/api/userdata', { headers: { 'x-user-token': t } })).json()).elo;
    const match = async (a, b, mode) => {
        a.send(JSON.stringify({ type: 'find_match', mode })); await sleep(100);
        b.send(JSON.stringify({ type: 'find_match', mode })); await sleep(250);
        const ca = last(a, 'created') || last(a, 'joined'), cb = last(b, 'created') || last(b, 'joined');
        return { a: ca, b: cb };
    };
    try {
        const tA = 'ci_A_' + Date.now(), tB = 'ci_B_' + Date.now();
        ok(await elo(tA) === 1000, '最初のレートは1000');
        await fetch(base + '/api/userdata', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-user-token': tA }, body: JSON.stringify({ elo: 9999 }) });
        ok(await elo(tA) === 1000, 'ずる対策: 端末からレートを書きかえられない');
        const A = await client('A', tA), B = await client('B', tB);
        ok(typeof (last(A, 'welcome') || {}).version === 'string', '接続すると版の番号が届く');
        let m = await match(A, B);
        ok(m.a && m.b && m.a.side !== m.b.side, 'レート戦の対戦が組まれる');
        A.send(JSON.stringify({ type: 'match_result', winner: m.a.side })); B.send(JSON.stringify({ type: 'match_result', winner: m.a.side }));
        A.send(JSON.stringify({ type: 'leave_room' })); B.send(JSON.stringify({ type: 'leave_room' }));
        await sleep(300);
        ok(await elo(tA) === 1016 && await elo(tB) === 984, '両方の報告が同じならレートが動く (1016 / 984)');
        m = await match(A, B);
        A.send(JSON.stringify({ type: 'match_result', winner: m.a.side })); B.send(JSON.stringify({ type: 'match_result', winner: m.b.side }));
        A.send(JSON.stringify({ type: 'leave_room' })); B.send(JSON.stringify({ type: 'leave_room' }));
        await sleep(300);
        ok(await elo(tA) === 1016, '報告が食いちがうと動かない');
        // 切断 → 30秒待つ → 同じ人が戻れば続き
        m = await match(A, B);
        const roomId = m.a.roomId;
        B.close(); await sleep(300);
        ok(!!last(A, 'opponent_paused'), '試合中に相手が切れると「待つ」が届く');
        const B2 = await client('B', tB); await sleep(150);
        B2.send(JSON.stringify({ type: 'rejoin', roomId, token: tB })); await sleep(300);
        ok(!!last(B2, 'rejoined') && !!last(A, 'opponent_back'), '同じ人が戻ると試合に戻れる');
        A.send(JSON.stringify({ type: 'signal', action: 'state', s: { q: 1 } })); await sleep(200);
        ok(B2.msgs.some(x => x.type === 'signal' && x.action === 'state'), '戻ったあとも盤面が届く');
        const C = await client('C', 'ci_C_' + Date.now()); await sleep(100);
        C.send(JSON.stringify({ type: 'rejoin', roomId, token: 'ci_C_x' })); await sleep(200);
        ok(!!last(C, 'rejoin_failed'), 'ちがう人は戻れない');
        A.send(JSON.stringify({ type: 'match_result', winner: m.a.side })); B2.send(JSON.stringify({ type: 'match_result', winner: m.a.side }));
        A.send(JSON.stringify({ type: 'leave_room' })); B2.send(JSON.stringify({ type: 'leave_room' }));
        await sleep(300);
        ok(await elo(tA) > 1016, '戻ったあとの試合でもレートが動く');
        // イベント戦: ルールが付く・レートは変わらない
        const before = await elo(tA);
        m = await match(A, B2, 'event');
        const rule = (await (await fetch(base + '/api/event')).json()).rule;
        ok(m.a && m.a.rule === rule && m.b.rule === rule, 'イベント戦は今週のルールで組まれる (' + rule + ')');
        A.send(JSON.stringify({ type: 'match_result', winner: m.a.side })); B2.send(JSON.stringify({ type: 'match_result', winner: m.a.side }));
        A.send(JSON.stringify({ type: 'leave_room' })); B2.send(JSON.stringify({ type: 'leave_room' }));
        await sleep(300);
        ok(await elo(tA) === before, 'イベント戦ではレートが変わらない');
        const rk = await (await fetch(base + '/api/ranking')).json();
        ok(rk.length >= 2 && rk[0].elo >= rk[1].elo, 'ランキングが高い順');
        // 画面とサービスワーカーに版の番号
        const html = await (await fetch(base + '/')).text();
        const ver = (html.match(/name="app-version" content="([0-9a-f]+)"/) || [])[1];
        const sw = await (await fetch(base + '/sw.js')).text();
        ok(!!ver && html.includes('main.js?v=' + ver) && sw.includes(`'${ver}'`), '画面とサービスワーカーに同じ版の番号');
        [A, B2, C].forEach(w => w.close());
        // 引っこし用サーバー（MOVED_TO）: 古いURLから新しいURLへ送る
        const old = await startServer(3873, { MOVED_TO: base + '/' });
        try {
            const r = await fetch('http://localhost:3873/main.js?v=1', { redirect: 'manual' });
            ok(r.status === 301 && r.headers.get('location') === base + '/main.js?v=1', '引っこし: 古いURLから新しいURLの同じ場所へ送る');
            const osw = await (await fetch('http://localhost:3873/sw.js')).text();
            ok(osw.includes('unregister') && osw.includes(JSON.stringify(base)), '引っこし: 覚えていた画面を片づけるサービスワーカー');
            const ws = new WebSocket('ws://localhost:3873'); ws.msgs = [];
            ws.on('message', x => ws.msgs.push(JSON.parse(x.toString())));
            await sleep(400);
            ok((last(ws, 'moved') || {}).url === base && (last(ws, 'welcome') || {}).version === 'moved', '引っこし: 開いたままの画面にも新しいURLを伝える');
            ws.close();
        } finally {
            old.stop();
        }
    } finally {
        srv.stop();
    }
};
