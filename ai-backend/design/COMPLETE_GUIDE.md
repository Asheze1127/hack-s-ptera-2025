# 変顔バトル バックエンド 完全ガイド 🎭

## 🎉 完成！エンドツーエンドで動作します

HuggingFace Spacesに画像をアップロードするだけで、以下の処理が自動的に実行されます：

1. **顔検出** (HuggingFace Spaces)
2. **感情分析** (AWS Lambda + Rekognition)
3. **顔特徴量分析** (AWS Lambda + MediaPipe)
4. **結果保存** (Firebase Storage)

---

## 🚀 使い方（クイックスタート）

### 1. 画像をアップロード

HuggingFace Spacesのエンドポイントに画像を送信：

```bash
curl -X POST "https://asheze-opencvfacedetector.hf.space/upload" \
  -F "file=@/path/to/your/image.jpg" \
  -F "room_id=test-room-001" \
  -F "player_uuid=player-001"
```

### 2. 結果を確認

**Firebase Console**で結果を確認：
```
https://console.firebase.google.com/project/nabeatsu-8aa81/storage/nabeatsu-8aa81.firebasestorage.app/files
```

または、コマンドラインで確認：

```bash
# 感情検出結果
cd ai-backend
python3 get_firebase_file.py "rooms/test-room-001/player-001/result/TIMESTAMP.json"

# 顔特徴量分析結果
python3 get_firebase_file.py "rooms/test-room-001/player-001/features/TIMESTAMP.json"
```

---

## 📊 処理フロー

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. HuggingFace Spaces (顔検出 & Firebase保存)                  │
│    https://asheze-opencvfacedetector.hf.space                   │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          │ 画像をFirebase Storageに保存
                          │ + Step Functions起動
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│ 2. AWS Step Functions (並列処理オーケストレーション)            │
│    ARN: arn:aws:states:ap-northeast-1:459532803945:             │
│         stateMachine:henngao-analysis-pipeline                  │
└─────────────┬───────────────────────────┬───────────────────────┘
              │                           │
              ▼                           ▼
┌─────────────────────────┐   ┌─────────────────────────────────┐
│ 3a. 感情検出Lambda       │   │ 3b. 顔特徴量分析Lambda           │
│   (AWS Rekognition)      │   │   (MediaPipe Face Mesh)          │
│                          │   │                                  │
│ Function:                │   │ Function:                        │
│  emotion-detector        │   │  face-feature-analyzer           │
└─────────────┬────────────┘   └─────────────┬───────────────────┘
              │                               │
              │                               │
              │    結果をFirebase Storageに保存 │
              ▼                               ▼
┌─────────────────────────────────────────────────────────────────┐
│ 4. Firebase Storage (結果保存)                                  │
│    rooms/{room_id}/{player_uuid}/                               │
│      ├── {image_uuid}.jpg           ← 検出された顔画像          │
│      ├── result/{timestamp}.json     ← 感情検出結果             │
│      └── features/{timestamp}.json   ← 顔特徴量分析結果         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🎯 エンドポイント仕様

### HuggingFace Spaces API

**Base URL:** `https://asheze-opencvfacedetector.hf.space`

#### POST /upload

画像をアップロードして顔検出 + 自動分析を開始

**リクエスト:**
```http
POST /upload
Content-Type: multipart/form-data

file: (binary)          // 画像ファイル
room_id: string         // 部屋ID
player_uuid: string     // プレイヤーUUID
```

**レスポンス:**
```json
{
  "room_id": "test-room-001",
  "faces": [
    {
      "id": 0,
      "bbox": [x, y, width, height],
      "confidence": 0.98,
      "image_uuid": "uuid-here",
      "firebase_path": "rooms/test-room-001/player-001/uuid.jpg",
      "url": "https://storage.googleapis.com/..."
    }
  ],
  "count": 1,
  "timestamp": "2025-12-20T06:22:42.808548"
}
```

**重要な仕様:**
- **最大1個の顔のみ検出** (最も信頼度の高い顔)
- **信頼度50%以上の顔のみ** (誤検出を防止)
- **DNN (Caffe SSD) モデル使用** (高精度)
- レスポンス後、バックグラウンドで自動的に分析が実行されます

---

## 📁 Firebase Storage 構造

```
nabeatsu-8aa81.firebasestorage.app/
└── rooms/
    └── {room_id}/
        └── {player_uuid}/
            ├── {image_uuid}.jpg              ← 切り取られた顔画像
            ├── result/
            │   └── {timestamp}.json          ← 感情検出結果
            └── features/
                └── {timestamp}.json          ← 顔特徴量分析結果
```

### result/{timestamp}.json の形式

```json
{
  "room_id": "test-room-001",
  "player_uuid": "player-001",
  "emotion": "neutral",
  "confidence": 0.3026925277709961,
  "emotions": {
    "angry": 0.0001437664031982422,
    "disgust": 0.006954193115234375,
    "fear": 1.5914440155029297e-05,
    "happy": 0.1702566909790039,
    "sad": 0.0033779144287109375,
    "surprise": 0.01346588134765625,
    "neutral": 0.3026925277709961
  },
  "source_image_url": "https://storage.googleapis.com/...",
  "source_image_path": "rooms/.../image.jpg",
  "timestamp": "2025-12-20T06:22:42.808548"
}
```

### features/{timestamp}.json の形式

```json
{
  "room_id": "test-room-001",
  "player_uuid": "player-001",
  "metrics": {
    "jaw_drop": 0.06504435189007211,
    "asymmetry": 0.044002617525865484,
    "brow_raise": 0.1366170568102674,
    "total_distortion": 0.3327096868792099
  },
  "features": {
    "mouth": {
      "center_x": 0.6853901332332974,
      "center_y": 0.775018728914715,
      "width": 0.3832021951675415,
      "height": 0.10076087713241577,
      "aspect_ratio": 0.26294441525409756
    },
    "left_eye": {
      "center_x": 0.39812631408373517,
      "center_y": 0.38378920157750446,
      "width": 0.20618140697479248,
      "height": 0.015575826168060303,
      "openness": 0.07554428110952112
    },
    "right_eye": {
      "center_x": 0.8230323129230075,
      "center_y": 0.35083674722247654,
      "width": 0.1470680832862854,
      "height": 0.029573142528533936,
      "openness": 0.2010847076246062
    },
    "left_brow": {
      "center_x": 0.3619080990552902,
      "center_y": 0.2578949898481369,
      "distance_from_eye": 0.12589421172936754
    },
    "right_brow": {
      "center_x": 0.8584703385829926,
      "center_y": 0.21959789097309113,
      "distance_from_eye": 0.13123885624938542
    }
  },
  "description": "口は閉じている（開き度: 0.07）、口は横に広がっている...",
  "source_image_url": "https://storage.googleapis.com/...",
  "source_image_path": "rooms/.../image.jpg",
  "timestamp": "2025-12-20T06:22:42.489094"
}
```

---

## 🛠️ デプロイ済みリソース

### HuggingFace Spaces
- **URL:** https://huggingface.co/spaces/asheze/openCvFaceDetector
- **API:** https://asheze-opencvfacedetector.hf.space
- **実装:** `ai-backend/openCvFaceDetector/`

### AWS Lambda Functions

#### 1. emotion-detector
- **ARN:** `arn:aws:lambda:ap-northeast-1:459532803945:function:emotion-detector`
- **実装:** `ai-backend/emotionDetector/`
- **使用サービス:** AWS Rekognition
- **処理:** 顔の感情を7種類（怒り、嫌悪、恐れ、幸せ、悲しみ、驚き、中立）で分類

#### 2. face-feature-analyzer
- **ARN:** `arn:aws:lambda:ap-northeast-1:459532803945:function:face-feature-analyzer`
- **実装:** `ai-backend/faceAnalyzer/`
- **使用ライブラリ:** MediaPipe Face Mesh
- **処理:** 468点の顔ランドマークから顔の歪み度を計算

### AWS Step Functions
- **State Machine:** `henngao-analysis-pipeline`
- **ARN:** `arn:aws:states:ap-northeast-1:459532803945:stateMachine:henngao-analysis-pipeline`
- **実装:** `ai-backend/stepFunctions/state-machine.json`
- **処理:** 感情検出と顔特徴量分析を並列実行

### Firebase Storage
- **Bucket:** `nabeatsu-8aa81.firebasestorage.app`
- **認証情報:** `ai-backend/config/firebaseConfig.json`

---

## 📝 使用例

### 例1: 単一画像のテスト

```bash
# 画像をアップロード
curl -X POST "https://asheze-opencvfacedetector.hf.space/upload" \
  -F "file=@my-funny-face.jpg" \
  -F "room_id=room-123" \
  -F "player_uuid=player-alice"

# レスポンス (即座に返る)
# {
#   "room_id": "room-123",
#   "faces": [{...}],
#   "count": 1,
#   "timestamp": "2025-12-20T..."
# }

# 数秒待ってから結果を確認
cd ai-backend

# ファイル一覧を確認
python3 list_firebase_files.py "rooms/room-123/player-alice"

# 感情検出結果を表示
python3 get_firebase_file.py "rooms/room-123/player-alice/result/20251220_123456.json"

# 顔特徴量結果を表示
python3 get_firebase_file.py "rooms/room-123/player-alice/features/20251220_123456.json"
```

### 例2: 対戦シミュレーション

```bash
# プレイヤー1
curl -X POST "https://asheze-opencvfacedetector.hf.space/upload" \
  -F "file=@player1-face.jpg" \
  -F "room_id=battle-001" \
  -F "player_uuid=player-1"

# プレイヤー2
curl -X POST "https://asheze-opencvfacedetector.hf.space/upload" \
  -F "file=@player2-face.jpg" \
  -F "room_id=battle-001" \
  -F "player_uuid=player-2"

# 両者の結果を比較
python3 list_firebase_files.py "rooms/battle-001"
```

---

## 🔧 ローカル開発・テストツール

### 1. Firebase Storage ファイル一覧表示

```bash
cd ai-backend
python3 list_firebase_files.py "rooms/YOUR_ROOM_ID"
```

### 2. Firebase Storage ファイル取得

```bash
cd ai-backend
python3 get_firebase_file.py "rooms/YOUR_ROOM_ID/PLAYER_UUID/result/TIMESTAMP.json"
```

### 3. HuggingFace Spaces ヘルスチェック

```bash
curl "https://asheze-opencvfacedetector.hf.space/"
# Expected: {"status":"ok","service":"OpenCV Face Detector","version":"1.0.0"}
```

---

## 🎮 フロントエンド統合ガイド

### 推奨フロー

1. **画像アップロード**
   ```javascript
   const formData = new FormData();
   formData.append('file', imageBlob);
   formData.append('room_id', roomId);
   formData.append('player_uuid', playerId);
   
   const response = await fetch('https://asheze-opencvfacedetector.hf.space/upload', {
     method: 'POST',
     body: formData
   });
   
   const result = await response.json();
   // result.faces[0].firebase_path を保存
   ```

2. **結果ポーリング (3秒後に確認)**
   ```javascript
   // 3秒待機 (Step Functions + Lambda処理時間)
   await new Promise(resolve => setTimeout(resolve, 3000));
   
   // Firebase Storageから結果を取得
   const emotionUrl = `https://storage.googleapis.com/.../result/${timestamp}.json`;
   const featuresUrl = `https://storage.googleapis.com/.../features/${timestamp}.json`;
   ```

3. **結果の統合**
   ```javascript
   const emotionData = await fetch(emotionUrl).then(r => r.json());
   const featuresData = await fetch(featuresUrl).then(r => r.json());
   
   // スコア計算 (例)
   const score = calculateScore(emotionData, featuresData);
   ```

### 変顔スコア計算例

```javascript
function calculateScore(emotionData, featuresData) {
  // 感情スコア (0-100)
  const emotionScore = (
    emotionData.emotions.happy * 50 +
    emotionData.emotions.surprise * 70 +
    emotionData.emotions.angry * 30 +
    emotionData.emotions.disgust * 40
  ) * 100;
  
  // 顔の歪みスコア (0-100)
  const distortionScore = Math.min(
    featuresData.metrics.total_distortion * 100,
    100
  );
  
  // 総合スコア
  return Math.round((emotionScore * 0.4 + distortionScore * 0.6));
}
```

---

## 🐛 トラブルシューティング

### 1. HuggingFace Spacesが応答しない

```bash
# ヘルスチェック
curl "https://asheze-opencvfacedetector.hf.space/"

# HuggingFace Space ログを確認
# https://huggingface.co/spaces/asheze/openCvFaceDetector/logs
```

### 2. 顔が検出されない

- **信頼度が50%未満** → より正面を向いた顔、明るい画像を使用
- **複数の顔がある** → 最も信頼度が高い1つだけが検出されます

### 3. 結果ファイルが見つからない

```bash
# ファイル一覧を確認
cd ai-backend
python3 list_firebase_files.py "rooms/YOUR_ROOM_ID/YOUR_PLAYER_UUID"

# Step Functions実行履歴を確認
# https://console.aws.amazon.com/states/home?region=ap-northeast-1#/statemachines
```

### 4. Step Functions がエラー

```bash
# AWS コンソールで実行履歴を確認
# https://console.aws.amazon.com/states/home?region=ap-northeast-1#/statemachines/view/arn:aws:states:ap-northeast-1:459532803945:stateMachine:henngao-analysis-pipeline

# Lambda CloudWatch Logs を確認
# - emotion-detector: /aws/lambda/emotion-detector
# - face-feature-analyzer: /aws/lambda/face-feature-analyzer
```

---

## 📚 関連ドキュメント

- **システム設計:** `ai-backend/design/design.md`
- **顔分析詳細:** `ai-backend/FACE_ANALYSIS.md`
- **HuggingFace Spaces API:** `ai-backend/openCvFaceDetector/API_SPEC.md`
- **Step Functions:** `ai-backend/stepFunctions/README.md`
- **感情検出Lambda:** `ai-backend/emotionDetector/README.md`
- **顔特徴量Lambda:** `ai-backend/faceAnalyzer/README.md`

---

## 🎉 完成したシステムの特徴

✅ **高精度顔検出** - DNN (Caffe SSD) モデル使用  
✅ **AWS Rekognition** - 7種類の感情を分類  
✅ **MediaPipe Face Mesh** - 468点のランドマーク検出  
✅ **並列処理** - Step Functionsで同時実行  
✅ **Firebase Storage** - 画像と結果を永続化  
✅ **スケーラブル** - サーバーレスアーキテクチャ  
✅ **低コスト** - 従量課金モデル  

---

## 💰 コスト見積もり (月間1000リクエスト)

| サービス | 使用量 | 月額コスト |
|---------|--------|-----------|
| HuggingFace Spaces | 常時稼働 | $0 (無料枠) |
| AWS Rekognition | 1000 images | ~$1.00 |
| AWS Lambda (2 functions) | 2000 invocations | $0.00 (無料枠) |
| AWS Step Functions | 1000 executions | $0.03 |
| Firebase Storage | ~10GB | $0.03 |
| **合計** | | **~$1.06** |

---

## 🚀 次のステップ (オプション)

1. **AI コメント生成** - OpenAI API で面白いコメントを生成
2. **リアルタイム通知** - WebSocket でリアルタイム結果配信
3. **ランキングシステム** - DynamoDB でスコアランキング
4. **画像前処理** - 明るさ調整、顔角度補正
5. **バッチ処理** - 複数画像の一括分析

---

作成日: 2025-12-20  
バージョン: 1.0.0  
著者: AI Backend Team

