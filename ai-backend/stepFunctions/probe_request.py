import requests
import json

API_ENDPOINT = "https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/analyze"

base_payload = {
    "inputs": [
        {
            "room_id": "probe-room",
            "player_uuid": "probe-player",
             "turn_id": "probe-turn",
             "count_number": "1-1",
            "image_path": "probe/path"
        }
    ]
}

def test_request(name, headers):
    print(f"--- Testing {name} ---")
    try:
        # Use simple string body for text/plain test, json dump for others
        data = json.dumps(base_payload)
        response = requests.post(API_ENDPOINT, data=data, headers=headers, timeout=10)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text}")
    except Exception as e:
        print(f"Error: {e}")
    print("\n")

# Scenario 1: Standard JSON (Verified working)
test_request("Standard JSON", {"Content-Type": "application/json"})

# Scenario 2: Text Plain (Current Frontend)
test_request("Text Plain", {"Content-Type": "text/plain"})

# Scenario 3: JSON with Charset (Browser default)
test_request("JSON with Charset", {"Content-Type": "application/json; charset=UTF-8"})

# Scenario 4: Browser-like Headers (Origin, Referer)
test_request("Browser Simulation", {
    "Content-Type": "application/json",
    "Origin": "http://localhost:3000",
    "Referer": "http://localhost:3000/",
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Safari/537.36"
})

# Scenario 5: Text Plain with Charset
test_request("Text Plain with Charset", {"Content-Type": "text/plain; charset=UTF-8"})
