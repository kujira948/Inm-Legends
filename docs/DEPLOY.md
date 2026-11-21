# 公開・運用ガイド

いなむーレジェンズを、自分のサーバーで公開するための手順です。例として [Render.com](https://render.com/) の無料プランと、[MongoDB Atlas](https://www.mongodb.com/atlas) の無料プランを使います。

- [1. Render.com に公開する](#1-rendercom-に公開する)
- [2. 環境変数の一覧](#2-環境変数の一覧)
- [3. データを保存する（MongoDB Atlas）](#3-データを保存するmongodb-atlas)
- [4. サーバーを移す（URLはそのまま）](#4-サーバーを移すurlはそのまま)
- [5. レートを全員リセットする](#5-レートを全員リセットする)
- [6. うまくいかないとき](#6-うまくいかないとき)

---

## 1. Render.com に公開する

GitHub にあるこのリポジトリを Render につなぐと、`main` に push するたびに、数分で新しい版が自動で公開されます。

1. [Render.com](https://render.com/) に GitHub アカウントでログインします。
2. **「New +」→「Web Service」** を選び、このリポジトリを選びます。
3. 次のように入力します。

   | 項目 | 入れるもの |
   |---|---|
   | Name | 好きな名前（URL の一部になります。例: `my-inamu` → `https://my-inamu.onrender.com`） |
   | Region | 遊ぶ人に近い場所（日本からなら **Singapore**） |
   | Branch | `main` |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | Free |

4. 同じページの **「Environment Variables」**（見つからないときは **「Advanced」** を開く）で、**「Add Environment Variable」** を押して、次の「環境変数」を入れます。環境変数とは、サーバーに伝える「名前（Key）」と「値（Value）」の組です。
   - `NODE_ENV` = `production`
   - `HOST_NAME` = ゲームの中で出るサーバーの名前（例: `いなむーレジェンズ公式サーバー`）
   - `MONGODB_URI` = 3章で作る接続文字列（あとから足してもかまいません）
5. **「Create Web Service」** を押して数分待ち、表示された URL で遊べるか確かめます。

> **Blueprint で作る方法もあります。** 「New +」→「Blueprint」でこのリポジトリを選ぶと、`render.yaml` の設定（名前 `inamu-legends`、場所はオレゴン）でサービスが作られます。
>
> **無料プランの注意:** しばらくだれも遊ばないと、サーバーが休みます（スリープ）。次に開いたときは、起きるまで数十秒かかります。休んでいる間も、一度開いたことのある端末なら覚えている画面がすぐ出て、CPU対戦はできます。

---

## 2. 環境変数の一覧

| 名前 | 意味 | なかったとき |
|---|---|---|
| `PORT` | サーバーが待つポート番号（Render が自動で入れます） | `3000` |
| `NODE_ENV` | `production` で本番用の動き方になります | 開発用 |
| `HOST_NAME` | ゲームの中で出るサーバーの名前 | `いなむーレジェンズ サーバー` |
| `MONGODB_URI` | MongoDB の接続文字列。あると、データを MongoDB に保存します | ファイルに保存（Render ではサーバーが休むたびに消えます） |
| `MONGODB_DB` | MongoDB のデータベース名 | `inamu` |
| `MOVED_TO` | これがあると、サーバーはゲームをやめて、来た人をこの URL へ送る「案内係」になります（4章） | ふつうのゲームサーバー |
| `DATA_DIR` | ファイルに保存するときのフォルダ（テスト用） | `server/` |

---

## 3. データを保存する（MongoDB Atlas）

レート・デッキ・図鑑・全体チャットを、無料のデータベース MongoDB Atlas に保存します。これをしないと、Render の無料プランでは、サーバーが休む・再起動する・更新されるたびにデータが消えます。

1. [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) に登録します（Google アカウントでも登録できます）。
2. クラスター（データベース）を作ります。**M0（Free）** を選び、場所はサーバーに近いところ（日本なら Tokyo か Singapore）にします。
3. データベースのユーザーを作ります。自動で作られることもあります。**ユーザー名とパスワードをメモ** しておいてください。パスワードは記号なしにすると、あとが簡単です。
4. 左のメニューの **「Network Access」（IP Access List）→「Add IP Address」** で、どこからでもつなげるようにします。
   - **「Allow Access from Anywhere」** のボタンがあれば、それを押します。
   - ボタンがなければ、入力欄に **`0.0.0.0/0`** と打ちこみます。
   - 「一時的なもの（temporary）」のスイッチは **オフ** のままにして、確認します。
   - 一覧に `0.0.0.0/0` が出て **Active** になるまで、1〜2分待ちます。
   - Render の無料プランは、サーバーの IP アドレスが決まっていないので、この設定が必要です。データはパスワードで守られています。
5. **「Database」→「Connect」→「Drivers」** を選び、接続文字列をコピーします。次のような形です。
   ```
   mongodb+srv://<db_username>:<db_password>@cluster0.xxxxx.mongodb.net/
   ```
   **`<db_username>` と `<db_password>` は、`< >` ごと消して** ユーザー名とパスワードに書きかえます。
   ```
   mongodb+srv://myuser:mypassword123@cluster0.xxxxx.mongodb.net/
   ```
6. Render のサービスを開き、**「Environment」** で `MONGODB_URI` にこの文字を入れて、**「Save Changes」** を押します。手で打たずに、コピーして貼りつけてください。
7. Render が自動で再起動します。**「Logs」** に `💾 データの保存先: MongoDB` と出れば完了です。

> 接続文字列にはパスワードが入っています。人に見せたり、GitHub に書いたりしないでください。

---

## 4. サーバーを移す（URLはそのまま）

Render では、サーバーの場所（Region）をあとから変えられません。場所を変えたいときは、新しいサービスを作り直します。古いサービスを「案内係」にすると、遊ぶ人は今までの URL のまま使えます。

1. 1章の手順で、新しいサービスを作ります。`MONGODB_URI` に同じ文字を入れると、レートやチャットは引きつがれます。
2. 新しい URL で遊べることを確かめます。
3. **古いサービス** の **「Environment」** に、次の環境変数を足して保存します。
   - `MOVED_TO` = 新しい URL（例: `https://my-inamu-sg.onrender.com`）
4. 古いサービスの「Logs」に `🚚 来た人を … へ送ります` と出れば完了です。

案内係になったサーバー（`server/moved.js`）は、次のように動きます。
- ページやファイルを開いた人を、新しい URL の同じ場所へ送ります（HTTP 301。ブラウザは1週間これを覚えます）。
- アプリとして入れていた人や、前に開いて画面を覚えている端末は、覚えていた画面を片づけてから、新しい URL へ移ります。
- 画面を開いたままの人には、試合が終わってから移ってもらいます。
- データは保存しません（`MONGODB_URI` が残っていても使いません）。

> **注意**
> - 古いサービスは止めたり消したりしないでください。消すと、古い URL から案内できなくなります。
> - 元にもどすときは `MOVED_TO` を消します。ただし、一度移ったブラウザは、最大1週間は新しい URL へ移りつづけます。
> - 新しいサービスを作ってから `MOVED_TO` を入れるまでの間は、2つのサーバーが同じデータベースを使います。確かめたら、すぐに案内係にしてください。

---

## 5. レートを全員リセットする

レートは「シーズン」ごとに管理しています。`server/server.js` の `RATING_SEASON` の数字を1つ上げて公開すると、サーバーが起動したときに、全員のレートが 1000（`START_ELO`）に、レート戦の試合数と勝ち負けの数が0に戻ります。デッキと図鑑は消えません。

---

## 6. うまくいかないとき

| Logs に出る文字 | よくある原因 | 直し方 |
|---|---|---|
| `SSL routines … tlsv1 alert internal error` / `SSL alert number 80` | Atlas の IP Access List に、Render からの接続が入っていない | 3章の手順4（`0.0.0.0/0` を足して Active になるまで待つ）。そのあと Render で **「Manual Deploy」→「Restart service」** |
| `bad auth : Authentication failed` | ユーザー名かパスワードがちがう。`< >` が残っている、手で打って `O`（オー）と `0`（ゼロ）などをまちがえた、前後に空白がある | 接続文字列をコピーして貼り直す（3章の手順5・6） |
| `querySrv ECONNREFUSED`（自分のパソコンで動かしたとき） | パソコンの DNS が `mongodb+srv://` の問い合わせに答えない | ネットワークを変える。または Atlas の「Connect」で古い形式（`mongodb://…`、Node.js 2.2 用など）の接続文字列を使う |
| `💾 データの保存先: ファイル` | `MONGODB_URI` が入っていない、またはつながらなかった | 上の行のエラーを見る |

サーバーは、起動したときに1回だけ MongoDB につなぎにいきます。Atlas の設定を直したあとは、Render で **「Restart service」** を押してください。
