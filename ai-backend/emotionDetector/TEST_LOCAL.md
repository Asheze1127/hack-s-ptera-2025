# emotionDetector ローカルテストガイド

## 🧪 ローカルテスト方法

### 1. Firebase認証情報を準備

`test_local.py`の9行目付近を編集して、実際のFirebase認証情報を設定してください：

```python
os.environ["FIREBASE_CREDENTIALS"] = json.dumps({
    "type": "service_account",
    "project_id": "nabeatsu-8aa81",
    "private_key_id": "...",
    "private_key": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
    "client_email": "...",
    "client_id": "...",
    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
    "token_uri": "https://oauth2.googleapis.com/token",
    "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
    "client_x509_cert_url": "..."
})
```

### 2. 依存関係をインストール

```bash
cd ai-backend/emotionDetector
pip3 install -r requirements.txt
```

### 3. テストを実行

```bash
python3 test_local.py
```

### 4. 期待される出力

```
=== Lambda関数テスト開始 ===
リクエスト: {'body': '{"room_id": "test-room-002", "player_uuid": "player-kakiuchi-002"}'}

=== レスポンス ===
Status Code: 200

Body:
{
  "status": "success",
  "message": "Emotion detection completed and saved",
  "room_id": "test-room-002",
  "player_uuid": "player-kakiuchi-002",
  "result_path": "rooms/test-room-002/player-kakiuchi-002/result/20241220_134556.json",
  "result_url": "https://storage.googleapis.com/...",
  "emotion": "neutral",
  "confidence": 0.0,
  "timestamp": "2024-12-20T13:45:56"
}

✅ テスト成功！
結果URL: https://storage.googleapis.com/...
```

## 📝 注意事項

- Firebase Storageに`rooms/test-room-002/player-kakiuchi-002/`以下に画像がアップロードされている必要があります
- テスト前に、HuggingFace Spacesで画像をアップロードしておいてください

## 🔗 関連コマンド

```bash
# HuggingFace Spacesに画像をアップロード（先に実行）
curl -X POST https://asheze-opencvfacedetector.hf.space/upload \
  -F "file=@../image.png" \
  -F "room_id=test-room-002" \
  -F "player_uuid=player-kakiuchi-002" \
  -k

# その後、ローカルテストを実行
python3 test_local.py
```

