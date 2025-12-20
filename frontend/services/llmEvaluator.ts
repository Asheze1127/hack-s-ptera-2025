export interface LLMEvaluationResult {
    success: boolean;
    score: number;
    comment: string;
}

export const evaluateTurn = async (
    roomId: string,
    playerUuid: string,
    turnId: string,
    countNumber: string
): Promise<LLMEvaluationResult> => {
    const apiEndpoint = "https://mu8n5iyl3i.execute-api.ap-northeast-1.amazonaws.com/evaluate";

    const payload = {
        room_id: roomId,
        player_uuid: playerUuid,
        turn_id: turnId,
        count_number: countNumber,
    };

    const maxRetries = 10; // 2 seconds * 10 = 20 seconds max
    const retryDelay = 2000;

    for (let i = 0; i < maxRetries; i++) {
        try {
            console.log(`Polling LLM evaluation (Attempt ${i + 1}/${maxRetries})...`);
            const response = await fetch(apiEndpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (response.status === 404) {
                // Not ready yet (results not in Firebase)
                console.log("Results not ready yet, retrying...");
                await new Promise((resolve) => setTimeout(resolve, retryDelay));
                continue;
            }

            if (!response.ok) {
                throw new Error(`LLM API Error: ${response.status}`);
            }

            const data = await response.json();

            // Check success flag in body too, just in case
            if (data.body) {
                // Lambda sometimes returns { statusCode, body: string } if not using proxy correctly?
                // But we configured Lambda Proxy, so it returns raw JSON.
                // The Lambda code returns { statusCode: 200, body: json_string }.
                // Wait, if using Lambda Proxy with HTTP API, the Lambda return value format matters.
                // My lambda returns { statusCode: 200, body: json.dumps(...) }.
                // HTTP API V2 automatically extracts 'body' if it's a proxy response?
                // Actually, for HTTP API payload 2.0, if the lambda returns structured response, API Gateway passes it through.
                // If the body is stringified JSON, we need to parse it?
                // Let's assume standard behavior first, but be robust.
            }

            // data.evaluation contains { success, score, comment }
            if (data.evaluation) {
                return data.evaluation;
            } else if (data.body) {
                // If double encoded
                try {
                    const parsed = typeof data.body === 'string' ? JSON.parse(data.body) : data.body;
                    if (parsed.evaluation) return parsed.evaluation;
                } catch (e) { console.warn("Failed to parse double encoded body", e); }
            }

            // Fallback
            console.warn("Unexpected LLM response structure:", data);
            return {
                success: false,
                score: 0,
                comment: data.error || "判定データの取得に失敗しました",
            };

        } catch (error) {
            console.error("Evaluation polling error:", error);
            // If it's a network error, maybe wait and retry?
            await new Promise((resolve) => setTimeout(resolve, retryDelay));
        }
    }

    return {
        success: false,
        score: 0,
        comment: "タイムアウト: 判定が間に合いませんでした:cry:",
    };
};
