#!/usr/bin/env python3
"""
emotionDetector Lambda関数のローカルテストスクリプト
"""

import json
import sys
import os

# 環境変数を設定（Firebaseの認証情報）
# ローカルテスト用: ai-backend/config/firebaseConfig.json から読み込む
import os.path

config_path = os.path.join(
    os.path.dirname(__file__), "..", "config", "firebaseConfig.json"
)

if os.path.exists(config_path):
    with open(config_path, "r") as f:
        firebase_config = f.read()
    os.environ["FIREBASE_CREDENTIALS"] = firebase_config
else:
    print("⚠️  Warning: firebaseConfig.json not found")
    print(f"   Expected path: {config_path}")
    print("   Please create ai-backend/config/firebaseConfig.json")
    sys.exit(1)
os.environ["FIREBASE_STORAGE_BUCKET"] = "nabeatsu-8aa81.firebasestorage.app"

# lambda_functionをインポート
sys.path.insert(0, os.path.dirname(__file__))
from lambda_function import lambda_handler


def test_emotion_detector():
    """emotionDetector Lambda関数をテスト"""

    # テストイベント
    test_event = {
        "body": json.dumps(
            {"room_id": "test-room-002", "player_uuid": "player-kakiuchi-002"}
        )
    }

    print("=== Lambda関数テスト開始 ===")
    print(f"リクエスト: {test_event}")
    print()

    # Lambda関数を実行
    result = lambda_handler(test_event, None)

    print("=== レスポンス ===")
    print(f"Status Code: {result['statusCode']}")
    print()

    if result["statusCode"] == 200:
        body = json.loads(result["body"])
        print("Body:")
        print(json.dumps(body, indent=2, ensure_ascii=False))
        print()
        print("✅ テスト成功！")
        print(f"結果URL: {body.get('result_url')}")
    else:
        print("❌ テスト失敗")
        print(result["body"])


if __name__ == "__main__":
    test_emotion_detector()
