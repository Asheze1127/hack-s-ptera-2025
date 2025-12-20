# AI Backend API Reference

このドキュメントは、AIバックエンド（顔検出・感情分析・LLM評価）のAPI仕様書です。
Hugging Face Space上でホストされています。

Base URL: `https://asheze-opencvfacedetector.hf.space`

---

## 1. 顔検出・分析 (Batch)

複数の画像を一度に送信し、並列で顔検出・感情分析・特徴量抽出を行い、Firebase Storageに保存します。
**このエンドポイントではLLMによる「変顔判定」は行いません。**

**Endpoint:** `POST /detect`
**Content-Type:** `application/json`

### Request Body
| Field | Type | Description |
|---|---|---|
| `images` | `List[str]` | Base64エンコードされた画像のリスト (必須) |
| `room_id` | `str` | 部屋ID |
| `player_uuid` | `str` | プレイヤーUUID |
| `turn_id` | `str` | ターンID (1ターンごとに一意) |
| `count_number` | `str` | カウント範囲 (例: `"1-5"`) |

**Example Request:**
```json
{
  "images": [
    "data:image/jpeg;base64,/9j/4AAQSk...",
    "data:image/jpeg;base64,/9j/4AAQSk..."
  ],
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "turn_id": "turn-1",
  "count_number": "1-5"
}
```

### Response
検出された顔のリストを返します。

```json
{
  "room_id": "room-123",
  "faces": [
    {
      "id": 0,
      "bbox": [100, 100, 50, 50],
      "confidence": 0.98,
      "image_uuid": "uuid-1",
      "firebase_path": "rooms/room-123/...",
      "url": "https://storage.googleapis.com/...",
      "original_index": 0
    },
    {
      "id": 1,
      "bbox": [120, 110, 55, 55],
      "confidence": 0.95,
      "image_uuid": "uuid-2",
      "firebase_path": "rooms/room-123/...",
      "url": "https://storage.googleapis.com/...",
      "original_index": 1
    }
  ],
  "count": 2,
  "timestamp": "2025-12-20T12:00:00.000000",
  "evaluation": null
}
```

---

## 2. ターン評価 (LLM Evaluation)

指定したターンIDに紐づく、Firebase上の全ての分析結果（検出された全ての顔の感情・特徴）を集約し、LLM (AWS Bedrock: GPT-OSS 120B) で変顔の面白さを判定します。

**Endpoint:** `POST /evaluate-turn`
**Content-Type:** `application/json`

### Request Body
| Field | Type | Description |
|---|---|---|
| `room_id` | `str` | 部屋ID |
| `player_uuid` | `str` | プレイヤーUUID |
| `turn_id` | `str` | 評価対象のターンID |
| `count_number` | `str` | 当該ターンのカウント範囲 (例: `"1-5"`) |

**Example Request:**
```json
{
  "room_id": "room-123",
  "player_uuid": "player-abc",
  "turn_id": "turn-1",
  "count_number": "1-5"
}
```

### Response
LLMによる辛口コメントとスコアが返ってきます。

```json
{
  "turn_id": "turn-1",
  "count_number": "1-5",
  "nabeatsu_numbers": [4],
  "evaluation": {
    "success": true,
    "score": 85,
    "comment": "宇宙アホ代表:rocket: お前の顔はまだ微妙だね:rage: 恥を捨てろ:zany_face: 眉を逆さにして笑い転げろ:alien::grin::poop:"
  },
  "images_analyzed": 5,
  "timestamp": "2025-12-20T12:00:10.000000"
}
```

---

## エラーハンドリング
- **422 Validation Error**: リクエストの形式が誤っている場合（例: `images` が空、必須フィールド欠落）。
- **500 Internal Server Error**: サーバー内部でエラーが発生した場合。

## フロー概要
1. フロントエンドでカメラから画像を複数枚撮影する（例: 0.5秒ごとに5枚）。
2. `POST /detect` に画像をまとめて送信する。
   - サーバー側で並列処理され、Firebaseに分析結果が保存される。
3. ユーザーがアクションを終えたら、`POST /evaluate-turn` を呼び出す。
   - LLMがFirebaseのデータを参照して、総合的な「変顔スコア」を算出する。
