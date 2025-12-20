import requests
import json
import time

API_ENDPOINT = "https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze"

payload = {
    "inputs": [
        {
            "room_id": "debug-room-jp",
            "player_uuid": "プレイヤー 1",
            "turn_id": "debug-turn",
            "count_number": "1-1",
            "image_uuid": "debug-image",
            "image_path": "debug/path/日本語"
        }
    ]
}

print(f"Sending POST to {API_ENDPOINT}")
print(f"Payload: {json.dumps(payload)}")

try:
    response = requests.post(API_ENDPOINT, json=payload)
    print(f"Status Code: {response.status_code}")
    print(f"Response Body: {response.text}")
except Exception as e:
    print(f"Error: {e}")
