// app/online/result/page.tsx
"use client";

import {use, useEffect} from "react";
import ResultContent from "@/components/game/ResultContent";
import {saveGameResult} from "@/services/replayService";

export default function OnlineResultPage({
    searchParams,
}: {
    searchParams: Promise<{
        winner?: string;
        p1Name?: string;
        p2Name?: string;
        p1Score?: string;
        p2Score?: string;
        roomId?: string;
    }>;
}) {
    const {winner, p1Name, p2Name, p1Score, p2Score, roomId} =
        use(searchParams);

    // Save history (only once)
    useEffect(() => {
        if (!roomId) return;

        saveGameResult(roomId, {
            id: roomId,
            timestamp: Date.now(),
            winner: (winner as "p1" | "p2" | "draw") || "draw",
            totalTurns: 0,
            finalCount: 0,
            mode: "online",
            p1Name: p1Name || "プレイヤー1",
            p2Name: p2Name || "プレイヤー2",
            p1Score: Number(p1Score || 0),
            p2Score: Number(p2Score || 0),
            roomId: roomId,
        });
    }, [winner, p1Name, p2Name, p1Score, p2Score, roomId]);

    return (
        <div className="bg-dots flex flex-col items-center p-8 gap-8">
            <h2 className="text-5xl font-black italic uppercase tracking-tighter transform -rotate-2 text-primary drop-shadow-[5px_5px_0_black] mb-6">
                GAME SET!
            </h2>

            <ResultContent
                winner={winner}
                p1Name={p1Name || "プレイヤー1"}
                p2Name={p2Name || "プレイヤー2"}
                p1Score={p1Score || "0"}
                p2Score={p2Score || "0"}
                mode="online"
            />
        </div>
    );
}
