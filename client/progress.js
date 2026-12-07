// ===============================================================
// 🏅 実績・称号（デイリーミッションは meta.js に移した）・👑 ボスラッシュ・🎉 イベント戦の画面（2026-11-21）
//   - 記録は自分の端末（localStorage）だけに保存する（サーバーには送らない）
//   - 練習場の試合は数えない
//   main.js のあとに読み込む（gameState・startBotMatch などを使う）
// ===============================================================
const PROGRESS_KEYS = { stats: 'inamu_stats', ach: 'inamu_achievements', missions: 'inamu_missions' };

// 実績: [ID, 名前, 説明, 条件(記録S, 今の試合m)]
const ACHIEVEMENTS = [
    ['first_game', 'はじめの一歩', '初めて試合をする', S => S.games >= 1],
    ['first_win', '初勝利', '初めて勝つ', S => S.wins >= 1],
    ['online', 'オンラインデビュー', 'オンライン対戦をする', S => S.online >= 1],
    ['online10', 'オンラインの常連', 'オンライン対戦で10回勝つ', S => S.onlineWins >= 10],
    ['merge1', '合成デビュー', '初めて合成する', S => S.merges >= 1],
    ['merge100', '合成マスター', '合成を100回する', S => S.merges >= 100],
    ['secret1', 'シークレット発見', 'シークレットを1体見つける', () => Progress.discovered() >= 1],
    ['secret10', '図鑑コレクター', 'シークレットを10体見つける', () => Progress.discovered() >= 10],
    ['secretAll', '図鑑マスター', 'シークレットを全部見つける', () => Progress.discovered() >= Progress.totalSecrets()],
    ['final', '？？？', 'シークレットどうしを合成して「？？？」を作る', S => S.finals >= 1],
    ['throw50', 'コーラ投手', 'コーラを50回投げる', S => S.throws >= 50],
    ['kill500', '破壊王', '敵のユニットを500体たおす', S => S.kills >= 500],
    ['cpu3', 'CPUハンター', '「難しい」のCPUに勝つ', S => S.cpuBest >= 3],
    ['cpu5', '鬼退治', '「鬼」のCPUに勝つ', S => S.cpuBest >= 5],
    ['cpu8', '魔王討伐', '「魔王」のCPUに勝つ', S => S.cpuBest >= 8],
    ['cpu10', '無限の先へ', '「無限」のCPUに勝つ', S => S.cpuBest >= 10],
    ['streak3', '3連勝', '3回続けて勝つ（練習場以外）', S => S.bestStreak >= 3],
    ['fast', '速攻', '準備時間のあと1分以内に勝つ', (S, m) => m && m.win && m.sec <= 60],
    ['wall', '鉄壁', '本体のダメージ200以下で勝つ', (S, m) => m && m.win && m.taken <= 200],
    ['comeback', '大逆転', '本体のHPが1割を切ってから勝つ', (S, m) => m && m.win && m.minHp <= 0.1],
    ['sudden', 'サドンデスの勝者', 'サドンデスで勝つ', (S, m) => m && m.win && m.sudden],
    ['many', '大量召喚', '1試合でユニットを50体置く', (S, m) => m && m.placed >= 50],
    ['event', 'イベント参加', 'イベント戦（週替わりルール）で勝つ', S => S.eventWins >= 1],
    ['boss5', '5人抜き', 'ボスラッシュで5人抜く', S => S.bossBest >= 5],
    ['boss10', 'ボスラッシュ制覇', 'ボスラッシュで10人全員に勝つ', S => S.bossBest >= 10],
    ['mission10', 'ミッション達成', 'ミッション（デイリー・ウィークリー）を合わせて10個クリアする', S => S.missionsDone >= 10],
    // 🏅 2026-11-29 に20こ追加（5番目は★の数）
    ['games50', '試合の常連', '合わせて50試合する（練習場以外）', S => S.games >= 50, 2],
    ['games300', '歴戦の勇者', '合わせて300試合する', S => S.games >= 300, 4],
    ['wins30', '30勝', '合わせて30回勝つ', S => S.wins >= 30, 2],
    ['wins100', '100勝', '合わせて100回勝つ', S => S.wins >= 100, 3],
    ['online50', 'オンラインの住人', 'オンライン対戦を50回する', S => S.online >= 50, 3],
    ['onwin50', 'オンラインの覇者', 'オンライン対戦で50回勝つ', S => S.onlineWins >= 50, 4],
    ['merge1000', '合成の達人', '合成を1000回する', S => S.merges >= 1000, 3],
    ['merge5000', '合成の神', '合成を5000回する', S => S.merges >= 5000, 4],
    ['throw500', 'コーラの名投手', 'コーラを500回投げる', S => S.throws >= 500, 2],
    ['throw3000', 'コーラの神', 'コーラを3000回投げる', S => S.throws >= 3000, 4],
    ['kill5000', '破壊神', '敵のユニットを5000体たおす', S => S.kills >= 5000, 3],
    ['kill30000', '終末の王', '敵のユニットを30000体たおす', S => S.kills >= 30000, 4],
    ['placed1000', '大軍の将', 'ユニットを合わせて1000体置く', S => S.placed >= 1000, 2],
    ['placed10000', '無限の軍勢', 'ユニットを合わせて10000体置く', S => S.placed >= 10000, 4],
    ['streak5', '5連勝', '5回続けて勝つ（練習場以外）', S => S.bestStreak >= 5, 3],
    ['streak10', '10連勝', '10回続けて勝つ（練習場以外）', S => S.bestStreak >= 10, 4],
    ['event10', 'イベントの常連', 'イベント戦で10回勝つ', S => S.eventWins >= 10, 3],
    ['final10', '？？？の主', '「？？？」を10回作る', S => S.finals >= 10, 4],
    ['secret20', '図鑑の旅人', 'シークレットを20体見つける', () => Progress.discovered() >= Math.min(20, Progress.totalSecrets()), 3],
    ['mission50', 'ミッションの達人', 'ミッション（デイリー・ウィークリー）を合わせて50個クリアする', S => S.missionsDone >= 50, 3]
];

// 称号（⭐ = クリアしたミッションの数 ＋ 実績の数×2）
const TITLES = [[0, '見習い'], [5, '駆け出し'], [15, '一人前'], [30, '腕利き'], [60, '達人'], [100, '名人'], [160, '伝説']];

const Progress = {
    S: null,
    load(key, def) { try { return JSON.parse(localStorage.getItem(key) || 'null') || def; } catch (e) { return def; } },
    save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} },
    stats() {
        if (!this.S) this.S = Object.assign({ games: 0, wins: 0, streak: 0, bestStreak: 0, online: 0, onlineWins: 0, eventWins: 0, cpuBest: 0, placed: 0, merges: 0, throws: 0, kills: 0, finals: 0, damage: 0, missionsDone: 0, bossBest: 0 }, this.load(PROGRESS_KEYS.stats, {}));
        return this.S;
    },
    saveStats() { this.save(PROGRESS_KEYS.stats, this.S); },
    unlocked() { return this.load(PROGRESS_KEYS.ach, {}); },
    discovered() { return this.load('inamu_discovered_chimeras', []).length; },
    totalSecrets() { return typeof SECRET_CHIMERAS !== 'undefined' ? Object.keys(SECRET_CHIMERAS).length : 30; },
    stars() { return this.stats().missionsDone + Object.keys(this.unlocked()).length * 2; },
    title() { const st = this.stars(); let t = TITLES[0][1]; for (const [n, name] of TITLES) if (st >= n) t = name; return t; },
    nextTitle() { const st = this.stars(); const n = TITLES.find(([need]) => need > st); return n ? { need: n[0] - st, name: n[1] } : null; },

    // 日本時間の日付
    today() { const d = new Date(Date.now() + 9 * 3600 * 1000); return d.toISOString().slice(0, 10); },
    // 試合が終わったとき（main.js の endGame から）
    matchEnd(m) {
        const S = this.stats();
        S.games++;
        if (m.win) { S.wins++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else S.streak = 0;
        if (m.mode === 'online') { S.online++; if (m.win) S.onlineWins++; }
        if (m.event && m.win) S.eventWins++;
        if ((m.mode === 'cpu' || m.mode === 'boss') && m.win) S.cpuBest = Math.max(S.cpuBest, m.level || 0);
        S.placed += m.placed; S.merges += m.merges; S.throws += m.throws; S.kills += m.kills; S.damage += m.dealt;
        this.saveStats();
        // 📅 デイリー・🌟 実績（meta.js）
        if (window.Meta) Meta.emit('inamu', 'result', { win: m.win, mode: m.mode, event: !!m.event, level: m.level, sec: m.sec, merges: m.merges });
        this.check(m);
        this.renderHome();
    },
    bump(key, n) { const S = this.stats(); S[key] = (S[key] || 0) + n; this.saveStats(); this.check(null); },
    setMax(key, n) { const S = this.stats(); if (n > (S[key] || 0)) { S[key] = n; this.saveStats(); this.check(null); } },

    // 実績の確認。silent: 通知を出さない（起動したとき）
    check(m, silent) {
        const S = this.stats(), U = this.unlocked();
        let changed = false;
        for (const [id, name, , test] of ACHIEVEMENTS) {
            if (U[id]) continue;
            let okv = false;
            try { okv = !!test(S, m); } catch (e) {}
            if (okv) {
                U[id] = Date.now(); changed = true;
                if (!silent && !window.Meta) this.toast(`🏅 実績解除！「${name}」`, true);
            }
        }
        if (changed) { this.save(PROGRESS_KEYS.ach, U); this.renderHome(); }
    },

    // 画面の上に出るお知らせ
    toast(text, big) {
        let box = document.getElementById('achieve-toasts');
        if (!box) { box = document.createElement('div'); box.id = 'achieve-toasts'; document.body.appendChild(box); }
        const t = document.createElement('div');
        t.className = 'achieve-toast' + (big ? ' big' : '');
        t.textContent = text;
        box.appendChild(t);
        while (box.children.length > 4) box.firstChild.remove();
        if (typeof SoundManager !== 'undefined') SoundManager.sfx('ui', 'achieve', { gap: 300, important: true });
        setTimeout(() => t.classList.add('out'), 3600);
        setTimeout(() => t.remove(), 4200);
    },

    // ---- 画面 ----
    renderHome() {
        const el = document.getElementById('progress-summary');
        if (!el) return;
        el.textContent = `🎖 称号: ${this.title()}`;
    },
    open(tab) {
        const modal = document.getElementById('progress-modal');
        if (!modal) return;
        this.tab = 'ach';
        this.render();
        modal.classList.remove('hidden');
    },
    close() { const modal = document.getElementById('progress-modal'); if (modal) modal.classList.add('hidden'); },
    render() {
        const head = document.getElementById('progress-head');
        const body = document.getElementById('progress-body');
        if (!head || !body) return;
        const nt = this.nextTitle();
        head.innerHTML = '';
        const t1 = document.createElement('div'); t1.className = 'progress-title';
        t1.textContent = `🎖 称号「${this.title()}」　⭐${this.stars()}`;
        const t2 = document.createElement('div'); t2.className = 'progress-next';
        t2.textContent = nt ? `あと⭐${nt.need}で「${nt.name}」` : 'いちばん上の称号です！';
        head.append(t1, t2);
        document.querySelectorAll('.progress-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === this.tab));
        body.innerHTML = '';
        {
            const U = this.unlocked();
            const cnt = document.createElement('div'); cnt.className = 'progress-note';
            cnt.textContent = `${Object.keys(U).length} / ${ACHIEVEMENTS.length} 解除（1つで⭐+2）`;
            body.appendChild(cnt);
            ACHIEVEMENTS.forEach(([id, name, desc]) => {
                const row = document.createElement('div'); row.className = 'progress-row ach' + (U[id] ? ' done' : '');
                const n = document.createElement('div'); n.className = 'pr-name'; n.textContent = (U[id] ? '🏅 ' : '🔒 ') + name;
                const d = document.createElement('div'); d.className = 'pr-desc'; d.textContent = desc;
                row.append(n, d);
                body.appendChild(row);
            });
        }
    },
    bind() {
        const on = (id, f) => { const el = document.getElementById(id); if (el) el.addEventListener('click', f); };
        on('btn-achievements', () => { if (window.Meta) Meta.openAch('inamu'); else this.open('ach'); });
        on('btn-missions', () => { if (window.Meta) Meta.openDaily(); });
        on('btn-calendar', () => { if (window.Meta) Meta.openCal(); });
        on('btn-progress-close', () => this.close());
        const modal = document.getElementById('progress-modal');
        if (modal) modal.addEventListener('click', e => { if (e.target === modal) this.close(); });
        document.querySelectorAll('.progress-tab').forEach(b => b.addEventListener('click', () => { this.tab = b.dataset.tab; this.render(); }));
        this.check(null, true); // 前からの記録で、もう条件を満たしている実績（通知は出さない）
        this.renderHome();
        setInterval(() => this.renderHome(), 60 * 1000); // 日付が変わったときのため
    }
};

// ===============================================================
// 👑 ボスラッシュ: CPU（易しい→無限）の10人と続けて戦う。本体のHPは引きつぎ、勝つと35%回復
// ===============================================================
const BossRush = {
    active: false,
    stage: 0,
    carry: null,
    LAST: 10,
    best() { return Progress.stats().bossBest || 0; },
    start() { this.active = true; this.stage = 1; this.carry = null; this.go(); },
    go() { startBotMatch({ boss: this.stage, level: this.stage }); },
    // startBotMatch の最後に呼ばれる
    onStart(stage) {
        const P = gameState.players;
        const names = typeof CPU_BOT_NAMES !== 'undefined' ? CPU_BOT_NAMES : {};
        P.right.name = `👑${stage}/${this.LAST} ${names[stage] || 'ボス'}`;
        const rd = document.getElementById('room-display');
        if (rd) rd.innerText = `👑 ボスラッシュ ${stage}/${this.LAST}`;
        if (this.carry !== null && stage > 1) { P.left.hp = Math.max(1, Math.min(P.left.maxHp, Math.round(this.carry))); }
        setTimeout(() => showBattleBanner(`👑 ボス ${stage}/${this.LAST}`), 300);
    },
    // endGame のあと（結果画面が出たあと）に呼ばれる
    onEnd(win) {
        const box = document.getElementById('result-screen');
        const again = document.getElementById('btn-result-again');
        const stats = document.getElementById('result-stats');
        const addRow = (k, v) => {
            if (!stats) return;
            const r = document.createElement('div'); r.className = 'result-row';
            const a = document.createElement('span'); a.textContent = k;
            const b = document.createElement('b'); b.textContent = v;
            r.append(a, b); stats.appendChild(r);
        };
        const P = gameState.players.left;
        if (win && this.stage < this.LAST) {
            Progress.setMax('bossBest', this.stage);
            this.carry = Math.min(P.maxHp, Math.max(0, P.hp) + P.maxHp * 0.35);
            addRow('ボスラッシュ', `${this.stage}人抜き！ 次は ${this.stage + 1}/${this.LAST}`);
            addRow('次の試合の本体HP', `${Math.round(this.carry)}（35%回復）`);
            this.stage++;
            if (again) { again.textContent = `👑 次のボスへ（${this.stage}/${this.LAST}）`; again.onclick = () => { box.classList.add('hidden'); this.go(); }; }
        } else if (win) {
            Progress.setMax('bossBest', this.LAST);
            this.active = false;
            addRow('ボスラッシュ', `🏆 ${this.LAST}人全員に勝った！ 制覇！`);
            if (again) { again.textContent = '👑 もう一度ボスラッシュ'; again.onclick = () => { box.classList.add('hidden'); this.start(); }; }
        } else {
            const got = this.stage - 1;
            Progress.setMax('bossBest', got);
            this.active = false;
            addRow('ボスラッシュ', `${got}人抜き（最高 ${this.best()}人）`);
            if (again) { again.textContent = '👑 もう一度ボスラッシュ'; again.onclick = () => { box.classList.add('hidden'); this.start(); }; }
        }
    }
};

// ===============================================================
// 遊び方を選ぶ画面: 🎉 イベント戦・👑 ボスラッシュのボタン
// ===============================================================
function setupProgressUI() {
    const close = () => { const m = document.getElementById('mode-modal'); if (m) m.classList.add('hidden'); };
    const rule = currentWeeklyRule();
    const info = document.getElementById('event-rule-info');
    if (info && WEEKLY_RULES[rule]) info.textContent = `今週: ${WEEKLY_RULES[rule].name}（${WEEKLY_RULES[rule].desc}）`;
    // サーバーの決めたルールで表示を合わせる（時計がずれている端末のため）
    fetch('/api/event').then(r => r.json()).then(d => {
        if (info && d && WEEKLY_RULES[d.rule]) info.textContent = `今週: ${WEEKLY_RULES[d.rule].name}（${WEEKLY_RULES[d.rule].desc}）`;
    }).catch(() => {});
    const on = (id, f) => { const el = document.getElementById(id); if (el) el.addEventListener('click', f); };
    on('btn-event-online', () => { close(); savePlayerName(); if (gameState.isMatching) cancelMatch(); startMatchmaking({ event: true }); });
    on('btn-event-cpu', () => { close(); startBotMatch({ rule: currentWeeklyRule() }); });
    on('btn-boss-rush', () => { close(); BossRush.start(); });
    const best = document.getElementById('boss-best');
    if (best) best.textContent = `最高: ${BossRush.best()}人抜き`;
    on('btn-play', () => { if (best) best.textContent = `最高: ${BossRush.best()}人抜き`; });
    Progress.bind();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupProgressUI); else setupProgressUI();
// ほかのファイル（meta.js・hub.js・account.js）は window.Progress で使う（const だけでは window に入らないので、2026-11-29 まで いなむーの実績が全体の実績に出ていなかった）
window.Progress = Progress;
