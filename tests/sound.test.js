// 🔊 効果音のテスト（ブラウザなし）: 書いた音がちゃんとある・音の形がこわれていない
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ok } = require('./lib');

const C = (f) => fs.readFileSync(path.join(__dirname, '..', 'client', f), 'utf8');

module.exports = function soundTest() {
    console.log('\n■ 効果音');
    const box = { window: {}, performance: { now: () => 0 }, console };
    vm.createContext(box);
    vm.runInContext(C('sfx.js') + '\n;this.R = SOUND_RECIPES;', box);
    const R = box.R;
    // 📝 呼んでいる名前が全部ある（わすれ野・いなむ～・勉強）。わすれ野は2段めのファイルも見る
    const want = [
        ['wasure.js', 'ws', /\bws\('(\w+)'(?!\s*\+)/g],
        ['wasure-foes.js', 'ws', /\bws\('(\w+)'(?!\s*\+)/g],
        ['wasure-town.js', 'ws', /\bws\('(\w+)'(?!\s*\+)/g],
        ['wasure-deep.js', 'ws', /\bws\('(\w+)'(?!\s*\+)/g],
        ['wasure-life.js', 'ws', /\bws\('(\w+)'(?!\s*\+)/g],
        ['colony.js', 'cl', /\b(?:sfxAt|clSnd)\('(\w+)'/g],
        ['study.js', 'st', /\bsts\('(\w+)'/g],
        ['study-battle.js', 'st', /\bsts\('(\w+)'/g]
    ];
    const miss = [], used = {};
    for (const [f, g, re] of want) {
        const src = C(f); let m, n = 0;
        while ((m = re.exec(src))) { n++; (used[g] = used[g] || new Set()).add(m[1]); if (!R[g] || !R[g][m[1]]) miss.push(`${f}:${g}.${m[1]}`); }
        if (!n) miss.push(`${f}: 1つも呼んでいない`);
    }
    // 組み立てる名前（掘る・こわす・相棒の鳴き声・勉強の続け正解）
    for (const k of ['Dirt', 'Stone', 'Wood', 'Ore']) for (const a of ['dig', 'break']) if (!R.ws[a + k]) miss.push('ws.' + a + k);
    for (const k of ['chirp', 'chirpQ', 'chirpSad', 'chirpBig', 'combo', 'ng', 'ok']) if (!(R.ws[k] || R.st[k])) miss.push(k);
    ok(!miss.length, '🔊 効果音: わすれ野・いなむ～・勉強で呼んでいる音が全部ある ' + JSON.stringify({ miss, ws: used.ws && used.ws.size, cl: used.cl && used.cl.size, st: used.st && used.st.size }));
    // 🎚 音の形: 長さ・大きさ・高さが正しい（大きすぎない・長すぎない）
    const bad = [];
    for (const g of ['ws', 'cl', 'st']) for (const k in R[g]) {
        const L = R[g][k];
        if (!Array.isArray(L) || !L.length) { bad.push(`${g}.${k}: 空`); continue; }
        const end = Math.max(...L.map(l => (l.at || 0) + l.d)), sum = L.reduce((s, l) => s + (l.v || 0.05), 0);
        if (end > 3 || sum > 0.35 || L.some(l => !(l.d > 0) || !(l.v > 0) || (l.f != null && !(l.f > 20 && l.f < 20000)))) bad.push(`${g}.${k}: ${end.toFixed(2)}s ${sum.toFixed(2)}`);
    }
    ok(!bad.length, '🎚 効果音の形: 3秒より短い・大きすぎない・高さが聞こえる所 ' + JSON.stringify(bad.slice(0, 6)));
};
