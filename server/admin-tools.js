// =====================================================================
// 🛠 開発者のツール（2026-11-29）: プレイヤーの一覧・タイムアウト・キック・名前の変更・チャットを消す・
//    お知らせ・データ消去・アカウント消去・権限を渡す
//   権限（えらい順）:
//     owner … アカウント「管理者」（accounts.js の isAdmin）。全部できる。権限を渡せるのはこの人だけ
//     sub   … 副管理者。モデレーターのことに加えて、お知らせ・データ消去・アカウント消去
//     mod   … モデレーター。一覧を見る・タイムアウト・キック・名前の変更・チャットを1つ消す
//   権限はプレイヤーの記録（Store のユーザー）に role として残す。自分と同じかえらい人には何もできない
//   プレイヤーはサーバーの中の token ではなく、token から作った番号（pid）で指す（token はパスワードと同じなので外に出さない）
//   タイムアウト: 決めた時間、全体チャットと個人チャットに書けない（muteUntil）。ゲームは遊べる
// =====================================================================
const crypto = require('crypto');
const WebSocket = require('ws');

const LEVEL = { owner: 3, sub: 2, mod: 1 };
const ROLE_JP = { owner: '管理者', sub: '副管理者', mod: 'モデレーター' };
const NEED = { list: 1, timeout: 1, untimeout: 1, kick: 1, rename: 1, chatdel: 1, announce: 2, wipe: 2, acctdel: 2, chatclear: 2, role: 3 };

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

    // 一覧（オンラインの人が先・あとは来た順）。q は名前・アカウント名で探す
    function listPlayers(q) {
        const online = new Map();
        for (const w of sockets()) if (w.userToken && w.readyState === WebSocket.OPEN) online.set(w.userToken, (online.get(w.userToken) || 0) + 1);
        q = String(q || '').normalize('NFKC').toLowerCase().trim();
        const out = [];
        for (const [t, d] of Store.users) {
            const name = d.name || 'ゲスト', acct = d.account ? d.account.name : '';
            if (q && !name.normalize('NFKC').toLowerCase().includes(q) && !acct.normalize('NFKC').toLowerCase().includes(q)) continue;
            out.push({ pid: pidOf(t), name, acct, online: online.get(t) || 0, lastSeen: d.lastSeen || 0, score: scoreOf(d, 'all'), elo: typeof d.elo === 'number' ? d.elo : startElo, role: isOwnerToken(t) ? 'owner' : roleOfToken(t), mute: muteLeft(t) ? d.muteUntil : 0, cloud: !!d.cloud });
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
        if (act === 'list') { reply(ws, true, '', Object.assign({ players: listPlayers(data.q), chat: chat.get().slice(-60).map(m => ({ id: m.id, name: m.name, text: m.text, time: m.time })), log: log.slice(0, 40), role }, {})); return true; }
        if (act === 'announce') {
            const text = String(data.text || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200);
            if (!text) { reply(ws, false, 'お知らせの文を入れてください。'); return true; }
            chat.announce(text); record(ws, `お知らせ「${text}」`); reply(ws, true, 'お知らせを出しました。'); return true;
        }
        if (act === 'chatdel') {
            const n = chat.remove(m => m.id === data.id);
            if (n) record(ws, 'チャットを1つ消した'); reply(ws, n > 0, n ? 'チャットを消しました。' : 'そのチャットはもうありません。'); return true;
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
                socketsOf(t).forEach(w => send(w, { type: 'adm_notice', text: `⏳ 開発者に、${fmtLeft(min * 60000)}チャットを止められました。` }));
                record(ws, `「${who}」を${fmtLeft(min * 60000)}タイムアウト`); reply(ws, true, `「${who}」を${fmtLeft(min * 60000)}タイムアウトにしました（チャットが書けません）。`); break;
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
                d.cloud = null; d.score = null; d.elo = startElo; d.ratedGames = 0; d.wins = 0; d.losses = 0; d.deck = null; d.discoveredChimeras = [];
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
            case 'role': {
                const r = data.role === 'sub' || data.role === 'mod' ? data.role : null;
                if (r) d.role = r; else delete d.role;
                Store.setUser(t, d); tellRole(t);
                socketsOf(t).forEach(w => send(w, { type: 'adm_notice', text: r ? `🛠 「${ROLE_JP[r]}」になりました。左下の🛠から開発者のツールが使えます。` : '🛠 開発者のツールの権限がなくなりました。' }));
                record(ws, `「${who}」を${r ? ROLE_JP[r] : '権限なし'}に`); reply(ws, true, `「${who}」を${r ? '「' + ROLE_JP[r] + '」' : '権限なし'}にしました。`); break;
            }
        }
        return true;
    }
    // つないだとき: 権限を知らせる・オフラインの間に消されたものを片づける
    function onRegister(ws) {
        const t = ws.userToken; if (!t) return;
        const r = roleOf(ws); if (r) send(ws, { type: 'adm_role', role: r });
        const d = Store.getUser(t); if (!d) return;
        if (d.wipePending) { d.wipePending = false; Store.setUser(t, d); send(ws, { type: 'adm_wipe' }); }
        if (d.acctRemoved) { d.acctRemoved = false; Store.setUser(t, d); send(ws, { type: 'adm_acct_removed' }); }
    }
    // チャット・個人チャットが書けないとき、その理由
    function muted(ws) { const ms = muteLeft(ws.userToken); return ms ? `タイムアウト中なので、チャットは書けません（あと${fmtLeft(ms)}）。` : null; }
    return { handle, onRegister, muted, roleOf, _pidOf: pidOf };
};
