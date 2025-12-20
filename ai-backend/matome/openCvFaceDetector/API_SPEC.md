# OpenCV Face Detector API 仕様書

## 📋 概要

OpenCVを使用した顔検出APIです。アップロードされた画像から顔を検出し、検出された顔画像をFirebase Storageに保存します。

- **ベースURL**: `https://asheze-opencvfacedetector.hf.space`
- **プロトコル**: HTTPS
- **レスポンス形式**: JSON

---

## 🔌 エンドポイント一覧

### 1. ヘルスチェック

サーバーの稼働状態を確認します。

#### リクエスト

```http
GET /
```

#### レスポンス

**Status Code**: `200 OK`

```json
{
  "status": "ok",
  "service": "OpenCV Face Detector",
  "version": "1.0.0"
}
```

#### 例

```bash
curl https://asheze-opencvfacedetector.hf.space/
```

---

### 2. 顔検出（Base64形式）

Base64エンコードされた画像から顔を検出し、Firebase Storageに保存します。

#### リクエスト

```http
POST /detect
Content-Type: application/json
```

**Body Parameters**:

| パラメータ | 型 | 必須 | 説明 |
|----------|------|------|------|
| `image` | string | ✅ | Base64エンコードされた画像データ<br>（Data URI形式: `data:image/jpeg;base64,...`） |
| `room_id` | string | ✅ | 部屋ID（UUID推奨） |
| `player_uuid` | string | ✅ | プレイヤーUUID |

**リクエスト例**:

```json
{
  "image": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAA...",
  "room_id": "room-123e4567-e89b-12d3",
  "player_uuid": "player-a456-789b-12c3"
}
```

#### レスポンス

**Status Code**: `200 OK`

```json
{
  "room_id": "room-123e4567-e89b-12d3",
  "faces": [
    {
      "id": 0,
      "bbox": [120, 80, 200, 200],
      "image_uuid": "face-uuid-123",
      "firebase_path": "rooms/room-123e4567-e89b-12d3/player-a456-789b-12c3/face-uuid-123.jpg",
      "url": "https://storage.googleapis.com/nabeatsu-8aa81.firebasestorage.app/rooms/..."
    }
  ],
  "count": 1,
  "timestamp": "2024-12-20T12:34:56.789012"
}
```

**レスポンスフィールド**:

| フィールド | 型 | 説明 |
|----------|------|------|
| `room_id` | string | 部屋ID |
| `faces` | array | 検出された顔の配列 |
| `faces[].id` | integer | 顔のインデックス（0から開始） |
| `faces[].bbox` | array[int] | バウンディングボックス `[x, y, width, height]` |
| `faces[].image_uuid` | string | 顔画像のUUID |
| `faces[].firebase_path` | string | Firebase Storage内のパス |
| `faces[].url` | string | 公開URL（直接アクセス可能） |
| `count` | integer | 検出された顔の数 |
| `timestamp` | string | 処理日時（ISO 8601形式） |

#### エラーレスポンス

**Status Code**: `400 Bad Request`

```json
{
  "detail": "Failed to decode image"
}
```

**Status Code**: `500 Internal Server Error`

```json
{
  "detail": "Firebase initialization failed: ..."
}
```

#### 例

```bash
# 画像をBase64エンコード
IMAGE_BASE64=$(base64 -i image.jpg | tr -d '\n')

# APIリクエスト
curl -X POST https://asheze-opencvfacedetector.hf.space/detect \
  -H "Content-Type: application/json" \
  -d "{
    \"image\": \"data:image/jpeg;base64,${IMAGE_BASE64}\",
    \"room_id\": \"room-123\",
    \"player_uuid\": \"player-abc\"
  }"
```

---

### 3. 顔検出（ファイルアップロード形式）

画像ファイルを直接アップロードして顔を検出します。

#### リクエスト

```http
POST /upload
Content-Type: multipart/form-data
```

**Form Parameters**:

| パラメータ | 型 | 必須 | デフォルト | 説明 |
|----------|------|------|----------|------|
| `file` | file | ✅ | - | 画像ファイル（JPEG, PNG対応） |
| `room_id` | string | ❌ | `"default"` | 部屋ID |
| `player_uuid` | string | ❌ | `"default"` | プレイヤーUUID |

#### レスポンス

`/detect`エンドポイントと同じ形式

#### 例

```bash
curl -X POST https://asheze-opencvfacedetector.hf.space/upload \
  -F "file=@image.jpg" \
  -F "room_id=room-123" \
  -F "player_uuid=player-abc"
```

---

## 📁 Firebase Storage構造

検出された顔画像は以下の階層構造で保存されます：

```
rooms/
  └── {room_id}/
      └── {player_uuid}/
          ├── {image_uuid_1}.jpg
          ├── {image_uuid_2}.jpg
          └── {image_uuid_3}.jpg
```

**例**:
```
rooms/room-123e4567-e89b-12d3/player-a456-789b-12c3/face-abc123.jpg
```

---

## 🔧 技術仕様

### 顔検出アルゴリズム

- **ライブラリ**: OpenCV (opencv-python-headless)
- **検出器**: Haar Cascade Classifier (`haarcascade_frontalface_default.xml`)
- **パラメータ**:
  - `scaleFactor`: 1.1
  - `minNeighbors`: 5
  - `minSize`: (30, 30)

### 画像処理

- **圧縮形式**: JPEG
- **品質**: 90%
- **処理フロー**:
  1. Base64デコード
  2. グレースケール変換
  3. 顔検出
  4. 検出領域の切り出し
  5. JPEG圧縮
  6. Firebase Storageアップロード

### レート制限

- HuggingFace Spacesの制限に準拠
- 同時接続数: 制限なし（推奨: 10以下）

---

## 🔐 認証・セキュリティ

### CORS設定

すべてのオリジンからのアクセスを許可しています。

```
Access-Control-Allow-Origin: *
```

### Firebase認証

- サーバーサイドでFirebase Admin SDKを使用
- クライアント側での認証は不要
- アップロードされた画像は公開URL（`make_public()`）で誰でもアクセス可能

---

## ⚠️ 注意事項・制限事項

### 画像サイズ

- **推奨サイズ**: 1MB以下
- **最大サイズ**: HuggingFace Spacesのリクエスト制限に準拠

### 検出精度

- 正面顔の検出精度が最も高い
- 横顔や斜め顔は検出されない場合がある
- 画像が暗い、ぼやけている場合は検出精度が低下

### パフォーマンス

- 1枚の画像処理: 約1-3秒
- 顔の数が多い場合は処理時間が増加
- 初回リクエスト（コールドスタート）: 約10-30秒

### ストレージ

- Firebase Storageの容量制限に注意
- 無料プラン: 5GB
- 有料プラン: プランに応じた容量

---

## 🐛 エラーコード一覧

| Status Code | 説明 | 対処方法 |
|------------|------|---------|
| `400` | 画像のデコードに失敗 | 画像形式を確認してください（JPEG, PNG推奨） |
| `422` | リクエストパラメータが不正 | 必須パラメータ（image, room_id, player_uuid）を確認 |
| `500` | サーバー内部エラー | Firebase認証情報を確認、またはログを確認 |

---

## 📊 レスポンスタイム目安

| 条件 | 処理時間 |
|------|---------|
| 顔1つ、小さい画像（<500KB） | 1-2秒 |
| 顔1つ、大きい画像（1-2MB） | 2-4秒 |
| 顔複数（3-5人） | 3-6秒 |
| コールドスタート（初回） | 10-30秒 |

---

## 🧪 テストケース

### 正常系

```bash
# ケース1: 1人の顔が写っている画像
curl -X POST https://asheze-opencvfacedetector.hf.space/upload \
  -F "file=@test_single_face.jpg" \
  -F "room_id=test-room-1" \
  -F "player_uuid=player-test-1"

# 期待結果: count=1, faces配列に1つの要素
```

```bash
# ケース2: 複数人の顔が写っている画像
curl -X POST https://asheze-opencvfacedetector.hf.space/upload \
  -F "file=@test_multiple_faces.jpg" \
  -F "room_id=test-room-2" \
  -F "player_uuid=player-test-2"

# 期待結果: count=検出された顔の数, faces配列に複数の要素
```

### 異常系

```bash
# ケース3: 顔が写っていない画像
curl -X POST https://asheze-opencvfacedetector.hf.space/upload \
  -F "file=@test_no_face.jpg" \
  -F "room_id=test-room-3" \
  -F "player_uuid=player-test-3"

# 期待結果: count=0, faces=[]
```

```bash
# ケース4: 不正な画像ファイル
curl -X POST https://asheze-opencvfacedetector.hf.space/upload \
  -F "file=@test_invalid.txt" \
  -F "room_id=test-room-4" \
  -F "player_uuid=player-test-4"

# 期待結果: 400 Bad Request
```

---

## 📝 変更履歴

### v1.1.0 (2024-12-20)

- **修正**: `/upload`エンドポイントで`room_id`と`player_uuid`が正しく受け取れるように`Form()`を使用
- フォームデータのパラメータ処理を改善

### v1.0.0 (2024-12-20)

- 初回リリース
- OpenCV Haar Cascade顔検出機能
- Firebase Storage連携
- Base64形式とファイルアップロード形式の両対応
- ストレージ構造: `rooms/{room_id}/{player_uuid}/{image_uuid}.jpg`

---

## 🔗 関連ドキュメント

- [セットアップガイド](./SETUP.md)
- [デプロイガイド](./DEPLOY.md)
- [README](./README.md)

---

## 📞 サポート

問題が発生した場合は、以下を確認してください：

1. Firebase認証情報が正しく設定されているか
2. 画像形式が対応しているか（JPEG, PNG）
3. HuggingFace Spacesのログを確認

---

**最終更新**: 2024-12-20

