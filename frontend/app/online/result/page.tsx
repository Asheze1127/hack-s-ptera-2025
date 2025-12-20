// app/online/result/page.tsx
"use client";

import {use} from "react";
import ResultContent from "@/components/game/ResultContent";

export default function OnlineResultPage({
    searchParams,
}: {
    searchParams: Promise<{
        winner?: string;
        p1Name?: string;
        p2Name?: string;
        p1Score?: string;
        p2Score?: string;
    }>;
}) {
    const {winner, p1Name, p2Name, p1Score, p2Score} = use(searchParams);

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
