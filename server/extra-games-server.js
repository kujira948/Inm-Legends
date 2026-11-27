// =====================================================================
// 🟦 落ちものパズル・⚫ リバーシのオンライン対戦（部屋から始まる）
//   リバーシ: 手はサーバーが確かめてから配る（ルールは client/reversi-engine.js）
//   落ちものパズル: それぞれの画面で動かし、盤のようす・送ったおじゃまラインをサーバーが中継する
//   ここでは部屋の中身を持ち、server.js の一覧に「何をしているか」を返す
// =====================================================================
const rooms = new Map();
function activity() { return null; }
function handle() { return false; }
function onClose() {}
module.exports = { handle, onClose, activity, _rooms: rooms };
