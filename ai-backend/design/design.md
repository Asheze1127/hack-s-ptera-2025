# 変顔バトル - バックエンド処理フロー設計

## 🎯 システム概要

変顔バトルのバックエンドシステムは、HuggingFace Spaces、Firebase Storage、AWS Lambda、AWS Step Functionsを組み合わせた並列処理アーキテクチャです。

## 📊 処理フロー

```
ユーザー → HuggingFace Spaces (顔検出・切り取り)
    ↓
Firebase Storage (画像保存)
    ↓
AWS Step Functions (オーケストレーション)
    ↓
    ├─ emotion-detector Lambda (感情検出) ─┐
    │                                      │
    └─ face-feature-analyzer Lambda (歪み判定) ─┘
                                           ↓
                                    結果を統合
                                           ↓
                                    LLM Lambda (コメント生成) ※未実装
                                           ↓
                                    最終結果をFirebaseに保存
```

## 🔄 詳細処理フロー

### Step 1: HuggingFace Spaces - 顔検出・切り取り

**エンドポイント:**
```
POST https://asheze-opencv-face-detector.hf.space/upload
```

**ヘッダー:**
```
Content-Type: multipart/form-data
```

**ペイロード:**
```
FormData:
  - file: (画像ファイル)
  - room_id: string (部屋ID)
  - player_uuid: string (プレイヤーID)
```

**処理:**
1. OpenCV Haar Cascadeで顔検出
2. 顔部分を切り取り
3. Firebase Storageに保存: `rooms/{room_id}/{player_uuid}/{image_uuid}.jpg`
4. **Await**: Firebase保存完了まで待機

**レスポンス:**
```json
{
  "status": "success",
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "image_uuid": "img-xyz",
  "firebase_path": "rooms/room-123/player-abc/img-xyz.jpg",
  "firebase_url": "https://storage.googleapis.com/..."
}
```

---

### Step 2: AWS Step Functions - オーケストレーション

HuggingFace SpacesからStep Functionsを起動

**エンドポイント:**
```
POST https://{api-id}.execute-api.ap-northeast-1.amazonaws.com/analyze
```

**ヘッダー:**
```json
{
  "Content-Type": "application/json"
}
```

**ペイロード:**
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "image_uuid": "img-xyz"
}
```

**Step Functions定義 (並列処理):**

```json
{
  "Comment": "変顔分析パイプライン",
  "StartAt": "ParallelAnalysis",
  "States": {
    "ParallelAnalysis": {
      "Type": "Parallel",
      "Branches": [
        {
          "StartAt": "EmotionDetection",
          "States": {
            "EmotionDetection": {
              "Type": "Task",
              "Resource": "arn:aws:lambda:ap-northeast-1:xxx:function:emotion-detector",
              "End": true
            }
          }
        },
        {
          "StartAt": "FaceFeatureAnalysis",
          "States": {
            "FaceFeatureAnalysis": {
              "Type": "Task",
              "Resource": "arn:aws:lambda:ap-northeast-1:xxx:function:face-feature-analyzer",
              "End": true
            }
          }
        }
      ],
      "Next": "MergeResults"
    },
    "MergeResults": {
      "Type": "Pass",
      "Parameters": {
        "room_id.$": "$.room_id",
        "player_uuid.$": "$.player_uuid",
        "emotion.$": "$[0].emotion",
        "emotion_confidence.$": "$[0].confidence",
        "total_distortion.$": "$[1].total_distortion",
        "features.$": "$[1].features"
      },
      "Next": "LLMCommentGeneration"
    },
    "LLMCommentGeneration": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:ap-northeast-1:xxx:function:comment-generator",
      "Comment": "※未実装",
      "End": true
    }
  }
}
```

---

### Step 3: 並列処理 - Lambda関数

#### 3-1. Emotion Detector Lambda

**内部エンドポイント:** Lambda関数（Step Functionsから呼び出し）

**入力:**
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc"
}
```

**処理:**
1. Firebase Storageから最新画像を取得
2. AWS Rekognitionで感情検出
3. 結果をFirebaseに保存: `rooms/{room_id}/{player_uuid}/result/{timestamp}.json`

**出力:**
```json
{
  "status": "success",
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "emotion": "happy",
  "confidence": 0.95,
  "emotions": {
    "angry": 0.01,
    "disgust": 0.00,
    "fear": 0.00,
    "happy": 0.95,
    "sad": 0.00,
    "surprise": 0.03,
    "neutral": 0.01
  },
  "result_path": "rooms/room-123/player-abc/result/20241220_123456.json",
  "timestamp": "2024-12-20T12:34:56.789Z"
}
```

#### 3-2. Face Feature Analyzer Lambda

**内部エンドポイント:** Lambda関数（Step Functionsから呼び出し）

**入力:**
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc"
}
```

**処理:**
1. Firebase Storageから最新画像を取得
2. MediaPipe Face Meshで顔ランドマーク検出
3. 歪みスコア計算（jaw_drop, asymmetry, brow_raise）
4. 結果をFirebaseに保存: `rooms/{room_id}/{player_uuid}/features/{timestamp}.json`

**出力:**
```json
{
  "status": "success",
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "total_distortion": 0.45,
  "metrics": {
    "jaw_drop": 0.15,
    "asymmetry": 0.08,
    "brow_raise": 0.12,
    "total_distortion": 0.45
  },
  "features": {
    "mouth": {
      "center_x": 0.50,
      "center_y": 0.65,
      "width": 0.14,
      "height": 0.08,
      "aspect_ratio": 0.57
    },
    "left_eye": {
      "center_x": 0.39,
      "center_y": 0.47,
      "width": 0.09,
      "height": 0.03,
      "openness": 0.33
    },
    "right_eye": {
      "center_x": 0.61,
      "center_y": 0.47,
      "width": 0.09,
      "height": 0.03,
      "openness": 0.33
    },
    "left_brow": {
      "center_x": 0.37,
      "center_y": 0.42,
      "distance_from_eye": 0.05
    },
    "right_brow": {
      "center_x": 0.63,
      "center_y": 0.42,
      "distance_from_eye": 0.05
    }
  },
  "description": "口が大きく開いている（開き度: 0.15）、眉が少し上がっている（上がり度: 0.12）、顔が歪んでいる（総合スコア: 0.45）",
  "result_path": "rooms/room-123/player-abc/features/20241220_123456.json",
  "timestamp": "2024-12-20T12:34:56.789Z"
}
```

---

### Step 4: 結果統合 (Step Functions)

**処理:**
並列実行された2つのLambdaの結果をマージ

**統合後データ:**
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "emotion": "happy",
  "emotion_confidence": 0.95,
  "emotions": {
    "angry": 0.01,
    "disgust": 0.00,
    "fear": 0.00,
    "happy": 0.95,
    "sad": 0.00,
    "surprise": 0.03,
    "neutral": 0.01
  },
  "total_distortion": 0.45,
  "metrics": {
    "jaw_drop": 0.15,
    "asymmetry": 0.08,
    "brow_raise": 0.12,
    "total_distortion": 0.45
  },
  "features": { ... },
  "description": "口が大きく開いている...",
  "timestamp": "2024-12-20T12:34:56.789Z"
}
```

---

### Step 5: LLM Comment Generator Lambda (※未実装)

**エンドポイント:** Lambda関数（Step Functionsから呼び出し）

**入力:**
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "emotion": "happy",
  "emotion_confidence": 0.95,
  "total_distortion": 0.45,
  "description": "口が大きく開いている..."
}
```

**処理:**
1. 感情データと歪みスコアからプロンプト生成
2. OpenAI APIで面白いコメント生成
3. 結果をFirebaseに保存: `rooms/{room_id}/{player_uuid}/comment/{timestamp}.json`

**出力:**
```json
{
  "status": "success",
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "comment": "口開きすぎwww バカっぽくて最高！その笑顔、伝説級だね！",
  "score": 85,
  "result_path": "rooms/room-123/player-abc/comment/20241220_123456.json",
  "timestamp": "2024-12-20T12:34:56.789Z"
}
```

---

### 最終レスポンス (Step Functions)

**Step Functions実行完了後のレスポンス:**
```json
{
  "statusCode": 200,
  "body": {
    "status": "success",
    "room_id": "room-123",
    "player_uuid": "player-abc",
    "emotion": "happy",
    "emotion_confidence": 0.95,
    "total_distortion": 0.45,
    "comment": "口開きすぎwww バカっぽくて最高！",
    "score": 85,
    "results": {
      "emotion_result_url": "https://storage.googleapis.com/.../result/xxx.json",
      "features_result_url": "https://storage.googleapis.com/.../features/xxx.json",
      "comment_result_url": "https://storage.googleapis.com/.../comment/xxx.json"
    },
    "execution_arn": "arn:aws:states:ap-northeast-1:xxx:execution:xxx",
    "timestamp": "2024-12-20T12:34:56.789Z"
  }
}
```

---

## 🔧 実装済みコンポーネント

### ✅ 実装済み

1. **HuggingFace Spaces (顔検出・切り取り)**
   - エンドポイント: `https://asheze-opencv-face-detector.hf.space/upload`
   - 状態: デプロイ済み（要確認）

2. **emotion-detector Lambda**
   - エンドポイント: `https://qdi1rk8kzi.execute-api.ap-northeast-1.amazonaws.com`
   - 状態: デプロイ済み・テスト済み

3. **face-feature-analyzer Lambda**
   - エンドポイント: `https://ispe1b6ij7.execute-api.ap-northeast-1.amazonaws.com`
   - 状態: デプロイ済み・テスト済み

4. **Firebase Storage**
   - バケット: `nabeatsu-8aa81.firebasestorage.app`
   - 状態: 設定済み

### 🚧 未実装

1. **AWS Step Functions**
   - 状態: 未作成
   - 必要な作業:
     - Step Functions State Machineの作成
     - API Gateway統合
     - HFからのトリガー設定

2. **LLM Comment Generator Lambda**
   - 状態: 未実装
   - 必要な作業:
     - Lambda関数の実装
     - OpenAI API統合
     - プロンプト設計

3. **HF → Step Functions連携**
   - 状態: 未実装
   - 必要な作業:
     - HFからStep Functionsを呼び出すコード追加
     - 非同期処理の実装

---

## 📝 次のステップ

1. **Step Functions State Machineを作成**
   - 並列処理の定義
   - Lambda関数の統合
   - エラーハンドリング

2. **HuggingFace SpacesにStep Functions呼び出しを追加**
   - Boto3でStep Functions起動
   - 非同期処理の実装

3. **LLM Comment Generator Lambdaを実装**
   - OpenAI API統合
   - プロンプト設計
   - Firebase保存

4. **統合テスト**
   - エンドツーエンドのフローテスト
   - パフォーマンス測定

---

## 🔗 リソースURL

- **Lambda Console**: https://ap-northeast-1.console.aws.amazon.com/lambda/home?region=ap-northeast-1
- **Step Functions Console**: https://ap-northeast-1.console.aws.amazon.com/states/home?region=ap-northeast-1
- **Firebase Console**: https://console.firebase.google.com/project/nabeatsu-8aa81
- **HuggingFace Spaces**: https://huggingface.co/spaces/asheze/opencv-face-detector

---

## 💡 技術スタック

- **顔検出**: OpenCV Haar Cascade (HuggingFace Spaces)
- **感情検出**: AWS Rekognition
- **顔特徴量分析**: MediaPipe Face Mesh
- **オーケストレーション**: AWS Step Functions
- **ストレージ**: Firebase Storage
- **LLM**: OpenAI GPT-4 (予定)
- **言語**: Python 3.9
- **インフラ**: AWS Lambda (Container Image)

