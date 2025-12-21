"use client";

import Link from "next/link";
import {useEffect, useState} from "react";
import {fetchRoomIds, fetchGameResult} from "@/services/replayService";
import {Clock, ArrowLeft, Trophy} from "lucide-react";
import {GameResult} from "@/app/lib/history";

interface HistoryItem {
    roomId: string;
    result: GameResult | null;
    timestamp: number;
}

export default function HistoryPage() {
    const [items, setItems] = useState<HistoryItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadHistory = async () => {
            try {
                const fetchedRooms = await fetchRoomIds();

                // Fetch results for all rooms
                const historyItems = await Promise.all(
                    fetchedRooms.map(async (roomId) => {
                        const result = await fetchGameResult(roomId);

                        // Fallback timestamp if no result
                        let timestamp = 0;
                        if (result) {
                            timestamp = result.timestamp;
                        } else {
                            // Try parsing local
                            const parts = roomId.split("-");
                            if (parts[0] === "local") {
                                timestamp = parseInt(parts[1]);
                            }
                        }

                        return {
                            roomId,
                            result,
                            timestamp,
                        };
                    }),
                );

                // Sort by timestamp descending (newest first)
                historyItems.sort((a, b) => b.timestamp - a.timestamp);

                setItems(historyItems);
            } catch (error) {
                console.error("Failed to load history:", error);
            } finally {
                setLoading(false);
            }
        };
        loadHistory();
    }, []);

    return (
        <div className="min-h-screen bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops))] from-white to-gray-200 p-4 font-comic flex flex-col items-center">
            <h1 className="text-4xl font-bold italic uppercase tracking-tighter mb-8 transform -rotate-2 drop-shadow-[3px_3px_0_black] text-primary mt-8">
                HISTORY
            </h1>

            <div className="w-full max-w-lg space-y-4 mb-20">
                {loading ? (
                    <div className="text-center animate-pulse py-10">
                        Loading history...
                    </div>
                ) : items.length === 0 ? (
                    <div className="cartoon-card p-8 bg-white text-center">
                        <p className="text-gray-500">
                            まだ対戦履歴がありません
                        </p>
                    </div>
                ) : (
                    items.map((item, index) => {
                        const {roomId, result, timestamp} = item;

                        return (
                            <Link
                                key={roomId}
                                href={`/history/${roomId}`}
                                className="block group"
                            >
                                <div
                                    className="cartoon-card p-4 min-w-72 bg-white flex items-center justify-between relative overflow-hidden animate-in slide-in-from-bottom-2 duration-300 hover:scale-[1.02] transition-transform cursor-pointer"
                                    style={{animationDelay: `${index * 50}ms`}}
                                >
                                    <div className="flex items-center gap-4 w-full">
                                        {/* Icon / Avatar */}
                                        <div
                                            className={`w-12 h-12 rounded-full border-2 border-black flex items-center justify-center font-bold text-xl shadow-[2px_2px_0_0_black] ${
                                                result?.winner === "p1"
                                                    ? "bg-cyan-400"
                                                    : result?.winner === "p2"
                                                      ? "bg-rose-400"
                                                      : "bg-gray-200"
                                            }`}
                                        >
                                            <Trophy className="w-6 h-6 text-black" />
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            {timestamp > 0 && (
                                                <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase">
                                                    <Clock className="w-3 h-3" />
                                                    {new Date(
                                                        timestamp,
                                                    ).toLocaleString()}
                                                </div>
                                            )}

                                            {result ? (
                                                <div className="mt-1">
                                                    <div className="text-lg font-bold truncate">
                                                        {result.p1Name || "P1"}{" "}
                                                        vs{" "}
                                                        {result.p2Name || "P2"}
                                                    </div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">
                                                        Winner:{" "}
                                                        {result.winner === "p1"
                                                            ? result.p1Name
                                                            : result.winner ===
                                                                "p2"
                                                              ? result.p2Name
                                                              : "DRAW"}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="text-lg font-bold text-gray-400">
                                                    Unknown Game
                                                    <div className="text-xs font-mono font-normal opacity-50 truncate">
                                                        {roomId}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="absolute right-4 bg-black text-white px-3 py-1 text-xs font-bold rounded-full border-2 border-white shadow-[2px_2px_0_black] opacity-0 group-hover:opacity-100 transition-opacity">
                                        WATCH
                                    </div>
                                </div>
                            </Link>
                        );
                    })
                )}
            </div>

            <Link
                href="/"
                className="fixed bottom-8 left-1/2 -translate-x-1/2 cartoon-btn px-6 py-3 bg-white text-black flex items-center gap-2 text-lg shadow-[4px_4px_0_0_black]"
            >
                <ArrowLeft className="w-6 h-6 stroke-3" />
                <span>BACK TO MENU</span>
            </Link>
        </div>
    );
}
