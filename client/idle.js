// =====================================================================
// 🌾 いなむー農園（放置・育成ゲーム）
//   田んぼをタップしてお米をとる → お米でユニット（働き手）を雇うと、自動でお米が増える
//   強化で働き手の力が2倍に。ときどき飛んでくるシークレットキメラをタップするとボーナス
//   閉じている間も（最大8時間・半分の速さで）お米が増える
//   転生: たくさんお米をとったら、最初からやり直すかわりに「種もみ」をもらう（1つにつき生産+10%、ずっと残る）
//   記録はこの端末（localStorage）に保存
// =====================================================================
(function () {
    'use strict';
    const SAVE_KEY = 'inamu_idle';
    const snd = (g, k, o) => { try { if (window.SoundManager) SoundManager.sfx(g, k, o || {}); } catch (e) {} };
    const PRODUCERS = [
        { k: 'RICE_BASIC', name: '田植えの稲', cost: 15, rps: 0.1 },
        { k: 'RICE_SPREAD', name: '扇の稲畑', cost: 100, rps: 1 },
        { k: 'RICE_SEEKER', name: '狩人の稲', cost: 1100, rps: 8 },
        { k: 'RICE_BURST', name: '嵐の稲', cost: 12000, rps: 47 },
        { k: 'COLA_STRAIGHT', name: 'コーラ工場', cost: 130000, rps: 260 },
        { k: 'SODA_LARGE', name: 'ソーダの泉', cost: 1.4e6, rps: 1400 },
        { k: 'RICE_LASER', name: '光の稲', cost: 2e7, rps: 7800 },
        { k: 'COLA_MEGATON', name: 'メガトン精米所', cost: 3.3e8, rps: 44000 },
        { k: 'RICE_SHIELD_MAGIC', name: '魔力の結界田', cost: 5.1e9, rps: 260000 },
        { k: 'SECRET', name: 'シークレット研究所', cost: 7.5e10, rps: 1.6e6 }
    ];
    const MILESTONES = [10, 25, 50, 100, 150, 200];
    const UNITS = [[1e44, '載'], [1e40, '正'], [1e36, '澗'], [1e32, '溝'], [1e28, '穣'], [1e24, '𥝱'], [1e20, '垓'], [1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']];
    function fmt(n) {
        if (!isFinite(n)) return '∞';
        if (n < 1e4) return n < 10 ? (Math.round(n * 10) / 10).toLocaleString() : Math.floor(n).toLocaleString();
        if (n >= 1e48) return n.toExponential(2);
        for (const [v, u] of UNITS) if (n >= v) { const x = n / v; return (x < 100 ? x.toFixed(2) : x < 1000 ? x.toFixed(1) : Math.floor(x).toLocaleString()) + u; }
        return String(Math.floor(n));
    }
    function fresh(seeds) { return { rice: 0, total: 0, allTime: 0, clicks: 0, owned: PRODUCERS.map(() => 0), ups: {}, clickUps: 0, seeds: seeds || 0, rebirths: 0, last: Date.now(), started: Date.now() }; }

    const IF = {
        el: {}, raf: 0, s: null, buyN: 1, boost: { mult: 1, until: 0 }, golden: null,
        isOpen() { return !!(this.el.root && !this.el.root.hidden); },
        load() {
            try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (d && Array.isArray(d.owned)) { const f = fresh(); this.s = Object.assign(f, d); while (this.s.owned.length < PRODUCERS.length) this.s.owned.push(0); return; } } catch (e) {}
            this.s = fresh();
        },
        save() { if (!this.s) return; this.s.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch (e) {} },
        seedMult() { return 1 + this.s.seeds * 0.1; },
        prodMult(i) { let m = 1; for (const ms of MILESTONES) if (this.s.ups[i + ':' + ms]) m *= 2; return m; },
        rpsOf(i) { return PRODUCERS[i].rps * this.s.owned[i] * this.prodMult(i) * this.seedMult(); },
        rps() { let r = 0; for (let i = 0; i < PRODUCERS.length; i++) r += this.rpsOf(i); return r * (Date.now() < this.boost.until ? this.boost.mult : 1); },
        clickPower() { return (1 + this.s.clickUps) * Math.pow(2, this.s.clickUps > 0 ? Math.floor(this.s.clickUps / 5) : 0) * this.seedMult() + this.rps() * 0.02 * Math.min(5, this.s.clickUps + 1) * 0.2; },
        cost(i, n) { const p = PRODUCERS[i]; let c = 0; for (let k = 0; k < n; k++) c += p.cost * Math.pow(1.15, this.s.owned[i] + k); return Math.ceil(c); },
        maxBuy(i) { let n = 0; while (n < 1000 && this.cost(i, n + 1) <= this.s.rice) n++; return n; },
        seedsAvailable() { return Math.floor(Math.sqrt(this.s.total / 1e8)); },
        upgrades() {
            const out = [];
            PRODUCERS.forEach((p, i) => MILESTONES.forEach(ms => { if (this.s.owned[i] >= ms && !this.s.ups[i + ':' + ms]) out.push({ id: i + ':' + ms, i, ms, name: `${p.name}の力が2倍（${ms}人）`, cost: p.cost * ms * 8 * Math.pow(2.5, MILESTONES.indexOf(ms)) }); }));
            const nc = (this.s.clickUps + 1);
            out.push({ id: 'click', name: `タップの力アップ（Lv${nc}）`, cost: Math.ceil(50 * Math.pow(6, nc - 1)) });
            return out.sort((a, b) => a.cost - b.cost).slice(0, 8);
        },

        init() {
            const root = document.createElement('div');
            root.id = 'if-root'; root.className = 'mg-root'; root.hidden = true;
            root.innerHTML = `
                <div class="mg-top"><div class="mg-title">🌾 いなむー農園</div><div class="bg-top-btns"><button id="if-btn-help">遊び方</button><button id="if-btn-close">ホームへ</button></div></div>
                <div id="if-wrap">
                    <div id="if-left">
                        <div id="if-rice"></div><div id="if-rps"></div>
                        <button id="if-paddy"><canvas id="if-paddy-cv" width="160" height="160"></canvas></button>
                        <div id="if-boost"></div>
                        <div id="if-seeds"></div>
                        <button id="if-btn-rebirth" class="bg-big">🌱 転生する</button>
                    </div>
                    <div id="if-right">
                        <div class="if-head">⬆ 強化</div><div id="if-ups"></div>
                        <div class="if-head">👥 働き手を雇う <span class="bg-choice" id="if-buyn"><button data-n="1">×1</button><button data-n="10">×10</button><button data-n="0">最大</button></span></div>
                        <div id="if-shop"></div>
                    </div>
                </div>
                <div id="if-golden"></div>
                <div id="if-dialog" class="mg-dialog" hidden><div class="bg-panel" id="if-dialog-body"></div></div>`;
            document.body.appendChild(root);
            const $ = id => root.querySelector('#' + id);
            this.el = { root, rice: $('if-rice'), rps: $('if-rps'), paddy: $('if-paddy'), cv: $('if-paddy-cv'), shop: $('if-shop'), ups: $('if-ups'), seeds: $('if-seeds'), rebirth: $('if-btn-rebirth'), boostEl: $('if-boost'), golden: $('if-golden'), dialog: $('if-dialog'), dialogBody: $('if-dialog-body') };
            $('if-btn-close').onclick = () => this.close();
            $('if-btn-help').onclick = () => this.dialog('🌾 遊び方', '田んぼをタップしてお米をとろう。お米で「働き手」（ユニット）を雇うと、自動でお米が増えていく。働き手が10・25・50…人になると「強化」で力が2倍に。ときどき飛んでくるシークレットキメラをタップするとボーナス！\n閉じている間も最大8時間ぶん（半分の速さ）増える。\nお米をたくさんとったら「転生」で最初からやり直し、そのかわり種もみ（1つで生産+10%）をもらえる。', [['OK', () => {}]]);
            $('if-buyn').onclick = e => { const b = e.target.closest('button'); if (b) { this.buyN = +b.dataset.n; this.renderShop(true); } };
            this.el.paddy.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(e); });
            this.el.rebirth.onclick = () => this.askRebirth();
            this.el.golden.onclick = () => this.catchGolden();
            this.el.shop.addEventListener('click', e => { const b = e.target.closest('.if-item'); if (b) this.buy(+b.dataset.i); });
            this.el.ups.addEventListener('click', e => { const b = e.target.closest('.if-up'); if (b) this.buyUp(b.dataset.id); });
            document.addEventListener('visibilitychange', () => { if (this.s) this.save(); });
            window.addEventListener('beforeunload', () => { if (this.s) this.save(); });
            setInterval(() => { if (this.isOpen()) this.save(); }, 5000);
        },
        open() {
            if (!this.el.root) this.init();
            if (window.closeOtherGames) closeOtherGames(this);
            this.load();
            this.el.root.hidden = false;
            // 閉じていた間のぶん
            const away = Math.min(8 * 3600, (Date.now() - (this.s.last || Date.now())) / 1000);
            if (away > 30) {
                const gain = this.rps() * away * 0.5;
                if (gain > 0) { this.earn(gain); this.dialog('おかえりなさい！', `いない間（${Math.floor(away / 3600)}時間${Math.floor(away % 3600 / 60)}分）に、働き手が 🌾${fmt(gain)} とってくれました。`, [['やった！', () => {}]]); }
            }
            this.drawPaddy();
            this.renderShop(true);
            this.nextGolden = Date.now() + 40000 + Math.random() * 60000;
            this.last = performance.now();
            const loop = now => { this.raf = requestAnimationFrame(loop); const dt = Math.min(1, (now - this.last) / 1000); this.last = now; this.update(dt); };
            cancelAnimationFrame(this.raf);
            this.raf = requestAnimationFrame(loop);
        },
        close() { this.save(); cancelAnimationFrame(this.raf); this.raf = 0; if (this.el.root) this.el.root.hidden = true; },
        earn(v) { this.s.rice += v; this.s.total += v; this.s.allTime += v; },

        update(dt) {
            this.earn(this.rps() * dt);
            this.el.rice.textContent = `🌾 ${fmt(this.s.rice)}`;
            this.el.rps.textContent = `1秒に ${fmt(this.rps())}　タップ1回 ${fmt(this.clickPower())}`;
            this.el.boostEl.textContent = Date.now() < this.boost.until ? `✨ ボーナス中！ 生産×${this.boost.mult}（あと${Math.ceil((this.boost.until - Date.now()) / 1000)}秒）` : '';
            const sa = this.seedsAvailable();
            this.el.seeds.textContent = `🌱 種もみ ${this.s.seeds}（生産+${this.s.seeds * 10}%）${sa > this.s.seeds ? `　転生すると +${sa - this.s.seeds}` : ''}`;
            this.el.rebirth.disabled = sa <= this.s.seeds;
            if ((this._t = (this._t || 0) + dt) > 0.25) { this._t = 0; this.renderShop(false); }
            // シークレットキメラが飛んでくる
            if (!this.golden && Date.now() > this.nextGolden) this.spawnGolden();
            if (this.golden) {
                const g = this.golden; g.t += dt;
                const x = 10 + (g.t / 12) * 80, y = 20 + Math.sin(g.t * 2) * 12 + g.y;
                this.el.golden.style.left = x + 'vw'; this.el.golden.style.top = y + 'vh';
                if (g.t > 12) { this.golden = null; this.el.golden.hidden = true; this.nextGolden = Date.now() + 60000 + Math.random() * 90000; }
            }
        },
        tap(e) {
            const v = this.clickPower();
            this.earn(v); this.s.clicks++;
            snd('ui', 'click', { gap: 30 });
            const f = document.createElement('div'); f.className = 'if-float'; f.textContent = '+' + fmt(v);
            const r = this.el.paddy.getBoundingClientRect();
            f.style.left = (e.clientX - r.left) + 'px'; f.style.top = (e.clientY - r.top) + 'px';
            this.el.paddy.appendChild(f); setTimeout(() => f.remove(), 900);
            this.el.paddy.classList.remove('pop'); void this.el.paddy.offsetWidth; this.el.paddy.classList.add('pop');
        },
        buy(i) {
            const n = this.buyN || Math.max(1, this.maxBuy(i));
            const c = this.cost(i, n);
            if (this.s.rice < c) { snd('ui', 'error'); return; }
            this.s.rice -= c; this.s.owned[i] += n;
            snd('event', 'toss');
            this.renderShop(true);
        },
        buyUp(id) {
            const u = this.upgrades().find(x => x.id === id);
            if (!u || this.s.rice < u.cost) { snd('ui', 'error'); return; }
            this.s.rice -= u.cost;
            if (id === 'click') this.s.clickUps++; else this.s.ups[id] = true;
            snd('event', 'merge');
            this.renderShop(true);
        },
        spawnGolden() {
            const keys = typeof SECRET_CHIMERAS !== 'undefined' ? Object.values(SECRET_CHIMERAS).map(c => c.id) : [];
            const id = keys[Math.floor(Math.random() * keys.length)];
            const spr = typeof ASSETS !== 'undefined' && ASSETS[id];
            this.el.golden.innerHTML = '';
            if (spr) { const im = document.createElement('img'); im.src = spr.toDataURL(); this.el.golden.appendChild(im); } else this.el.golden.textContent = '✨';
            this.el.golden.hidden = false;
            this.golden = { t: 0, y: Math.random() * 40 };
            snd('event', 'secret');
        },
        catchGolden() {
            if (!this.golden) return;
            this.golden = null; this.el.golden.hidden = true;
            this.nextGolden = Date.now() + 60000 + Math.random() * 90000;
            if (Math.random() < 0.5) { this.boost = { mult: 7, until: Date.now() + 30000 }; this.toast('✨ 30秒間、生産が7倍！'); }
            else { const g = Math.max(this.rps() * 900, this.clickPower() * 50); this.earn(g); this.toast(`✨ ボーナス 🌾${fmt(g)}！`); }
            snd('ui', 'achieve');
        },
        toast(t) { const d = document.createElement('div'); d.className = 'if-toast'; d.textContent = t; this.el.root.appendChild(d); setTimeout(() => d.remove(), 2600); },
        askRebirth() {
            const sa = this.seedsAvailable(), gain = sa - this.s.seeds;
            if (gain <= 0) return;
            this.dialog('🌱 転生しますか？', `お米・働き手・強化は最初にもどります。そのかわり種もみが ${gain} 増えて、全部で ${sa}（生産+${sa * 10}%）になります。`, [['転生する', () => {
                const keep = { seeds: sa, rebirths: this.s.rebirths + 1, allTime: this.s.allTime, clicks: this.s.clicks };
                this.s = Object.assign(fresh(sa), keep);
                this.save(); snd('ui', 'win'); this.renderShop(true);
            }], ['やめる', () => {}]]);
        },
        dialog(title, text, buttons) {
            const body = this.el.dialogBody; body.innerHTML = '';
            const h = document.createElement('h3'); h.textContent = title;
            const p = document.createElement('p'); p.style.whiteSpace = 'pre-line'; p.style.textAlign = 'left'; p.textContent = text;
            const row = document.createElement('div'); row.className = 'bg-choice';
            buttons.forEach(([t, fn]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { this.el.dialog.hidden = true; fn(); }; row.appendChild(b); });
            body.append(h, p, row); this.el.dialog.hidden = false;
        },
        icon(k) {
            let spr = null;
            if (k === 'SECRET') { const c = typeof SECRET_CHIMERAS !== 'undefined' ? Object.values(SECRET_CHIMERAS)[0] : null; spr = c && typeof ASSETS !== 'undefined' && ASSETS[c.id]; }
            else spr = typeof ASSETS !== 'undefined' && ASSETS[k];
            if (!spr) return null;
            this._icons = this._icons || {};
            return this._icons[k] || (this._icons[k] = spr.toDataURL());
        },
        renderShop(full) {
            const s = this.s;
            this.el.root.querySelectorAll('#if-buyn button').forEach(b => b.classList.toggle('on', +b.dataset.n === this.buyN));
            if (full || !this.el.shop.children.length) {
                this.el.shop.innerHTML = '';
                PRODUCERS.forEach((p, i) => {
                    const b = document.createElement('button'); b.className = 'if-item'; b.dataset.i = i;
                    const ic = this.icon(p.k); if (ic) { const im = document.createElement('img'); im.src = ic; b.appendChild(im); }
                    const t = document.createElement('div'); t.className = 'if-item-text';
                    b.appendChild(t);
                    const o = document.createElement('div'); o.className = 'if-owned'; b.appendChild(o);
                    this.el.shop.appendChild(b);
                });
            }
            let shownLocked = false;
            [...this.el.shop.children].forEach((b, i) => {
                const p = PRODUCERS[i];
                const n = this.buyN || Math.max(1, this.maxBuy(i));
                const c = this.cost(i, n);
                const locked = s.owned[i] === 0 && (i > 0 && s.owned[i - 1] === 0);
                b.hidden = locked && shownLocked; if (locked) shownLocked = true;
                b.classList.toggle('poor', s.rice < c);
                b.querySelector('.if-item-text').innerHTML = '';
                const nm = document.createElement('b'); nm.textContent = locked ? '？？？' : p.name;
                const sub = document.createElement('span'); sub.textContent = `🌾${fmt(c)}（×${n}）・1人 ${fmt(p.rps * this.prodMult(i) * this.seedMult())}/秒`;
                b.querySelector('.if-item-text').append(nm, document.createElement('br'), sub);
                b.querySelector('.if-owned').textContent = s.owned[i];
            });
            const ups = this.upgrades();
            const key = ups.map(u => u.id).join(',');
            if (full || key !== this._upKey) {
                this._upKey = key;
                this.el.ups.innerHTML = '';
                ups.forEach(u => {
                    const b = document.createElement('button'); b.className = 'if-up'; b.dataset.id = u.id;
                    b.textContent = `${u.name} 🌾${fmt(u.cost)}`;
                    this.el.ups.appendChild(b);
                });
            }
            [...this.el.ups.children].forEach((b, k) => { const u = ups[k]; if (u) b.classList.toggle('poor', s.rice < u.cost); });
        },
        drawPaddy() {
            const c = this.el.cv, x = c.getContext('2d');
            x.clearRect(0, 0, 160, 160);
            x.fillStyle = '#6b4a2a'; x.beginPath(); x.ellipse(80, 118, 72, 30, 0, 0, Math.PI * 2); x.fill();
            x.fillStyle = '#5aa0d8'; x.beginPath(); x.ellipse(80, 114, 64, 24, 0, 0, Math.PI * 2); x.fill();
            const spr = typeof ASSETS !== 'undefined' && ASSETS.RICE_BASIC;
            x.imageSmoothingEnabled = false;
            if (spr) { x.drawImage(spr, 32, 8, 96, 96); } else { x.font = '80px serif'; x.textAlign = 'center'; x.fillText('🌾', 80, 90); }
        }
    };
    window.IdleFarm = IF;
})();
