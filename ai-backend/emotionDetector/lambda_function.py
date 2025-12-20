"""
AWS Lambda Function: Emotion Detection with AWS Rekognition
Firebase StorageからRoom ID/Player UUIDで画像を取得し、AWS Rekognitionで感情検出を行う
"""

import json
import os
from datetime import datetime
import firebase_admin
from firebase_admin import credentials, storage
import boto3


# Firebase初期化（Lambda初期化時に1回だけ）
firebase_app = None
bucket = None

# Rekognitionクライアントの初期化（Lambda初期化時に1回だけ）
rekognition_client = None


def get_rekognition_client():
    """Rekognitionクライアントをシングルトンで取得"""
    global rekognition_client
    if rekognition_client is None:
        rekognition_client = boto3.client("rekognition")
    return rekognition_client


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
                "message": "Emotion detection completed and saved",
                "room_id": "room-12345",
                "player_uuid": "player-abc",
                "result_path": "rooms/room-12345/player-abc/result/20241220_123456.json",
                "result_url": "https://storage.googleapis.com/.../result/20241220_123456.json",
                "emotion": "happy",
                "confidence": 0.95,
                "timestamp": "2024-01-01T12:00:00"
            }
        }

        保存されるJSONファイルの内容:
        {
            "room_id": "room-12345",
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
            "source_image_path": "rooms/room-12345/player-abc/abc123.jpg",
            "timestamp": "2024-01-01T12:00:00"
        }
    """

    try:
        # デバッグ: 受け取った event をログ出力
        print(
            f"🔍 emotionDetector Lambda received event: {json.dumps(event, default=str)}"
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

        print(
            f"🔍 Extracted parameters: room_id={room_id}, player_uuid={player_uuid}, turn_id={turn_id}, image_path={image_path}"
        )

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

        # AWS Rekognitionで感情検出
        rekognition = get_rekognition_client()

        try:
            response = rekognition.detect_faces(
                Image={"Bytes": image_bytes}, Attributes=["ALL"]
            )
        except Exception as e:
            return {
                "statusCode": 500,
                "body": json.dumps(
                    {
                        "error": f"Rekognition API error: {str(e)}",
                        "room_id": room_id,
                        "player_uuid": player_uuid,
                    }
                ),
            }

        if not response["FaceDetails"] or len(response["FaceDetails"]) == 0:
            return {
                "statusCode": 404,
                "body": json.dumps(
                    {
                        "error": "No face detected in the image",
                        "room_id": room_id,
                        "player_uuid": player_uuid,
                        "source_image_path": latest_blob.name,
                    }
                ),
            }

        # 最初の顔の感情を取得（複数顔がある場合は最初のみ）
        face_detail = response["FaceDetails"][0]
        emotions = face_detail.get("Emotions", [])

        if not emotions:
            return {
                "statusCode": 404,
                "body": json.dumps(
                    {
                        "error": "No emotion data available",
                        "room_id": room_id,
                        "player_uuid": player_uuid,
                    }
                ),
            }

        # Rekognitionの感情データを整形
        # Rekognitionの感情: HAPPY, SAD, ANGRY, CONFUSED, DISGUSTED, SURPRISED, CALM, UNKNOWN, FEAR
        face_emotions = {}
        emotion_mapping = {
            "HAPPY": "happy",
            "SAD": "sad",
            "ANGRY": "angry",
            "DISGUSTED": "disgust",
            "SURPRISED": "surprise",
            "FEAR": "fear",
            "CALM": "neutral",
            "CONFUSED": "neutral",
            "UNKNOWN": "neutral",
        }

        for emotion in emotions:
            emotion_type = emotion["Type"]
            confidence_value = emotion["Confidence"] / 100.0  # 0-1に正規化
            mapped_emotion = emotion_mapping.get(emotion_type, "neutral")

            # 同じ感情タイプがある場合は最大値を取る
            if mapped_emotion in face_emotions:
                face_emotions[mapped_emotion] = max(
                    face_emotions[mapped_emotion], confidence_value
                )
            else:
                face_emotions[mapped_emotion] = confidence_value

        # 全ての感情タイプを含める（存在しない場合は0.0）
        all_emotions = {
            "angry": face_emotions.get("angry", 0.0),
            "disgust": face_emotions.get("disgust", 0.0),
            "fear": face_emotions.get("fear", 0.0),
            "happy": face_emotions.get("happy", 0.0),
            "sad": face_emotions.get("sad", 0.0),
            "surprise": face_emotions.get("surprise", 0.0),
            "neutral": face_emotions.get("neutral", 0.0),
        }

        # 最も高い確信度の感情を取得
        emotion_name = max(all_emotions, key=all_emotions.get)
        confidence = all_emotions[emotion_name]

        # 結果をJSONとして作成
        result_data = {
            "room_id": room_id,
            "player_uuid": player_uuid,
            "turn_id": turn_id,
            "count_number": count_number,
            "emotion": emotion_name,
            "confidence": float(confidence),
            "emotions": {k: float(v) for k, v in all_emotions.items()},
            "source_image_url": latest_blob.public_url,
            "source_image_path": latest_blob.name,
            "timestamp": datetime.now().isoformat(),
        }

        # Result Path Strategy: Derive from image_path to ensure consistency with Frontend structure
        if image_path:
             # image_path: rooms/A/B/turns/1/images/img.jpg
             # Goal: rooms/A/B/turns/1/result/timestamp.json
             # or rooms/A/B/turns/1/result/img_uuid.json
             
             # Get parent directory of images (i.e., turns/1)
             # Start: rooms/A/B/turns/1/images/img.jpg
             image_dir = os.path.dirname(image_path) # .../images
             turn_dir = os.path.dirname(image_dir)   # .../turns/1
             
             # Save to 'result' folder under the turn
             result_filename = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
             result_path = f"{turn_dir}/result/{result_filename}"
        else:
             # Fallback
             result_path = f"rooms/{room_id}/{player_uuid}/turns/{turn_id}/result/{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"

        print(f"💾 Saving result to Firebase Storage: {result_path}")
        result_blob = fb_bucket.blob(result_path)
        result_blob.upload_from_string(
            json.dumps(result_data, indent=2), content_type="application/json"
        )
        print(f"✅ Result saved to Firebase Storage: {result_path}")
        
        # Make public
        result_blob.make_public()

        # レスポンス（結果の保存場所を返す）
        response_body = {
            "status": "success",
            "message": "Emotion detection completed and saved",
            "room_id": room_id,
            "player_uuid": player_uuid,
            "turn_id": turn_id,
            "count_number": count_number,
            "result_path": result_path,
            "result_url": result_blob.public_url,
            "emotion": emotion_name,
            "confidence": float(confidence),
            "timestamp": datetime.now().isoformat(),
        }

        return {
            "statusCode": 200,
            "headers": {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*",
            },
            "body": json.dumps(response_body),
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
            {"room_id": "test-room-123", "player_uuid": "player-test-001"}
        )
    }

    result = lambda_handler(test_event, None)
    print(json.dumps(json.loads(result["body"]), indent=2))
