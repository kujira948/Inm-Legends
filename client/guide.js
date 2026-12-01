// =====================================================================
// 📖 ガイド（2026-12-02）: このサイトの全部を、チュートリアルと同じ形（coach.js の吹き出し＋光る場所）で案内する
//   - はじめてアカウントを作った人には自動で出る（account.js）。ホームの「📖 ガイド」ボタンで何度でも見られる
//   - 「次へ」で進むところと、自分で押して進むところ（ゲームを選ぶ・スキン・チャット）がある
//   - 終わったら inamu_tut_guide に記録（coach.js）
// =====================================================================
(function () {
    'use strict';
    const popup = () => document.getElementById('hub-popup');
    const popupOpen = kind => { const m = popup(); return !!(m && !m.classList.contains('hidden') && (!kind || m.dataset.kind === kind || (kind === 'daily' && m.querySelector('.daily-box')))); };
    const closePopup = () => { const m = popup(); if (m) m.classList.add('hidden'); };
    const GAMES_OPEN = ['BoardGames', 'Mahjong', 'Reversi', 'BlockGame', 'TowerDefense', 'IdleFarm', 'RhythmGame', 'Colony'];

    const Guide = {
        // ホームにもどしてから始める（ゲームの画面・ポップアップ・チャットをとじる）
        home() {
            GAMES_OPEN.forEach(n => { try { const G = window[n]; if (G && G.isOpen && G.isOpen()) G.close(); } catch (e) {} });
            closePopup();
            try { if (window.DM && DM.isOpen()) DM.close(); } catch (e) {}
            try { if (window.Hub && Hub.current !== 'inamu') Hub.select('inamu'); } catch (e) {}
        },
        start() {
            if (!window.Coach) return;
            this.home();
            const steps = [
                { text: 'ようこそ！ ここは、いろいろなゲームで遊べる「いなむーレジェンズ」。このガイドで、全部の場所を案内するよ。', next: true },
                { text: '🎮 ゲームは10こ。いなむー系（いなむーレジェンズ・キング・農園・いなむ～）、テーブルゲーム（将棋・チェス・麻雀・リバーシ）、ほかのゲーム（ブロック・リズム）。ここで選ぶよ。', target: '.hub-list, .hub-bar-btn', next: true },
                { text: 'ためしに「🟦 ブロック」を選んでみよう！（スマホは「🎮 ゲームを選ぶ」を押してから）', target: '.hub-item[data-id="block"], .hub-bar-btn', check: () => window.Hub && Hub.current === 'block' },
                { text: 'まん中が、そのゲームのホームになった。「▶ 遊ぶ」で始める。下はそのゲームの記録。キング・農園・いなむーレジェンズには 🎓 チュートリアルもあるよ。', target: '.hub-btns', next: true, enter: () => { try { Hub.closeDrawer(); } catch (e) {} } },
                { text: '🌟 スター: 遊ぶ・ミッション・実績でもらえる。右上に今の数が出ているよ。', target: '#top-right .tr-stars', next: true },
                { text: '📅 ミッション: 毎日10こ・毎週7こ。クリアするとスター。「📥 まとめて受け取る」で全部いっぺんに受け取れる。', next: true, enter: () => { try { Meta.openDaily('daily'); } catch (e) {} } },
                { text: '🏅 実績: ゲームごとに目標がたくさん。とるとスターがもらえる。右上のメダルから見られる。', target: '#top-right .tr-ach', next: true, enter: closePopup },
                { text: '🎨 スキン: スターで見た目を変えられる（強さは同じ）。右上のパレットを押してみよう！', target: '#top-right .tr-skin', check: () => popupOpen('skins') },
                { text: '駒・石・牌・ミノ・ノーツ・チェスの盤・キングのユニット・ホームの背景がある。リズムは「👀 試着」で1曲ためせる。見たら ✕ でとじよう。', target: '#hub-popup .hub-popup-title button', check: () => !popupOpen() },
                { text: '🏠 部屋の一覧: 部屋を作ると、ほかの人とオンラインで遊べる。だれかが部屋を作ると、通知が来るよ。', target: '.hb-rooms', next: true },
                { text: '📢 お知らせ（新しくなったこと）と 🏆 ランキング（全体・ジャンル別）。', target: '.hb-news, .hb-rank', next: true },
                { text: '🟢 いまオンラインの人と、オフラインの人。名前を押すと、その人のプロフィールが見られる。', target: '.home-online', next: true },
                { text: '💬 チャット: 右下のボタン。押してみよう！', target: '#dm-fab', check: () => window.DM && DM.isOpen() },
                { text: '全体チャット・部屋のチャット（部屋にいるとき）・ひとりと話すチャットを、ここから選ぶ。とじるときは ✕。', target: '#dm-box', check: () => !(window.DM && DM.isOpen()) },
                { text: '📮 意見箱: 「こうしてほしい」「バグを見つけた」は、ここから送ると、管理する人に直接とどく。', target: '#top-right .tr-fb', next: true },
                { text: '🎁 毎日のログインボーナスと、遊ぶたびのプレイ報酬でもスターがたまる。毎日来てね！', next: true },
                { text: 'これでおしまい！ このガイドは、左の「📖 ガイド」でいつでも見られる。さっそく遊んでみよう！', target: '.hb-guide', next: true, enter: () => { try { if (Hub.current !== 'inamu') Hub.select('inamu'); } catch (e) {} } }
            ];
            Coach.run('guide', 'ガイド', steps, () => { closePopup(); }, '📖');
        },
        // はじめてアカウントを作ったとき: ほかの画面（ボーナスなど）が出ていないときに始める
        auto() {
            if (!window.Coach || Coach.done('guide')) return;
            let n = 0;
            const t = setInterval(() => {
                n++;
                if (Coach.isActive()) { clearInterval(t); return; }
                const busy = popupOpen() || GAMES_OPEN.some(k => window[k] && window[k].isOpen && window[k].isOpen()) || (document.getElementById('menu') || {}).classList && document.getElementById('menu').classList.contains('hidden');
                if (!busy || n > 40) { clearInterval(t); if (!busy) this.start(); }
            }, 500);
        }
    };
    window.Guide = Guide;
})();
