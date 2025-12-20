# Emotion Detector Lambda Function

AWS Lambda Container Imageを使用した感情検出関数です。HuggingFace SpacesからRoom ID/Player UUIDを受け取り、Firebase Storageから顔画像を取得して感情を判定します。

## 📋 概要

- **トリガー**: API Gateway (HTTP POST)
- **処理フロー**:
  1. HFからRoom ID/Player UUIDを受信
  2. Firebase Storageから最新の顔画像を取得
  3. FaceEmotionRecognizerで感情を判定
  4. 結果を返す

## 🏗️ アーキテクチャ

- **デプロイ方式**: Lambda Container Image (Dockerイメージ)
- **サイズ制限**: 最大10GB（通常のLambdaより大幅に緩い）
- **実行時間**: 最大15分
- **メモリ**: 2048MB（設定可能）

## 📦 ファイル構成

```
emotionDetector/
├── lambda_function.py   # Lambda関数メインコード
├── requirements.txt     # Python依存関係
├── Dockerfile           # Lambda Container Image用
├── deploy.sh            # デプロイスクリプト
└── README.md            # このファイル
```

## 🚀 デプロイ手順

### 1. AWS CLIの設定

```bash
# AWS認証情報を設定
aws configure

# AWS Account IDを確認
aws sts get-caller-identity
```

### 2. デプロイスクリプトを実行

```bash
cd ai-backend/emotionDetector
./deploy.sh
```

### 3. Firebase認証情報を設定

```bash
# 環境変数を設定
aws lambda update-function-configuration \
  --function-name emotion-detector \
  --environment 'Variables={FIREBASE_CREDENTIALS="{...}",FIREBASE_STORAGE_BUCKET="nabeatsu-8aa81.firebasestorage.app"}' \
  --region ap-northeast-1
```

## 📡 API仕様

### リクエスト

```http
POST /
Content-Type: application/json
```

**Body**:
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc"
}
```

### レスポンス

**Status Code**: `200 OK`

```json
{
  "status": "success",
  "message": "Emotion detection completed and saved",
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "result_path": "rooms/room-123/player-abc/result/20241220_123456.json",
  "result_url": "https://storage.googleapis.com/.../result/20241220_123456.json",
  "emotion": "happy",
  "confidence": 0.95,
  "timestamp": "2024-12-20T12:34:56"
}
```

### Firebase Storageに保存される結果JSONファイル

**パス**: `rooms/{room_id}/{player_uuid}/result/{timestamp}.json`

**内容**:
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "emotion": "happy",
  "confidence": 0.95,
  "emotions": {
    "angry": 0.01,
    "disgust": 0.02,
    "fear": 0.01,
    "happy": 0.95,
    "sad": 0.00,
    "surprise": 0.01,
    "neutral": 0.00
  },
  "source_image_url": "https://storage.googleapis.com/.../abc123.jpg",
  "source_image_path": "rooms/room-123/player-abc/abc123.jpg",
  "timestamp": "2024-12-20T12:34:56"
}
```

## 🧪 テスト

### Lambda関数を直接テスト

```bash
aws lambda invoke \
  --function-name emotion-detector \
  --payload '{"body":"{\"room_id\":\"test-room\",\"player_uuid\":\"player-001\"}"}' \
  --region ap-northeast-1 \
  response.json

cat response.json
```

### API Gateway経由でテスト

```bash
curl -X POST https://your-api-gateway-url/prod/emotion \
  -H "Content-Type: application/json" \
  -d '{
    "room_id": "test-room",
    "player_uuid": "player-001"
  }'
```

## 🔧 技術仕様

### 使用ライブラリ

- **firebase-admin**: Firebase Storage連携
- **face-emotion-recognizer**: 感情認識
- **opencv-python-headless**: 画像処理
- **numpy**: 数値計算

### 感情カテゴリ

FaceEmotionRecognizerは以下の7つの感情を検出します:

1. `angry` - 怒り
2. `disgust` - 嫌悪
3. `fear` - 恐怖
4. `happy` - 喜び
5. `sad` - 悲しみ
6. `surprise` - 驚き
7. `neutral` - 中立

### Firebase Storage構造

**入力画像**:
```
rooms/
  └── {room_id}/
      └── {player_uuid}/
          ├── {image_uuid_1}.jpg
          ├── {image_uuid_2}.jpg
          └── {image_uuid_3}.jpg
```

**出力結果**:
```
rooms/
  └── {room_id}/
      └── {player_uuid}/
          └── result/
              ├── 20241220_123456.json
              ├── 20241220_123501.json
              └── 20241220_123506.json
```

最新の画像（`time_created`でソート）を自動的に取得し、感情検出結果を`result/`フォルダに保存します。

## ⚠️ 注意事項

### Lambda実行時間

- 感情検出処理: 約1-3秒
- Firebase画像取得: 約1-2秒
- 合計: 約2-5秒

### メモリ設定

- 推奨: 2048MB
- 最小: 1024MB

### エラーハンドリング

- `400`: リクエストパラメータ不正
- `404`: 画像が見つからない、顔が検出されない
- `500`: サーバー内部エラー

## 🔗 関連ドキュメント

- [AWS Lambda Container Image](https://docs.aws.amazon.com/lambda/latest/dg/images-create.html)
- [Firebase Admin SDK](https://firebase.google.com/docs/admin/setup)
- [FaceEmotionRecognizer](https://github.com/HSE-asavchenko/face-emotion-recognition)

## 📝 更新履歴

### v1.0.0 (2024-12-20)

- 初回実装
- Firebase Storage連携
- FaceEmotionRecognizerによる感情検出
- Lambda Container Imageデプロイ

---

**最終更新**: 2024-12-20

