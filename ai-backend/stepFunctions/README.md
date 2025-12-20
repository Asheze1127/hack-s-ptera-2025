# Step Functions統合 - 実装完了

## 🎯 実装内容

HuggingFace Spacesからの顔検出・保存後、AWS Step Functionsを起動して並列処理を実行する仕組みを実装しました。

## 📊 処理フロー

```
ユーザー → HuggingFace Spaces (/upload)
    ↓
OpenCV Haar Cascade (顔検出・切り取り)
    ↓
Firebase Storage保存 (Await完了まで)
    ↓
Step Functions起動 (POST /analyze)
    ↓
    ├─ emotion-detector Lambda (並列)
    └─ face-feature-analyzer Lambda (並列)
    ↓
結果統合
    ↓
Firebase Storageに保存
```

## 🔗 デプロイ済みリソース

### 1. **Step Functions State Machine**
- **名前**: `henngao-analysis-pipeline`
- **ARN**: `arn:aws:states:ap-northeast-1:459532803945:stateMachine:henngao-analysis-pipeline`
- **コンソール**: https://ap-northeast-1.console.aws.amazon.com/states/home?region=ap-northeast-1

### 2. **API Gateway (Step Functions トリガー)**
- **エンドポイント**: `https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze`
- **メソッド**: POST
- **API ID**: `mu8n5iyl3i`
- **コンソール**: https://ap-northeast-1.console.aws.amazon.com/apigateway/main/api-detail?api=mu8n5iyl3i&region=ap-northeast-1

### 3. **HuggingFace Spaces**
- **Space**: `asheze/opencv-face-detector`
- **エンドポイント**: `https://asheze-opencv-face-detector.hf.space/upload`
- **更新内容**:
  - Firebase保存完了後にStep Functionsを呼び出す
  - `requests`ライブラリを追加
  - 環境変数 `STEP_FUNCTIONS_ENDPOINT` で設定可能

## 📝 API仕様

### HuggingFace Spaces → Step Functions

**エンドポイント:**
```
POST https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze
```

**ペイロード:**
```json
{
  "room_id": "test-room-002",
  "player_uuid": "player-kakiuchi-002",
  "body": "{\"room_id\":\"test-room-002\",\"player_uuid\":\"player-kakiuchi-002\"}"
}
```

**レスポンス:**
```json
{
  "executionArn": "arn:aws:states:ap-northeast-1:xxx:execution:henngao-analysis-pipeline:xxx",
  "startDate": 1.703073896789E9
}
```

## 🧪 テスト方法

### 1. ローカルからStep Functionsをテスト

```bash
curl -X POST "https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze" \
  -H "Content-Type: application/json" \
  -d '{
    "room_id": "test-room-002",
    "player_uuid": "player-kakiuchi-002",
    "body": "{\"room_id\":\"test-room-002\",\"player_uuid\":\"player-kakiuchi-002\"}"
  }'
```

### 2. HuggingFace Spacesから画像アップロード

```bash
curl -X POST "https://asheze-opencv-face-detector.hf.space/upload" \
  -F "file=@image.png" \
  -F "room_id=test-room-002" \
  -F "player_uuid=player-kakiuchi-002"
```

### 3. Step Functions実行状態を確認

AWS Step Functionsコンソールで実行状況を確認：
https://ap-northeast-1.console.aws.amazon.com/states/home?region=ap-northeast-1

## 🔧 環境変数設定

### HuggingFace Spacesに設定が必要な環境変数

1. **FIREBASE_CREDENTIALS** (既存)
   - Firebase Admin SDKの認証情報JSON

2. **FIREBASE_STORAGE_BUCKET** (既存)
   - `nabeatsu-8aa81.firebasestorage.app`

3. **STEP_FUNCTIONS_ENDPOINT** (新規)
   - `https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze`

## 📂 ファイル構成

```
ai-backend/
├── stepFunctions/
│   ├── state-machine.json          # State Machine定義
│   └── deploy.sh                   # デプロイスクリプト
├── openCvFaceDetector/
│   ├── app.py                      # 更新: Step Functions呼び出し追加
│   └── requirements.txt            # 更新: requests追加
├── emotionDetector/
│   └── lambda_function.py          # 感情検出Lambda
└── faceAnalyzer/
    └── lambda_function.py          # 顔特徴量分析Lambda
```

## ⚠️ 注意事項

1. **HuggingFace Spacesのデプロイ**
   - `app.py`と`requirements.txt`の変更をHuggingFace Spacesにpushする必要があります
   - 環境変数 `STEP_FUNCTIONS_ENDPOINT` をSecretsに追加してください

2. **Step Functions実行時間**
   - 並列処理のため、合計で約15-30秒かかります
   - タイムアウトは60秒に設定されています

3. **エラーハンドリング**
   - Step Functions呼び出しに失敗しても、HFからのレスポンスはエラーになりません
   - ログで確認してください

## 🚀 次のステップ

1. **HuggingFace Spacesに更新をデプロイ**
   ```bash
   cd /Users/kakiuchiakira/Code/hackathon/hack's/ptera-cup/ai-backend/openCvFaceDetector
   git add app.py requirements.txt
   git commit -m "Add Step Functions integration"
   git push
   ```

2. **環境変数を設定**
   - HuggingFace Spaces → Settings → Repository secrets
   - `STEP_FUNCTIONS_ENDPOINT` を追加

3. **エンドツーエンドテスト**
   - 画像をアップロード
   - Firebase Storageに画像が保存されることを確認
   - Step Functionsが起動されることを確認
   - 感情検出と顔特徴量分析の結果がFirebaseに保存されることを確認

4. **LLM Comment Generator Lambdaを実装**（次の課題）
   - OpenAI APIを統合
   - Step Functionsに統合

