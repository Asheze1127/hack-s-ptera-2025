# ナベアツの4版ゲーム - システム構成ドキュメント

## 概要

「4の倍数と4が付く数字の時だけアホになる」ゲームのWebアプリケーション。
顔認識とAI評価を組み合わせたリアルタイム対戦ゲーム。

---

## システムアーキテクチャ

### 全体構成

```
┌─────────────┐
│  Frontend   │ Next.js (React)
│  (Vercel)   │
└──────┬──────┘
       │
       ├─── カメラ/マイク入力
       │
       ├─── Firebase Storage (画像アップロード)
       │
       └─── API Gateway (HTTP API)
              │
              ├─── POST /analyze (Step Functions トリガー)
              │      │
              │      └─── AWS Step Functions
              │             │
              │             ├─── faceAnalyzer Lambda
              │             │     └─── 顔特徴量分析
              │             │
              │             └─── emotionDetector Lambda
              │                   └─── 感情検出
              │
              └─── POST /evaluate (LLM評価)
                     │
                     └─── llmEvaluator Lambda
                           ├─── Firebase Storage から結果取得
                           ├─── AWS Bedrock (LLM) で評価
                           └─── Firebase Storage に評価結果保存
```

---

## ディレクトリ構造

```
hack's/ptera-cup/
├── frontend/                    # Next.js フロントエンド
│   ├── app/
│   │   ├── local/              # ローカル対戦モード
│   │   │   ├── setup/          # ゲーム設定画面
│   │   │   ├── game/           # ゲーム画面
│   │   │   └── result/         # 結果画面
│   │   ├── online/             # オンライン対戦モード
│   │   └── lib/
│   │       ├── types.ts        # 型定義
│   │       ├── gameRules.ts    # ゲームロジック
│   │       ├── history.ts      # 履歴管理
│   │       └── emojiConverter.ts # 絵文字変換
│   ├── components/
│   │   ├── game/
│   │   │   ├── RecorderPanel.tsx      # 録音/録画パネル
│   │   │   ├── TurnResultOverlay.tsx  # ターン結果表示
│   │   │   ├── ScoreBoard.tsx         # スコアボード
│   │   │   └── AdvanceSelector.tsx    # 進む数選択
│   │   └── FaceCapture.tsx            # 顔検出/キャプチャ
│   └── services/
│       ├── llmEvaluator.ts     # LLM評価API呼び出し
│       └── faceDetection.ts    # MediaPipe顔検出
│
└── ai-backend/                  # AWSバックエンド
    ├── faceAnalyzer/           # 顔特徴量分析Lambda
    │   ├── lambda_function.py
    │   └── deploy.sh
    ├── emotionDetector/        # 感情検出Lambda
    │   ├── lambda_function.py
    │   └── deploy.sh
    ├── llmEvaluator/           # LLM評価Lambda
    │   ├── lambda_function.py
    │   └── deploy.sh
    ├── stepFunctions/          # Step Functions定義
    │   ├── state-machine.json
    │   └── deploy.sh
    └── config/
        └── firebaseconf.json   # Firebase認証情報
```

---

## データフロー

### 1. ゲーム開始

```
セットアップ画面
  ├─ プレイヤー名入力
  ├─ 目標カウント選択 (20/30/50)
  └─ ゲーム画面へ遷移
       └─ URL: /local/game?p1=名前1&p2=名前2&target=20
```

### 2. ターン実行フロー

```
1. プレイヤーが進む数を選択 (1-10)
   ↓
2. 録音/録画開始
   ├─ マイク: 音声録音
   └─ カメラ: 0.5秒ごとに顔検出 → 最新6枚をバッファ
   ↓
3. 停止ボタン押下
   ├─ 音声Blob生成
   └─ 画像6枚をFirebase Storageにアップロード
       └─ パス: rooms/{roomId}/{playerUuid}/turns/{countNumber}/images/{uuid}.jpg
   ↓
4. Step Functions トリガー (POST /analyze)
   ├─ 並列実行:
   │   ├─ faceAnalyzer: 顔特徴量分析
   │   └─ emotionDetector: 感情検出
   └─ 結果をFirebase Storageに保存
       ├─ .../features/{uuid}.json
       └─ .../result/{uuid}.json
   ↓
5. LLM評価 (POST /evaluate)
   ├─ Firebase Storageから分析結果を取得
   ├─ AWS Bedrock (LLM) で評価
   │   ├─ 4を避けているか判定
   │   ├─ アホな顔をしているか判定
   │   └─ スコア(0-100) + コメント生成
   └─ 評価結果をFirebase Storageに保存
       └─ .../evaluation.json
   ↓
6. フロントエンドで結果表示
   ├─ TurnResultOverlay表示
   │   ├─ スコア
   │   └─ AIコメント (絵文字変換済み)
   └─ 「次へ」ボタンで次のターンへ
```

### 3. ゲーム終了

```
カウントが目標に到達
  ↓
スコア集計
  ↓
結果画面へ遷移
  ├─ 勝者表示
  ├─ 最終スコア
  └─ 履歴に保存 (localStorage)
```

---

## Firebase Storage データ構造

```
rooms/
  └── {roomId}/                    # ゲームセッションID
      └── {playerUuid}/            # プレイヤー識別子
          └── turns/
              └── {countNumber}/   # カウント範囲 (例: "1-5")
                  ├── images/
                  │   ├── {uuid1}.jpg
                  │   ├── {uuid2}.jpg
                  │   └── ... (最大6枚)
                  ├── features/
                  │   ├── {uuid1}.json  # 顔特徴量
                  │   └── ...
                  ├── result/
                  │   ├── {uuid1}.json  # 感情検出結果
                  │   └── ...
                  └── evaluation.json   # LLM評価結果
```

### evaluation.json の構造

```json
{
  "turn_id": "0",
  "count_number": "1-5",
  "nabeatsu_numbers": [4],
  "evaluation": {
    "success": true,
    "score": 85,
    "comment": "宇宙アホ代表🚀 いいぞ！その調子だ！😁"
  },
  "images_analyzed": 6,
  "timestamp": "2025-12-21T04:30:00.000Z"
}
```

---

## API エンドポイント

### 1. POST /analyze

**URL:** `https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze`

**リクエスト:**
```json
{
  "inputs": [
    {
      "room_id": "local-1234567890-abc",
      "player_uuid": "プレイヤー 1",
      "turn_id": "0",
      "count_number": "1-5",
      "image_uuid": "uuid-1",
      "image_path": "rooms/.../images/uuid-1.jpg"
    }
  ]
}
```

**レスポンス:**
```json
{
  "statusCode": 200,
  "body": "Step Functions execution started"
}
```

### 2. POST /evaluate

**URL:** `https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/evaluate`

**リクエスト:**
```json
{
  "room_id": "local-1234567890-abc",
  "player_uuid": "プレイヤー 1",
  "turn_id": "0",
  "count_number": "1-5"
}
```

**レスポンス:**
```json
{
  "turn_id": "0",
  "count_number": "1-5",
  "nabeatsu_numbers": [4],
  "evaluation": {
    "success": true,
    "score": 85,
    "comment": "宇宙アホ代表🚀 いいぞ！その調子だ！😁"
  },
  "images_analyzed": 6,
  "timestamp": "2025-12-21T04:30:00.000Z"
}
```

---

## フロントエンド 主要コンポーネント

### FaceCapture.tsx

- **役割:** カメラアクセス、顔検出、画像キャプチャ
- **技術:** MediaPipe Face Detection
- **動作:**
  - 0.5秒ごとに顔検出
  - 顔が検出された画像を最新6枚バッファ
  - 停止時にFirebase Storageへアップロード + Step Functions トリガー

### RecorderPanel.tsx

- **役割:** 音声録音、ターン制御
- **動作:**
  1. 録音開始 → FaceCapture開始
  2. 停止 → 音声Blob生成
  3. LLM評価API呼び出し (ポーリング)
  4. 評価結果を親コンポーネントへ渡す

### TurnResultOverlay.tsx

- **役割:** AI評価結果の表示
- **表示内容:**
  - スコア (星アイコン内)
  - AIコメント (吹き出し)
  - 「次へ」ボタン

### LocalGamePage.tsx

- **役割:** ゲーム全体の状態管理
- **状態:**
  - `game`: ゲーム状態 (カウント、ターンプレイヤー、記録)
  - `pendingResult`: 評価待ちのターン結果
  - `targetCount`: 目標カウント

---

## バックエンド Lambda関数

### faceAnalyzer

- **入力:** 画像パス (Firebase Storage)
- **処理:** 顔特徴量抽出 (OpenCV, dlib)
- **出力:** `features/{uuid}.json`

### emotionDetector

- **入力:** 画像パス (Firebase Storage)
- **処理:** 感情検出 (DeepFace)
- **出力:** `result/{uuid}.json`

### llmEvaluator

- **入力:** `room_id`, `player_uuid`, `turn_id`, `count_number`
- **処理:**
  1. Firebase Storageから分析結果取得
  2. 4を避けているか判定
     - 選択範囲の次の数字が4を含むか
  3. AWS Bedrock (LLM) で評価
     - プロンプト: 「宇宙アホ代表」のご意見番
     - 評価基準: アホな顔の有無、4回避の有無
  4. 評価結果をFirebase Storageに保存
- **出力:** `evaluation.json`

---

## ゲームルール

### 基本ルール

1. **4の倍数 または 4が含まれる数字** の時だけアホな顔をする
2. それ以外の時は普通の顔 (カッコつける)
3. より高いスコアを獲得したプレイヤーが勝利

### 評価基準 (LLM)

| 状況 | スコア | コメント例 |
|------|--------|-----------|
| 4を避けている | 0-20点 | 「4を避けて逃げてんじゃねーよ！😡 恥を捨てろ！🤪」 |
| 4の時にアホな顔 | 70-100点 | 「いいぞ！その調子だ！🚀」 |
| 4の時に普通の顔 | 20-50点 | 「4の時なのに普通じゃねーか！😡 恥を捨てろ！🤪」 |
| 4以外で普通の顔 | 70-100点 | 「クールでいいじゃん👽」 |
| 4以外でアホな顔 | 20-50点 | 「関係ない時にアホになるな！💩」 |

---

## 環境変数

### フロントエンド (.env.local)

```bash
NEXT_PUBLIC_SFN_API_ENDPOINT=https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze
```

### バックエンド (Lambda環境変数)

```bash
FIREBASE_CREDENTIALS={...}  # Firebase認証情報 (JSON)
FIREBASE_STORAGE_BUCKET=nabeatsu-8aa81.firebasestorage.app
```

---

## デプロイ手順

### フロントエンド

```bash
cd frontend
npm run build
# Vercelへデプロイ
```

### バックエンド

```bash
# 各Lambda関数
cd ai-backend/faceAnalyzer
./deploy.sh

cd ../emotionDetector
./deploy.sh

cd ../llmEvaluator
./deploy.sh

# Step Functions
cd ../stepFunctions
./deploy.sh
```

---

## 技術スタック

### フロントエンド

- **Framework:** Next.js 16 (App Router)
- **UI:** React, TailwindCSS (Cartoon風デザイン)
- **顔検出:** MediaPipe Face Detection
- **アイコン:** Lucide React
- **ストレージ:** Firebase Storage

### バックエンド

- **Lambda Runtime:** Python 3.11 (Docker)
- **顔分析:** OpenCV, dlib, DeepFace
- **LLM:** AWS Bedrock (OpenAI GPT互換モデル)
- **オーケストレーション:** AWS Step Functions
- **API:** AWS API Gateway (HTTP API)
- **ストレージ:** Firebase Storage

---

## トラブルシューティング

### よくある問題

1. **404 Not Found (LLM API)**
   - 原因: Firebase Storageに分析結果がまだない
   - 解決: フロントエンドでポーリング実装済み (最大10回リトライ)

2. **絵文字が `:rocket:` のまま表示される**
   - 原因: LLMがテキストコードを返している
   - 解決: `emojiConverter.ts` で自動変換

3. **カメラ/マイクが使えない**
   - 原因: ブラウザの権限設定
   - 解決: HTTPS環境で実行、権限を許可

---

## 今後の拡張案

- [ ] オンライン対戦モード (WebSocket)
- [ ] リプレイ機能 (録画保存)
- [ ] ランキング機能
- [ ] カスタムルール設定
- [ ] モバイル対応最適化
