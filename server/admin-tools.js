// =====================================================================
// 🛠 開発者のツール（2026-11-29）: プレイヤーの一覧・タイムアウト・キック・名前の変更・チャットを消す・
//    お知らせ・データ消去・アカウント消去・権限を渡す
//   権限（えらい順）:
//     owner … アカウント「管理者」（accounts.js の isAdmin）。全部できる。権限を渡せるのはこの人だけ
//     sub   … 副管理者。モデレーターのことに加えて、お知らせ・データ消去・アカウント消去
//     mod   … モデレーター。一覧を見る・タイムアウト・キック・名前の変更・チャットを1つ消す
//   権限はプレイヤーの記録（Store のユーザー）に role として残す。自分と同じかえらい人には何もできない
//   プレイヤーはサーバーの中の token ではなく、token から作った番号（pid）で指す（token はパスワードと同じなので外に出さない）
//   タイムアウト: 決めた時間、サイトにつながらない（muteUntil）。2026-12-10: 前はチャットだけ止めていた。つないでいる画面は切り、つなぎ直しも断る（onRegister）
//   📮 意見箱（2026-11-30）: だれでも { type: 'feedback', cat, text } を送れる。サーバーは Store の feedback に残し、
//     権限のある人（管理者・副管理者・モデレーター）がオンラインなら、すぐ { type: 'fb_new' } で届ける（個人チャットに出る）。
//     オフラインだった人には、次につないだとき（onRegister）に、まだ見ていない分を届ける（seen: 見た人の pid）。
//     30秒に1回・1日10回まで。🛠 の「📮 意見箱」タブで一覧（action 'fb'）・消す（'fbdel'・副管理者から）
//     🌟 良かった意見にスターを送る（2026-12-07・副管理者から）: action 'fbstar' { id, n }。書いた人の記録の gifts に入れて { type: 'star_gift', list } で届ける
//       （オフラインなら次につないだとき）。画面が受け取ると { type: 'gift_ok', id } → gifts から消す。2回もらわないように、画面も受け取った id を財布に残す
//   📊 アンケート（2026-12-06）: { type: 'survey', id, picks } で答える。1人（token）1回だけ。答えは その人の 記録の survey[id] に 残す。
//     つないだとき { type: 'survey_state', done: [答えた id] } を 送る（まだなら 画面が 1回だけ 聞く）。🛠 の「📊 アンケート」タブで 数（action 'survey'）
// =====================================================================
const crypto = require('crypto');
const WebSocket = require('ws');

const LEVEL = { owner: 3, sub: 2, mod: 1 };
const ROLE_JP = { owner: '管理者', sub: '副管理者', mod: 'モデレーター' };
const NEED = { survey: 1, rankself: 1, list: 1, timeout: 1, untimeout: 1, kick: 1, rename: 1, chatdel: 1, fb: 1, announce: 2, wipe: 2, acctdel: 2, chatclear: 2, fbdel: 2, fbstar: 2, role: 3, rankset: 3, mktest: 3, passreset: 3, worldvis: 3 };
//   🏆 rankset（管理者）: その人をランキングに出すか（show 出す・hide 出さない・auto ふつう＝権限のある人とテストは出さない）
//   🌍 worldvis（管理者）: 世界を公開・非公開にする。非公開の世界は、管理者にだけ一覧に出る（hub.js）。みんなに world_vis で知らせる
//   🔑 passreset（管理者）: その人のパスワードを新しくして返す（今のパスワードは scrypt で保存しているので見られない）
//   🧪 mktest（管理者）: テストアカウントを作る（名前とパスワードを返す）。使い捨て: だれもつないでいなくなって10分たつか、作って24時間で消す
const TEST_IDLE_MS = +process.env.TEST_IDLE_MS || 10 * 60 * 1000, TEST_MAX_MS = 24 * 3600 * 1000, TEST_SWEEP_MS = +process.env.TEST_SWEEP_MS || 60 * 1000; // （テストでは短くする）
const FB_CAT = { bug: '🐞 不具合', idea: '💡 要望', review: '⭐ レビュー', other: '💬 その他' };
const STAR_MAX = 100000; // 🌟 1回に送れるスター
const FB_MAX = 300, FB_GAP_MS = 30000, FB_PER_DAY = 10;
// 📊 アンケート（id → 何こまで えらべるか・えらべるもの）。画面（client/survey.js）と そろえる
const WORLDS_HIDDEN = ['inamu', 'wasure']; // 🌍 はじめから非公開の世界。2026-12-10 🪢 わすれ野も（管理者だけ）。公開にしたものは shown に入る
const SURVEYS = { fun1: { q: 'どの世界が おもしろい？', max: 3, opts: ['king', 'farm', 'colony', 'deep', 'shogi', 'chess', 'mahjong', 'reversi', 'block', 'rhythm'] } };

module.exports = function createAdminTools({ Store, Accounts, sockets, scoreOf, startElo, chat, onlineChanged }) {
    const send = (ws, o) => { try { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(o)); } catch (e) {} };
    const pidOf = t => crypto.createHash('sha256').update('pid:' + t).digest('hex').slice(0, 16);
    const log = [];      // してきたこと（新しい順・100件まで。サーバーを止めると消える）
    const roleOfToken = t => { const d = t && Store.getUser(t); return d && LEVEL[d.role] && d.role !== 'owner' ? d.role : null; };
    function roleOf(ws) { if (Accounts.isAdmin(ws)) return 'owner'; return roleOfToken(ws.userToken); }
    const isOwnerToken = t => Accounts.isAdminToken(t);
    const levelOfToken = t => isOwnerToken(t) ? 3 : (LEVEL[roleOfToken(t)] || 0);
    const socketsOf = t => [...sockets()].filter(w => w.userToken === t && w.readyState === WebSocket.OPEN);
    const tokenOf = pid => { for (const t of Store.users.keys()) if (pidOf(t) === pid) return t; return null; };
    const muteLeft = t => { const d = t && Store.getUser(t); return d && d.muteUntil > Date.now() ? d.muteUntil - Date.now() : 0; };
    const fmtLeft = ms => ms >= 86400000 ? `${Math.ceil(ms / 86400000)}日` : ms >= 3600000 ? `${Math.ceil(ms / 3600000)}時間` : `${Math.ceil(ms / 60000)}分`;

    // 非公開 = 保存した hidden ＋ はじめから非公開で、まだ公開にしていないもの（あとから足した世界も、保存した一覧に入っていなくても非公開になる）
    const shownWorlds = () => { const w = Store.getWorlds(); if (!w) return []; if (Array.isArray(w.shown)) return w.shown.slice(); return w.hidden.includes('inamu') ? [] : ['inamu']; }; // shown のない古い保存: いなむーを公開にしていたなら、それは公開のまま
    const hiddenWorlds = () => { const w = Store.getWorlds(), sh = shownWorlds(); return [...new Set((w ? w.hidden : []).concat(WORLDS_HIDDEN.filter(x => !sh.includes(x))))]; };
    const tellWorlds = ws => { const o = { type: 'world_vis', hidden: hiddenWorlds() }; if (ws) send(ws, o); else for (const w of sockets()) send(w, o); };
    // 一覧（オンラインの人が先・あとは来た順）。q は名前・アカウント名で探す
    function listPlayers(q) {
        const online = new Map();
        for (const w of sockets()) if (w.userToken && w.readyState === WebSocket.OPEN) online.set(w.userToken, (online.get(w.userToken) || 0) + 1);
        q = String(q || '').normalize('NFKC').toLowerCase().trim();
        const out = [];
        for (const [t, d] of Store.users) {
            const name = d.name || 'ゲスト', acct = d.account ? d.account.name : '';
            if (q && !name.normalize('NFKC').toLowerCase().includes(q) && !acct.normalize('NFKC').toLowerCase().includes(q)) continue;
            out.push({ pid: pidOf(t), name, acct, online: online.get(t) || 0, lastSeen: d.lastSeen || 0, score: scoreOf(d, 'all'), elo: typeof d.elo === 'number' ? d.elo : startElo, role: isOwnerToken(t) ? 'owner' : roleOfToken(t), mute: muteLeft(t) ? d.muteUntil : 0, cloud: !!d.cloud, test: !!d.test, rankShow: d.rankShow || 'auto' });
        }
        out.sort((a, b) => (b.online > 0) - (a.online > 0) || b.lastSeen - a.lastSeen);
        return { total: out.length, list: out.slice(0, 200) };
    }
    function reply(ws, ok, text, extra) { send(ws, Object.assign({ type: 'adm_res', ok: !!ok, text }, extra || {})); }
    function record(ws, what) {
        log.unshift({ at: Date.now(), by: ws.playerName || '？', what });
        if (log.length > 100) log.length = 100;
        console.log(`[開発者ツール] ${ws.playerName}: ${what}`);
    }
    function tellRole(t) { const r = levelOfToken(t) === 3 ? 'owner' : roleOfToken(t); socketsOf(t).forEach(w => send(w, { type: 'adm_role', role: r || null })); }

    function handle(ws, data) {
        if (data.type !== 'adm') return false;
        const role = roleOf(ws), lv = LEVEL[role] || 0, act = String(data.action || '');
        if (!lv) { reply(ws, false, '開発者のツールを使う権限がありません。'); return true; }
        if (!NEED[act]) { reply(ws, false, 'そのことはできません。'); return true; }
        if (lv < NEED[act]) { reply(ws, false, `「${ROLE_JP[role]}」はこれを使えません。`); return true; }
        if (act === 'list') { reply(ws, true, '', Object.assign({ rankSelf: ((Store.getUser(ws.userToken) || {}).rankShow === 'show') ? 'show' : 'hide', players: listPlayers(data.q), chat: chat.get().slice(-60).map(m => ({ id: m.id, name: m.name, text: m.text, time: m.time })), log: log.slice(0, 40), role }, {})); return true; }
        if (act === 'announce') {
            const text = String(data.text || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 1000);
            if (!text) { reply(ws, false, 'お知らせの文を入れてください。'); return true; }
            chat.announce(text); record(ws, `お知らせ「${text}」`); reply(ws, true, 'お知らせを出しました。'); return true;
        }
        if (act === 'chatdel') {
            const n = chat.remove(m => m.id === data.id);
            if (n) record(ws, 'チャットを1つ消した'); reply(ws, n > 0, n ? 'チャットを消しました。' : 'そのチャットはもうありません。'); return true;
        }
        if (act === 'survey') { reply(ws, true, '', { survey: surveyStats() }); return true; }
        if (act === 'fb') { reply(ws, true, '', { fb: Store.getFeedback().slice(-100).reverse().map(fbOut) }); return true; }
        if (act === 'fbdel') {
            const list = Store.getFeedback(), n = list.length, next = list.filter(i => i.id !== data.id);
            if (next.length !== n) { Store.setFeedback(next); record(ws, '意見箱の意見を1つ消した'); }
            reply(ws, next.length !== n, next.length !== n ? '意見を消しました。' : 'その意見はもうありません。'); return true;
        }
        if (act === 'fbstar') {
            const list = Store.getFeedback(), it = list.find(i => i.id === data.id), n = Number(data.n);
            if (!it) { reply(ws, false, 'その意見はもうありません。'); return true; }
            if (!Number.isInteger(n) || n < 1 || n > STAR_MAX) { reply(ws, false, `スターの数は1〜${STAR_MAX.toLocaleString()}で入れてください。`); return true; }
            const t = tokenOf(it.pid), d = t && Store.getUser(t);
            if (!d) { reply(ws, false, '書いた人の記録がもうありません。'); return true; }
            if (t === ws.userToken) { reply(ws, false, '自分の意見には送れません。'); return true; }
            const g = { id: 'g' + Date.now().toString(36) + crypto.randomBytes(4).toString('hex'), n, text: it.text.slice(0, 1000), at: Date.now() };
            d.gifts = (Array.isArray(d.gifts) ? d.gifts : []).concat([g]).slice(-50); Store.setUser(t, d);
            it.star = (it.star || 0) + n; Store.setFeedback(list);
            socketsOf(t).forEach(w => send(w, { type: 'star_gift', list: [g] }));
            record(ws, `「${it.name}」の意見にスターを${n}送った`); reply(ws, true, `「${it.name}」に🌟${n.toLocaleString()}を送りました。`, { star: { id: it.id, n: it.star } }); return true;
        }
        // 🏆 権限のある人は、自分をランキングに出すか決められる（ふつうは出ない）
        if (act === 'rankself') {
            const d = Store.getUser(ws.userToken); if (!d) { reply(ws, false, '記録が見つかりません。'); return true; }
            if (data.mode === 'show') d.rankShow = 'show'; else delete d.rankShow;
            Store.setUser(ws.userToken, d); onlineChanged(); record(ws, `自分をランキングに${data.mode === 'show' ? '出す' : '出さない'}`);
            reply(ws, true, `自分をランキングに${data.mode === 'show' ? '出す' : '出さない'}にしました。`, { rankSelf: data.mode === 'show' ? 'show' : 'hide' }); return true;
        }
        if (act === 'mktest') {
            const r = Accounts.createTest(); record(ws, `テストアカウント「${r.name}」を作った`);
            reply(ws, true, `🧪 テストアカウントを作りました。ログイン名「${r.name}」・パスワード「${r.pass}」（使い捨て: だれも使わなくなって10分か、24時間で消えます）`, { test: { name: r.name, pass: r.pass } }); return true;
        }
        if (act === 'worldvis') {
            const id = String(data.id || '');
            if (!/^[a-z]{2,12}$/.test(id)) { reply(ws, false, 'その世界は見つかりません。'); return true; }
            let L = hiddenWorlds().filter(x => x !== id); if (data.hide) L.push(id); L = L.slice(-40);
            let sh = shownWorlds().filter(x => x !== id); if (!data.hide && WORLDS_HIDDEN.includes(id)) sh.push(id);
            Store.setWorlds({ hidden: L, shown: sh }); tellWorlds();
            const nm = String(data.name || id).slice(0, 20);
            record(ws, `「${nm}」を${data.hide ? '非公開' : '公開'}に`); reply(ws, true, `「${nm}」を${data.hide ? '非公開' : '公開'}にしました。`, { worlds: L }); return true;
        }
        if (act === 'chatclear') { const n = chat.remove(() => true); record(ws, `チャットを全部消した（${n}件）`); reply(ws, true, `チャットを${n}件消しました。`); return true; }
        // ここからは、だれか1人にすること
        const t = tokenOf(String(data.pid || ''));
        const d = t && Store.getUser(t);
        if (!d) { reply(ws, false, 'そのプレイヤーが見つかりません。'); return true; }
        const who = d.name || 'ゲスト';
        if (t === ws.userToken && act !== 'list') { reply(ws, false, '自分にはできません。'); return true; }
        if (levelOfToken(t) >= lv) { reply(ws, false, `「${who}」は${ROLE_JP[levelOfToken(t) === 3 ? 'owner' : roleOfToken(t)]}なので、できません。`); return true; }
        switch (act) {
            case 'timeout': {
                const min = Math.max(1, Math.min(60 * 24 * 30, Math.floor(Number(data.min) || 0)));
                d.muteUntil = Date.now() + min * 60000; Store.setUser(t, d);
                socketsOf(t).forEach(w => cutOff(w, d.muteUntil));
                record(ws, `「${who}」を${fmtLeft(min * 60000)}タイムアウト`); reply(ws, true, `「${who}」を${fmtLeft(min * 60000)}タイムアウトにしました。その間はサイトにつながりません。`); break;
            }
            case 'untimeout': d.muteUntil = 0; Store.setUser(t, d); socketsOf(t).forEach(w => send(w, { type: 'adm_notice', text: '✅ チャットがまた書けるようになりました。' })); record(ws, `「${who}」のタイムアウトを解除`); reply(ws, true, `「${who}」のタイムアウトを解除しました。`); break;
            case 'kick': {
                const list = socketsOf(t);
                list.forEach(w => { send(w, { type: 'adm_kicked', text: '🚪 開発者に、サーバーとの接続を切られました。少したってから、つなぎ直します。' }); setTimeout(() => { try { w.close(4001, 'kick'); } catch (e) {} }, 200); });
                record(ws, `「${who}」をキック`); reply(ws, list.length > 0, list.length ? `「${who}」の接続を切りました（${list.length}つ）。` : `「${who}」はオンラインではありません。`); break;
            }
            case 'rename': {
                const name = String(data.name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);
                if (!name) { reply(ws, false, '新しい名前を入れてください。'); break; }
                d.name = name; Store.setUser(t, d);
                socketsOf(t).forEach(w => { w.playerName = name; send(w, { type: 'adm_rename', name }); });
                onlineChanged(); record(ws, `「${who}」の名前を「${name}」に`); reply(ws, true, `名前を「${name}」にしました。`); break;
            }
            case 'wipe': {
                // サーバーの記録（点・レート・保存した記録）を消し、その人の端末の記録も消す（オフラインなら、次につないだとき）
                d.cloud = null; d.score = null; delete d.gifts; d.elo = startElo; d.ratedGames = 0; d.wins = 0; d.losses = 0; d.deck = null; d.discoveredChimeras = [];
                const on = socketsOf(t);
                d.wipePending = !on.length; Store.setUser(t, d);
                on.forEach(w => send(w, { type: 'adm_wipe' }));
                onlineChanged(); record(ws, `「${who}」のデータを消去`); reply(ws, true, `「${who}」のデータを消しました。` + (on.length ? '' : '（その人の端末の記録は、次につないだときに消えます）')); break;
            }
            case 'acctdel': {
                if (!d.account) { reply(ws, false, `「${who}」はアカウントを作っていません。`); break; }
                const an = d.account.name;
                delete d.account; d.cloud = null;
                const on = socketsOf(t);
                d.acctRemoved = !on.length; Store.setUser(t, d);
                Accounts.forget(t);
                on.forEach(w => send(w, { type: 'adm_acct_removed', name: an }));
                record(ws, `アカウント「${an}」を消去`); reply(ws, true, `アカウント「${an}」を消しました（この名前とパスワードではログインできません）。`); break;
            }
            case 'passreset': {
                if (!d.account) { reply(ws, false, `「${who}」はアカウントを作っていません。`); break; }
                const an = d.account.name, pass = Accounts.resetPass(t);
                if (!pass) { reply(ws, false, 'このアカウントはできません。'); break; }
                record(ws, `アカウント「${an}」のパスワードを新しくした`);
                reply(ws, true, `アカウント「${an}」の新しいパスワードは「${pass}」です。`, { pass: { name: an, pass } }); break;
            }
            case 'rankset': {
                const m = ['show', 'hide'].includes(data.mode) ? data.mode : null;
                if (m) d.rankShow = m; else delete d.rankShow;
                Store.setUser(t, d); onlineChanged();
                record(ws, `「${who}」のランキング: ${m === 'show' ? '出す' : m === 'hide' ? '出さない' : 'ふつう'}`); reply(ws, true, `「${who}」をランキングに${m === 'show' ? '出す' : m === 'hide' ? '出さない' : 'ふつう（権限・テストなら出さない）'}にしました。`); break;
            }
            case 'role': {
                const r = data.role === 'sub' || data.role === 'mod' ? data.role : null;
                if (r) d.role = r; else delete d.role;
                Store.setUser(t, d); tellRole(t);
                socketsOf(t).forEach(w => send(w, { type: 'adm_notice', text: r ? `🛠 「${ROLE_JP[r]}」になりました。左上の☰にある「🛠 開発者のツール」から使えます。` : '🛠 開発者のツールの権限がなくなりました。' }));
                record(ws, `「${who}」を${r ? ROLE_JP[r] : '権限なし'}に`); reply(ws, true, `「${who}」を${r ? '「' + ROLE_JP[r] + '」' : '権限なし'}にしました。`); break;
            }
        }
        return true;
    }
    // ---------------- 📮 意見箱 ----------------
    const fbOut = i => ({ id: i.id, at: i.at, name: i.name, pid: i.pid, from: i.from, cat: i.cat, catJp: FB_CAT[i.cat] || FB_CAT.other, text: i.text, star: i.star || 0 });
    // 権限のある人に届ける（見たことにする）
    function fbDeliver(w, item, late) {
        const me = pidOf(w.userToken);
        send(w, { type: 'fb_new', item: fbOut(item), late: !!late });
        if (!item.seen.includes(me)) item.seen.push(me);
    }
    function feedback(ws, data) {
        if (data.type === 'gift_ok') { // 🌟 受け取った → もう届けない
            const t = ws.userToken, d = t && Store.getUser(t);
            if (d && Array.isArray(d.gifts) && d.gifts.some(g => g.id === data.id)) { d.gifts = d.gifts.filter(g => g.id !== data.id); if (!d.gifts.length) delete d.gifts; Store.setUser(t, d); }
            return true;
        }
        if (data.type !== 'feedback') return false;
        const t = ws.userToken, d = t && Store.getUser(t);
        const no = text => { send(ws, { type: 'fb_res', ok: false, text }); return true; };
        if (!d) return no('サーバーにつながってから送ってください。');
        const text = String(data.text || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, 5000); // 📮 5000文字まで（2026-12-03）
        if (text.length < 2) return no('意見を書いてください。');
        const now = Date.now(), day = new Date(now + 9 * 3600000).toISOString().slice(0, 10);
        if (ws.lastFb && now - ws.lastFb < FB_GAP_MS) return no('続けて送れません。少し待ってください。');
        if (!d.fb || d.fb.day !== day) d.fb = { day, n: 0 };
        if (d.fb.n >= FB_PER_DAY) return no(`1日に${FB_PER_DAY}回まで送れます。また明日送ってください。`);
        ws.lastFb = now; d.fb.n++; Store.setUser(t, d);
        const item = { id: now.toString(36) + crypto.randomBytes(3).toString('hex'), at: now, name: ws.playerName || 'ゲスト', pid: pidOf(t), from: ws.playerId, cat: FB_CAT[data.cat] ? data.cat : 'other', text, seen: [] };
        let n = 0;
        for (const w of sockets()) if (w !== ws && w.readyState === WebSocket.OPEN && w.userToken && roleOf(w)) { fbDeliver(w, item); n++; }
        const list = Store.getFeedback().concat([item]);
        Store.setFeedback(list.length > FB_MAX ? list.slice(-FB_MAX) : list);
        console.log(`[意見箱] ${item.name}: ${FB_CAT[item.cat]} ${text.slice(0, 60)}`);
        send(ws, { type: 'fb_res', ok: true, text: '📮 送りました。ありがとう！' + (n ? '' : '（管理する人が次に来たときに届きます）') });
        return true;
    }

    // ---------------- 📊 アンケート ----------------
    function survey(ws, data) {
        if (data.type !== 'survey') return false;
        const t = ws.userToken, d = t && Store.getUser(t), S = SURVEYS[data.id];
        const res = (ok, text) => { send(ws, { type: 'survey_res', ok, id: String(data.id || ''), text }); return true; };
        if (!d) return res(false, 'サーバーに つながってから 送ってください。');
        if (!S) return res(false, 'その アンケートは ありません。');
        const picks = [...new Set(Array.isArray(data.picks) ? data.picks.map(String) : [])].filter(k => S.opts.includes(k));
        if (!picks.length || picks.length > S.max) return res(false, `1〜${S.max}こ えらんでください。`);
        d.survey = d.survey || {};
        if (d.survey[data.id]) return res(true, 'もう 答えています。ありがとう！');
        d.survey[data.id] = { picks, at: Date.now() }; Store.setUser(t, d);
        console.log(`[アンケート] ${ws.playerName || 'ゲスト'}: ${data.id} ${picks.join(',')}`);
        return res(true, '📊 送りました。ありがとう！');
    }
    function surveyStats() {
        const out = [];
        for (const id in SURVEYS) {
            const S = SURVEYS[id], count = {}, recent = []; let n = 0;
            S.opts.forEach(k => { count[k] = 0; });
            for (const [t, d] of Store.users) { const a = d && d.survey && d.survey[id]; if (!a) continue; n++; a.picks.forEach(k => { if (k in count) count[k]++; }); recent.push({ name: d.name || 'ゲスト', pid: pidOf(t), picks: a.picks, at: a.at }); }
            recent.sort((a, b) => b.at - a.at);
            out.push({ id, q: S.q, max: S.max, n, count, recent: recent.slice(0, 50) });
        }
        return out;
    }
    // つないだとき: 権限を知らせる・オフラインの間に消されたものを片づける・まだ見ていない意見を届ける
    // ⏳ タイムアウト中の人の接続を切る（画面は、あけるまでつなぎ直さない）
    function cutOff(w, until) { send(w, { type: 'adm_timeout', until }); setTimeout(() => { try { w.close(4003, 'timeout'); } catch (e) {} }, 200); }
    function onRegister(ws) {
        const t = ws.userToken;
        const left = t ? muteLeft(t) : 0; if (left) { cutOff(ws, Date.now() + left); return false; }
        tellWorlds(ws);
        if (!t) return;
        const r = roleOf(ws); if (r) send(ws, { type: 'adm_role', role: r });
        if (r) {
            const me = pidOf(t), list = Store.getFeedback(), unseen = list.filter(i => !i.seen.includes(me) && i.pid !== me).slice(-30);
            if (unseen.length) { unseen.forEach(i => fbDeliver(ws, i, true)); Store.setFeedback(list); }
        }
        const d = Store.getUser(t); if (!d) return;
        send(ws, { type: 'survey_state', done: Object.keys(d.survey || {}) }); // 📊 まだ 答えていない アンケートは 画面が 1回 聞く
        if (Array.isArray(d.gifts) && d.gifts.length && !d.wipePending) send(ws, { type: 'star_gift', list: d.gifts }); // 🌟
        if (d.wipePending) { d.wipePending = false; Store.setUser(t, d); send(ws, { type: 'adm_wipe' }); }
        if (d.acctRemoved) { d.acctRemoved = false; Store.setUser(t, d); send(ws, { type: 'adm_acct_removed' }); }
    }
    // 🧪 テストアカウントの片づけ: だれもつないでいない時間が10分をこえた・作って24時間たった → 消す
    function sweepTests() {
        const now = Date.now(), on = new Set();
        for (const w of sockets()) if (w.userToken && w.readyState === WebSocket.OPEN) on.add(w.userToken);
        for (const [t, d] of [...Store.users]) {
            if (!d || !d.test) continue;
            const idle = on.has(t) ? 0 : now - Math.max(d.test.at || 0, d.lastSeen || 0);
            if (now - (d.test.at || 0) > TEST_MAX_MS || idle > TEST_IDLE_MS) {
                socketsOf(t).forEach(w => { send(w, { type: 'adm_kicked', text: '🧪 テストアカウントの時間が終わりました。' }); try { w.close(4002, 'test'); } catch (e) {} });
                Accounts.forget(t); Store.deleteUser(t);
                console.log('[テストアカウント] 消しました', d.account ? d.account.name : t);
            }
        }
    }
    setInterval(sweepTests, TEST_SWEEP_MS).unref();
    // チャット・個人チャットが書けないとき、その理由
    function muted(ws) { const ms = muteLeft(ws.userToken); return ms ? `タイムアウト中なので、チャットは書けません。あと${fmtLeft(ms)}` : null; }
    return { handle, feedback, survey, onRegister, muted, roleOf, sweepTests, _pidOf: pidOf };
};
