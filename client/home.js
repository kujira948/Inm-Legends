// =====================================================================
// 🏠 ホーム画面の欄（2026-11-29 改）: 左に「🏠 部屋の一覧・📢 お知らせ・🏆 ランキング」のボタンとオンライン・オフライン、
//   真ん中にゲームのホーム、右に全体チャット、右の壁に世界の一覧（開け閉めできる）。ボタンを押すと画面にリストが出る
//   スマホ（せまい画面）は縦に並ぶ。世界の一覧は上の「🌍 世界を選ぶ」
//   🏆 ランキング: サーバーの /api/score_ranking（全体・ジャンル別 g:inamu / g:table / g:block / g:rhythm）。権限のある人・テストアカウントは出ない。点は meta.js が計算して送る
//   📢 お知らせ: 開発者のお知らせ（news_list）・アカウントの案内・更新情報
// =====================================================================
(function () {
    'use strict';
    // 更新情報（新しい順）
    const NOTES = [
    ['12/7', '🌧 いなむ～: 町に よって 雨が ずっと ふらない・毎日 ふるのを なおす'],
    ['12/7', '🕯 灯の底: 強いむしと ぬしの わざが 5つ いじょうに。弾の うず・追ってくる 弾・光の 線・引きよせ・光る から・マップ全体の 攻撃。🟪 紫の 所は パリィできないので よける。🛡 光る からは パリィで 弾を 返すか 影返しで われる'],
    ['12/7', '🔖 灯の底: しるし 10こ。強いむしを たおすと もらえて 3つまで つけられる。練習場では 全部 ためせる'],
        ['12/7', '📣 いなむ～: 司令官が 同じ 指図を くりかえすのを なおした。行く 道が ない 建物には ⚠ が 出る'],
        ['12/7', '🌧 いなむ～: 雨が ふらなかったのを なおした'],
        ['12/7', '🎯 灯の底: 練習場を 作った。むしと 強さを えらんで 何度でも たたかえる'],
        ['12/7', '🏘 いなむ～: 「記録」か「見る」から ほかの人の 町を 見られる'],
        ['12/7', '🏘 いなむ～: 人が 30・60・100人に なると 名前と 旗が 変わる'],
        ['12/7', '👋 いなむ～: ちがう 班の 人と すれちがうと 手を ふる・夜は たき火を かこんで すわる・🌧 雨の 日は 走る'],
        ['12/7', '👀 いなむ～: 「見る」で 欄を かくして にぎやかな 所を ながめる。人を 押すと ついて いく'],
        ['12/7', '🛤 いなむ～: よく 通る 所が 道に なって はやく 歩ける'],
        ['12/7', '🔗 いなむ～: 遠くへ 運ぶ ときは 班の 人が 道に ならんで リレーで 手わたす'],
        ['12/7', '🙌 いなむ～: 朝は みんなで 旗の まわりに 集まって ジャンプ・夜は 走って 家へ・敵が 来たら 戦える人が 横 1列に ならぶ・建物が できると まわりの 人が ジャンプ'],
        ['12/7', '📣 いなむ～: 司令官が 旗から 指図・5人ずつの 班（帽子の 色）・班長と 同じ 仕事を して 後ろに ならんで 歩く。📜 毎朝 時間を 止めて きのうの 指図を 大きく 見せる（数・一日の 流れ・班ごと）。⭐で 評価すると 司令官の くせが 変わる'],
        ['12/7', '🛡 いなむ～: マップを 広く・コアを なくして 🚩旗に。夜の 👾は 人を おそう。夜は みんな 家へ 帰り、寝床が ない人は 旗に 集まる。みんな たおれたら 終わり'],
        ['12/6', '🙋 いなむ～: 人は「して いい？」と 聞かずに 売る・やとう・装備を 作る・休む・かたづける'],
        ['12/6', '👥 いなむ～: 人を やとう 値段が ゆっくり 上がる（多く やとえる）・人が 多いときも 軽く / 人は 自分で 考えて 建てない（置いた 予定地は 建てる）'],
        ['12/6', '🔺 いなむ～: 建てるのは いる 建物から（寝床が たりない・しまう場所が いっぱい・夕方の 守り など） / 📊 アンケート: どの世界が おもしろいか 3つまで / 🛠 開発者のツールは ホームの 左に'],
        ['12/6', '🕯 灯の底: 大あごの番人の 突進も 当たる・突進は パリィで 止まる / 弾が 通る所に 長い 赤い帯'],
        ['12/6', '⚡ 軽く: 灯の底・いなむ～・ブロック・キングディフェンスなど。画質 低は 絵を 1秒に 30回 / 🧠 いなむ～: しつけに いま できること / 🌙 夜でも 人の 質問に 答えられる'],
        ['12/6', '🧠 いなむ～: 頭の良さは みんなで 1つ・Lv15 まで。コアが こわされても しつけと いっしょに 次の 回へ'],
        ['12/6', '🏕 いなむ～: 木や 岩の 上にも 建てられる・研究まちでも 予定地・どの 建物も ドラッグで 一気に / 🌱 木を 切ると 苗・植えると 1日で 木・売れる / 「自分の 弓を 作って いい？」「木 ×30を 売って いい？」「2人 やとって いい？」「休んで いい？」「切り株を かたづけて いい？」'],
        ['12/6', '🏕 いなむ～: 人が 自分で 売る・つかわないものや よわい 装備 / 自分で 建てる・作る・売る 前に「して いい？」✅ いい・❌ だめ・♾ 聞かずに いい・🚫 もう しない。🧠 しつけに きめたことの 一覧'],
        ['12/6', '🕯 灯の底: スタミナを 大きく・回避できる 回数・へると 足もとにも / なかまの 灯と たおれたかを 左に / ざこは 4ひき・ぬしが よぶ ざこは 5ひきまで'],
        ['12/6', '📱 同じアカウントを ほかの端末で開くと、聞かずに その端末で遊ぶ。前の端末の 記録を うつす'],
        ['12/6', '🖥 メニューに 画質（高・中・低）。どの世界も きく。高が 今までの 画質'],
        ['12/6', '🏕 いなむ～: 人が 武器・防具・道具を 自分で 作る。いちばん よわい 人より 強くて、材料が そろっているものを 1つずつ'],
        ['12/6', '🕯 灯の底: 空いた 席は 🤖 CPU の なかま。1人からでも 部屋で 始められる'],
        ['12/6', '🕯 灯の底: なかまの 通信が 切れたら 🤖 CPU が かわりに たたかう。つなぎ直すと とちゅうから もどれる'],
        ['12/6', '🕯 灯の底: みんなが じゅんびOK に なるまで 出発できない'],
        ['12/6', '🕯 灯の底: 空中や 足場で たおれた 灯もりは 地面へ おちる'],
        ['12/6', '🕯 灯の底: ざこを 少し へらした。むしどうしは おしあわずに 重なる'],
        ['12/6', '🕯 灯の底: 灯もりに 🔱 槍もち・🍃 風きり・🌿 癒し手 を 足した'],
        ['12/6', '🏕 いなむ～: いらない 材料は とらない。木や 石は しまう場所の 3わりまで。いっぱいに 近いときは たりないもの だけ'],
        ['12/6', '🏕 いなむ～: だれの 役わりにも ない 建築・グレードアップ・製造・研究は、みんなが 先に する'],
        ['12/6', '🏕 いなむ～: 手が いっぱいで しまえないときは、その場に おいて 建てる 材料を 運ぶ'],
        ['12/6', '🏕 いなむ～: 人は 建てた 形ごとに、昼の どのころか と まわりの 木・岩・水・建物・コアからの 遠さを 軽く おぼえる'],
        ['12/6', '🏕 いなむ～: 自分で 建てるときは、いつも 建てる ころに、おぼえた まわりに にている 所へ 建てる。さいきん 建てた 形を 少し 先に'],
        ['12/6', '🕯 灯の底: みんなで 遊ぶと ミッション「オンラインで だれかと遊ぶ」に 数える。みんなで 遊んだ 回数も 点に 入る'],
        ['12/6', '🕯 灯の底: みんなで 遊ぶとき、なかまが たおした むしや ぬしも 自分の 記録と 点に 入る'],
        ['12/6', '🏕 いなむ～: 建てる・グレードアップ・研究に いる 板や レンガも、人が 自分で 作る 順番に 入れて 作る'],
        ['12/6', '🏕 いなむ～: 作った ものは、しまう場所が いっぱいでも そのまま 建てる場所へ 運ぶ'],
        ['12/6', '🏕 いなむ～: 採取・採掘は、たりない 材料を 先に とる'],
        ['12/6', '🏕 いなむ～: 人は かたまりの 建物も ひとつの 建物も おぼえる。ひとつの 建物は いるときだけ 建てる'],
        ['12/6', '🏕 いなむ～: 🧠 しつけ。人が 建てる前に「ここに 建てて いい？」と 聞く。✅ で 建てる・❌ で やめて おぼえる'],
        ['12/6', '🏕 いなむ～: 形ごとに 👍。✅・夜を こえると ふえる、❌・すぐ こわすと へる。0より 下の 形は わすれる。よく 建てる 向きも おぼえる'],
        ['12/6', '🏕 いなむ～: 🧠 しつけの 画面に おぼえた 形の 一覧。建ててよい・だめ を えらべる。📐 建物を 囲んで 設計図に できる'],
        ['12/6', '🏕 いなむ～: 下の メニューを 見やすく。字を 大きく・えらんだ タブは 黄色'],
        ['12/6', '💾 将棋・チェス・リバーシ・麻雀: 終わっていない 対局を おぼえておく。つぎに 開くと「▶ つづきから」'],
        ['12/6', '🖥 将棋・チェス・リバーシ・麻雀・ブロック・リズム・キングディフェンス: 始める前の 画面を 広く。左に 設定・右に 始める ボタン'],
        ['12/6', '🕯 灯の底: 回避で 🟢 スタミナを 使う。つづけて 3回まで。少し まつと もどる'],
        ['12/6', '🕯 灯の底: むしの 弾が 当たると 灯 −1'],
        ['12/6', '🕯 灯の底: 見切りが ころがる・つっこむ わざでも 出るように なおした。回避を はじめた 所に 来る わざなら 見切り'],
        ['12/6', '🕯 灯の底: 灯の 表示を 大きく'],
        ['12/6', '🕯 灯の底 👥 みんなで: ねらわれていない 人にも わざが 当たる。強いむしの わざは 自分の画面で 見えているとおりに 当たる'],
        ['12/6', '🕯 灯の底 👥 みんなで: はじめに 灯もりを 選ぶ画面へ。じゅんびOK を おして、部屋を作った人が 出発'],
        ['12/6', '🕯 灯の底 👥 みんなで: なかまの パリィ・見切り・影返し・さす も 見える。おこしても もどらないことが あったのを なおした'],
        ['12/6', '🕯 灯の底: 強いむしを たおしたあと、次が 来るまで 8秒。ぬしの あとは 10秒。のこりが 画面に出る'],
        ['12/6', '🕯 灯の底: 少し 軽くした'],
        ['12/6', '🏕 いなむ～: 材料が たりないとき、製造と 採取の どちらを 先にするか 人が 決める。🔧 製造の画面に 🧠 で出る'],
        ['12/6', '🕯 灯の底 👥 みんなで: たおれた なかまの そばで 🫙 を 2秒 長おしすると おこせる'],
        ['12/6', '🕯 灯の底: ぬしと 強いむしの 体力を 半分に。わざと わざの 間が みじかくなった'],
        ['12/6', '🕯 灯の底: 範囲の わざが ふえた。地ゆれ・地ならし・光の輪。とぶか 回避で よける'],
        ['12/6', '🕯 灯の底: 当たったあとの パリィは きかなくなった。受けつけも 少し みじかい。ぴったりほど 長く ひるむ'],
        ['12/6', '🕯 灯の底: 見切りは 回避の はじめから まんなかだけ。わざに つっこんでも 出ない。見切ると ゆっくりになる'],
        ['12/6', '🕯 灯の底: 剣の 当たる所を 大きく'],
        ['12/6', '🕯 灯の底: 出発するを おすと、むずかしさと 灯もりを 選ぶ画面へ。その画面は 画面いっぱいに'],
        ['12/6', '🏠 ホームの 透明度は はじめ 80%'],
        ['12/5', '🕯 灯の底: 👥 みんなで あそべる。2〜4人。人が 多いほど むしが 強い。たおれても、なかまが 強いむしを たおすと もどる'],
        ['12/5', '🕯 灯の底: 🎁 宝箱を なくした。うでだけで たたかう'],
        ['12/5', '🏕 いなむ～: 🧠 頭の良さ。人は 指示や 建てた形を 見て 学び、かしこくなると 自分で 動いて 建てる'],
        ['12/5', '🏕 いなむ～: 💡 光が 広く なった。暗やみへ 入った敵は 少しずつ 見えなくなる'],
        ['12/5', '🏕 いなむ～: 人も モンスターも 水を わたれない。とべる コウモリだけ こえる'],
        ['12/5', '🏕 いなむ～: 製造の材料が たりないと、人が 自分で とりに行く。板や布は 自分で 作る順番に 入れる'],
        ['12/5', '🏕 いなむ～: 🏹 弓も つけるように なった。🌑 暗いところの敵は 見えない'],
        ['12/5', '🏕 いなむ～: ⚔ 敵を押すと 1人ずつ 向かう。長押しで 全員 向かう'],
        ['12/5', '🕯 灯の底: むずかしさを 5つから 選べる。🔓 ひらく と たましいの Lv を なくして、うでで たたかう ように した'],
        ['12/5', '🕯 灯の底: 体に ふれても いたくない。地面のむしは 足場を ゆらして 落とす。ぬしと 強いむしの 体力は 2倍。弾は 速く、ねらいの線は なし'],
        ['12/5', '🕯 灯の底: 練習を チュートリアルと よぶように した'],
        ['12/5', '⏱ プロフィールで、遊んだ時間の合計が 見られるように なった'],
        ['12/5', '🌾 農園: 転生などに 🚧 関所を つけた。転生は ⬆ 強化と 働き手の しゅるい。天地返しから上は、下の段の 強化を 全部 Lv1 以上・合わせての Lv・研究・チャレンジ。こえないと 次へ 進めない。チャレンジ中は 関所なし'],
        ['12/5', '🔤 ほとんどの字を、ホームの タイトルと同じ ドットの字に そろえた。字の ふちどりは なくした'],
        ['12/5', '🕯 灯の底: どの操作も、ほかの操作を すると とりけして すぐ 次を出す。回避中に さす、さしながら パリィ、いやしながら とぶ なども できる。刀を 長くして、切ると 横に長い 楕円を えがく'],
        ['12/5', '🕯 灯の底: パリィが 出やすく なった。当たった すぐあとに おしても まにあう。さしている さいちゅうでも パリィできる。待ち時間は 頭の上と ボタンに 出る。強いむしほど パリィの すきが みじかい。ボタンを 少し早く おしても おぼえておく。武器と進化は なくなり、強くなるのは 力だけ。はいむしは かみつき、とびむしは とびかかり、はねむしは つっこんでくる'],
        ['12/5', '🟦 落ちものパズル: おじゃまが 来てから 上がるまで 1.2秒 待つように。この間に 消せば 打ち消せる。横の ぼうは だいだいが 待ち、赤が 次に上がる'],
        ['12/5', '🕯 灯の底: 時間では おわらず、強いむしと ぬしを じゅんばんに 12体 たおす。さいごの 底の主で 夜明け。強いむしを 5しゅるい ふやした。やいばかまきり・はがねかぶと・どくぐも・女王ばち・砂の王さそり。むしの 攻撃を 多く。うった弾には 赤い線を 出さない'],
        ['12/5', '🟦 落ちものパズル: I を かべぎわで 回しつづけると ずっと置かれなかったのを直した。文の かっこを 色つきの ふだにするのを やめた'],
        ['12/5', '🕯 灯の底: 強いむしが 出るたびに 強くなる。名前の前に 赤目の・古き など。はりばちと よろいさそりが ふえて、同じのは つづかない。むしは みんな 速く。弾は とても弱く、灯は へらない。パリィでも ダメージ。ダメージは 数字だけ。スペースで とぶ・K で さす・E で パリィ。灯もりは 細く、フードが なびき、剣は さやから抜いて ふりきる。練習の 弾は 消す と はね返す を 1回ずつ'],
        ['12/5', '🕯 灯の底: よけて 返す たたかいに。強いむし（かまきり騎士・いわかぶと・かげぐも）が 1体ずつ出て、わざごとに 赤い所が光る。回避の さいちゅうに よけると ゆっくりになり、すぐ さすと 影返し。ざこは ときどき・ぬしが よぶ。とどめは ゆっくり＆かけらが とぶ'],
        ['12/5', '📖 サイト全体を読みやすく: かっこの中身は 小さな ふだに・改行は 言葉のきれめで。アイコンの色を おちつかせて、ふちを細く'],
        ['12/5', '🕯 灯の底: スペース・クリックで さす（右クリックで パリィ）。溜め突きの前に ふつうのさすが出ないように。二段ジャンプ・速く走る・灯もりを小さく。たたかい方を 表にして短く'],
        ['12/5', '🕯 灯の底に 📘 練習: 動く・とぶ・さす・ふいうち・パリィ・回避・弾・溜め突き・いやす・Lv アップ・宝箱を、1つずつ ためしながらおぼえる（おわると 灯のかけら +30）。むしの攻撃がとどく所が 🟥 赤く光るように（かまえると だんだん赤く・当たる瞬間に いちばん赤い）。カメラを遠目にして、まわりが広く見えるように。足場に のりやすく'],
        ['12/5', '🕯 灯の底を いなむー系へ。灯もりが動くように（走る・とぶ・さす・パリィ・回避・いやす・やられる。マントがなびき、腰のランタンがゆれる）。むしも種類ごとに動く。時間で場所がかわる（苔の洞 → 結晶の坑 → 灰の都）。新しく: 灯もりを3人から選ぶ・光るむしと宝箱・武器の進化（6つ）・灯の油でいやす（V / Q）・溜め突き・ふりなおし・夜明けのあとの「深さ」・実績+5'],
        ['12/5', '🏕 いなむ～の絵を描きこんだ: 地面に色のむら・草のふさ・小石・花、土や砂のさかいに草がはみ出す（四角く見えない）。木は2種類（まるい木・とがった木・ときどき実）、岩は形が3つでこけつき。建物はななめ上から見た形に（壁の板目・石組み・レンガ、宝箱のような収納箱、屋根の瓦の家、市場のテント、塔、溶鉱炉、魔法陣 など）。人はうで・くつ・服のかげ・せなかの袋・道具の形がつくように。止めているときに建物が赤く光ったままになることがあったのも直した'],
        ['12/5', '🏕 いなむ～: しまう場所がいっぱいで木や石をとれないとき、人が止まらずに、ほかの仕事（建てる場所へ運ぶ・建てる・なおす・作る・研究）を手伝うように。それでも本当にみんなやることがないときは、時間を止めて、画面に大きく知らせる（売る・収納箱を建てる へすぐ行ける）'],
        ['12/5', '🕯 新しい世界「灯の底」: 光のとどかない地下の国を、細い剣ひとつで進む。🗡 さす・🛡 パリィ（攻撃に合わせてはじくと、敵にすき・弾ははね返る）・💨 回避（ぎりぎりでよけると見切り）・🌑 ふいうち（後ろからさすと ×3）でたたかう。たおしたむしの「たましい」で Lv が上がり、自動でたたかう武器や力を3つから1つ選べる。5分で番人、10分で底の主。持ち帰った「灯のかけら」で 🔓 新しい武器・力をひらける。実績20こ・ミッションもある'],
        ['12/5', '🌾 農園: スキルの6つの道を、どれも30こまでのばした。👑 のあとに24こ続く（👑 を覚えた道だけ進める）。道ごとに1列で、上から下へ30こ並ぶ。30こにしたので、スキルの値段を全体に下げた（実績を全部とると、3本の道を30こ目まで行ける）。前に覚えたスキルは、新しい値段で数え直して 🍀 をもどした'],
        ['12/5', '🀄 麻雀: 手牌の下に「役の候補」を出すように。ねらえそうな役と、あと何枚かが出る（立直・役牌・断幺九・混一色・清一色・対々和・七対子・一気通貫・三色同順）。テンパイしたら、待ちの牌ごとに「上がったときの役」が出る'],
        ['12/5', '🌾 農園: お米が e300 より先まで行けるように（「はじめのお米」の上がなくなった）。🗼 米の塔: お米を一度に e300 持つと1段、そのあと10けたごとに1段上がり、1段で生産・タップ +10%（転生してもへらない・上はずっとある）。実績を10こ足して210こに。🔕 農園のお知らせは実績だけにした'],
        ['12/5', '🀄 麻雀: 待ちの牌ごとに「役なし」「ツモだけ」が出るように。鳴いて役がない手は、待ちの牌をツモっても上がれないので「⚠ 役がないので上がれない」と出る。フリテンはロンだけできない（ツモはできる）とわかるように'],
        ['12/5', '🏆 ランキング: 毎日の点の記録は12/4からなので、今まで今日の分しか入っていなかった。今週（11/30 月曜）からの分を取りもどして、全体のランキングに入れた（ジャンル別は、これから1週間でそろう）'],
        ['12/5', '🏆 ランキングの点は「その日から過去1週間（今日までの7日間）に獲得した点の合計」。説明の「8日前」をまちがいとして直した。しばらく来なかった人がもどってきたときに、1週間0点のままになることがあったのを直した'],
        ['12/5', '🏕 いなむ～: きずついた建物を、おまかせ・建築・防衛の人が自動でなおすように（少しでもきずついていたら。夜に敵がすぐ近くにいるときは、あとで）。🛏 夜に家で休憩した人も、体力が満タンになったら出てくるように'],
        ['12/5', '💬 既読は、チャットを本当に見たときだけ付くように。ほかの世界を開いていて右上の通知だけ見えたとき・ほかのタブにいるとき・💤 おやすみ中は、既読にならない（もどって見たら既読）'],
        ['12/5', '🐛 いなむ～: 製造の「🔨 つくる」ボタンが細くつぶれて押せなかったのを直した（数のボタンの下に、はばいっぱいで出る）'],
        ['12/5', '🐛 いなむ～: 下の案内の帯が、✕ や「✋ やめる」を押しても消えないことがあったのを直した'],
        ['12/5', '💤 5分なにもしないと「おやすみ中」の画面になり、通信を止めるように（記録は保存してから）。押すと、すぐに さっきの画面にもどる。🌾 農園は おやすみ中も ふだんどおり増える'],
        ['12/5', '☁ アカウントの記録は30秒ごとに、変わったところだけを送るように。サーバーが受け取れなかったときは送り直すので、遊んだ時間や記録が ずれにくくなった。⏱ 遊んだ時間は、保存のときに時計で計算するように（画面が重いときも少なくならない）'],
        ['12/5', '💾 いなむ～のオートセーブ: 15秒ごとに加えて、とじたとき・ほかのタブやアプリに行ったとき・ページを閉じるときに自動で保存（左上に「💾 保存した」）。アカウントがあれば、アカウントにも保存されて、ほかの端末でもつづきから'],
        ['12/5', '🏕 いなむ～: きずついた建物を押して「🔧 なおす」で、近くの人がなおしに来るように（人を選んでから建物を押してもよい）。建物のHPはバーで見える。🔁 おまかせの人も 🧪 研究をするように'],
        ['12/4', '🏕 いなむ～: 人を押して選んだら、🌲木・🪨岩を押すと とりに行き、地面を押すと そこへ行くように（ボタンを押さなくてよい・行き先は線で出る）。「🛏 寝る」は「🛏 休憩」になり、いつでも休める（寝床があると早い）。🩹 体力が ○% 以下になった人は、自分で満タンまで休む（👥 人 で選べる）。👥 人の一覧は、体力が HPバーになり、何を持っているかも出る。🔨 建築予定地を押すと、建てるのをやめられる。📍 移動は着いたら仕事にもどる（「そこで待つ」もある）。⬆🗑 ドラッグで囲むと、まとめてグレードアップ・こわす。🔧 製造で、みんながどの装備をいくつ持っているかと、つくる数を決められる。👆 木・岩を押すと近くのとれる人が来て、切り株を押すと かたづけてくれる'],
        ['12/4', '💬 チャットに既読: 個人チャットは相手が見ると「既読」、全体チャットは見た人の数「既読 N」。🏆 ランキングは今日までの7日間にふえた点に・点の右に昨日からの ▲▼。🏰 キングディフェンス: 中ボス・ボスが 👻透明化・🎲属性チェンジ・💥ユニット破壊・🏃ダッシュ・💚回復 を使う。🌾 農園: 段が上がるほど（転生 → 天地返し → … → 特異点）必要な量の基礎が ×1・×4・×9・×16・×25・×36 に（放物線・何回しても同じ）'],
        ['12/4', '🌾 農園を大きく作り直し: 転生が6段に（🌀 次元越え・🕳 特異点が新しく・とてもむずかしい）。どの段も強化は20こで、全部何回でも買える。🍀 スキルは6つの道に（最後まで行けるのは3つ・振り直しできる・キメラを自動でつかまえるなど特別な力）。実績200こ・研究20こ（Lv100まで）・⬆ 何回でも買える強化が6こ。数字は 万・億 か 1.23e○○ で。前の木に使った種もみなどと🍀は全部もどります'],
        ['12/4', '🖱 ボタンを押している間に画面が新しくなっても、ちゃんと押せるように（サイト全体）。🏕 いなむ～: 何人かがぶつかったとき、止まったり、その場でぐるぐる回ったりするのを直す'],
        ['12/4', '🎵 リズム: 曲を全部作り直し＆3曲ふえて12曲（J-POP・FUTURE BASS・J-ROCK・和風・HARDCORE・JAZZ HIPHOP・FUNK・METAL・TRANCE・ELECTRO SWING・TECHNO・ARTCORE）。Aメロ・Bメロ・サビ・キメに合わせた譜面に（前のスコアはそのまま残る）'],
        ['12/3', '🌾 農園: ⚙ 設定で数字の書き方を「1.00e○○」にできる・閉じている間に 種もみ・稲穂・宝石・かけら も増える（開いている間の速さの半分）＋ もどると生産×3・🍀 スキルに「🌲 深い森」（🍀およそ5000こ分・33こ）'],
        ['12/3', '🏕 いなむ～: 夜でも敵が見やすく・画面の外の敵を矢印で・遠くから見ても人と敵が点で見える・人が建物に閉じこめられない・夜はコアの近くの敵をみんなで守る。💬 チャットに時刻'],
        ['12/3', '🏕 いなむ～: 役わりをいくつでも（押した順に優先度）・戦い方・⬚ 範囲選択でまとめて指示・人が重ならない・⛰ 鉱脈・水は泳げる/木は通れる・昼と夜が長く・絵をきれいに'],
        ['12/3', '💾 部屋で途中で切れても、次に同じ遊び方で部屋を作ると「前回のつづき」から始められる（将棋・チェス・リバーシ・麻雀）'],
        ['12/3', '🟦 ブロック: 横移動の感じを直す・場外に置いてもOK（次が出られれば）・B2B の付き方を正しく・♾ エンドレスのランキング・ホームに ⚡ ウルトラ'],
        ['12/3', '📅 ミッションが毎日12こ・毎週8こに。全部クリアのごほうびを大きく（デイリーにも）'],
        ['12/3', '🀄 麻雀: 牌の右上に英数字（1m・5p・E など）を出せる。🎵 夜桜のノーツを見やすく。🌾 自動の転生を直す。👤 プロフィールの時間を正しく・🏠 ホームにいた時間も'],
        ['11/30', '🎨 スキンを作り直し（チェスの駒・ブロックのミノ・リズムの背景とノーツ・キングのマップ）。🏠 ホームの背景のスキンも'],
        ['11/30', '🎶 リズムに4曲追加（☕ 雨あがりのカフェ・👾 ピコピコ大冒険・🎸 いなむーロック・🌠 流れ星トランス）'],
        ['11/30', '🖼 スキンを作りこみ: 木目・漆・宝石・星空の駒や石、和柄の牌、リズムの背景'],
        ['12/3', '🏰 キング: 速さ ×8 まで・ウェーブの間が短く・途中から いろいろな形のウェーブ・マナは敵をたおしてもらう・コイン1.2倍・置いてあるユニットを押すと選べる'],
        ['12/3', '🏠 ホームの透明度を変えられるように（スキン・≡ メニュー）。📮 意見箱は5000文字まで'],
        ['12/2', '🥤 いなむーレジェンズは重いので、遊べなくしました（記録は残っています）。ミッションとランキングからも外しました'],
        ['12/2', '🏕 いなむ～を作り直し: 人が材料を運んで建てる・指示・装備・鞄・グレードアップ・アイテム/研究/建物がたくさん・🎓 チュートリアル'],
        ['12/2', '🌾 農園: キメラが同時に何体も・自動の転生は「前回の○%」・スキルに特別な枝（研究を同時に など）'],
        ['12/2', '🏕 新しい世界「いなむ～」！ 人を雇って集めて建てて、夜のモンスターからコアを守ろう'],
        ['12/2', '📖 ガイドができました（ホームの左の「📖 ガイド」）。💬 チャットが1つのボタンに（全体・部屋・個人）'],
        ['12/2', '🟦 ブロック: ⚡ウルトラ（2分のスコアアタック）・横移動が tetr.io と同じに・なめらかに'],
        ['12/2', '🎨 チェスは盤のスキン・キングはユニットごとのスキンに（前のマップのスキンはスターで返しました）'],
        ['12/2', '🌾 農園を軽く・転生の強化を1つの一覧に・天地返しは種もみ1000から。📥 ミッションをまとめて受け取れる'],
        ['12/2', '🎵 リズムの曲の太鼓とベースを作り直しました（譜面は同じ）'],
        ['12/2', '🏠 ホームの奥は真っ黒か背景のスキンに。背景のスキンは場面ごとに動きます'],
        ['12/1', '🎨 スキンが全部半額に！ スキンごとの動きとつぶも（前に買った人には差額を返しました）'],
        ['12/1', '✏ リズムに「クリエイト譜面」: 自分で譜面をつくって遊べる・共有コードで渡せる'],
        ['12/1', '🎁 デイリーボーナスと、遊び終わるたびのスター（あそびのごほうび）ができました'],
        ['12/1', '🟦 ブロック: さいきょうCPUが強く・積み上がっても上に出る・先行入力。ランキングはブロックとリズムに分けました'],
        ['12/1', '🔔 効果音を自然な音に（将棋・チェスの駒の音も）'],
        ['11/30', '🎵 リズムに MASTER と、6レーン（S D F J K L）の APPEND を追加'],
        ['11/30', '📮 意見箱ができました（ホームの左から。管理する人に直接とどきます）'],
        ['11/30', '🎨 スキンは駒・石・牌・ミノ・ノーツに。対戦の相手にも見える（いなむー・農園のスキンはなくして、スターを返しました）'],
        ['11/30', '🏰 キングのユニットを輪郭だけの見た目に。説明を短く'],
        ['11/29', '🏰 キングを作り直し: 図形のユニット・敵に属性（相性が大事）・マップごとの難しさ★。🎨 スキン（🌟スターで買う）が全部の世界に'],
        ['11/29', '🌾 農園に 🪐新宇宙（4段目の転生）・イベント・無限強化。使わない種もみなどでは強くならないように'],
        ['11/29', '🏆 ランキングがジャンル別にも。点は、いろいろな世界を遊ぶほど高くなる計算に（点はいったん0から）'],
        ['11/29', '✨ 画面のデザインを整えました・全体チャットは50文字より長いと知らせるように'],
        ['11/29', '🏅 全部の世界に実績を20こずつ追加・🎵 リズムの曲に楽器がたくさん入りました'],
        ['11/28', '🌾 農園の実績で 🍀実りの葉 がもらえるように。スキルツリーは実りの葉で覚えます'],
        ['11/28', '🌟 スター・全部の世界の実績・デイリーミッション10個・ランキングができました'],
        ['11/28', '🌾 農園に🌟スキルツリー、🏰 キングに✨シークレットガチャ'],
        ['11/28', '👤 アカウント連携（右上の「👤」）'],
        ['11/28', '🎶 オリジナル曲とBGM（メニューの設定でON）']
    ];
    const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const token = () => { try { return localStorage.getItem('inamu_user_token') || ''; } catch (e) { return ''; } };

    const Home = {
        news: [], rankKind: 'all', rankData: {}, wallOpen: true,
        init() {
            const menu = document.getElementById('menu');
            if (!menu) return;
            this.menu = menu;
            // 🏠 部屋の一覧・📢 お知らせ・🏆 ランキング（ボタン。押すと画面に出る）
            this.btns = mk('div', 'home-btns', 'home-panel home-btns'); menu.appendChild(this.btns);
            // ⚪ オフライン: オンラインと同じ形で、同じ欄に並べる
            const onl = menu.querySelector('.home-online'), off = document.getElementById('offline-players-list'), btn = document.getElementById('btn-offline');
            if (onl && off) {
                if (btn) btn.remove();
                const h = mk('div', '', 'home-panel-title home-off-title'); h.innerHTML = '<span class="offline-dot"></span>オフライン (<span id="offline-count">0</span>人)';
                off.classList.remove('hidden', 'home-offline'); off.classList.add('home-list');
                onl.append(h, off);
            }
            // 🎮 世界の一覧は右の壁に（開け閉めできる・来るたびに開いている）
            this.list = document.getElementById('hub-list');
            if (this.list) {
                document.body.appendChild(this.list);
                this.list.classList.add('hub-wall');
                this.tg = mk('button', 'hub-wall-toggle', 'hub-wall-toggle');
                this.tg.onclick = () => this.setWall(!this.wallOpen);
                document.body.appendChild(this.tg);
            }
            this.setWall(true);
            this.renderBtns();
            setInterval(() => { if (!document.hidden && !(window.Afk && Afk.on)) this.sync(); }, 300); // 軽量化: 見えていないときはしない
            setInterval(() => { if (this.visible() && !document.hidden && !(window.Afk && Afk.on)) { this.loadRank('all'); if (typeof requestOfflinePlayers === 'function') requestOfflinePlayers(); } }, 30000);
            setTimeout(() => { this.loadRank('all'); if (typeof requestOfflinePlayers === 'function') requestOfflinePlayers(); }, 1500);
            setTimeout(() => this.loadRank('all'), 5000); // 自分の点がサーバーに届いたあと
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
            if (!!(window.Lobby && Lobby.room) !== !!this._inRoom) this.renderBtns();
            if (v && !this._was) { this.loadRank('all'); if (typeof requestOfflinePlayers === 'function') requestOfflinePlayers(); this.renderBtns(); }
            this._was = v;
            const ab = document.getElementById('btn-account');
            const noAcc = !(window.Account && Account.info());
            if (ab) ab.classList.toggle('guide', noAcc);
            if (noAcc !== this._noAcc) { this._noAcc = noAcc; this.renderNews(); }
        },
        setWall(open) {
            this.wallOpen = open;
            if (this.list) this.list.classList.toggle('closed', !open);
            if (this.tg) { this.tg.textContent = open ? '▶' : '🎮'; this.tg.title = open ? '世界の一覧をしまう' : '世界の一覧を出す'; this.tg.classList.toggle('closed', !open); }
            this.sync();
        },

        // 🏠 部屋の数（サーバーの online_players_update の rooms）。変わったらボタンを描き直す
        rooms: 0,
        setRooms(n) { if (n === this.rooms) return; this.rooms = n; this.renderBtns(); },
        // ---------------- 左のボタン（🏠 部屋の一覧・📢 お知らせ・🏆 ランキング）。押すと画面にリストが出る ----------------
        renderBtns() {
            const B = this.btns; if (!B) return;
            B.innerHTML = '';
            const btn = (cls, ic, label, sub, fn) => { const b = mk('button', '', 'home-big-btn ' + cls); b.append(mk('span', '', 'hb-ic', ic), mk('span', '', 'hb-t', label)); if (sub) b.appendChild(mk('span', '', 'hb-sub', sub)); b.onclick = fn; B.appendChild(b); return b; };
            const inRoom = !!(window.Lobby && Lobby.room); this._inRoom = inRoom;
            const rb = btn('hb-rooms', '🏠', '部屋の一覧', inRoom ? '部屋にいます（押すと開く）' : this.rooms ? `いま ${this.rooms}部屋あります` : 'みんなと遊ぶ部屋', () => window.RoomsUI && RoomsUI.open());
            if (inRoom) rb.appendChild(mk('span', '', 'hb-badge in', '●')); // 部屋にいる（緑）
            else if (this.rooms) { const c = mk('span', '', 'hb-badge hb-count', String(this.rooms > 99 ? '99+' : this.rooms)); c.title = `いま ${this.rooms}部屋あります`; rb.appendChild(c); } // 🔴 部屋の数
            const nb = btn('hb-news', '📢', 'お知らせ', '', () => this.openNews());
            if (this.newsUnread()) nb.appendChild(mk('span', '', 'hb-badge', '新'));
            const D = this.rankData.all, me = D && D.me;
            btn('hb-rank', '🏆', 'ランキング', me && me.rank ? `あなた ${me.rank}位` : '全体・ジャンル別', () => this.openRank());
            btn('hb-guide', '📖', 'ガイド', 'このサイトの全部を案内', () => window.Guide && Guide.start()); // 📖 ガイド（guide.js）
            if (window.Debug && Debug.canUse()) { // 🛠 開発者のツール（権限の ある人だけ・2026-12-06 左下から うつした）
                const n = Debug.fbUnread || 0, db = btn('hb-dbg', '🛠', '開発者のツール', n ? `📮 意見 ${n}件` : 'プレイヤー・意見箱・アンケート', () => Debug.open());
                if (n) db.appendChild(mk('span', '', 'hb-badge hb-count', n > 99 ? '99+' : String(n)));
            }
        },

        // ---------------- 🏆 ランキング（全体・ジャンル別） ----------------
        //   点は meta.js（Meta.score）。世界ごとの点（parts）をサーバーが合わせて、ジャンルの順位を出す
        RANK_KINDS: [['all', '👑 全体'], ['g:inamu', '🏰 いなむー系'], ['g:table', '🎲 テーブルの世界'], ['g:block', '🟦 ブロック'], ['g:rhythm', '🎵 リズム']],
        async loadRank(kind) {
            kind = kind || this.rankKind;
            try {
                const r = await fetch(`/api/score_ranking?kind=${encodeURIComponent(kind)}`, { headers: { 'x-user-token': token() } });
                if (!r.ok) return;
                this.rankData[kind] = await r.json();
                if (kind === 'all') this.renderBtns();
                this.renderRank();
            } catch (e) {}
        },
        openRank() { this.rankOpen = true; const m = window.Hub && Hub.popup('🏆 ランキング', '', this.rankNode()); if (m) m.dataset.kind = 'rank'; this.loadRank(); },
        renderRank() {
            const m = document.getElementById('hub-popup');
            if (!m || m.classList.contains('hidden') || m.dataset.kind !== 'rank') return;
            const body = m.querySelector('.hub-popup-body'); body.innerHTML = ''; body.appendChild(this.rankNode());
        },
        rankNode() {
            const R = mk('div', '', 'rank-box');
            const tabs = mk('div', '', 'rank-tabs');
            this.RANK_KINDS.forEach(([k, l]) => { const b = mk('button', '', k === this.rankKind ? 'on' : '', l); b.onclick = () => { this.rankKind = k; this.renderRank(); this.loadRank(k); }; tabs.appendChild(b); });
            const how = mk('button', '', 'rank-how', 'ℹ 点の決め方');
            how.onclick = () => { const box = mk('div', '', 'rank-help'); box.textContent = Home.HOW; R.insertBefore(box, list); how.remove(); };
            R.append(tabs, mk('div', '', 'rank-note', '📅 過去1週間（今日までの7日間）に獲得した点の合計・右は昨日からの ▲上がった／▼下がった'), how);
            const D = this.rankData[this.rankKind];
            const list = mk('div', '', 'home-list rank-list');
            if (!D) list.appendChild(mk('div', '', 'home-empty', '読み込み中…'));
            else if (!D.list.length) list.appendChild(mk('div', '', 'home-empty', 'まだだれもいません'));
            else D.list.forEach((r, i) => {
                const row = mk('div', '', 'home-list-row rank-row' + (i < 3 ? ' top' + (i + 1) : ''));
                row.append(mk('span', '', 'rank-no', i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}`), mk('span', '', 'name', r.name), mk('span', '', 'elo', r.score.toLocaleString()), this.diffNode(r.diff));
                row.classList.add('clickable'); row.title = `${r.name} のプロフィール`; row.onclick = () => this.openProfile({ name: r.name });
                list.appendChild(row);
            });
            R.appendChild(list);
            const sc = window.Meta ? Meta.score() : { total: 0, parts: {} };
            const mine = this.rankKind === 'all' ? sc.total : (window.Meta ? Meta.genreScore(this.rankKind.slice(2), sc) : 0);
            const me = D && D.me;
            const meRow = mk('div', '', 'rank-me', me && me.rank ? `あなた: ${me.rank}位・7日間で ${me.score.toLocaleString()}点` : `あなた: まだ（この7日間にふえた点がありません。これまでの点: この端末で ${mine.toLocaleString()}点）`);
            if (me && me.rank) meRow.appendChild(this.diffNode(me.diff));
            R.appendChild(meRow);
            return R;
        },
        // ▲▼ 昨日（の7日間の点）からの差
        diffNode(v) {
            if (typeof v !== 'number') return mk('span', '', 'rank-diff');
            const e = mk('span', '', 'rank-diff ' + (v > 0 ? 'up' : v < 0 ? 'down' : 'same'), v > 0 ? `▲${v.toLocaleString()}` : v < 0 ? `▼${(-v).toLocaleString()}` : '＝');
            e.title = v > 0 ? `昨日より ${v.toLocaleString()}点 上がった` : v < 0 ? `昨日より ${(-v).toLocaleString()}点 下がった` : '昨日と同じ';
            return e;
        },

        // ---------------- 👤 プロフィール（名前を押すと開く） ----------------
        //   サーバーに profile_get（オンラインの人は id、ほかは名前）→ profile が来たら中身を出す
        openProfile(q) {
            this.profQ = q || {};
            const m = window.Hub && Hub.popup('👤 プロフィール', '', mk('div', '', 'home-empty', '読みこみ中…'));
            if (m) m.dataset.kind = 'profile';
            if (typeof socket !== 'undefined' && socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'profile_get', id: this.profQ.id || undefined, name: this.profQ.name || undefined }));
            else this.onProfile({ error: 'サーバーにつながっていません。' });
        },
        onProfile(d) {
            const m = document.getElementById('hub-popup');
            if (!m || m.classList.contains('hidden') || m.dataset.kind !== 'profile') return;
            const body = m.querySelector('.hub-popup-body'); body.innerHTML = '';
            body.appendChild(d.error ? mk('div', '', 'home-empty', d.error) : this.profileNode(d.p));
        },
        profileNode(p) {
            const G = [['king', '🏰', 'キングディフェンス'], ['farm', '🌾', 'いなむー農園'], ['colony', '🏕', 'いなむ～'], ['deep', '🕯', '灯の底'], ['shogi', '☗', '将棋'], ['chess', '♟', 'チェス'], ['mahjong', '🀄', '麻雀'], ['reversi', '⚫', 'リバーシ'], ['block', '🟦', 'ブロック'], ['rhythm', '🎵', 'リズム']];
            const box = mk('div', '', 'prof-box'), pr = p.prof || {};
            const ago = ms => { if (!ms) return '不明'; const mm = Math.floor((Date.now() - ms) / 60000); return mm < 1 ? 'さっき' : mm < 60 ? `${mm}分前` : mm < 1440 ? `${Math.floor(mm / 60)}時間前` : `${Math.floor(mm / 1440)}日前`; };
            const hm = min => min >= 60 ? `${Math.floor(min / 60)}時間${min % 60 ? (min % 60) + '分' : ''}` : `${min}分`;
            // 名前・オンライン・称号
            const head = mk('div', '', 'prof-head');
            head.append(mk('div', '', 'prof-name', p.name + (p.me ? '（あなた）' : '')));
            const sub = mk('div', '', 'prof-sub');
            sub.append(mk('span', '', 'prof-dot' + (p.online ? ' on' : '')), mk('span', '', '', p.online ? `オンライン・${p.activity || 'ホーム'}` : `オフライン・${ago(p.lastSeen)}に来た`));
            head.appendChild(sub);
            const tags = mk('div', '', 'prof-tags');
            if (pr.title) tags.appendChild(mk('span', '', 'prof-tag', `🏅 称号: ${pr.title}`));
            if (p.acct) tags.appendChild(mk('span', '', 'prof-tag', `👤 アカウント${p.since ? '（' + new Date(p.since).toLocaleDateString('ja-JP') + 'から）' : ''}`));
            head.appendChild(tags);
            box.appendChild(head);
            // ランキング（全体・ジャンル別）
            const rk = mk('div', '', 'prof-ranks'), R = p.ranks || {};
            [['all', '👑 全体'], ['g:inamu', '🏰 いなむー系'], ['g:table', '🎲 テーブル'], ['g:block', '🟦 ブロック'], ['g:rhythm', '🎵 リズム']].forEach(([k, l]) => {
                const r = R[k] || {}, c = mk('div', '', 'prof-rank');
                c.append(mk('span', '', 'prof-rank-l', l), mk('b', '', '', r.rank ? `${r.rank}位` : '－'), mk('span', '', 'prof-rank-s', r.of ? `${r.of}人中` : ''));
                rk.appendChild(c);
            });
            box.appendChild(rk);
            // 数字
            const nums = mk('div', '', 'prof-nums');
            [[`🏆 ${(p.score || 0).toLocaleString()}`, 'これまでの点'], [`🏅 ${(pr.ach || [0, 0])[0]} / ${(pr.ach || [0, 0])[1]}`, '実績'], [`🌟 ${(pr.stars || 0).toLocaleString()}`, 'これまでにもらったスター'], [`⏱ ${hm(Object.values(pr.play || {}).reduce((x, y) => x + (y || 0), 0))}`, '遊んだ時間の合計']] // 2026-12-05 ホームにいた分も入れる
                .forEach(([v, l]) => { const c = mk('div', '', 'prof-num'); c.append(mk('b', '', '', v), mk('span', '', '', l)); nums.appendChild(c); });
            box.appendChild(nums);
            // 世界ごとの点と遊んだ分
            box.appendChild(mk('div', '', 'prof-sec', '🌍 世界ごと'));
            const parts = p.parts || {}, play = pr.play || {}, max = Math.max(1, ...G.map(([g]) => parts[g] || 0));
            G.forEach(([g, ic, nm]) => {
                const row = mk('div', '', 'prof-game');
                const bar = mk('i', '', 'prof-bar'); const f = mk('i'); f.style.width = Math.round((parts[g] || 0) / max * 100) + '%'; bar.appendChild(f);
                row.append(mk('span', '', 'prof-g', `${ic} ${nm}`), bar, mk('span', '', 'prof-gv', `${(parts[g] || 0).toLocaleString()}点`), mk('span', '', 'prof-gt', play[g] ? hm(play[g]) : '－'));
                box.appendChild(row);
            });
            { const row = mk('div', '', 'prof-game prof-home'); row.append(mk('span', '', 'prof-g', '🏠 ホーム'), mk('i', '', 'prof-bar prof-bar-none'), mk('span', '', 'prof-gv', ''), mk('span', '', 'prof-gt', play.home ? hm(play.home) : '－')); box.appendChild(row); } // 🏠 ホームにいた時間（2026-12-03）
            // 個人チャット
            if (p.online && !p.me && p.id && window.DM) {
                const b = mk('button', '', 'prof-dm', '💌 個人チャット'); b.onclick = () => { const mm = document.getElementById('hub-popup'); if (mm) mm.classList.add('hidden'); DM.open(p.pid || p.id, p.name); };
                box.appendChild(b);
            }
            return box;
        },

        // ---------------- 📢 お知らせ ----------------
        setNews(list) { this.news = Array.isArray(list) ? list : []; this.renderBtns(); this.renderNews(); },
        newsKey() { const n = this.news[this.news.length - 1]; return (n ? n.time : 0) + ':' + NOTES[0][1]; },
        newsUnread() { try { return localStorage.getItem('inamu_news_seen') !== this.newsKey(); } catch (e) { return false; } },
        openNews() {
            const m = window.Hub && Hub.popup('📢 お知らせ', '', this.newsNode()); if (m) m.dataset.kind = 'news';
            try { localStorage.setItem('inamu_news_seen', this.newsKey()); } catch (e) {}
            this.renderBtns();
        },
        renderNews() {
            const m = document.getElementById('hub-popup');
            if (!m || m.classList.contains('hidden') || m.dataset.kind !== 'news') return;
            const body = m.querySelector('.hub-popup-body'); body.innerHTML = ''; body.appendChild(this.newsNode());
        },
        newsNode() {
            const box = mk('div', '', 'news-list');
            if (!(window.Account && Account.info())) {
                const g = mk('div', '', 'news-guide');
                g.append(mk('b', '', '', '👤 アカウントを作りませんか？'), mk('span', '', '', 'アカウント名とパスワードを決めると、ほかの端末（スマホ・パソコン）でも同じ記録で遊べます。ブラウザのデータが消えても安心。'));
                const b = mk('button', '', '', '👤 アカウントを作る'); b.onclick = () => { const m = document.getElementById('hub-popup'); if (m) m.classList.add('hidden'); if (window.Account) Account.openPanel(); };
                g.appendChild(b); box.appendChild(g);
            }
            this.news.slice().reverse().forEach(n => {
                const it = mk('div', '', 'news-item admin');
                const d = new Date(n.time || 0);
                it.append(mk('span', '', 'news-date', `${d.getMonth() + 1}/${d.getDate()}`), mk('span', '', 'news-text', n.text));
                box.appendChild(it);
            });
            NOTES.forEach(([d, t]) => { const it = mk('div', '', 'news-item'); it.append(mk('span', '', 'news-date', d), mk('span', '', 'news-text', t)); box.appendChild(it); });
            return box;
        }
    };
    Home.HOW = 'ランキングは、その日から過去1週間（今日と、その前の6日間の7日分）に獲得した点の合計で決まります（7日前とそれより前に獲得した点は数えません）。点の右の ▲ は昨日より上がった点、▼ は下がった点（1週間より前に獲得した点が数えられなくなると下がる）。\n\n世界ごとに「遊んだ時間（1分で1点）」「実績（その世界の実績を全部とると2000点）」「勝ち・クリアなど」を合わせて、その平方根（√）×30 がその世界の点です。全体の点は、それぞれの世界の点の合計。\n\n√ なので、1つの世界だけをたくさん遊ぶより、いろいろな世界を同じくらい遊ぶほうが点が高くなります。\n\nジャンル別は、そのジャンルの世界の点の合計です（🥤 いなむー: いなむーレジェンズ・キング・農園／🎲 テーブルの世界: 将棋・チェス・麻雀・リバーシ／🌍 ほかの世界: ブロック・リズム）。';
    window.Home = Home;
    // ホームを組み立て終わったら、⏳ ロード画面（index.html の #boot）に知らせる。アイコンの置きかえなどが終わるよう少し待つ
    const go = () => setTimeout(() => { try { Home.init(); } finally { setTimeout(() => { if (window.__bootReady) window.__bootReady(); }, 150); } }, 0);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
