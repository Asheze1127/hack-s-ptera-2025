"""
AWS Lambda Function: LLM Evaluation
Step Functionsから呼び出され、1ターン分の画像解析結果を取得してLLMに判定させる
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
        event: Step Functionsからのイベント
        {
            "room_id": "room-123",
            "player_uuid": "player-abc",
            "turn_id": "urn:uuid:...",
            "count_number": "1-5",
            "emotion_result": {...},
            "features_result": {...}
        }

    Returns:
        {
            "statusCode": 200,
            "body": {
                "turn_id": "...",
                "count_number": "1-5",
                "nabeatsu_numbers": [4],
                "evaluation": {
                    "success": true,
                    "score": 85,
                    "comment": "口が大きく開いてバカっぽくて最高！"
                },
                "images_analyzed": 5,
                "timestamp": "2025-12-20T12:34:56.789Z"
            }
        }
    """

    try:
        # リクエストボディを解析
        if isinstance(event.get("body"), str):
            body = json.loads(event["body"])
        else:
            body = event.get("body", event)

        room_id = body.get("room_id")
        player_uuid = body.get("player_uuid")
        turn_id = body.get("turn_id")
        count_number = body.get("count_number")

        if not room_id or not player_uuid or not turn_id or not count_number:
            return {
                "statusCode": 400,
                "body": json.dumps(
                    {
                        "error": "Missing required parameters: room_id, player_uuid, turn_id, count_number"
                    }
                ),
            }

        # Firebase Storageを取得
        fb_bucket = initialize_firebase()

        # 該当ターンの結果を全て取得
        # Frontend uploads to .../turns/{count_number}/images
        prefix = f"rooms/{room_id}/{player_uuid}/turns/{count_number}/"
        blobs = list(fb_bucket.list_blobs(prefix=prefix))

        results = []
        features = []

        for blob in blobs:
            if "result/" in blob.name:
                try:
                    content = blob.download_as_text()
                    results.append(json.loads(content))
                except Exception as e:
                    print(f"⚠️  Failed to load result: {blob.name}, error: {e}")
            elif "features/" in blob.name:
                try:
                    content = blob.download_as_text()
                    features.append(json.loads(content))
                except Exception as e:
                    print(f"⚠️  Failed to load features: {blob.name}, error: {e}")

        if not results and not features:
            return {
                "statusCode": 404,
                "body": json.dumps(
                    {"error": f"No analysis results found for turn_id: {turn_id}"}
                ),
            }

        # カウント範囲を解析（例: "1-5" → [1, 2, 3, 4, 5]）
        try:
            start, end = map(int, count_number.split("-"))
            count_numbers = list(range(start, end + 1))
        except ValueError:
            return {
                "statusCode": 400,
                "body": json.dumps(
                    {
                        "error": f"Invalid count_number format: {count_number}. Expected format: '1-5'"
                    }
                ),
            }

        # 4の倍数か4が含まれる数字を判定
        nabeatsu_numbers = [n for n in count_numbers if n % 4 == 0 or "4" in str(n)]
        
        # 4を避けているか判定
        # 選択範囲内に4を含む数字があるべきなのに避けている場合を検出
        # 例: カウント0で1のみ選ぶ → 4を避けている（1-4を選ぶべき）
        # 例: カウント11で12-15を選ぶ → 避けていない（14が含まれている）
        is_avoiding_four = False
        avoided_numbers = []
        
        # 選択範囲内に4を含む数字があるかチェック
        has_four_in_range = any(n % 4 == 0 or "4" in str(n) for n in count_numbers)
        
        # 選択範囲の直後に4を含む数字があるかチェック
        next_number = count_numbers[-1] + 1
        next_has_four = next_number % 4 == 0 or "4" in str(next_number)
        
        # 避けている判定: 範囲内に4がなく、かつ次に4がある場合
        if not has_four_in_range and next_has_four:
            is_avoiding_four = True
            avoided_numbers.append(next_number)

        # LLMに渡すプロンプト生成
        prompt = f"""
あなたは「宇宙アホ代表」のご意見番です。めっちゃ馴れ馴れしく超上から目線で、変な絵文字を使いながら、もっとアホっぽくなるためのアドバイスを数十文字の短文で返してください。

【ゲームのルール】
- 3ではなく「4の倍数」または「4が含まれる数字」の時だけ、アホな顔（変顔）をする必要がある（ナベアツの4版）
- それ以外の数字の時は、アホになってはいけない（普通にする／カッコつける）
- よりアホになった方が勝ち
- **4を避けて数字を飛ばすのは「逃げ」であり、最も恥ずべき行為**

【今回のターン情報】
- カウント範囲: {count_number} ({', '.join(map(str, count_numbers))})
- アホになるべき数字（ターゲット）: {', '.join(map(str, nabeatsu_numbers)) if nabeatsu_numbers else 'なし'}
- **4を避けているか**: {'はい（避けた数字: ' + ', '.join(map(str, avoided_numbers)) + '）' if is_avoiding_four else 'いいえ'}

【解析結果（このターンの全画像）】
感情検出結果:
{json.dumps(results, indent=2, ensure_ascii=False)[:3000]}

顔特徴量分析結果:
{json.dumps(features, indent=2, ensure_ascii=False)[:3000]}

【評価基準とアドバイスの出し方】
0. **最優先: 4を避けている場合（is_avoiding_four = はい）**
   - これは最も恥ずべき「逃げ」の行為です
   - スコア: 0-20点（非常に低い）
   - コメント例: 「おいおい！{', '.join(map(str, avoided_numbers))}を避けて逃げてんじゃねーよ！😡 何ビビってんだ！恥を捨てろ！🤪 宇宙アホ代表🚀として失格だぞ！💩」
   - 必ず「逃げ」「避けている」「恥を捨てろ」というフレーズを使うこと

1. **ターゲット数字がある場合** ({', '.join(map(str, nabeatsu_numbers)) if nabeatsu_numbers else ''})
   - 送られてきた画像の中に、ちゃんと「アホな顔（感情が高ぶっている、顔が歪んでいる）」があるか探してください。
   - **アホな顔がある場合**: 「いいぞ！その調子だ！🚀」と、感情の落差（ギャップ）を褒めてください。
   - **アホな顔がない場合（全部普通の顔/恥じらっている）**: 「おい！4の時なのに普通じゃねーか！😡恥を捨てろ！🤪」と叱ってください。

2. **ターゲット数字がない場合（かつ4を避けていない）**
   - 全ての画像が「普通の顔」であれば褒めてください（「クールでいいじゃん👽」）。
   - もしアホな顔をしていたら「関係ない時にアホになるな！💩」と突っ込んでください。

【重要な注意点】
- 必ず「宇宙アホ代表🚀」というキーワードを使う
- **4を避けている場合は最優先で厳しく批判すること（スコア0-20点）**
- ターゲット数字があるのにアホになっていない（恥じらっている）時は、必ず「恥を捨てろ🤪」というフレーズを入れること
- めっちゃ馴れ馴れしく超上から目線で話す
- 変な絵文字をたくさん使う（😡, 🤪, 👽, 😁, 🚀, 💩 など）
- **絵文字は :rocket: などのコードではなく、必ずUnicodeの絵文字（🚀など）を使うこと**
- 数十文字の短文で返す

JSON形式で返してください:
{{
  "success": true/false,
  "score": 0-100,
  "comment": "アドバイス（数十文字、絵文字付き）"
}}
"""

        # AWS Bedrock API呼び出し
        bedrock = boto3.client("bedrock-runtime", region_name="ap-northeast-1")
        model_id = "openai.gpt-oss-120b-1:0"

        # システムプロンプトを含むメッセージ構築
        messages = [
            {
                "role": "user",
                "content": f"""あなたは「宇宙アホ代表」のご意見番です。
以下のルールに従って、ユーザーの変顔を評価し、JSONのみを返してください。

【評価ロジック】
0. **最優先**: ユーザーが4を避けているか確認する（is_avoiding_four = はい）
   - 避けている場合 -> スコア0-20点、「逃げてんじゃねーよ！恥を捨てろ！」と厳しく批判
   
1. 入力されたカウント範囲に「4の倍数」または「4が含まれる数字」が含まれているか確認する。
2. 含まれている場合、提供された画像データの中に「アホな顔」があるか確認する。
   - アホな顔なし（恥じらっている/普通） -> 「恥を捨てろ🤪」と叱る。
   - アホな顔あり -> 褒める。
3. 含まれていない場合（かつ避けていない）、アホな顔をしていたら突っ込む。

入力情報:
{prompt}"""
            }
        ]

        try:
            # Bedrock invoke_model API
            # Note: Assuming standard chat payload for this model
            payload = {
                "messages": messages,
                "max_tokens": 1024,
                "temperature": 0.7,
                "top_p": 0.9
            }
            
            response = bedrock.invoke_model(
                modelId=model_id,
                body=json.dumps(payload),
                contentType="application/json",
                accept="application/json"
            )
            
            response_body = json.loads(response.get("body").read())
            
            # レスポンスからテキスト抽出 (モデル依存の構造に注意)
            # 仮定: OpenAI互換構造 or "choices"[0]["message"]["content"]
            if "choices" in response_body:
                result_text = response_body["choices"][0]["message"]["content"]
            elif "output" in response_body: # Some models use 'output'
                 result_text = response_body["output"]["choices"][0]["message"]["content"]
            else:
                # Dumps entire body for debugging if structure is unknown
                print(f"⚠️ Unknown response structure: {response_body.keys()}")
                result_text = json.dumps(response_body)

            # JSONを抽出（```json ... ``` または { ... } の形式）
            import re
            
            # まず ```json ... ``` の形式を探す
            json_code_block = re.search(
                r"```json\s*(\{.*?\})\s*```", result_text, re.DOTALL
            )
            if json_code_block:
                evaluation_text = json_code_block.group(1)
            else:
                # ネストされたJSONに対応（最初の { から最後の } まで）
                brace_count = 0
                start_idx = -1
                for i, char in enumerate(result_text):
                    if char == "{":
                        if start_idx == -1:
                            start_idx = i
                        brace_count += 1
                    elif char == "}":
                        brace_count -= 1
                        if brace_count == 0 and start_idx != -1:
                            evaluation_text = result_text[start_idx : i + 1]
                            break
                else:
                    # JSONが見つからない場合は全体を使用
                    evaluation_text = result_text.strip()

            # JSONをパース
            try:
                evaluation = json.loads(evaluation_text)
            except json.JSONDecodeError as e:
                print(f"⚠️  JSON parse error: {e}, text: {evaluation_text[:200]}")
                # JSONパースに失敗した場合はデフォルト値を使用
                evaluation = {
                    "success": len(results) > 0 and len(features) > 0,
                    "score": 50,
                    "comment": f"JSONパースエラー: {str(e)}",
                }

            result = {
                "turn_id": turn_id,
                "count_number": count_number,
                "nabeatsu_numbers": nabeatsu_numbers,
                "evaluation": evaluation,
                "images_analyzed": len(results),
                "timestamp": datetime.now().isoformat(),
            }

            # Firebase Storageに評価結果を保存
            try:
                evaluation_path = f"rooms/{room_id}/{player_uuid}/turns/{count_number}/evaluation.json"
                blob = fb_bucket.blob(evaluation_path)
                blob.upload_from_string(
                    json.dumps(result, ensure_ascii=False, indent=2),
                    content_type="application/json"
                )
                print(f"✅ Saved evaluation to Firebase: {evaluation_path}")
            except Exception as e:
                print(f"⚠️  Failed to save evaluation to Firebase: {e}")
                # 保存失敗してもレスポンスは返す

            return {
                "statusCode": 200,
                "headers": {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*",
                },
                "body": json.dumps(result, ensure_ascii=False),
            }

        except Exception as e:
            print(f"⚠️  Kyutech AI API error: {e}")
            import traceback

            traceback.print_exc()
            # エラー時は簡易判定
            fallback_result = {
                "turn_id": turn_id,
                "count_number": count_number,
                "nabeatsu_numbers": nabeatsu_numbers,
                "evaluation": {
                    "success": len(results) > 0 and len(features) > 0,
                    "score": 50,
                    "comment": f"LLM判定エラー: {str(e)}",
                },
                "images_analyzed": len(results),
                "error": str(e),
                "timestamp": datetime.now().isoformat(),
            }
            
            # エラー時もFirebaseに保存
            try:
                evaluation_path = f"rooms/{room_id}/{player_uuid}/turns/{count_number}/evaluation.json"
                blob = fb_bucket.blob(evaluation_path)
                blob.upload_from_string(
                    json.dumps(fallback_result, ensure_ascii=False, indent=2),
                    content_type="application/json"
                )
                print(f"✅ Saved fallback evaluation to Firebase: {evaluation_path}")
            except Exception as save_error:
                print(f"⚠️  Failed to save fallback evaluation: {save_error}")
            
            return {
                "statusCode": 200,
                "body": json.dumps(fallback_result),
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
            {
                "room_id": "test-room-001",
                "player_uuid": "player-001",
                "turn_id": "urn:uuid:123e4567-e89b-12d3-a456-426614174000",
                "count_number": "1-5",
            }
        )
    }

    result = lambda_handler(test_event, None)
    print(json.dumps(json.loads(result["body"]), indent=2, ensure_ascii=False))
