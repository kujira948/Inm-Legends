// =====================================================================
// 📅 ランキングの点 = 今日をふくめた7日間（今日と、その前の6日間）に獲得した点の合計（2026-12-04・12-05 にここへ分けた）
//   sc.h = { 日本時間の日付: { t: その日の終わりの合計, p: 世界ごとの点 } }
//   7日間の点 = 今の合計 − 7日前の終わりの合計（その日の記録がなければ、その前の記録。それもなければ、いちばん古い記録）
//   diff = 昨日の時点の7日間の点からの差（▲▼）
//   記録は KEEP 日分とっておく。それより古いものは消すが、いちばん新しい1つは「くらべる元」として残す
//     （2026-12-05: 前は全部消していて、11日以上来なかった人がもどると、そのあと1週間ずっと0点になっていた）
//   now を入れられるのはテストのため
//   🔙 backfill（2026-12-05）: 毎日の記録は 12/4 からなので、それより前の日の分がなかった（今日の分しか入らなかった）。
//     前からある「今週（月曜から）はじめて来たときの点」（sc.base・sc.wk）を「その週の月曜の前の日の終わり」の記録として足す（1回だけ・sc.hb）。
//     世界ごとの点は残っていないので、その記録の世界ごとの点は いちばん古い記録と同じにする（ジャンル別は取りもどせない）
//     その日が7日間より前なら足さない（7日間の外で獲得した点まで数えてしまうので）
// =====================================================================
const DAYS = 7, KEEP = 10;

function dayId(t) { return new Date((t === undefined ? Date.now() : t) + 9 * 3600 * 1000).toISOString().slice(0, 10); }
function dayAdd(id, n) { const d = new Date(id + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
// その日（の終わり）の記録。なければ、その前の記録。それもなければ、いちばん古い記録
function snapAt(sc, day) {
    const h = sc.h; if (!h) return null;
    let best = null, first = null;
    for (const k of Object.keys(h).sort()) { if (!first) first = h[k]; if (k <= day) best = h[k]; }
    return best || first;
}
// kind: 'all'（合計）か 'g:ジャンル'（genres[ジャンル] の世界の点の合計）
function snapVal(s, kind, genres) {
    if (!s) return 0;
    if (kind === 'all') return s.t || 0;
    return ((genres || {})[kind.slice(2)] || []).reduce((a, g) => a + ((s.p || {})[g] || 0), 0);
}
function backfill(sc, now) {
    if (!sc || !sc.h || sc.hb || !sc.wk || typeof sc.base !== 'number') return false;
    sc.hb = 1;
    const keys = Object.keys(sc.h).sort(), day = dayAdd(sc.wk, -1);
    if (!keys.length || keys[0] <= day) return true; // もっと前の記録がある
    if (day < dayAdd(dayId(now), -DAYS)) return true; // 7日間より前
    const first = sc.h[keys[0]];
    if (sc.base < (first.t || 0)) sc.h[day] = { t: sc.base, p: Object.assign({}, first.p || {}) };
    return true;
}
function week(sc, kind, genres, now) {
    if (!sc || !sc.h) return { v: 0, diff: 0 };
    backfill(sc, now);
    const today = dayId(now), cur = snapVal({ t: sc.total, p: sc.parts }, kind, genres);
    const v = Math.max(0, cur - snapVal(snapAt(sc, dayAdd(today, -DAYS)), kind, genres));
    const y = Math.max(0, snapVal(snapAt(sc, dayAdd(today, -1)), kind, genres) - snapVal(snapAt(sc, dayAdd(today, -DAYS - 1)), kind, genres));
    return { v, diff: v - y };
}
// 今日の点を記録する（前の日までの記録がない人は、今回ふえる前の点を「昨日の終わり」として入れる＝これからふえた点だけを数える）
function snapToday(sc, prevT, prevP, now) {
    const day = dayId(now); let ch = false;
    if (!sc.h) { sc.h = {}; ch = true; }
    if (!Object.keys(sc.h).some(k => k < day)) { sc.h[dayAdd(day, -1)] = { t: prevT, p: Object.assign({}, prevP || {}) }; ch = true; }
    const cur = { t: sc.total, p: Object.assign({}, sc.parts || {}) };
    if (JSON.stringify(sc.h[day] || null) !== JSON.stringify(cur)) { sc.h[day] = cur; ch = true; }
    if (backfill(sc, now)) ch = true;
    const old = dayAdd(day, -KEEP), olds = Object.keys(sc.h).filter(k => k < old).sort();
    olds.slice(0, -1).forEach(k => { delete sc.h[k]; ch = true; }); // いちばん新しい古い記録は残す
    return ch;
}
// 🔙 点の版が変わったとき（2026-12-10）: 前の記録は単位がちがうので捨て、今週（月曜から）世界ごとに遊んだ秒 × k / 60 を「今週ふえた点」として、
//   月曜の前の日の終わりの記録を作る（前は 0 から数え直していて、ランキングがリセットされた）。遊んだ秒は月曜からの秒より多くは数えない
function rebuild(sc, total, parts, week, games, k, wk, now) {
    const t = now === undefined ? Date.now() : now, maxSec = Math.max(0, (t - Date.parse(wk + 'T00:00:00+09:00')) / 1000), w = week && typeof week === 'object' ? week : {};
    const p0 = {}; let gain = 0;
    for (const g of games) { const sec = Math.min(maxSec, Math.max(0, Number(w[g]) || 0)), add = Math.min(parts[g] || 0, Math.round(k * sec / 60)); p0[g] = (parts[g] || 0) - add; gain += add; }
    const t0 = Math.max(0, total - gain);
    sc.h = { [dayAdd(wk, -1)]: { t: t0, p: p0 } }; sc.hb = 1; sc.wk = wk; sc.base = t0;
    return gain;
}
module.exports = { DAYS, KEEP, dayId, dayAdd, snapAt, snapVal, week, snapToday, backfill, rebuild };
