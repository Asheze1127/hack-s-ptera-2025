// app/local/result/page.tsx
"use client";

import {useSearchParams} from "next/navigation";
import React, {Suspense} from "react";
import ResultContent from "@/components/game/ResultContent";

function LocalResultContent() {
    const searchParams = useSearchParams();
    const winner = searchParams.get("winner");
    const p1Name = searchParams.get("p1Name") || "プレイヤー 1";
    const p2Name = searchParams.get("p2Name") || "プレイヤー 2";
    const p1Score = searchParams.get("p1Score") || "0";
    const p2Score = searchParams.get("p2Score") || "0";

    return (
        <div className="bg-dots flex flex-col items-center p-8 gap-8">
            <h2 className="text-5xl font-black italic uppercase tracking-tighter transform -rotate-2 text-primary drop-shadow-[5px_5px_0_black]">
                GAME SET!
            </h2>

            <ResultContent
                winner={winner}
                p1Name={p1Name || "プレイヤー1"}
                p2Name={p2Name || "プレイヤー2"}
                p1Score={p1Score || "0"}
                p2Score={p2Score || "0"}
                mode="local"
            />
        </div>
    );
}

export default function LocalResultPage() {
    return (
        <Suspense fallback={<div>Loading result...</div>}>
            <LocalResultContent />
        </Suspense>
    );
}
