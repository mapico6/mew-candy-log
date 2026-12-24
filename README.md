# ミュウのアメ記録

ポケモンスリープのミュウのスキル（オールマイティー）でもらえたアメを記録する、個人用のアプリです。
データは iPhone の中（ブラウザの保存領域）にだけ保存されます。

## iPhone で使えるようにする手順（GitHub Pages・無料）

1. https://github.com でアカウントを作る
2. 右上の「＋」→「New repository」
   - Repository name: `mew-candy-log`（好きな名前でOK）
   - **Public** を選ぶ（無料の GitHub Pages は Public が必要。公開されるのはプログラムだけで、記録データは含まれません）
   - 「Create repository」
3. 「uploading an existing file」をクリックし、このフォルダのファイルを全部ドラッグ＆ドロップ →「Commit changes」
   - index.html / app.js / candies.js / style.css / sw.js / manifest.webmanifest / icon-180.png / icon-512.png
4. リポジトリの「Settings」→ 左メニュー「Pages」
   - Source: 「Deploy from a branch」
   - Branch: `main` / `/ (root)` →「Save」
5. 1〜2分待つと `https://（ユーザー名）.github.io/mew-candy-log/` で開けるようになる
6. iPhone の **Safari** でそのURLを開く → 共有ボタン →「ホーム画面に追加」

## 注意

- 必ずホーム画面のアイコンから開いてください（Safari で開いた場合とは保存場所が別になります）
- ホーム画面からアプリを削除すると記録も消えます。「設定」→「書き出す」でときどきバックアップを
- アプリを更新したときは、`sw.js` の `VERSION` を `'v2'` などに変えてからアップロードしてください

## データの出典

- ポケモン一覧: [nitoyon/pokesleep-tool](https://github.com/nitoyon/pokesleep-tool)（MIT License）
- ポケモン画像: [PokeAPI/sprites](https://github.com/PokeAPI/sprites) から読み込み（このリポジトリには含めていません）
- 個人用の非公式ツールです。ポケモンの権利は各権利者に帰属します。
