# Render デプロイ手順

## 現在の状態

このプロジェクトはRenderにデプロイできる状態です。

- `render.yaml` 追加済み
- `package.json` にNode.js engine追加済み
- `npm start` で起動確認済み
- Git初回コミット済み

## 1. GitHubにリポジトリを作る

GitHubで新規リポジトリを作成します。

おすすめ名:

```text
golden-note-research
```

Public / Private はどちらでもOKです。Renderから接続できるようにしてください。

## 2. このフォルダからGitHubへpush

GitHubで表示されるURLに合わせて、以下のどちらかを実行します。

HTTPSの場合:

```powershell
git remote add origin https://github.com/YOUR_NAME/golden-note-research.git
git branch -M main
git push -u origin main
```

SSHの場合:

```powershell
git remote add origin git@github.com:YOUR_NAME/golden-note-research.git
git branch -M main
git push -u origin main
```

## 3. RenderでWeb Service作成

Render Dashboardで以下を選びます。

```text
New
Web Service
Build and deploy from a Git repository
```

GitHub連携後、`golden-note-research` を選びます。

## 4. Render設定

`render.yaml` があるのでBlueprintとして自動認識される場合はそのままでOKです。

手動設定する場合:

```text
Name: golden-note-research
Environment: Node
Build Command: npm install
Start Command: npm start
Plan: Free
```

## 5. 公開URLを確認

デプロイが完了すると以下のようなURLが発行されます。

```text
https://golden-note-research.onrender.com
```

そのURLを開いて動作確認します。

## 注意

無料プランの場合、アクセスが少ないとスリープし、初回表示が遅くなることがあります。
