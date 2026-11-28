// サーバーのテスト（ブラウザなし）: レートの計算・ずる対策・切断と再接続・イベント戦・版の番号
const WebSocket = require('ws');
const { sleep, ok, startServer } = require('./lib');

module.exports = async function serverTest() {
    console.log('■ サーバー');
    const srv = await startServer(3871, { ADMIN_KEY: 'test-admin-key' });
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
        // 🏠 部屋: 作る → 一覧に出る → 入る → 作った人が開始（いなむー・レートは変わらない）
        {
            const before2 = await elo(tA);
            B2.send(JSON.stringify({ type: 'lobby_watch', game: 'inamu' })); await sleep(100);
            A.send(JSON.stringify({ type: 'lobby_create', game: 'inamu', settings: { rule: 'normal' } })); await sleep(200);
            const lst = last(B2, 'lobby_list');
            ok(lst && lst.rooms.length === 1 && lst.rooms[0].count === 1, '部屋を作ると一覧に出る');
            A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(150);
            ok(/あと1人/.test((last(A, 'lobby_error') || {}).reason || ''), 'いなむーの部屋は2人そろうまで開始できない');
            B2.send(JSON.stringify({ type: 'lobby_join', id: lst.rooms[0].id })); await sleep(200);
            ok((last(A, 'lobby_room') || {}).room.members.length === 2, '一覧から選んで部屋に入れる');
            B2.send(JSON.stringify({ type: 'lobby_start' })); await sleep(150);
            ok(/作った人だけ/.test((last(B2, 'lobby_error') || {}).reason || ''), '開始できるのは作った人だけ');
            A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const ca = last(A, 'created'), cb = last(B2, 'joined');
            ok(ca && cb && ca.room && ca.roomId === cb.roomId && last(B2, 'lobby_list').rooms.length === 0, '開始すると対戦が始まり、部屋は一覧から消える');
            A.send(JSON.stringify({ type: 'match_result', winner: 'left' })); B2.send(JSON.stringify({ type: 'match_result', winner: 'left' }));
            A.send(JSON.stringify({ type: 'leave_room' })); B2.send(JSON.stringify({ type: 'leave_room' }));
            await sleep(300);
            ok(await elo(tA) === before2, '部屋の対戦ではレートが変わらない');
            // 作った人が抜けると部屋はなくなる
            A.send(JSON.stringify({ type: 'lobby_create', game: 'inamu', settings: {} })); await sleep(150);
            B2.send(JSON.stringify({ type: 'lobby_join', id: last(B2, 'lobby_list').rooms[0].id })); await sleep(150);
            A.send(JSON.stringify({ type: 'lobby_leave' })); await sleep(150);
            const lr = last(B2, 'lobby_room');
            ok(lr && lr.room === null && /抜けた/.test(lr.reason || '') && last(B2, 'lobby_list').rooms.length === 0, '作った人が抜けると部屋がなくなる');
            B2.send(JSON.stringify({ type: 'lobby_watch', game: null }));
        }
        // ♟ チェス3人の部屋に人間2人 → 開始すると残りの席はCPUで、サーバーが指す
        {
            A.send(JSON.stringify({ type: 'lobby_create', game: 'chess', settings: { n: 3, level: 1, tc: { main: 0, mode: 'none', extra: 0 } } })); await sleep(150);
            B2.send(JSON.stringify({ type: 'lobby_watch', game: 'chess' })); await sleep(100);
            B2.send(JSON.stringify({ type: 'lobby_join', id: last(B2, 'lobby_list').rooms[0].id })); await sleep(150);
            A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const sa = last(A, 'bg_start'), sb = last(B2, 'bg_start');
            ok(sa && sb && sa.n === 3 && sa.cpu.filter(Boolean).length === 1 && sa.seat !== sb.seat && !sa.cpu[sa.seat] && !sa.cpu[sb.seat], 'チェス3人の部屋: 人間2人＋CPU1人で始まる');
            const cpuSeat = sa.cpu.indexOf(true);
            // 人間の番は人間が指す（ここではかんたんに: 先頭の合法手）。CPUの番が来たらサーバーが指すのを待つ
            const E = require('../client/boardgames-engine.js');
            let st = E.create('chess', 3), cpuMoved = false;
            const wsOf = seat => seat === sa.seat ? A : B2;
            for (let k = 0; k < 9 && st.winner === null; k++) {
                if (st.turn === cpuSeat) {
                    const n0 = A.msgs.filter(x => x.type === 'bg_move').length;
                    for (let w = 0; w < 30 && A.msgs.filter(x => x.type === 'bg_move').length === n0; w++) await sleep(100);
                    const mv = A.msgs.filter(x => x.type === 'bg_move').pop();
                    if (mv && mv.seat === cpuSeat) { cpuMoved = true; st = E.play(st, E.findLegal(st, mv.move)); }
                    else break;
                } else {
                    const m = E.legalMoves(st)[0];
                    wsOf(st.turn).send(JSON.stringify({ type: 'bg_move', move: m })); await sleep(120);
                    st = E.play(st, E.findLegal(st, m));
                }
            }
            ok(cpuMoved, 'CPUの席はサーバーが指す');
            A.send(JSON.stringify({ type: 'bg_leave' })); B2.send(JSON.stringify({ type: 'bg_leave' }));
            await sleep(100);
        }
        // 🀄 麻雀4人の部屋に人間2人 → 手牌は自分の分だけ届く・CPUが打つ・抜けた人の席はCPU
        {
            A.send(JSON.stringify({ type: 'lobby_create', game: 'mahjong', settings: { n: 4, length: 'east', level: 2 } })); await sleep(150);
            B2.send(JSON.stringify({ type: 'lobby_watch', game: 'mahjong' })); await sleep(100);
            B2.send(JSON.stringify({ type: 'lobby_join', id: last(B2, 'lobby_list').rooms[0].id })); await sleep(150);
            A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(300);
            const ma = last(A, 'mj_start'), mb = last(B2, 'mj_start');
            ok(ma && mb && ma.cpu.filter(Boolean).length === 2 && ma.seat !== mb.seat, '麻雀4人の部屋: 人間2人＋CPU2人で始まる');
            const va = last(A, 'mj_view').view;
            const others = va.hands.filter((h, s) => s !== ma.seat);
            ok(Array.isArray(va.hands[ma.seat]) && va.hands[ma.seat].length >= 13 && others.every(h => typeof h === 'number'), '自分の手牌だけが見え、ほかの人は枚数だけ');
            // 2人とも、自分の番ならツモ切り・鳴きはスキップ。しばらく進める
            const wall0 = va.wallLeft;
            const play = (ws, seat) => { const v = (last(ws, 'mj_view') || {}).view; if (!v || !v.options || v.result) return;
                if (v.react) ws.send(JSON.stringify({ type: 'mj_act', action: { type: 'pass' } }));
                else ws.send(JSON.stringify({ type: 'mj_act', action: { type: 'discard', tile: v.options.discard.includes(v.drawn) ? v.drawn : v.options.discard[0] } })); };
            for (let i = 0; i < 40; i++) { play(A, ma.seat); play(B2, mb.seat); await sleep(250); const v = last(A, 'mj_view').view; if (v.result || wall0 - v.wallLeft >= 12) break; }
            const v2 = last(A, 'mj_view').view;
            ok(v2.result || wall0 - v2.wallLeft >= 8, `CPUと人間で打ち進められる（山 ${wall0} → ${v2.wallLeft}）`);
            const leaked = A.msgs.filter(x => x.type === 'mj_view').some(x => x.events.some(e => e.e === 'draw' && e.seat !== ma.seat && e.t !== undefined));
            ok(!leaked, 'ほかの人がひいた牌は届かない');
            B2.send(JSON.stringify({ type: 'mj_leave' })); await sleep(300);
            ok(last(A, 'mj_view').cpu[mb.seat] === true, '抜けた人の席はCPUが打つ');
            A.send(JSON.stringify({ type: 'mj_leave' })); await sleep(100);
        }
        // ⚫ リバーシの部屋: 手はサーバーが確かめる・投了で決着
        {
            const RV = require('../client/reversi-engine.js');
            A.send(JSON.stringify({ type: 'lobby_create', game: 'reversi', settings: {} })); await sleep(150);
            B2.send(JSON.stringify({ type: 'lobby_watch', game: 'reversi' })); await sleep(100);
            B2.send(JSON.stringify({ type: 'lobby_join', id: last(B2, 'lobby_list').rooms[0].id })); await sleep(150);
            A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const ra = last(A, 'xg_start'), rb = last(B2, 'xg_start');
            ok(ra && rb && ra.game === 'reversi' && ra.seat !== rb.seat, 'リバーシの部屋: 2人で始まる（色はくじ引き）');
            const black = ra.seat === 0 ? A : B2, white = black === A ? B2 : A;
            white.send(JSON.stringify({ type: 'xg_move', move: RV.legal(RV.create())[0] })); await sleep(150);
            ok(/番ではありません/.test((last(white, 'xg_error') || {}).reason || ''), 'リバーシ: 自分の番でないと打てない');
            black.send(JSON.stringify({ type: 'xg_move', move: 0 })); await sleep(150);
            ok(/打てません/.test((last(black, 'xg_error') || {}).reason || ''), 'リバーシ: 打てない場所はことわられる');
            const mv = RV.legal(RV.create())[0];
            black.send(JSON.stringify({ type: 'xg_move', move: mv })); await sleep(150);
            ok((last(white, 'xg_move') || {}).move === mv, 'リバーシ: 打った手が相手に届く');
            white.send(JSON.stringify({ type: 'xg_resign' })); await sleep(150);
            ok((last(black, 'xg_end') || {}).winner === (black === A ? ra.seat : rb.seat), 'リバーシ: 投了で相手の勝ち');
            A.send(JSON.stringify({ type: 'xg_leave' })); B2.send(JSON.stringify({ type: 'xg_leave' })); await sleep(100);
        }
        // 🟦 落ちものパズルの部屋: おじゃまラインが届く・最後に残った人の勝ち
        {
            A.send(JSON.stringify({ type: 'lobby_create', game: 'block', settings: { n: 2 } })); await sleep(150);
            B2.send(JSON.stringify({ type: 'lobby_watch', game: 'block' })); await sleep(100);
            B2.send(JSON.stringify({ type: 'lobby_join', id: last(B2, 'lobby_list').rooms[0].id })); await sleep(150);
            A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const ba = last(A, 'xg_start'), bb = last(B2, 'xg_start');
            ok(ba && bb && ba.game === 'block' && ba.seed === bb.seed, '落ちものパズルの部屋: 2人で始まる（同じ順番のブロック）');
            A.send(JSON.stringify({ type: 'xg_state', b: '.'.repeat(200), lines: 3, sent: 0, pending: 0 })); await sleep(100);
            A.send(JSON.stringify({ type: 'xg_attack', lines: 4 })); await sleep(150);
            ok((last(B2, 'xg_garbage') || {}).lines === 4 && (last(B2, 'xg_state') || {}).lines === 3, '落ちものパズル: 盤のようすとおじゃまラインが相手に届く');
            B2.send(JSON.stringify({ type: 'xg_dead' })); await sleep(150);
            ok((last(A, 'xg_end') || {}).winner === ba.seat, '落ちものパズル: 最後に残った人の勝ち');
            A.send(JSON.stringify({ type: 'xg_leave' })); B2.send(JSON.stringify({ type: 'xg_leave' })); await sleep(100);
        }
        // 👀 していること・⚪ オフラインの一覧
        {
            A.send(JSON.stringify({ type: 'presence', activity: 'mahjong-cpu' })); await sleep(400);
            const up = last(B2, 'online_players_update');
            ok(up && up.players.some(p => p.name === 'A' && p.activity === '麻雀（CPU）'), 'オンラインの一覧に、していることが出る（麻雀（CPU））');
            const D = await client('Dan', 'ci_D_' + Date.now()); await sleep(150);
            D.close(); await sleep(250);
            A.send(JSON.stringify({ type: 'get_offline' })); await sleep(200);
            const off = last(A, 'offline_players');
            const dan = off && off.players.find(p => p.name === 'Dan');
            ok(dan && dan.lastSeen > Date.now() - 60000 && !off.players.some(p => p.name === 'A'), 'オフラインの一覧に、来たことがある人と最後に来た時間が出る（オンラインの人は出ない）');
            // 🔑 開発者用コマンド
            const chatBefore = B2.msgs.filter(x => x.type === 'lobby_chat').length;
            A.send(JSON.stringify({ type: 'lobby_chat', text: '/admin wrong-key お知らせ テスト' })); await sleep(200);
            ok(/ちがいます/.test((last(A, 'admin_result') || {}).text || '') && B2.msgs.filter(x => x.type === 'lobby_chat').length === chatBefore, '開発者用コマンド: パスワードがちがうと何もしない・チャットにも流れない');
            A.send(JSON.stringify({ type: 'lobby_chat', text: '/admin test-admin-key お知らせ 明日メンテナンスします' })); await sleep(250);
            ok((last(B2, 'announcement') || {}).text === '明日メンテナンスします' && !B2.msgs.some(x => x.type === 'lobby_chat' && /test-admin-key/.test(x.message.text)), '開発者用コマンド: 全員にお知らせが届き、パスワードは流れない');
            A.send(JSON.stringify({ type: 'lobby_chat', text: '/admin test-admin-key 全開放' })); await sleep(200);
            ok(!!last(A, 'admin_unlock') && !last(B2, 'admin_unlock'), '開発者用コマンド: シークレット全開放は打った人だけ');
            A.send(JSON.stringify({ type: 'lobby_chat', text: '/admin test-admin-key 消去 Dan' })); await sleep(200);
            A.send(JSON.stringify({ type: 'get_offline' })); await sleep(200);
            ok(/1 件/.test((last(A, 'admin_result') || {}).text || '') && !last(A, 'offline_players').players.some(p => p.name === 'Dan'), '開発者用コマンド: 名前を指定してオフラインのアカウントを消せる');
            A.send(JSON.stringify({ type: 'lobby_chat', text: '/admin test-admin-key 消去 B' })); await sleep(200);
            ok(/オンライン/.test((last(A, 'admin_result') || {}).text || ''), '開発者用コマンド: オンラインの人は消せない');
        }
        const rk = await (await fetch(base + '/api/ranking')).json();
        ok(rk.length >= 2 && rk[0].elo >= rk[1].elo, 'ランキングが高い順');
        // 👤 アカウント連携: 作る → ほかの端末でログイン（token と記録をもらう・前の端末に知らせ）→ あとの端末は選ぶ → 入れかわる
        {
            const t1 = 'acc_1_' + Date.now(), t2 = 'acc_2_' + Date.now();
            const D1 = await client('Dev1', t1), D2 = await client('Dev2', t2); await sleep(150);
            D1.send(JSON.stringify({ type: 'acct_create', name: 'ＣＩ太郎', pass: 'secret1' })); await sleep(250);
            ok((last(D1, 'acct_ok') || {}).mode === 'create', 'アカウント: 作れる');
            D1.send(JSON.stringify({ type: 'cloud_save', data: { inamu_idle: '{"rice":5}', bad_key: 'x' } })); await sleep(150);
            D2.send(JSON.stringify({ type: 'acct_create', name: 'ci太郎', pass: 'xxxx' })); await sleep(250);
            ok(/もう使われて/.test((last(D2, 'acct_error') || {}).reason || ''), 'アカウント: 同じ名前（全角・半角・大文字も同じ）は作れない');
            D2.send(JSON.stringify({ type: 'acct_login', name: 'ci太郎', pass: 'wrong' })); await sleep(250);
            ok(/ちがいます/.test((last(D2, 'acct_error') || {}).reason || ''), 'アカウント: パスワードがちがうと入れない');
            D2.send(JSON.stringify({ type: 'acct_login', name: 'ci太郎', pass: 'secret1' })); await sleep(250);
            const lg = last(D2, 'acct_ok') || {};
            ok(lg.mode === 'login' && lg.token === t1 && lg.cloud && lg.cloud.data.inamu_idle === '{"rice":5}' && !lg.cloud.data.bad_key, 'アカウント: ログインすると token と記録がもらえる');
            ok(/連携しました/.test((last(D1, 'acct_notice') || {}).text || ''), 'アカウント: 前からの端末にお知らせが届く');
            const D3 = await client('Dev2', t1); await sleep(250);
            const s3 = last(D3, 'acct_state') || {};
            ok(s3.active === false && (last(D1, 'acct_state') || { active: true }).active !== false, 'アカウント: 先にいた端末が優先・あとの端末は選ぶ');
            D3.send(JSON.stringify({ type: 'cloud_save', data: { inamu_idle: '{"rice":1}' } })); await sleep(150);
            ok(!!last(D3, 'acct_error'), 'アカウント: 遊んでいない端末の記録は保存されない');
            D3.send(JSON.stringify({ type: 'acct_take' })); await sleep(150);
            ok(!!last(D1, 'acct_yield'), 'アカウント: 「この端末で遊ぶ」で前の端末に知らせる');
            D1.send(JSON.stringify({ type: 'cloud_save', data: { inamu_idle: '{"rice":9}' }, final: true })); await sleep(200);
            ok(((last(D3, 'acct_active') || {}).cloud || { data: {} }).data.inamu_idle === '{"rice":9}', 'アカウント: 前の端末の最新の記録を受け取って入れかわる');
            D3.close(); await sleep(4400);
            ok(!!last(D1, 'acct_free'), 'アカウント: 遊んでいた端末が閉じると、待っている端末に知らせる');
            [D1, D2].forEach(w => w.close());
        }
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
