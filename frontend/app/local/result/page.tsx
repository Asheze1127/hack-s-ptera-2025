// app/local/result/page.tsx
"use client";

import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Trophy, Home} from "lucide-react";
import React, {Suspense} from "react";

function ResultContent() {
    const searchParams = useSearchParams();
    const winner = searchParams.get("winner");
    const p1Name = searchParams.get("p1Name") || "プレイヤー 1";
    const p2Name = searchParams.get("p2Name") || "プレイヤー 2";
    const p1Score = searchParams.get("p1Score") || "0";
    const p2Score = searchParams.get("p2Score") || "0";

    const isDraw = winner === "draw";
    const winnerName = winner === "p1" ? p1Name : p2Name;
    const winnerScore = winner === "p1" ? p1Score : p2Score;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg animate-in fade-in zoom-in duration-500">
            <div
                className={`cartoon-card p-20 w-full flex flex-col items-center gap-6 relative ${isDraw ? "bg-gray-100" : "bg-yellow-100"}`}
            >
                {!isDraw && (
                    <div
                        className="absolute top-0 left-0 w-full h-full bg-yellow-300/20"
                        style={{
                            backgroundImage:
                                "radial-gradient(circle, #000 1px, transparent 1px)",
                            backgroundSize: "20px 20px",
                            opacity: 0.1,
                        }}
                    />
                )}

                <div className="text-center z-10">
                    {isDraw ? (
                        <div className="text-2xl font-black mb-4">DRAW！</div>
                    ) : (
                        <>
                            <div className="text-center space-y-10">
                                <div className="relative inline-block">
                                    <h2 className="text-6xl font-black italic uppercase tracking-tighter transform -rotate-3 text-secondary drop-shadow-[6px_6px_0_black] stroke-black text-stroke-2">
                                        {isDraw ? "DRAW!" : "WINNER!"}
                                    </h2>
                                    {!isDraw && (
                                        <Trophy
                                            className="absolute -top-12 -right-12 w-20 h-20 text-yellow-400 drop-shadow-[4px_4px_0_black] animate-bounce"
                                            fill="currentColor"
                                        />
                                    )}
                                </div>
                            </div>
                            <div className="text-3xl font-black text-primary drop-shadow-[2px_2px_0_black] mt-4">
                                {winnerName}
                            </div>
                        </>
                    )}
                </div>

                <div className="w-full grid grid-cols-2 gap-4 z-10 mt-4">
                    <div className="bg-white border-4 border-black p-2 flex flex-col items-center shadow-[4px_4px_0_0_black]">
                        <span className="text-xs font-bold border-b-2 border-gray-200 w-full text-center truncate">
                            {p1Name}
                        </span>
                        <span className="text-2xl font-black">{p1Score}</span>
                    </div>
                    <div className="bg-white border-4 border-black p-2 flex flex-col items-center shadow-[4px_4px_0_0_black]">
                        <span className="text-xs font-bold border-b-2 border-gray-200 w-full text-center truncate">
                            {p2Name}
                        </span>
                        <span className="text-2xl font-black">{p2Score}</span>
                    </div>
                </div>
            </div>

            <Link
                href="/"
                className="w-full"
            >
                <button className="cartoon-btn w-full p-4 bg-accent text-black flex items-center justify-center gap-2 text-xl hover:bg-cyan-300">
                    <Home className="w-6 h-6 stroke-3" />
                    <span className="font-black uppercase">TOPへ戻る</span>
                </button>
            </Link>
        </div>
    );
}

export default function LocalResultPage() {
    return (
        <Suspense fallback={<div>Loading result...</div>}>
            <ResultContent />
        </Suspense>
    );
}
