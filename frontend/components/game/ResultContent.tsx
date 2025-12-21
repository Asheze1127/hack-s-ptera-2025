"use client";

import Link from "next/link";
import {Trophy, Home, Rocket, RotateCcw} from "lucide-react";

type Props = {
    winner?: string | null;
    p1Name: string;
    p2Name: string;
    p1Score: string | number;
    p2Score: string | number;
    mode: "local" | "online";
};

export default function ResultContent({
    winner,
    p1Name,
    p2Name,
    p1Score,
    p2Score,
    mode,
}: Props) {
    const isDraw = winner === "draw" || !winner;
    const winnerName = winner === "p1" ? p1Name : p2Name;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg animate-in fade-in zoom-in duration-500">
            <div className="cartoon-card p-10 md:p-20 min-w-md w-full flex flex-col items-center gap-6 relative overflow-visible bg-yellow-100">
                <div className="text-center z-10 relative">
                    <div className="text-center space-y-4">
                        <div className="relative inline-block">
                            {isDraw ? (
                                <div className="relative inline-block">
                                    <h2 className="text-6xl font-bold italic uppercase tracking-tighter transform -rotate-3 text-secondary drop-shadow-[6px_6px_0_black] stroke-black text-stroke-2">
                                        DRAW!
                                    </h2>
                                </div>
                            ) : (
                                <div className="relative inline-block">
                                    <h2 className="text-6xl font-bold italic uppercase tracking-tighter transform -rotate-3 text-secondary drop-shadow-[6px_6px_0_black] stroke-black text-stroke-2">
                                        WINNER!
                                    </h2>
                                    <Trophy
                                        className="absolute -top-12 -right-12 w-20 h-20 text-yellow-400 drop-shadow-[4px_4px_0_black] animate-bounce"
                                        fill="currentColor"
                                    />
                                    <div className="text-3xl font-bold text-primary drop-shadow-[2px_2px_0_black] mt-4">
                                        {winnerName}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="w-full grid grid-cols-2 gap-4 z-10 mt-4">
                    <div className="bg-white border-4 border-black p-2 flex flex-col items-center shadow-[4px_4px_0_0_black]">
                        <span className="text-xs font-bold border-b-2 border-gray-200 w-full text-center truncate">
                            {p1Name}
                        </span>
                        <span className="text-2xl font-bold">
                            {Math.round(Number(p1Score))}
                        </span>
                    </div>
                    <div className="bg-white border-4 border-black p-2 flex flex-col items-center shadow-[4px_4px_0_0_black]">
                        <span className="text-xs font-bold border-b-2 border-gray-200 w-full text-center truncate">
                            {p2Name}
                        </span>
                        <span className="text-2xl font-bold">
                            {Math.round(Number(p2Score))}
                        </span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-3 w-full">
                {mode === "local" ? (
                    <Link
                        href="/local/setup"
                        className="w-full"
                    >
                        <button className="cartoon-btn w-full py-3 bg-accent text-black flex items-center justify-center gap-2 hover:bg-cyan-300">
                            <RotateCcw className="w-5 h-5 stroke-3" />
                            <span className="font-bold uppercase">
                                もう一度遊ぶ
                            </span>
                        </button>
                    </Link>
                ) : (
                    <Link href="/online/lobby">
                        <button className="cartoon-btn w-full py-3 bg-secondary text-black flex items-center justify-center gap-2">
                            <Rocket className="w-5 h-5" />
                            <span className="font-bold">ロビーへ戻る</span>
                        </button>
                    </Link>
                )}

                <Link href="/">
                    <button className="cartoon-btn w-full py-3 bg-white text-black flex items-center justify-center gap-2">
                        <Home className="w-5 h-5" />
                        <span className="font-bold">ホームへ</span>
                    </button>
                </Link>
            </div>
        </div>
    );
}
