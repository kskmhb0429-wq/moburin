# ゴールデンnoteリサーチ

noteの記事をキーワード検索し、スキ数・価格・公開日・著者などを一覧化してCSV出力できるローカルツールです。

## 起動方法

1. このフォルダを開く
2. 初回だけ以下を実行

```powershell
npm install
```

3. 起動

```powershell
npm start
```

4. ブラウザで開く

```text
http://localhost:4189/
```

## ワンクリック起動

`start-golden-note-research.bat` をダブルクリックすると、必要な依存関係を確認してからサーバーを起動します。

## 主な機能

- noteキーワード検索
- 取得件数指定
- スキ数・公開日・価格で並び替え
- 有料のみ / 無料のみ / すべて
- 金額の下限 ～ 上限で絞り込み
- 公開日の開始日 ～ 終了日で絞り込み
- CSVダウンロード

## ファイル構成

- `server.js`: note検索データ取得とAPI
- `public/index.html`: 画面
- `public/app.js`: 検索・CSV出力などのフロント処理
- `public/styles.css`: 見た目
- `package.json`: 起動と依存関係

## 注意

noteの公開検索エンドポイントを利用しているため、note側の仕様変更があると取得部分の調整が必要になる場合があります。
