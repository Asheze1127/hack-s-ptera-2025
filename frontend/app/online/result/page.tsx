// app/online/result/page.tsx
"use client";

import Link from "next/link";
import {use} from "react";
import {Trophy, Home, Rocket} from "lucide-react";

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

    const isP1Winner = winner === "p1";
    const displayName = isP1Winner ? p1Name : p2Name;

    return (
        <div className="min-h-screen bg-dots flex flex-col items-center justify-center p-4 gap-8">
            <h2 className="text-5xl font-black italic uppercase tracking-tighter transform -rotate-2 text-primary drop-shadow-[5px_5px_0_black] mb-6">
                GAME SET!
            </h2>

            <div className="cartoon-card p-8 bg-white flex flex-col items-center gap-6 w-full max-w-md relative overflow-visible">
                <div className="absolute -top-12">
                    <Trophy className="w-24 h-24 text-yellow-400 drop-shadow-[2px_2px_0_black] stroke-[3px]" />
                </div>

                <div className="mt-8 text-center space-y-2">
                    <p className="font-bold text-gray-500 uppercase tracking-widest text-sm">
                        WINNER
                    </p>
                    <p className="text-4xl font-black">
                        {displayName || "Draw"}
                    </p>
                </div>

                <div className="w-full grid grid-cols-2 gap-4 border-t-2 border-black pt-4">
                    <div
                        className={`flex flex-col items-center ${isP1Winner ? "font-black" : ""}`}
                    >
                        <span className="text-sm">{p1Name}</span>
                        <span className="text-2xl">{p1Score || 0} pts</span>
                    </div>
                    <div
                        className={`flex flex-col items-center ${!isP1Winner ? "font-black" : ""}`}
                    >
                        <span className="text-sm">{p2Name}</span>
                        <span className="text-2xl">{p2Score || 0} pts</span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-3 w-full max-w-xs">
                <Link href="/online/lobby">
                    <button className="cartoon-btn w-full py-3 bg-secondary text-black flex items-center justify-center gap-2">
                        <Rocket className="w-5 h-5" />
                        ロビーへ戻る
                    </button>
                </Link>
                <Link href="/">
                    <button className="cartoon-btn w-full py-3 bg-white text-black flex items-center justify-center gap-2">
                        <Home className="w-5 h-5" />
                        ホームへ
                    </button>
                </Link>
            </div>
        </div>
    );
}
