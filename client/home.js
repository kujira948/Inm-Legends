// =====================================================================
// 🏠 ホーム画面の欄（パソコン: 左にランキングとオンライン・オフライン、真ん中にゲームのホーム、
//   その右にお知らせ（上）と全体チャット（下）、その右に部屋の一覧（いつも開いている）、右の壁にゲームの一覧（開け閉めできる））
//   スマホ（せまい画面）は縦に並ぶ。ゲームの一覧は上の「🎮 ゲームを選ぶ」
//   🏆 ランキング: サーバーの /api/score_ranking（今週・全体）。点は meta.js が計算して送る
//   📢 お知らせ: 開発者のお知らせ（news_list）・アカウントの案内・更新情報
// =====================================================================
(function () {
    'use strict';
    // 更新情報（新しい順）
    const NOTES = [
        ['11/28', '🌾 農園の実績で 🍀実りの葉 がもらえるように。スキルツリーは実りの葉で覚えます'],
        ['11/28', '🌟 スター・全部のゲームの実績・デイリーミッション10個・ランキングができました'],
        ['11/28', '🌾 農園に🌟スキルツリー、🏰 キングに✨シークレットガチャ'],
        ['11/28', '👤 アカウント連携（右上の「👤」）'],
        ['11/28', '🎶 オリジナル曲とBGM（メニューの設定でON）']
    ];
    const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const token = () => { try { return localStorage.getItem('inamu_user_token') || ''; } catch (e) { return ''; } };

    const Home = {
        news: [], rankKind: 'week', rankData: {}, wallOpen: true,
        init() {
            const menu = document.getElementById('menu');
            if (!menu) return;
            this.menu = menu;
            // 🏆 ランキング
            this.rank = mk('div', 'home-rank', 'home-panel home-rank'); menu.appendChild(this.rank);
            // 📢 お知らせ
            this.newsEl = mk('div', 'home-news', 'home-panel home-news'); menu.appendChild(this.newsEl);
            // 🏠 部屋の一覧（いつも開いている）
            this.rooms = mk('div', 'home-rooms', 'home-panel home-rooms'); menu.appendChild(this.rooms);
            if (window.RoomsUI) RoomsUI.mountPanel(this.rooms);
            // ⚪ オフライン: オンラインと同じ形で、同じ欄に並べる
            const onl = menu.querySelector('.home-online'), off = document.getElementById('offline-players-list'), btn = document.getElementById('btn-offline');
            if (onl && off) {
                if (btn) btn.remove();
                const h = mk('div', '', 'home-panel-title home-off-title'); h.innerHTML = '<span class="offline-dot"></span>オフライン (<span id="offline-count">0</span>人)';
                off.classList.remove('hidden', 'home-offline'); off.classList.add('home-list');
                onl.append(h, off);
            }
            // 🎮 ゲームの一覧は右の壁に（開け閉めできる・来るたびに開いている）
            this.list = document.getElementById('hub-list');
            if (this.list) {
                document.body.appendChild(this.list);
                this.list.classList.add('hub-wall');
                this.tg = mk('button', 'hub-wall-toggle', 'hub-wall-toggle');
                this.tg.onclick = () => this.setWall(!this.wallOpen);
                document.body.appendChild(this.tg);
            }
            this.setWall(true);
            this.renderRank(); this.renderNews();
            setInterval(() => this.sync(), 300);
            setInterval(() => { if (this.visible()) { this.loadRank(); if (typeof requestOfflinePlayers === 'function') requestOfflinePlayers(); } }, 30000);
            setTimeout(() => { this.loadRank(); if (typeof requestOfflinePlayers === 'function') requestOfflinePlayers(); }, 1500);
            setTimeout(() => this.loadRank(), 5000); // 自分の点がサーバーに届いたあと
            if (window.Hub) Hub.render(); // 右の一覧の「部屋の一覧」ボタンは、ホームに欄があるのでかくす
        },
        visible() { const m = this.menu; return !!m && !m.classList.contains('hidden') && getComputedStyle(m).display !== 'none'; },
        // ホームが見えているかで、右の壁の一覧を出す・部屋の一覧をつなぎ直す
        sync() {
            const v = this.visible();
            if (this.list) this.list.hidden = !v;
            if (this.tg) this.tg.hidden = !v;
            document.body.classList.toggle('hub-open', v && this.wallOpen);
            document.body.classList.toggle('hub-closed', v && !this.wallOpen);
            if (v && !this._was) { if (window.RoomsUI) RoomsUI.remount(); this.loadRank(); if (typeof requestOfflinePlayers === 'function') requestOfflinePlayers(); this.renderNews(); }
            if (v && window.RoomsUI && window.Lobby && !Lobby.box) RoomsUI.remount();
            this._was = v;
            const ab = document.getElementById('btn-account');
            const noAcc = !(window.Account && Account.info());
            if (ab) ab.classList.toggle('guide', noAcc);
            if (noAcc !== this._noAcc) { this._noAcc = noAcc; this.renderNews(); }
        },
        setWall(open) {
            this.wallOpen = open;
            if (this.list) this.list.classList.toggle('closed', !open);
            if (this.tg) { this.tg.textContent = open ? '▶' : '🎮'; this.tg.title = open ? 'ゲームの一覧をしまう' : 'ゲームの一覧を出す'; this.tg.classList.toggle('closed', !open); }
            this.sync();
        },

        // ---------------- 🏆 ランキング ----------------
        async loadRank() {
            try {
                const r = await fetch(`/api/score_ranking?kind=${this.rankKind}`, { headers: { 'x-user-token': token() } });
                if (!r.ok) return;
                this.rankData[this.rankKind] = await r.json();
                this.renderRank();
            } catch (e) {}
        },
        renderRank() {
            const R = this.rank; if (!R) return;
            R.innerHTML = '';
            const t = mk('div', '', 'home-panel-title', '🏆 ランキング');
            const how = mk('button', '', 'rank-how', 'ℹ'); how.title = '点の決め方';
            how.onclick = () => window.Hub && Hub.popup('🏆 ランキングの点', '全部のゲームの点を合わせた数です。\n\n⏱ 遊んだ時間: 1分で1点（操作しているときだけ）\n🏅 実績: ★1=10点・★2=30点・★3=80点・★4=200点\n🏆 勝ち・クリア: いなむー・将棋・チェス・リバーシ・ブロックの勝ち 3点、麻雀のトップ 10点・和了 1点、ブロックの40ライン 5点、リズムのクリア 3点、キングの★ 10点、農園の転生 10点・天地返し 100点 など\n\n「今週」は月曜0時（日本時間）からふえた点です。');
            t.appendChild(how); R.appendChild(t);
            const tabs = mk('div', '', 'rank-tabs');
            [['week', '📅 今週'], ['all', '👑 全体']].forEach(([k, l]) => { const b = mk('button', '', k === this.rankKind ? 'on' : '', l); b.onclick = () => { this.rankKind = k; this.renderRank(); this.loadRank(); }; tabs.appendChild(b); });
            R.appendChild(tabs);
            const D = this.rankData[this.rankKind];
            const list = mk('div', '', 'home-list rank-list');
            if (!D) list.appendChild(mk('div', '', 'home-empty', '読み込み中…'));
            else if (!D.list.length) list.appendChild(mk('div', '', 'home-empty', this.rankKind === 'week' ? '今週はまだだれもいません' : 'まだだれもいません'));
            else D.list.forEach((r, i) => {
                const row = mk('div', '', 'home-list-row rank-row' + (i < 3 ? ' top' + (i + 1) : ''));
                row.append(mk('span', '', 'rank-no', i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}`), mk('span', '', 'name', r.name), mk('span', '', 'elo', r.score.toLocaleString()));
                list.appendChild(row);
            });
            R.appendChild(list);
            const mine = window.Meta ? Meta.score().total : 0;
            const me = D && D.me;
            R.appendChild(mk('div', '', 'rank-me', me && me.rank ? `あなた: ${me.rank}位・${me.score.toLocaleString()}点` : `あなた: ${this.rankKind === 'week' ? '今週はまだ' : 'まだ'}（この端末で ${mine.toLocaleString()}点）`));
        },

        // ---------------- 📢 お知らせ ----------------
        setNews(list) { this.news = Array.isArray(list) ? list : []; this.renderNews(); },
        renderNews() {
            const N = this.newsEl; if (!N) return;
            N.innerHTML = '';
            N.appendChild(mk('div', '', 'home-panel-title', '📢 お知らせ'));
            const box = mk('div', '', 'news-list');
            if (!(window.Account && Account.info())) {
                const g = mk('div', '', 'news-guide');
                g.append(mk('b', '', '', '👤 アカウントを作りませんか？'), mk('span', '', '', 'アカウント名とパスワードを決めると、ほかの端末（スマホ・パソコン）でも同じ記録で遊べます。ブラウザのデータが消えても安心。'));
                const b = mk('button', '', '', '👤 アカウントを作る'); b.onclick = () => window.Account && Account.openPanel();
                g.appendChild(b); box.appendChild(g);
            }
            this.news.slice().reverse().forEach(n => {
                const it = mk('div', '', 'news-item admin');
                const d = new Date(n.time || 0);
                it.append(mk('span', '', 'news-date', `${d.getMonth() + 1}/${d.getDate()}`), mk('span', '', 'news-text', n.text));
                box.appendChild(it);
            });
            NOTES.forEach(([d, t]) => { const it = mk('div', '', 'news-item'); it.append(mk('span', '', 'news-date', d), mk('span', '', 'news-text', t)); box.appendChild(it); });
            N.appendChild(box);
        }
    };
    window.Home = Home;
    const go = () => setTimeout(() => Home.init(), 0);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
