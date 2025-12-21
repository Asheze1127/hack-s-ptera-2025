"""
AWS Lambda Function: Face Feature Analysis
Firebase StorageからRoom ID/Player UUIDで画像を取得し、顔の特徴量を分析

フロー:
1. HFからRoom ID/Player UUIDを受信
2. Firebase Storageから最新の顔画像を取得
3. MediaPipe Face Meshで顔の特徴量を分析
4. 結果をFirebase Storageに保存
"""

import json
import os
from datetime import datetime
import firebase_admin
from firebase_admin import credentials, storage
import cv2
import numpy as np
import sys

# face_analyzer.pyをインポート
sys.path.append(os.path.dirname(__file__))
from face_analyzer import FaceAnalyzer


# Firebase初期化（Lambda初期化時に1回だけ）
firebase_app = None
bucket = None


def initialize_firebase():
    """Firebase Admin SDKを初期化"""
    global firebase_app, bucket

    if firebase_app is None:
        # 環境変数からFirebase認証情報を取得
        firebase_creds = os.environ.get("FIREBASE_CREDENTIALS")

        if firebase_creds:
            cred_dict = json.loads(firebase_creds)
            cred = credentials.Certificate(cred_dict)
        else:
            raise ValueError("Firebase credentials not found")

        # Firebase初期化
        firebase_app = firebase_admin.initialize_app(
            cred,
            {
                "storageBucket": os.environ.get(
                    "FIREBASE_STORAGE_BUCKET", "nabeatsu-8aa81.firebasestorage.app"
                )
            },
        )

        bucket = storage.bucket()

    return bucket


# FaceAnalyzerを初期化（Lambda初期化時に1回だけ）
face_analyzer = None


def load_face_analyzer():
    """顔特徴量分析モデルをロード"""
    global face_analyzer
    if face_analyzer is None:
        face_analyzer = FaceAnalyzer()
    return face_analyzer


def lambda_handler(event, context):
    """
    Lambda ハンドラー

    Args:
        event: API Gatewayからのイベント
        {
            "body": {
                "room_id": "room-12345",
                "player_uuid": "player-abc"
            }
        }

    Returns:
        {
            "statusCode": 200,
            "body": {
                "status": "success",
                "message": "Face feature analysis completed and saved",
                "room_id": "room-12345",
                "player_uuid": "player-abc",
                "result_path": "rooms/room-12345/player-abc/features/20241220_123456.json",
                "result_url": "https://storage.googleapis.com/.../features/20241220_123456.json",
                "total_distortion": 0.45,
                "timestamp": "2024-01-01T12:00:00"
            }
        }

        保存されるJSONファイルの内容:
        {
            "room_id": "room-12345",
            "player_uuid": "player-abc",
            "metrics": {
                "jaw_drop": 0.15,
                "asymmetry": 0.08,
                "brow_raise": 0.12,
                "total_distortion": 0.45
            },
            "features": {
                "mouth": {...},
                "left_eye": {...},
                "right_eye": {...},
                "left_brow": {...},
                "right_brow": {...}
            },
            "description": "口が大きく開いている、...",
            "source_image_url": "https://storage.googleapis.com/.../abc123.jpg",
            "source_image_path": "rooms/room-12345/player-abc/abc123.jpg",
            "timestamp": "2024-01-01T12:00:00"
        }
    """

    try:
        # デバッグ: 受け取った event をログ出力
        print(
            f"🔍 faceAnalyzer Lambda received event: {json.dumps(event, default=str)}"
        )

        # リクエストボディを解析
        if isinstance(event.get("body"), str):
            body = json.loads(event["body"])
        else:
            body = event.get("body", {})

        print(f"🔍 Parsed body: {json.dumps(body, default=str)}")

        room_id = body.get("room_id")
        player_uuid = body.get("player_uuid")
        turn_id = body.get("turn_id")
        count_number = body.get("count_number")
        image_path = body.get("image_path")  # 指定された画像パス（オプション）

        if not room_id:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "No room_id provided"}),
            }

        if not player_uuid:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "No player_uuid provided"}),
            }

        if not turn_id:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "No turn_id provided"}),
            }

        # Firebase Storageを取得
        fb_bucket = initialize_firebase()

        # 画像を取得
        if image_path:
            # 指定された画像パスを使用
            latest_blob = fb_bucket.blob(image_path)
            if not latest_blob.exists():
                return {
                    "statusCode": 404,
                    "body": json.dumps(
                        {
                            "error": "Image not found",
                            "image_path": image_path,
                        }
                    ),
                }
        else:
            # Firebase Storageから最新の画像を取得
            # パス: rooms/{room_id}/{player_uuid}/turns/{turn_id}/images/
            prefix = f"rooms/{room_id}/{player_uuid}/turns/{turn_id}/images/"
            blobs = list(fb_bucket.list_blobs(prefix=prefix))

            if not blobs:
                return {
                    "statusCode": 404,
                    "body": json.dumps(
                        {
                            "error": "No images found",
                            "room_id": room_id,
                            "player_uuid": player_uuid,
                            "turn_id": turn_id,
                        }
                    ),
                }

            # 最新の画像を取得（タイムスタンプでソート）
            latest_blob = sorted(blobs, key=lambda x: x.time_created, reverse=True)[0]

        # 画像をダウンロード
        image_bytes = latest_blob.download_as_bytes()

        # 画像をデコード
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Failed to decode image"}),
            }

        # 顔特徴量分析モデルをロード
        analyzer = load_face_analyzer()

        # 顔を分析
        analysis_result = analyzer.analyze_face(img)

        if analysis_result is None:
            return {
                "statusCode": 404,
                "body": json.dumps(
                    {
                        "error": "No face detected in image",
                        "room_id": room_id,
                        "player_uuid": player_uuid,
                    }
                ),
            }

        # 結果をJSONとして作成
        result_data = {
            "room_id": room_id,
            "player_uuid": player_uuid,
            "turn_id": turn_id,
            "count_number": count_number,
            "metrics": analysis_result["metrics"],
            "features": analysis_result["features"],
            "description": analysis_result["description"],
            "source_image_url": latest_blob.public_url,
            "source_image_path": latest_blob.name,
            "timestamp": datetime.now().isoformat(),
        }

        # Result Path Strategy: Derive from image_path
        if image_path:
             image_dir = os.path.dirname(image_path) 
             turn_dir = os.path.dirname(image_dir)   
             result_filename = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
             result_path = f"{turn_dir}/features/{result_filename}"
        else:
             result_path = f"rooms/{room_id}/{player_uuid}/turns/{turn_id}/features/{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"

        print(f"💾 Saving result to Firebase Storage: {result_path}")
        result_blob = fb_bucket.blob(result_path)
        result_blob.upload_from_string(
            json.dumps(result_data, indent=2, ensure_ascii=False),
            content_type="application/json",
        )
        print(f"✅ Result saved to Firebase Storage: {result_path}")

        # 結果を公開URLとして取得可能にする
        result_blob.make_public()
        print(f"✅ Result made public: {result_blob.public_url}")

        # レスポンス（結果の保存場所を返す）
        response_body = {
            "status": "success",
            "message": "Face feature analysis completed and saved",
            "room_id": room_id,
            "player_uuid": player_uuid,
            "turn_id": turn_id,
            "count_number": count_number,
            "result_path": result_path,
            "result_url": result_blob.public_url,
            "total_distortion": float(analysis_result["metrics"]["total_distortion"]),
            "timestamp": datetime.now().isoformat(),
        }

        return {
            "statusCode": 200,
            "headers": {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
            },
            "body": json.dumps(response_body, ensure_ascii=False),
        }

    except Exception as e:
        print(f"Error: {str(e)}")
        import traceback

        traceback.print_exc()
        return {"statusCode": 500, "body": json.dumps({"error": str(e)})}


# ローカルテスト用
if __name__ == "__main__":
    # サンプルイベント
    test_event = {
        "body": json.dumps(
            {"room_id": "test-room-002", "player_uuid": "player-kakiuchi-002"}
        )
    }

    result = lambda_handler(test_event, None)
    print(json.dumps(json.loads(result["body"]), indent=2, ensure_ascii=False))
