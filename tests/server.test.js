// サーバーのテスト（ブラウザなし）: レートの計算・ずる対策・切断と再接続・イベント戦・版の番号
const WebSocket = require('ws');
const { sleep, ok, startServer } = require('./lib');

module.exports = async function serverTest() {
    console.log('■ サーバー');
    const srv = await startServer(3871, { ADMIN_KEY: 'test-admin-key', TEST_IDLE_MS: '1500', TEST_SWEEP_MS: '400' });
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
        const A = await client('A', tA), B = await client('B', tB);
        ok(typeof (last(A, 'welcome') || {}).version === 'string', '接続すると版の番号が届く');
        // レート戦はなくなった（自動で相手をさがすのはイベント戦だけ）
        A.send(JSON.stringify({ type: 'find_match' })); await sleep(200);
        ok(!!last(A, 'match_error') && !last(A, 'matching_started'), 'レート戦はなくなった（相手さがしはイベント戦だけ）');
        let m = await match(A, B, 'event');
        const rule = (await (await fetch(base + '/api/event')).json()).rule;
        ok(m.a && m.b && m.a.side !== m.b.side && m.a.rule === rule && m.b.rule === rule, 'イベント戦は今週のルールで組まれる (' + rule + ')');
        // 切断 → 30秒待つ → 同じ人が戻れば続き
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
        // 🏠 部屋: 作る → 一覧に出る → 入る → 作った人が開始（いなむー・レートは変わらない）
        {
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
            // 🎨 つけているスキンを送っておく（変な id は受けつけない）
            A.send(JSON.stringify({ type: 'skins', skins: { chess: 'wood', reversi: 'gold', shogi: 'BAD<x>' } })); B2.send(JSON.stringify({ type: 'skins', skins: { chess: 'purple' } })); await sleep(100);
            A.send(JSON.stringify({ type: 'lobby_create', game: 'chess', settings: { n: 3, level: 1, tc: { main: 0, mode: 'none', extra: 0 } } })); await sleep(150);
            B2.send(JSON.stringify({ type: 'lobby_watch', game: 'chess' })); await sleep(100);
            B2.send(JSON.stringify({ type: 'lobby_join', id: last(B2, 'lobby_list').rooms[0].id })); await sleep(150);
            A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const sa = last(A, 'bg_start'), sb = last(B2, 'bg_start');
            ok(sa && sb && sa.n === 3 && sa.cpu.filter(Boolean).length === 1 && sa.seat !== sb.seat && !sa.cpu[sa.seat] && !sa.cpu[sb.seat], 'チェス3人の部屋: 人間2人＋CPU1人で始まる');
            ok(sb.skins[sa.seat] === 'wood' && sa.skins[sb.seat] === 'purple' && sa.skins[sa.cpu.indexOf(true)] === null, '🎨 スキン: 席ごとのスキンが全員に配られる（相手の駒も、その人のスキン）・CPUは標準');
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
            ok(rb.skins[ra.seat] === 'gold' && rb.skins[rb.seat] === null, '🎨 リバーシ: 相手の石のスキンが届く');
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
        // 💾 前回のつづき: 将棋の途中で片方が切れる → 同じ遊び方で部屋を作ると「つづきから」を選べる・同じ席・同じ盤から
        {
            const BE = require('../client/boardgames-engine.js');
            const tD = 'ci_D_' + Date.now(), tE = 'ci_E_' + Date.now();
            const D = await client('D', tD), Ee = await client('E', tE); await sleep(150);
            const set = { n: 2, level: 1, tc: { main: 0, mode: 'none', extra: 0 } };
            D.send(JSON.stringify({ type: 'lobby_create', game: 'shogi', settings: set })); await sleep(150);
            ok(!(last(D, 'lobby_room').room || {}).resume, 'つづき: はじめは「前回のつづき」はない');
            Ee.send(JSON.stringify({ type: 'lobby_watch', game: 'shogi' })); await sleep(100);
            Ee.send(JSON.stringify({ type: 'lobby_join', id: last(Ee, 'lobby_list').rooms[0].id })); await sleep(150);
            D.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const sd = last(D, 'bg_start'), se = last(Ee, 'bg_start');
            const first = sd.seat === 0 ? D : Ee;
            const mv = BE.legalMoves(BE.create('shogi', 2))[0];
            first.send(JSON.stringify({ type: 'bg_move', move: mv })); await sleep(200);
            Ee.close(); await sleep(300); // 切れる
            D.send(JSON.stringify({ type: 'bg_leave' })); await sleep(100);
            D.send(JSON.stringify({ type: 'lobby_create', game: 'shogi', settings: set })); await sleep(150);
            const room = last(D, 'lobby_room').room;
            ok(room && room.resume && room.resume.on && /1手目/.test(room.resume.info), 'つづき: 同じ遊び方で部屋を作ると「前回のつづき」が出る ' + JSON.stringify(room && room.resume));
            D.send(JSON.stringify({ type: 'lobby_resume', on: false })); await sleep(120);
            const off = !last(D, 'lobby_room').room.resume.on;
            D.send(JSON.stringify({ type: 'lobby_resume', on: true })); await sleep(120);
            const E2 = await client('E', tE); await sleep(150);
            E2.send(JSON.stringify({ type: 'lobby_watch', game: 'shogi' })); await sleep(100);
            E2.send(JSON.stringify({ type: 'lobby_join', id: last(E2, 'lobby_list').rooms[0].id })); await sleep(150);
            D.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const rd = D.msgs.filter(x => x.type === 'bg_start').pop(), re = last(E2, 'bg_start');
            ok(off && rd && re && rd.state && rd.state.ply === 1 && rd.seat === sd.seat && re.seat === se.seat, 'つづき: つづきから始めると、同じ席・同じ盤（1手目のあと）から ' + JSON.stringify({ off, ply: rd && rd.state && rd.state.ply, seats: [rd && rd.seat, sd.seat, re && re.seat, se.seat] }));
            D.send(JSON.stringify({ type: 'bg_leave' })); E2.send(JSON.stringify({ type: 'bg_leave' })); await sleep(100);
            D.send(JSON.stringify({ type: 'lobby_create', game: 'shogi', settings: set })); await sleep(150);
            ok(!(last(D, 'lobby_room').room || {}).resume, 'つづき: 使ったつづきは消える');
            D.send(JSON.stringify({ type: 'lobby_leave' })); await sleep(100);
            D.close(); E2.close();
        }
        // 🏰 キングの部屋: 切れても席が残り、key で同じ席へもどる・key がちがうと もどれない・読みこみ直した host は ぬけたことになる（2026-12-07）
        {
            const K = await client('K', 'ci_K_' + Date.now()), tL = 'ci_L_' + Date.now(), L0 = await client('L', tL); await sleep(150);
            K.send(JSON.stringify({ type: 'lobby_create', game: 'king', settings: { mode: 'coop', n: 2, map: 0 } })); await sleep(150);
            L0.send(JSON.stringify({ type: 'lobby_watch', game: 'king' })); await sleep(100);
            L0.send(JSON.stringify({ type: 'lobby_join', id: last(L0, 'lobby_list').rooms[0].id })); await sleep(150);
            K.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const sk = last(K, 'xg_start'), sl = last(L0, 'xg_start'), H = sk.seat === sk.host ? K : L0, G = H === K ? L0 : K, sh = H === K ? sk : sl, sg = H === K ? sl : sk;
            G.close(); await sleep(250);
            const away = (last(H, 'xg_away') || {}).seat === sg.seat && !last(H, 'xg_left');
            const X = await client('X', 'ci_X_' + Date.now()); await sleep(100);
            X.send(JSON.stringify({ type: 'xg_rejoin', room: sg.room, seat: sg.seat, key: 'zzz' })); await sleep(120);
            const bad = !!last(X, 'xg_nojoin') && !last(H, 'xg_back');
            X.send(JSON.stringify({ type: 'xg_rejoin', room: sg.room, seat: sg.seat, key: sg.key })); await sleep(120);
            X.send(JSON.stringify({ type: 'xg_cmd', cmd: { a: 'wave' } })); H.send(JSON.stringify({ type: 'xg_snap', s: '{"w":19}' })); await sleep(150);
            ok(away && bad && (last(H, 'xg_back') || {}).seat === sg.seat && (last(H, 'xg_cmd') || {}).seat === sg.seat && (last(X, 'xg_snap') || {}).s === '{"w":19}', 'キングの部屋: 切れても席が残り、同じ席へもどると 操作もようすも また届く ' + JSON.stringify({ away, bad }));
            H.close(); await sleep(250);
            const wait = (last(X, 'xg_away') || {}).seat === sh.seat && !last(X, 'xg_end');
            const Y = await client('Y', 'ci_Y_' + Date.now()); await sleep(100);
            Y.send(JSON.stringify({ type: 'xg_rejoin', room: sh.room, seat: sh.seat, key: sh.key, fresh: 1 })); await sleep(150);
            ok(wait && (last(X, 'xg_end') || {}).hostLeft === true, 'キングの部屋: 部屋を作った人が切れても すぐには終わらない・画面を読みこみ直したら終わる ' + JSON.stringify({ wait }));
            X.close(); Y.close(); await sleep(100);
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
        // ⚔ 勉強の対戦: 同じ問題・答えは送らない・正解すると回復と攻撃・体力が0で終わり・もう一度・抜けたら相手の勝ち
        {
            const SV = require('../server/study-battle.js'), C = require('../client/study-core.js'), qs = C.parse(require('../client/study-data.js').find(s => s.id === 'verb_both').csv).qs, right = q => qs.find(x => x.q === q.q).ans.map(g => g[0]);
            A.send(JSON.stringify({ type: 'lobby_create', game: 'study', settings: { set: 'zzz' } })); await sleep(120); const bad = !!last(A, 'lobby_error');
            A.send(JSON.stringify({ type: 'lobby_create', game: 'study', settings: { set: 'verb_both', sec: 300, hp: 5 } })); await sleep(150);
            B2.send(JSON.stringify({ type: 'lobby_watch', game: 'study' })); await sleep(100); B2.send(JSON.stringify({ type: 'lobby_join', id: last(B2, 'lobby_list').rooms[0].id })); await sleep(150); A.send(JSON.stringify({ type: 'lobby_start' })); await sleep(250);
            const sa = last(A, 'sb_start'), sb = last(B2, 'sb_start'); const same = sa && sb && sa.seat !== sb.seat && JSON.stringify(sa.deck) === JSON.stringify(sb.deck) && !/"ans"/.test(JSON.stringify(sa)) && sa.sec === 300 && sa.max === 5 && sa.rule === 'hp' && last(B2, 'lobby_list') && SV.validate({ set: 'history', hp: 500 }).settings.hp === 99 && SV.validate({ set: 'history', hp: 'x' }).settings.hp === 20 && SV.validate({ set: 'history', rule: 'race', goal: 1 }).settings.goal === 10 && SV.validate({ set: 'history', sec: 7 }).settings.sec === 60 && SV.validate({ set: 'history' }).settings.sec === 60 && SV.validate({ set: 'history', sec: 600 }).desc.includes('10分');
            const ans = (w, i, ins) => w.send(JSON.stringify({ type: 'sb_ans', i, ins })); ans(A, 0, right(sa.deck[0])); await sleep(120); const early = !last(A, 'sb_res'); await sleep(C.BATTLE.READY);
            ans(A, 1, right(sa.deck[1])); await sleep(80); const skip = !last(A, 'sb_res'); ans(A, 0, right(sa.deck[0])); await sleep(120); const r1 = last(A, 'sb_res'), r1b = last(B2, 'sb_res');
            const hit = r1 && r1.ok && !('crit' in r1) && r1.dmg === 2 && r1.hp[sb.seat] === 3 && Array.isArray(r1.ans) && !r1b.ans; ans(A, 1, right(sa.deck[1])); await sleep(80); const fast = last(A, 'sb_res').i === 0;
            ans(B2, 0, right(sb.deck[0])); await sleep(100); const r2 = last(A, 'sb_res'), heal = r2.seat === sb.seat && r2.heal === 2 && r2.hp[sb.seat] === 5 && r2.hp[sa.seat] === 3; ans(B2, 1, ['zzz', 'zzz']); await sleep(C.BATTLE.OK_MS); ans(B2, 1, ['zzz', 'zzz']); await sleep(100); const ng = last(B2, 'sb_res'), miss = !ng.ok && ng.i === 1 && ng.hp[sa.seat] === 3 && Array.isArray(ng.ans);
            for (let i = 1; i < 4; i++) { ans(A, i, right(sa.deck[i])); await sleep(C.BATTLE.OK_MS + 60); } const en = last(B2, 'sb_end'), ko = en && en.win === sa.seat && en.why === 'ko' && en.hp[sb.seat] === 0 && en.last && en.last.q === sb.deck[2].q && Array.isArray(en.last.ans) && !last(A, 'sb_end').last; // 📖 負けた人には、最後の問題の答え
            A.send(JSON.stringify({ type: 'sb_again' })); await sleep(100); const one = (last(B2, 'sb_again') || {}).seat === sa.seat && last(A, 'sb_start') === sa; B2.send(JSON.stringify({ type: 'sb_again' })); await sleep(150); const again = last(A, 'sb_start') !== sa && last(A, 'sb_start').sec === 300;
            B2.send(JSON.stringify({ type: 'sb_leave' })); await sleep(120); const le = last(A, 'sb_end'), left = le.why === 'left' && le.win === sa.seat; A.send(JSON.stringify({ type: 'sb_leave' })); B2.send(JSON.stringify({ type: 'lobby_watch', game: null })); await sleep(80);
            const o = { bad, same: !!same, early, skip, hit, fast, heal, miss, ko, one, again, left };
            // 🏁 タイムアタック: 同じ N 問・間違えた問題は うしろに もう一度・先に 全部 正解した 人の 勝ち
            { const SB = require('../server/study-battle.js'), keep = C.BATTLE.READY, mk = () => ({ readyState: 1, out: [], send(s) { this.out.push(JSON.parse(s)); } }), p = [mk(), mk()]; C.BATTLE.READY = 0; SB.start(p, SB.validate({ set: 'verb_both', sec: 60, rule: 'race', goal: 3 }).settings); const Rm = [...SB._rooms.values()].find(r => r.players[0] === p[0]);
              const st0 = p[0].out.find(x => x.type === 'sb_start'), r = q => qs.find(x => x.q === q.q).ans.map(g => g[0]), go = (s, i, ins) => { Rm.next[s] = 0; SB.handle(p[s], { type: 'sb_ans', i, ins }); };
              go(0, 0, ['zz', 'zz']); go(0, 1, r(st0.deck[1])); go(0, 2, r(st0.deck[2])); const mid = !p[0].out.some(x => x.type === 'sb_end') && Rm.got[0] === 2; go(0, 3, r(st0.deck[0])); const e = p[1].out.find(x => x.type === 'sb_end');
              o.race = st0.rule === 'race' && st0.deck.length === 3 && mid && e && e.why === 'race' && e.win === 0 && e.got[0] === 3 && e.last && e.last.q === st0.deck[0].q; p.forEach(SB.leave); C.BATTLE.READY = keep; } ok(Object.values(o).every(Boolean), '⚔ 勉強の対戦: 同じ問題・回復と攻撃・体力0・もう一度・抜けたら相手の勝ち ' + JSON.stringify(o));
            // 時間切れは体力の低いほうが負け（短い時間で）
            const SB = require('../server/study-battle.js'), keep = C.BATTLE.READY, mk = () => ({ readyState: 1, out: [], send(s) { this.out.push(JSON.parse(s)); } }), p = [mk(), mk()]; C.BATTLE.READY = 0; SB.start(p, { set: 'history', sec: 0.2 }); const R = [...SB._rooms.values()][0], i = R.players.indexOf(p[0]); R.hp[i] = 4; R.hp[1 - i] = 7;
            await sleep(300); const te = p[0].out.find(x => x.type === 'sb_end'); p.forEach(SB.leave); C.BATTLE.READY = keep; ok(te && te.why === 'time' && te.win === 1 - i && !SB._rooms.size, '⚔ 勉強の対戦: 時間がきたら体力の低いほうが負け');
        }
        // 👀 していること・⚪ オフラインの一覧
        {
            A.send(JSON.stringify({ type: 'presence', activity: 'mahjong-cpu' })); await sleep(400);
            const up = last(B2, 'online_players_update');
            ok(up && up.players.some(p => p.name === 'A' && p.activity === '麻雀（CPU）'), 'オンラインの一覧に、していることが出る（麻雀（CPU））');
            const D = await client('Dan', 'ci_D_' + Date.now()); await sleep(150);
            D.send(JSON.stringify({ type: 'acct_create', name: 'dan_acct', pass: 'pass1234', devId: 'dev_same_123' })); await sleep(250);
            D.close(); await sleep(250);
            // 💌 個人チャットは1日残る: オフラインの人にも送れて、つないだときに dm_history で届く
            {
                const tokP = 'ci_P_' + Date.now(), P1 = await client('Piyo', tokP); await sleep(200);
                const Q = await client('Quu', 'ci_Q_' + Date.now()); await sleep(300);
                const pidP = ((last(Q, 'online_players_update') || { players: [] }).players.find(p => p.name === 'Piyo') || {}).pid;
                P1.close(); await sleep(300);
                Q.send(JSON.stringify({ type: 'dm', to: pidP, text: 'あとで見てね' })); await sleep(250);
                ok(!!pidP && !!last(Q, 'dm_offline') && !last(Q, 'dm_error'), '💌 個人チャット: オフラインの人にも送れる（一覧に pid がある）');
                const P2 = await client('Piyo', tokP); await sleep(300);
                const h = last(P2, 'dm_history');
                ok(h && h.list.some(m => m.text === 'あとで見てね' && !m.me && m.name === 'Quu'), '💌 個人チャット: つないだときに、1日分が届く');
                const hq = await client('Quu2', 'ci_Q2_' + Date.now()); await sleep(200);
                ok(!(last(hq, 'dm_history') || { list: [] }).list.length, '💌 個人チャット: ほかの人の分は届かない');
                // 👀 既読（2026-12-04）: 相手が見たら、送った人に dm_read が届く
                const pidQ = ((last(P2, 'online_players_update') || { players: [] }).players.find(p => p.name === 'Quu') || {}).pid;
                const tm = h.list.find(m => m.text === 'あとで見てね').time;
                P2.send(JSON.stringify({ type: 'dm_read', with: pidQ, upTo: tm })); await sleep(250);
                const rdq = last(Q, 'dm_read');
                ok(!!pidQ && rdq && rdq.with === pidP && rdq.upTo === tm, '💬 既読: 個人チャットを相手が見ると「既読」が届く');
                // 👀 全体チャット: 見た人の数（書いた人はのぞく・同じ人は1回）
                Q.send(JSON.stringify({ type: 'lobby_chat', text: '既読のテスト' })); await sleep(250);
                const cm = (last(P2, 'lobby_chat') || {}).message || {};
                ok(cm.text === '既読のテスト' && cm.rd === 0 && !('ap' in cm) && !('sp' in cm), '💬 既読: 全体チャットのメッセージには人数だけがのる（だれが見たかは送らない）');
                Q.send(JSON.stringify({ type: 'chat_seen', id: cm.id })); await sleep(150);
                ok(!(Q.msgs || []).some(x => x.type === 'chat_seen' && x.counts && x.counts[cm.id]), '💬 既読: 書いた人が見ても数えない');
                P2.send(JSON.stringify({ type: 'chat_seen', id: cm.id })); await sleep(200); P2.send(JSON.stringify({ type: 'chat_seen', id: cm.id })); await sleep(200);
                const seen = (Q.msgs || []).filter(x => x.type === 'chat_seen' && x.counts && x.counts[cm.id] !== undefined);
                ok(seen.length === 1 && seen[0].counts[cm.id] === 1, '💬 既読: 全体チャットは見た人の数（同じ人は1回）');
                P2.close(); Q.close(); hq.close(); await sleep(100);
            }
            // 📱 同じ端末（端末の番号が同じ）では、2つ目のアカウントは作れない（ログアウトして新しい token になっても）
            {
                const D2 = await client('Dan2', 'ci_D2_' + Date.now()); await sleep(150);
                D2.send(JSON.stringify({ type: 'acct_create', name: 'dan_acct2', pass: 'pass1234', devId: 'dev_same_123' })); await sleep(250);
                ok(/1つの端末で1つまで/.test((last(D2, 'acct_error') || {}).reason || '') && !last(D2, 'acct_ok'), '📱 アカウントは1つの端末で1つまで（同じ端末の2つ目は作れない）');
                D2.send(JSON.stringify({ type: 'acct_create', name: 'dan_acct3', pass: 'pass1234', devId: 'dev_other_456' })); await sleep(250);
                ok(!!last(D2, 'acct_ok'), '📱 ちがう端末なら作れる');
                D2.close(); await sleep(100);
            }
            const Gs = await client('Gsuto', 'ci_G_' + Date.now()); await sleep(150); Gs.close(); await sleep(250);
            A.send(JSON.stringify({ type: 'get_offline' })); await sleep(200);
            const off = last(A, 'offline_players');
            const dan = off && off.players.find(p => p.name === 'Dan');
            ok(dan && dan.lastSeen > Date.now() - 60000 && !off.players.some(p => p.name === 'A'), 'オフラインの一覧に、来たことがある人と最後に来た時間が出る（オンラインの人は出ない）');
            ok(!off.players.some(p => p.name === 'Gsuto'), 'オフラインの一覧に、アカウントのない人（ゲスト）は出ない');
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
        // 📅 ランキングの点 = 今日をふくめた7日間（今日と、その前の6日間）に獲得した点の合計（server/rank7.js・2026-12-05）
        {
            const R7 = require('../server/rank7'), G = { inamu: ['king', 'farm'], block: ['block'] };
            const at = (day, h = 12) => Date.parse(day + 'T00:00:00Z') + (h - 9) * 3600 * 1000; // 日本時間のその日の h 時
            const sc = { total: 100, parts: { king: 100 } };
            const play = (day, add, game = 'king') => { const prevT = sc.total, prevP = Object.assign({}, sc.parts); sc.total += add; sc.parts[game] = (sc.parts[game] || 0) + add; R7.snapToday(sc, prevT, prevP, at(day)); };
            const wk = (day, kind = 'all') => R7.week(sc, kind, G, at(day));
            play('2026-12-10', 50);
            ok(wk('2026-12-10').v === 50, 'ランキングの点: はじめての日は、その日に獲得した点だけ（前からの点は入れない）');
            const seen = {}; for (let d = 11; d <= 20; d++) { play('2026-12-' + d, 10); seen[d] = wk('2026-12-' + d); }
            ok(seen[16].v === 50 + 60 && seen[17].v === 70 && seen[20].v === 70, 'ランキングの点: 今日と、その前の6日間（7日分）の合計。7日前に獲得した点は入らない');
            ok(seen[17].diff === -40 && seen[18].diff === 0, 'ランキングの点: ▲▼ は昨日の7日間の点からの差（毎日同じだけ獲得すると 0）');
            play('2026-12-20', 5, 'block'); ok(wk('2026-12-20', 'g:block').v === 5 && wk('2026-12-20', 'g:inamu').v === 70, 'ランキングの点: ジャンル別も7日間');
            ok(wk('2026-12-27').v === 0 && wk('2026-12-26').v === 15, 'ランキングの点: 遊ばない日が続くと、7日たった分から消えていく');
            play('2027-01-05', 30); // 15日ぶり（前は古い記録を全部消していて、このあと1週間ずっと0点だった）
            ok(wk('2027-01-05').v === 30 && wk('2027-01-08').v === 30 && wk('2027-01-11').v === 30 && wk('2027-01-12').v === 0, 'ランキングの点: 長く来なかった人がもどっても、もどってから獲得した点が7日間数えられる');
            play('2027-01-06', 20); ok(wk('2027-01-06').v === 50 && Object.keys(sc.h).length <= R7.KEEP + 3, 'ランキングの点: 記録は10日分ほどだけ残す');
            // 🔙 毎日の記録をはじめる前（12/4 より前）の分: 「今週はじめて来たときの点」（base・wk）から、月曜からの分を取りもどす
            const old = { total: 900, parts: { king: 600, block: 300 }, wk: '2026-11-30', base: 500, h: { '2026-12-03': { t: 800, p: { king: 500, block: 300 } }, '2026-12-04': { t: 850, p: { king: 550, block: 300 } } } };
            const w1 = R7.week(old, 'all', G, at('2026-12-05')), wg = R7.week(old, 'g:inamu', G, at('2026-12-05'));
            ok(w1.v === 400 && wg.v === 100 && old.h['2026-11-29'].t === 500 && old.hb === 1, 'ランキングの点: 毎日の記録をはじめる前の分も、今週の月曜からの分は取りもどす（全体だけ）');
            const nw = { total: 700, parts: {}, wk: '2026-11-30', base: 300 }; const p0 = nw.total; nw.total = 720; R7.snapToday(nw, p0, {}, at('2026-12-05'));
            ok(R7.week(nw, 'all', G, at('2026-12-05')).v === 420, 'ランキングの点: 記録をはじめてから来た人も、今週の月曜からの分が入る');
            const late = { total: 900, parts: {}, wk: '2026-11-30', base: 100, h: { '2026-12-10': { t: 800, p: {} } } }; R7.week(late, 'all', G, at('2026-12-11'));
            ok(!late.h['2026-11-29'] && late.hb === 1, 'ランキングの点: 取りもどす記録が7日間より前なら足さない（7日間の外の点まで数えない）');
            const done1 = JSON.stringify(old.h); R7.week(old, 'all', G, at('2026-12-06')); ok(JSON.stringify(old.h) === done1, 'ランキングの点: 取りもどすのは1回だけ');
            // 🔙 点の版が変わったとき: 0 から数え直さず、今週遊んだ時間から作り直す（2026-12-10）
            const nv = { total: 1, parts: {}, h: { '2026-12-09': { t: 5, p: {} } } }, nowR = at('2026-12-10', 20);
            nv.total = 9000; nv.parts = { king: 3000, farm: 6000, block: 0 };
            const gain = R7.rebuild(nv, 9000, nv.parts, { king: 600, farm: 7200, block: 999999 }, ['king', 'farm', 'block'], 3, '2026-12-07', nowR);
            ok(gain === 30 + 360 && nv.h['2026-12-06'].t === 9000 - 390 && !nv.h['2026-12-09'] && nv.base === 9000 - 390, 'ランキングの点: 版が変わっても、今週遊んだ時間の分は7日間の点に残る');
            ok(R7.week(nv, 'all', G, nowR).v === 390 && R7.week(nv, 'g:inamu', G, nowR).v === 390, 'ランキングの点: 作り直した記録で、全体とジャンル別が出る');
            const big = { total: 100, parts: { king: 100 } }; R7.rebuild(big, 100, big.parts, { king: 1e9 }, ['king'], 3, '2026-12-07', nowR);
            ok(big.base === 0, 'ランキングの点: 遊んだ秒が多すぎても、その世界の点より多くは数えない');
        }
        // 🏆 ランキング（全部のゲームの点）
        {
            A.send(JSON.stringify({ type: 'score_report', total: 400 })); await sleep(250); // 前の版の計算（ver なし）は受け取らない
            ok(!(await (await fetch(base + '/api/score_ranking?kind=all')).json()).list.some(x => x.name === 'A'), 'ランキング: 前の版の計算の点は数えない');
            ok(!last(A, 'score_ok'), 'ランキング: 受け取らなかった点には「受け取った」を返さない（ブラウザが送り直す）');
            A.send(JSON.stringify({ type: 'score_report', total: 500, ver: 4, parts: { inamu: 100, king: 50, shogi: 300, block: 50 } })); B2.send(JSON.stringify({ type: 'score_report', total: 300, ver: 4, parts: { block: 300 } })); await sleep(250);
            const rk = await (await fetch(base + '/api/score_ranking?kind=all', { headers: { 'x-user-token': tB } })).json();
            ok(rk.list.length >= 2 && rk.list[0].name === 'A' && rk.list[0].score === 500 && rk.me.rank === 2, 'ランキング: 点の高い順・自分の順位');
            ok(rk.days === 7 && rk.list[0].diff === 500 && rk.me.diff === 300, 'ランキング: 7日間にふえた点・昨日からの差（▲▼）');
            const wk = await (await fetch(base + '/api/score_ranking?kind=week')).json();
            ok(wk.list[0].score === 500, 'ランキング: 今週の点');
            const gi = await (await fetch(base + '/api/score_ranking?kind=g:inamu')).json(), gt = await (await fetch(base + '/api/score_ranking?kind=g:table')).json(), go = await (await fetch(base + '/api/score_ranking?kind=g:block')).json(), gr = await (await fetch(base + '/api/score_ranking?kind=g:rhythm')).json();
            ok(gi.list[0].name === 'A' && gi.list[0].score === 50 && gt.list[0].score === 300 && go.list[0].name === 'B' && go.list[0].score === 300 && go.list[1].score === 50 && gr.kind === 'g:rhythm' && !gr.list.length, 'ランキング: ジャンル別（いなむー系・テーブルゲーム・ブロック・リズム。いなむーレジェンズの点は入らない）');
            await sleep(2100);
            A.send(JSON.stringify({ type: 'score_report', total: 999999, ver: 4, parts: {}, seq: 42 })); await sleep(250);
            ok((last(A, 'score_ok') || {}).seq === 42, 'ランキング: 受け取った点には、送った番号（seq）を返す');
            const rk2 = await (await fetch(base + '/api/score_ranking?kind=all')).json();
            ok(rk2.list[0].score === 5500, 'ランキング: 1回に増える点には上限がある（ずる対策）');
            const N = await client('News', 'ci_N_' + Date.now()); await sleep(200);
            ok(((last(N, 'news_list') || {}).list || []).some(x => x.text === '明日メンテナンスします'), 'お知らせ: 開発者のお知らせが残っていて、あとから来た人にも届く');
            N.close();
        }
        // 👤 アカウント連携: 作る → ほかの端末でログイン（token と記録をもらう・前の端末に知らせ）→ あとの端末は選ぶ → 入れかわる
        {
            const t1 = 'acc_1_' + Date.now(), t2 = 'acc_2_' + Date.now();
            const D1 = await client('Dev1', t1), D2 = await client('Dev2', t2); await sleep(150);
            D1.send(JSON.stringify({ type: 'acct_create', name: 'ＣＩ太郎', pass: 'secret1' })); await sleep(250);
            ok((last(D1, 'acct_ok') || {}).mode === 'create', 'アカウント: 作れる');
            // ☁ 2026-12-05: 受け取ったら seq を返す・変わったキーだけ（patch）・サーバーの記録が base とちがえば全部を送ってもらう
            D1.send(JSON.stringify({ type: 'cloud_save', seq: 7, data: { inamu_idle: '{"rice":2}', inamu_stats: '{"a":1}', inamu_tut: 'x' }, dev: 'devA' })); await sleep(150);
            const sv1 = last(D1, 'cloud_saved') || {};
            ok(sv1.seq === 7 && sv1.at > 0, 'アカウント: 記録を受け取ると、送った番号（seq）を返す');
            D1.send(JSON.stringify({ type: 'cloud_save', seq: 8, patch: { inamu_idle: '{"rice":3}', inamu_skins: 's' }, del: ['inamu_tut'], base: sv1.at, dev: 'devA' })); await sleep(150);
            const sv2 = last(D1, 'cloud_saved') || {};
            ok(sv2.seq === 8 && sv2.at > sv1.at && !sv2.need, 'アカウント: 変わったキーだけでも保存できる');
            D1.send(JSON.stringify({ type: 'cloud_save', seq: 9, patch: { inamu_idle: '{"rice":4}' }, base: sv1.at, dev: 'devA' })); await sleep(150);
            ok((last(D1, 'cloud_saved') || {}).need === 'full' && (last(D1, 'cloud_saved') || {}).seq === 9, 'アカウント: サーバーの記録が知っているものとちがうと、全部を送ってもらう');
            D1.send(JSON.stringify({ type: 'cloud_get' })); await sleep(150);
            { const c = ((last(D1, 'cloud_data') || {}).cloud || {}).data || {}; ok(c.inamu_idle === '{"rice":3}' && c.inamu_stats === '{"a":1}' && c.inamu_skins === 's' && !('inamu_tut' in c), 'アカウント: 変わったキーだけ送ると、前の記録に足し引きされる（ちがったときは変えない）'); }
            D1.send(JSON.stringify({ type: 'cloud_save', data: { inamu_idle: '{"rice":5}', bad_key: 'x' }, dev: 'devA' })); await sleep(150);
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
            ok(s3.cloudDev === 'devA', 'アカウント: どの端末が保存した記録かがわかる（自分の記録で読みこみ直さないため）');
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
        // 🛠 アカウント「管理者」: 開発者パスワードがないと作れない・作れたら管理者・チャットのコマンドがパスワードなしで使える
        {
            const M = await client('Kanri', 'acc_m_' + Date.now()); await sleep(150);
            M.send(JSON.stringify({ type: 'acct_create', name: '管理者', pass: 'abcd1234' })); await sleep(250);
            ok(/使えません/.test((last(M, 'acct_error') || {}).reason || ''), '管理者: 開発者パスワードがないと「管理者」は作れない');
            M.send(JSON.stringify({ type: 'acct_create', name: '管理者', pass: 'test-admin-key' })); await sleep(250);
            ok((last(M, 'acct_ok') || {}).admin === true, '管理者: 開発者パスワードで作ると管理者になる');
            M.send(JSON.stringify({ type: 'lobby_chat', text: '/admin ヘルプ' })); await sleep(250);
            ok(/使えるコマンド/.test((last(M, 'admin_result') || {}).text || ''), '管理者: チャットのコマンドがパスワードなしで使える');
            const N = await client('Other', 'acc_n_' + Date.now()); await sleep(150);
            N.send(JSON.stringify({ type: 'lobby_chat', text: '/admin ヘルプ' })); await sleep(250);
            ok(/ちがいます/.test((last(N, 'admin_result') || {}).text || ''), '管理者でない人は、パスワードなしでは使えない');
            // 🛠 開発者のツール
            const adm = async (W, action, o) => { W.msgs = W.msgs.filter(x => x.type !== 'adm_res'); W.send(JSON.stringify(Object.assign({ type: 'adm', action }, o || {}))); for (let i = 0; i < 20 && !last(W, 'adm_res'); i++) await sleep(50); return last(W, 'adm_res') || {}; };
            ok((await adm(N, 'list')).ok === false, '開発者のツール: 権限のない人は使えない');
            const L = await adm(M, 'list', { q: 'Other' });
            const pN = ((L.players || {}).list || []).find(p => p.name === 'Other');
            ok(!!pN && pN.online > 0 && !/acc_n_/.test(JSON.stringify(L)), '開発者のツール: プレイヤーをさがせる（token は外に出さない）');
            const pM = ((await adm(M, 'list', { q: 'Kanri' })).players.list || []).find(p => p.acct === '管理者');
            ok(!!pM && pM.role === 'owner', '開発者のツール: 管理者は「管理者」と出る');
            // ⏳ タイムアウト: サイトにつながらない（つないでいる画面は切れる・つなぎ直しても切れる）2026-12-10
            {
                const tT = 'acc_to_' + Date.now(), Tm = await client('Timeo', tT); await sleep(200);
                const pT = ((await adm(M, 'list', { q: 'Timeo' })).players.list || [])[0];
                let cut = false; Tm.on('close', () => { cut = true; });
                ok((await adm(M, 'timeout', { pid: pT.pid, min: 5 })).ok, '開発者のツール: タイムアウトにできる');
                await sleep(500); ok(cut && ((last(Tm, 'adm_timeout') || {}).until || 0) > Date.now() + 60000, 'タイムアウトにされた人は接続が切れる・あける時刻が届く');
                const Tm2 = await client('Timeo', tT); let cut2 = false; Tm2.on('close', () => { cut2 = true; }); await sleep(500);
                ok(cut2 && !!last(Tm2, 'adm_timeout'), 'タイムアウト中は、つなぎ直しても切れる');
                ok((await adm(M, 'untimeout', { pid: pT.pid })).ok, '開発者のツール: タイムアウトを解除できる');
                const Tm3 = await client('Timeo', tT); await sleep(400);
                ok(Tm3.readyState === 1 && !last(Tm3, 'adm_timeout'), 'タイムアウトを解除すると、またつながる'); Tm3.close();
            }
            // 権限: モデレーターは一覧・タイムアウトはできるが、データ消去と管理者には何もできない
            ok((await adm(M, 'role', { pid: pN.pid, role: 'mod' })).ok && (last(N, 'adm_role') || {}).role === 'mod', '開発者のツール: モデレーターにできる（本人に知らせる）');
            ok((await adm(N, 'list')).ok === true, 'モデレーターは一覧を見られる');
            ok((await adm(N, 'wipe', { pid: pM.pid })).ok === false && (await adm(N, 'timeout', { pid: pM.pid, min: 5 })).ok === false, 'モデレーターは、データ消去や管理者へのタイムアウトはできない');
            ok((await adm(N, 'role', { pid: pM.pid, role: '' })).ok === false, 'モデレーターは権限を渡せない');
            // 🙈 権限のある人はランキングに出ない・管理者が「出す」にできる・名前の色のための role が一覧にのる
            {
                N.send(JSON.stringify({ type: 'score_report', total: 777, ver: 4, parts: { shogi: 777 } })); await sleep(2300);
                const inRank = async () => (await (await fetch(base + '/api/score_ranking?kind=all')).json()).list.some(x => x.score === 777);
                const r1 = await inRank();
                const onl = (last(N, 'online_players_update') || { players: [] }).players.find(p => p.name === 'Other') || {};
                ok(!r1 && onl.role === 'mod', '🙈 権限のある人（モデレーター）はランキングに出ない・一覧に role がのる（名前の色）');
                ok((await adm(M, 'rankset', { pid: pN.pid, mode: 'show' })).ok && await new Promise(r => setTimeout(r, 5200, 1)) && await inRank(), '🏆 管理者が「ランキングに出す」にできる');
                ok((await adm(N, 'rankset', { pid: pM.pid, mode: 'show' })).ok === false, '🏆 ランキングの設定は管理者だけ');
                await adm(M, 'rankset', { pid: pN.pid, mode: 'auto' });
                // 🧪 テストアカウント: 管理者が作れる・ログインできる・だれも使わなくなったら消える
                const tr = await adm(M, 'mktest');
                ok(tr.ok && tr.test && /^test-/.test(tr.test.name) && (await adm(N, 'mktest')).ok === false, '🧪 管理者はテストアカウントを作れる（ほかの人は作れない）');
                const T = await client('TT', 'ci_T_' + Date.now()); await sleep(150);
                T.send(JSON.stringify({ type: 'acct_login', name: tr.test.name, pass: tr.test.pass })); await sleep(300);
                const tok = (last(T, 'acct_ok') || {}).token;
                ok(!!tok, '🧪 テストアカウントでログインできる');
                T.close(); await sleep(2600);
                const T2 = await client('TT2', 'ci_T2_' + Date.now()); await sleep(150);
                T2.send(JSON.stringify({ type: 'acct_login', name: tr.test.name, pass: tr.test.pass })); await sleep(300);
                ok(!last(T2, 'acct_ok') && !(await adm(M, 'list', { q: tr.test.name })).players.list.some(p => p.acct === tr.test.name), '🧪 テストアカウントは使い捨て（だれも使わなくなったら消える）');
                T2.close();
            }
            {
                const v0 = (last(M, 'world_vis') || {}).hidden || [];
                const noN = (await adm(N, 'worldvis', { id: 'chess', hide: true })).ok === false;
                N.msgs = N.msgs.filter(x => x.type !== 'world_vis');
                const ok1 = (await adm(M, 'worldvis', { id: 'chess', hide: true })).ok; await sleep(150);
                const toN = ((last(N, 'world_vis') || {}).hidden || []).includes('chess');
                const W2 = await client('WV', 'acc_wv_' + Date.now()); await sleep(200);
                const join = ((last(W2, 'world_vis') || {}).hidden || []).join();
                await adm(M, 'worldvis', { id: 'chess', hide: false }); await sleep(150);
                const back = !((last(W2, 'world_vis') || {}).hidden || ['chess']).includes('chess');
                await adm(M, 'worldvis', { id: 'wasure', hide: false }); await sleep(150);
                const wsOpen = !((last(W2, 'world_vis') || {}).hidden || ['wasure']).includes('wasure') && ((last(W2, 'world_vis') || {}).hidden || []).includes('inamu');
                await adm(M, 'worldvis', { id: 'wasure', hide: true }); await sleep(150);
                const wsBack = ((last(W2, 'world_vis') || {}).hidden || []).includes('wasure');
                W2.close();
                ok(wsOpen && wsBack, '🌍 はじめから非公開の世界（わすれ野）も公開にでき、もどせる ' + JSON.stringify({ wsOpen, wsBack }));
                ok(v0.join() === 'inamu,wasure' && noN && ok1 && toN && join === 'inamu,wasure,chess' && back, '🌍 管理者は世界を公開・非公開にできる・みんなに届く・新しくつないだ人にも届く ' + JSON.stringify({ v0, noN, ok1, toN, join, back }));
            }
            await adm(M, 'role', { pid: pN.pid, role: '' });
            // 📮 意見箱: 権限のある人（オンライン）にすぐ届く・続けては送れない・一覧に出る・オフラインだった人には次につないだときに届く
            {
                const tokF = 'acc_f_' + Date.now(), F = await client('Iken', tokF); await sleep(150);
                F.send(JSON.stringify({ type: 'feedback', cat: 'idea', text: '新しい曲がほしい' })); await sleep(250);
                const got = last(M, 'fb_new');
                ok((last(F, 'fb_res') || {}).ok === true && got && got.item.text === '新しい曲がほしい' && got.item.name === 'Iken' && got.item.cat === 'idea' && !last(N, 'fb_new') && !/acc_f_/.test(JSON.stringify(got)), '📮 意見箱: 送った意見が、権限のある人にだけすぐ届く（token は出さない）');
                F.send(JSON.stringify({ type: 'feedback', cat: 'bug', text: 'もう1つ' })); await sleep(200);
                ok((last(F, 'fb_res') || {}).ok === false, '📮 意見箱: 続けては送れない');
                ok(((await adm(M, 'fb')).fb || []).some(x => x.text === '新しい曲がほしい'), '📮 意見箱: 🛠 の一覧に出る');
                { // 🌟 良かった意見にスターを送る: すぐ届く・つなぎ直すとまた届く・受け取ったら もう届かない・数がおかしい・権限がない
                    const it = (await adm(M, 'fb')).fb.find(x => x.text === '新しい曲がほしい'), bad = [];
                    for (const n of [0, -5, 1.5, 100001, 'x', null]) bad.push((await adm(M, 'fbstar', { id: it.id, n })).ok);
                    const none = (await adm(F, 'fbstar', { id: it.id, n: 10 })).ok, gone = (await adm(M, 'fbstar', { id: 'nai', n: 10 })).ok, before = !last(F, 'star_gift');
                    const r = await adm(M, 'fbstar', { id: it.id, n: 500 }); await sleep(100); const g = ((last(F, 'star_gift') || {}).list || [])[0] || {};
                    const again = await client('Iken', tokF); await sleep(200); const g2 = ((last(again, 'star_gift') || {}).list || [])[0] || {};
                    again.send(JSON.stringify({ type: 'gift_ok', id: g2.id })); await sleep(150); again.close(); const third = await client('Iken', tokF); await sleep(200);
                    ok(bad.every(x => x === false) && none === false && gone === false && before && r.ok && r.star.n === 500 && g.n === 500 && g.text === '新しい曲がほしい' && g2.id === g.id && !last(third, 'star_gift') && (await adm(M, 'fb')).fb.find(x => x.id === it.id).star === 500 && !/acc_/.test(JSON.stringify(g)), '🌟 意見箱: 良かった意見にスターを送る（受け取るまで届く・受け取ったら届かない・数と権限を確かめる）');
                    third.close();
                }
                const tokM2 = 'acc_m2_' + Date.now(), M2 = await client('Kanri2', tokM2); await sleep(150);
                const pM2 = ((await adm(M, 'list', { q: 'Kanri2' })).players.list || [])[0];
                await adm(M, 'role', { pid: pM2.pid, role: 'mod' }); M2.close(); await sleep(200);
                const F2 = await client('Iken2', 'acc_f2_' + Date.now()); await sleep(150);
                F2.send(JSON.stringify({ type: 'feedback', cat: 'bug', text: 'オフラインのあいだの意見' })); await sleep(250);
                const M3 = await client('Kanri2', tokM2); await sleep(300);
                ok(M3.msgs.some(x => x.type === 'fb_new' && x.late && x.item.text === 'オフラインのあいだの意見'), '📮 意見箱: オフラインだった権限のある人には、次につないだときに届く');
                await adm(M, 'role', { pid: pM2.pid, role: '' }); F.close(); F2.close(); M3.close();
            }
            // 🏘 いなむ～ ほかの人の 町: アカウントの 記録に ある 町の 一覧（自分・前の 形・終わった 町は 出さない）・えらぶと 保存の 文字が もらえる
            {
                const tW = 'acc_tw_' + Date.now(), tV = 'acc_tv_' + Date.now(), W = await client('Machi', tW), V = await client('Miru', tV); await sleep(200);
                W.send(JSON.stringify({ type: 'acct_create', name: 'まちぬし', pass: 'secret9' })); V.send(JSON.stringify({ type: 'acct_create', name: 'みるひと', pass: 'secret9' })); await sleep(250);
                const town = JSON.stringify({ v: 3, day: 4, tlv: 1, seed: 5, ppl: [{ id: 1 }, { id: 2 }, { id: 3 }], blds: [] });
                W.send(JSON.stringify({ type: 'cloud_save', seq: 1, data: { inamu_colony: town } })); V.send(JSON.stringify({ type: 'cloud_save', seq: 1, data: { inamu_colony: JSON.stringify({ v: 2, day: 9, ppl: [{}] }) } })); await sleep(250);
                V.send(JSON.stringify({ type: 'town_list' })); await sleep(250);
                const L = last(V, 'town_list') || {}, me = (L.list || []).find(x => x.name === 'Machi');
                V.send(JSON.stringify({ type: 'town_get', pid: me && me.pid })); await sleep(250);
                const D = last(V, 'town_data') || {};
                V.send(JSON.stringify({ type: 'town_get', pid: me && me.pid })); await sleep(150);
                const D2 = last(V, 'town_data') || {};
                W.send(JSON.stringify({ type: 'town_list' })); await sleep(250);
                const L2 = last(W, 'town_list') || {};
                ok(L.ok && me && me.ppl === 3 && me.day === 4 && me.tlv === 1 && !(L.list || []).some(x => x.name === 'Miru') && D.ok && D.raw === town && D.name === 'Machi' && D2.ok === false && !(L2.list || []).some(x => x.name === 'Machi') && !/acc_tw_|まちぬし/.test(JSON.stringify([L, D])),
                    '🏘 いなむ～: ほかの人の 町の 一覧（人数・日・自分と 前の 形は 出ない）・えらぶと 保存が もらえる・つづけて えらぶと まってね');
                W.close(); V.close();
            }
            // 💬 勉強「みんなの問題」: 答えは見るまで送らない・ほかの人の回答はかくす・自分の物だけ消せる・続けて投稿できない・番号（token）は出ない
            {
                const tA = 'acc_sa_' + Date.now(), tB = 'acc_sb_' + Date.now(), tC = 'acc_sc_' + Date.now(), A1 = await client('Tou', tA), B1 = await client('Kai', tB), C1 = await client('Mit', tC), st = async (w, o) => { w.send(JSON.stringify(Object.assign({ type: 'study' }, o))); await sleep(150); }; await sleep(200);
                await st(A1, { act: 'post', sj: 'sci', q: 'bad', a: '' }); const bad = last(A1, 'study_error');
                await st(A1, { act: 'post', sj: 'sci', q: '水は？', a: 'H2O/水分子', note: 'ひみつ' }); const th = (last(A1, 'study_thread') || {}).th || {};
                await st(A1, { act: 'post', sj: 'sci', q: '2つめ', a: 'b' }); const fast = last(A1, 'study_error') || {};
                await st(B1, { act: 'list' }); const L = last(B1, 'study_list') || {}, it = (L.list || []).find(x => x.id === th.id) || {};
                await st(B1, { act: 'open', id: th.id }); const o1 = JSON.stringify(last(B1, 'study_thread'));
                await st(B1, { act: 'ans', id: th.id, ins: ['ちがう答え'] }); await st(C1, { act: 'open', id: th.id }); const c1 = last(C1, 'study_thread') || {};
                await st(A1, { act: 'ans', id: th.id, ins: ['H2O'] }); const own = last(A1, 'study_error') || {};
                await st(C1, { act: 'del', id: th.id }); const nd = last(C1, 'study_error') || {};
                await st(C1, { act: 'show', id: th.id }); const c2 = last(C1, 'study_thread') || {}; await st(C1, { act: 'ans', id: th.id, ins: ['H2O'] }); const late = last(C1, 'study_error') || {};
                await st(A1, { act: 'del', id: th.id }); await st(B1, { act: 'list' }); const L2 = last(B1, 'study_list') || {};
                ok(bad && th.mine && th.ans[0][0] === 'H2O' && /続けて/.test(fast.text) && it.q === '水は？' && !/H2O|ひみつ|水分子/.test(JSON.stringify(L) + o1) && c1.th.posts[0].text === null && c1.th.posts[0].ok === false && /自分の問題/.test(own.text) && /自分の投稿/.test(nd.text) && c2.th.ans && c2.th.note === 'ひみつ' && c2.th.posts[0].text === 'ちがう答え' && /答えを見た/.test(late.text) && !L2.list.some(x => x.id === th.id) && !/acc_s[abc]_/.test(JSON.stringify([L, c1, c2])),
                    '💬 勉強のみんなの問題: 答えは見るまで送らない・回答はかくす・自分の物だけ消せる・続けて投稿できない');
                A1.close(); B1.close(); C1.close();
            }
            // 💬 みんなの問題（2026-12-10）: 1回にいくつも・1問ずつ／まとめ・1人100問まで・編集・あとからまとめる・続けて解く・全部選ぶ問題
            {
                const tD = 'acc_sd_' + Date.now(), tE = 'acc_se_' + Date.now(), D1 = await client('Matome', tD), E1 = await client('Toku2', tE), st = async (w, o) => { w.send(JSON.stringify(Object.assign({ type: 'study' }, o))); await sleep(150); }; await sleep(200);
                const it = (q, a, o) => ({ q, a, o: o || '', note: '' }), many = Array.from({ length: 101 }, (_, k) => it('多い' + k, 'a'));
                await st(D1, { act: 'post', sj: 'art', items: many, title: 'たくさん', group: true }); const over = last(D1, 'study_error') || {};
                await st(D1, { act: 'post', sj: 'art', items: [it('赤と青をまぜると？', '紫'), it('ちがう', '')], group: false }); const bad2 = last(D1, 'study_error') || {};
                await st(D1, { act: 'post', sj: 'art', items: [it('赤と青をまぜると？', '紫'), it('白と黒をまぜると？', '灰色/グレー')], group: false }); const m1 = last(D1, 'study_thread') || {};
                await st(D1, { act: 'list' }); const mine = (last(D1, 'study_list').list || []).filter(x => x.mine);
                await st(D1, { act: 'edit', id: m1.th.id, sj: 'art', items: [it('三原色を2つ選ぶと？', 'シアン|マゼンタ', 'シアン|マゼンタ|緑|黒')] }); const ed = last(D1, 'study_thread') || {};
                await st(E1, { act: 'edit', id: m1.th.id, sj: 'art', items: [it('x', 'y')] }); const edNo = last(E1, 'study_error') || {};
                await st(D1, { act: 'merge', ids: mine.map(x => x.id), title: 'まぜる色' }); const mg = last(D1, 'study_thread') || {};
                await st(E1, { act: 'open', id: mg.th.id }); const eo = last(E1, 'study_thread') || {};
                await st(E1, { act: 'ans', id: mg.th.id, ins: ['紫'] }); const gAns = last(E1, 'study_error') || {};
                await st(E1, { act: 'quiz', sj: 'art' }); const qz = last(E1, 'study_quiz') || {}; await st(D1, { act: 'quiz', sj: 'art' }); const qzOwn = last(D1, 'study_quiz') || {}; await st(E1, { act: 'quiz', id: mg.th.id }); const qzOne = last(E1, 'study_quiz') || {};
                await st(E1, { act: 'delby', id: mg.th.id }); const dbNo = last(E1, 'study_error') || {};
                await st(D1, { act: 'list' }); const after = (last(D1, 'study_list').list || []).filter(x => x.mine);
                const o = { over: /100問/.test(over.text), bad2: /2問目/.test(bad2.text), split: m1.n === 2 && mine.length === 2 && !m1.th.group && Array.isArray(m1.th.raw),
                    edit: ed.edited && ed.th.items.length === 1 && ed.th.n === 2 && ed.th.opt.length === 4 && /自分の投稿/.test(edNo.text),
                    merge: mg.made && mg.th.group && mg.th.title === 'まぜる色' && mg.th.items.length === 2 && after.length === 1 && after[0].k === 2 && after[0].group,
                    hide: !eo.th.raw && eo.th.items.every(x => !x.ans) && !/灰色|グレー/.test(JSON.stringify(eo)) && /まとめ/.test(gAns.text),
                    quiz: qz.deck && qz.deck.length === 2 && qz.deck.some(x => x.a === 'シアン|マゼンタ') && qzOwn.deck && !qzOwn.deck.some(x => x.q === '白と黒をまぜると？') && qzOne.deck.length === 2 && qzOne.name === 'まぜる色',
                    staff: /権限/.test(dbNo.text) };
                await st(D1, { act: 'del', id: mg.th.id });
                ok(Object.values(o).every(Boolean), '💬 みんなの問題: いくつも投稿・1人100問・編集・まとめる・続けて解く・全部選ぶ ' + JSON.stringify(o));
                D1.close(); E1.close();
            }
            // 📊 アンケート: つないだとき まだの ものを 知らせる・えらべるのは 3つまで・1人1回・🛠 で 数が 見える（権限の ある人だけ）
            {
                const tokQ = 'acc_q_' + Date.now(), Q = await client('Anke', tokQ); await sleep(250);
                const st0 = last(Q, 'survey_state') || {};
                Q.send(JSON.stringify({ type: 'survey', id: 'fun1', picks: ['king', 'deep', 'colony', 'farm'] })); await sleep(200);
                const bad = last(Q, 'survey_res') || {};
                Q.send(JSON.stringify({ type: 'survey', id: 'fun1', picks: ['deep', 'colony', 'zzz'] })); await sleep(200);
                const good = last(Q, 'survey_res') || {};
                Q.send(JSON.stringify({ type: 'survey', id: 'fun1', picks: ['king'] })); await sleep(200);
                const S = ((await adm(M, 'survey')).survey || []).find(x => x.id === 'fun1') || {}, me = (S.recent || []).find(x => x.name === 'Anke');
                ok(Array.isArray(st0.done) && !st0.done.includes('fun1') && bad.ok === false && good.ok === true && S.n === 1 && S.count.deep === 1 && S.count.king === 0 && me && me.picks.join() === 'deep,colony' && !/acc_q_/.test(JSON.stringify(S)), '📊 アンケート: 3つまで・1人1回・🛠 で 数と 答えが 見える ' + JSON.stringify(S).slice(0, 300));
                Q.close(); await sleep(150); const Q2 = await client('Anke', tokQ); await sleep(250);
                ok(((last(Q2, 'survey_state') || {}).done || []).includes('fun1') && (await adm(N, 'survey')).ok === false, '📊 アンケート: 答えた人には もう 聞かない・結果は 権限の ある人だけ');
                Q2.close();
            }
            // 名前の変更・データ消去・アカウント消去・キック
            ok((await adm(M, 'rename', { pid: pN.pid, name: 'へんこう' })).ok && (last(N, 'adm_rename') || {}).name === 'へんこう', '開発者のツール: 名前を変えられる');
            ok((await adm(M, 'wipe', { pid: pN.pid })).ok && !!last(N, 'adm_wipe'), '開発者のツール: データ消去（本人の端末にも消すように知らせる）');
            N.send(JSON.stringify({ type: 'acct_create', name: 'けされる人', pass: 'pass1234' })); await sleep(250);
            {
                const pr = await adm(M, 'passreset', { pid: pN.pid }), np = (pr.pass || {}).pass;
                const Y = await client('Y', 'acc_y_' + Date.now()); await sleep(150);
                Y.send(JSON.stringify({ type: 'acct_login', name: 'けされる人', pass: 'pass1234' })); await sleep(250);
                const yOld = !last(Y, 'acct_ok');
                Y.send(JSON.stringify({ type: 'acct_login', name: 'けされる人', pass: np })); await sleep(250);
                const yNew = (last(Y, 'acct_ok') || {}).name === 'けされる人';
                const byN = (await adm(N, 'passreset', { pid: pM.pid })).ok === false;
                ok(pr.ok && /^[A-Za-z0-9]{8}$/.test(np || '') && yOld && yNew && byN, '🔑 管理者はアカウントのパスワードを新しくできる・前のパスワードは使えない ' + JSON.stringify({ ok: pr.ok, yOld, yNew, byN }));
                Y.close(); await sleep(100);
            }
            ok((await adm(M, 'acctdel', { pid: pN.pid })).ok && !!last(N, 'adm_acct_removed'), '開発者のツール: アカウントを消せる');
            const Z = await client('Z', 'acc_z_' + Date.now()); await sleep(150);
            Z.send(JSON.stringify({ type: 'acct_login', name: 'けされる人', pass: 'pass1234' })); await sleep(250);
            // 👤 ログインしたら、それまでのゲストの記録は消える（接続が切れても作り直さない）
            {
                const host = await client('Hostacc', 'acc_h_' + Date.now()); await sleep(150);
                host.send(JSON.stringify({ type: 'acct_create', name: 'ひきつぎ', pass: 'pass1234' })); await sleep(250);
                const G = await client('Guesty', 'acc_g_' + Date.now()); await sleep(150);
                G.send(JSON.stringify({ type: 'acct_login', name: 'ひきつぎ', pass: 'pass1234' })); await sleep(250);
                ok(!!last(G, 'acct_ok'), 'ゲストの端末がアカウントにログインできる');
                G.close(); await sleep(300);
                const L2 = await adm(M, 'list', { q: '' });
                ok(!L2.players.list.some(p => p.name === 'Guesty'), 'ログインしたら、それまでのゲストの記録は消える（接続が切れても作り直さない）');
                host.close();
            }
            ok(/ちがいます/.test((last(Z, 'acct_error') || {}).reason || ''), '消したアカウントにはログインできない');
            let closed = false; N.on('close', () => { closed = true; });
            ok((await adm(M, 'kick', { pid: pN.pid })).ok && !!last(N, 'adm_kicked'), '開発者のツール: キックできる');
            await sleep(500); ok(closed, 'キックされた人は接続が切れる');
            // チャットを消す
            const C = await client('Chatter', 'acc_c_' + Date.now()); await sleep(150);
            C.send(JSON.stringify({ type: 'lobby_chat', text: 'けしてね' })); await sleep(250);
            const cm = ((await adm(M, 'list')).chat || []).find(m => m.text === 'けしてね');
            ok(!!cm && (await adm(M, 'chatdel', { id: cm.id })).ok && ((last(C, 'lobby_chat_delete') || {}).ids || []).includes(cm.id), '開発者のツール: 全体チャットを消せる（みんなの画面からも）');
            [M, N, Z, C].forEach(w => w.close());
        }
        // ✏ 名前はかぶれない・「プレイヤー」は使えない／👤 プロフィール
        {
            const X = await client('Uniq', 'nm_x_' + Date.now()); await sleep(200);
            X.send(JSON.stringify({ type: 'acct_create', name: 'uniqacct', pass: 'pass1234' })); await sleep(250);
            const G0 = await client('Oldguest', 'nm_g_' + Date.now()); await sleep(200); G0.close(); await sleep(200); // 前にゲストで使っていた古い記録
            const Y = await client('ｕｎｉｑ', 'nm_y_' + Date.now()); await sleep(200);
            ok(/ほかの人が使っています/.test((last(Y, 'name_taken') || {}).reason || '') && !last(X, 'name_taken') && (last(X, 'name_ok') || {}).name === 'Uniq', '名前: アカウントのある人と同じ名前は使えない（全角・半角、大文字・小文字も同じとみなす）');
            Y.send(JSON.stringify({ type: 'register_player', name: 'Oldguest', token: 'nm_y3_' + Date.now() })); await sleep(200);
            ok((last(Y, 'name_ok') || {}).name === 'Oldguest', '名前: ゲストの古い記録と同じ名前は使える（自分の名前がふさがれない）');
            Y.send(JSON.stringify({ type: 'register_player', name: '', token: 'nm_y4_' + Date.now() })); Y.msgs = Y.msgs.filter(m => m.type !== 'name_taken'); await sleep(200);
            ok(!last(Y, 'name_taken'), '名前: 空のときは何も言わない（「プレイヤー」を代わりに使わない）');
            Y.send(JSON.stringify({ type: 'register_player', name: 'プレイヤー', token: 'nm_y2_' + Date.now() })); await sleep(200);
            ok(/使えません/.test((last(Y, 'name_taken') || {}).reason || ''), '名前: 「プレイヤー」は使えない');
            X.send(JSON.stringify({ type: 'score_report', total: 120, ver: 4, parts: { block: 120 }, prof: { ach: [3, 40], stars: 77, play: { block: 30 }, title: '見習い' } })); await sleep(250);
            Y.send(JSON.stringify({ type: 'profile_get', name: 'Uniq' })); await sleep(250);
            const pr = (last(Y, 'profile') || {}).p || {};
            ok(pr.name === 'Uniq' && pr.online && pr.score === 120 && pr.parts.block === 120 && pr.prof && pr.prof.ach[0] === 3 && pr.prof.play.block === 30 && pr.ranks.all.rank >= 1 && pr.me === false, '👤 プロフィール: 名前・オンライン・点・順位・実績・遊んだ分が見られる');
            Y.send(JSON.stringify({ type: 'profile_get', name: 'だれもいない名前' })); await sleep(200);
            ok(!!(last(Y, 'profile') || {}).error, '👤 プロフィール: いない人は「見つかりません」');
            [X, Y].forEach(w => w.close());
        }
        // 画面とサービスワーカーに版の番号
        const html = await (await fetch(base + '/')).text();
        const ver = (html.match(/name="app-version" content="([0-9a-f]+)"/) || [])[1];
        const sw = await (await fetch(base + '/sw.js')).text();
        ok(!!ver && html.includes('main.js?v=' + ver) && sw.includes(`'${ver}'`), '画面とサービスワーカーに同じ版の番号');
        { const a = (await fetch(base + '/main.js?v=' + ver)).headers.get('cache-control') || '', b = (await fetch(base + '/main.js?v=old')).headers.get('cache-control') || '', c = (await fetch(base + '/')).headers.get('cache-control') || '';
          ok(/immutable/.test(a) && /31536000/.test(a) && !/immutable/.test(b) && /no-cache/.test(c) && sw.includes('cacheFirst'), '📦 通信量: 今の版のファイルは1年覚える・古い版と画面は毎回たしかめる・サービスワーカーは覚えたものを先に使う ' + [a, b, c].join(' | ')); }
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
