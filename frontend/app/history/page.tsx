"use client";

import Link from "next/link";
import {useEffect, useState} from "react";
import {getGameHistory, GameResult} from "@/app/lib/history";
import {Clock, ArrowLeft} from "lucide-react";

export default function ReplayPage() {
    const [history, setHistory] = useState<GameResult[]>([]);

    useEffect(() => {
        setHistory(getGameHistory());
    }, []);

    return (
        <div className="min-h-screen bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops))] from-white to-gray-200 p-4 font-comic flex flex-col items-center">
            <h1 className="text-4xl font-black italic uppercase tracking-tighter mb-8 transform -rotate-2 drop-shadow-[3px_3px_0_black] text-primary mt-8">
                HISTORY
            </h1>

            <div className="w-full max-w-lg space-y-4 mb-20">
                {history.length === 0 ? (
                    <div className="cartoon-card p-8 bg-white text-center">
                        <p className="font-bold text-gray-500">
                            まだ対戦履歴がありません
                        </p>
                    </div>
                ) : (
                    history.map((game, index) => (
                        <div
                            key={game.id}
                            className="cartoon-card p-4 min-w-[400px] bg-white flex items-center justify-between relative overflow-hidden animate-in slide-in-from-bottom-2 duration-300"
                            style={{animationDelay: `${index * 50}ms`}}
                        >
                            <div className="flex items-center gap-4">
                                <div
                                    className={`w-12 h-12 rounded-full border-2 border-black flex items-center justify-center font-black text-xl shadow-[2px_2px_0_0_black] ${
                                        game.winner === "p1"
                                            ? "bg-primary text-black"
                                            : "bg-secondary text-black"
                                    }`}
                                >
                                    {game.winner === "p1" ? "P1" : "P2"}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase">
                                        <Clock className="w-3 h-3" />
                                        {new Date(
                                            game.timestamp,
                                        ).toLocaleString()}
                                    </div>
                                    <div className="font-black text-lg">
                                        {game.winner === "draw"
                                            ? "DRAW"
                                            : `WINNER: ${game.winner === "p1" ? game.p1Name || "P1" : game.p2Name || "P2"}`}
                                    </div>
                                    <div className="text-sm font-bold text-gray-600">
                                        {game.p1Name || "P1"}:{" "}
                                        {game.p1Score ?? 0} pts -{" "}
                                        {game.p2Name || "P2"}:{" "}
                                        {game.p2Score ?? 0} pts
                                    </div>
                                </div>
                            </div>

                            {index === 0 && (
                                <div className="absolute -top-0.5 -right-8.5 bg-yellow-400 text-xs font-black px-8 py-1 rotate-30 border-b-2 border-black shadow-sm">
                                    LATEST
                                </div>
                            )}

                            <div className="text-3xl">
                                {game.winner === "p1" ? "🏆" : "👾"}
                            </div>
                        </div>
                    ))
                )}
            </div>

            <Link
                href="/"
                className="fixed bottom-8 left-1/2 -translate-x-1/2 cartoon-btn px-6 py-3 bg-white text-black flex items-center gap-2 text-lg shadow-[4px_4px_0_0_black]"
            >
                <ArrowLeft className="w-6 h-6 stroke-3" />
                <span className="font-black">BACK TO MENU</span>
            </Link>
        </div>
    );
}
