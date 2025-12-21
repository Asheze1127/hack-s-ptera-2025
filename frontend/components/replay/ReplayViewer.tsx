import React, { useEffect, useState, useRef } from "react";
import {
    fetchTurnIds,
    fetchEvaluation,
    fetchTurnImages,
    fetchPlayerIds,
    EvaluationData,
} from "@/services/replayService";
import { GameResult } from "@/app/lib/history";
import {
    Loader2,
    ArrowLeft,
    Play,
    Pause,
    SkipForward,
    Image as ImageIcon,
} from "lucide-react";

interface ReplayViewerProps {
    roomId: string;
    playerId?: string; // Optional now
    onBack: () => void;
    gameResult: GameResult | null;
}

interface TurnData {
    turnId: string; // "0", "1", but across players
    evaluation: EvaluationData | null;
    images: string[];
    playerId: string;
    isMe: boolean; // Just for visual distinction, maybe by p1/p2 if we know
}

export function ReplayViewer({ roomId, onBack, gameResult }: ReplayViewerProps) {
    const [turns, setTurns] = useState<TurnData[]>([]);
    const [loading, setLoading] = useState(true);
    const [visibleCount, setVisibleCount] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);

    const bottomRef = useRef<HTMLDivElement>(null);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    // Fetch all data
    useEffect(() => {
        const loadAllData = async () => {
            setLoading(true);
            try {
                // 1. Fetch Players
                const playerIds = await fetchPlayerIds(roomId);

                // 2. Fetch turns for EACH player
                let allTurns: TurnData[] = [];

                for (const pid of playerIds) {
                    const tIds = await fetchTurnIds(roomId, pid);

                    // Fetch details
                    const theseTurns = await Promise.all(
                        tIds.map(async (tid) => {
                            const [evaluation, images] = await Promise.all([
                                fetchEvaluation(roomId, pid, tid),
                                fetchTurnImages(roomId, pid, tid),
                            ]);
                            return {
                                turnId: tid,
                                evaluation,
                                images,
                                playerId: pid,
                                isMe: false, // Will calculate later if we know "me"
                            };
                        }),
                    );
                    allTurns = [...allTurns, ...theseTurns];
                }

                // 3. Sort by Timestamp (or falling back to Turn ID if needed, but timestamp is safer for interleaving)
                // However, Turn ID might restart for each player (0, 1, 2...) OR be unique?
                // In RecorderPanel, turnId was `game.records.length`.
                // So P1 Turn 0, P2 Turn 0 (actually Turn 1 in game global logic?)
                // Wait.
                // In LocalGame: `turnId={game.records.length.toString()}`.
                // records length increases 0 -> 1 -> 2.
                // P1 plays (0), P2 plays (1), P1 plays (2).
                // So Turn IDs are globally unique and increasing!
                // So sorting by Turn ID (numeric) should be perfect to interleave them.

                allTurns.sort((a, b) => {
                    const ta = parseInt(a.turnId);
                    const tb = parseInt(b.turnId);
                    return ta - tb;
                });

                setTurns(allTurns);
            } catch (err) {
                console.error("Failed to load replay data", err);
            } finally {
                setLoading(false);
            }
        };
        loadAllData();
    }, [roomId]);

    // Autoplay logic
    useEffect(() => {
        if (isPlaying) {
            intervalRef.current = setInterval(() => {
                setVisibleCount((prev) => {
                    if (prev < turns.length) {
                        return prev + 1;
                    } else {
                        setIsPlaying(false);
                        return prev;
                    }
                });
            }, 1500); // 1.5s per turn
        } else {
            if (intervalRef.current) clearInterval(intervalRef.current);
        }
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [isPlaying, turns.length]);

    // Auto scroll
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [visibleCount]);

    if (loading) {
        return (
            <div className="flex flex-col justify-center items-center h-full p-8 text-black gap-4">
                <Loader2 className="animate-spin h-10 w-10" />
                <span className="text-lg font-bold italic uppercase animate-pulse">Loading Replay...</span>
            </div>
        );
    }

    const visibleTurns = turns.slice(0, visibleCount);
    const progress = turns.length > 0 ? (visibleCount / turns.length) * 100 : 0;

    // Calculate total scores (P1 vs P2) or just Total (if solo)
    // If we have gameResult, use names.
    // If we don't, use Player IDs.

    // We can show score running total? User asked for total score in previous turn.
    // Let's just show summary in Header.

    return (
        <div className="flex flex-col h-[calc(100vh)] bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops))] from-white to-gray-200 font-comic text-black">
            {/* Header */}
            <div className="flex items-center gap-4 p-4 border-b-4 border-black bg-white sticky top-0 z-20 shadow-[0_4px_0_rgba(0,0,0,1)]">
                <button
                    onClick={onBack}
                    className="cartoon-btn bg-white px-3 py-2 flex items-center justify-center hover:bg-gray-100"
                >
                    <ArrowLeft size={24} className="stroke-3" />
                </button>
                <div className="flex-1">
                    <div className="flex flex-col">
                        <h2 className="text-xl font-black uppercase italic tracking-tighter flex items-center gap-2">
                            {gameResult ? (
                                <>
                                    <span className="text-primary drop-shadow-[1px_1px_0_black]">{gameResult.p1Name || "P1"}</span>
                                    <span className="text-black text-sm font-bold">VS</span>
                                    <span className="text-accent drop-shadow-[1px_1px_0_black]">{gameResult.p2Name || "P2"}</span>
                                </>
                            ) : (
                                "Replay"
                            )}
                        </h2>
                        {gameResult && (
                            <div className="text-xs font-bold bg-black text-white px-2 py-0.5 rounded-full w-fit">
                                WINNER:{" "}
                                {gameResult.winner === "p1"
                                    ? gameResult.p1Name
                                    : gameResult.winner === "p2"
                                        ? gameResult.p2Name
                                        : "DRAW"}
                            </div>
                        )}
                        <div className="text-[10px] text-gray-500 font-mono mt-1 opacity-50">
                            {roomId}
                        </div>
                    </div>
                </div>

                <div className="ml-auto flex items-center gap-2">
                    <button
                        onClick={() => setIsPlaying(!isPlaying)}
                        className={`cartoon-btn px-4 py-2 flex items-center gap-2 transition-all ${isPlaying ? "bg-rose-400" : "bg-green-400"
                            }`}
                    >
                        {isPlaying ? (
                            <>
                                <Pause size={20} className="stroke-3" />
                                <span className="hidden sm:inline">PAUSE</span>
                            </>
                        ) : (
                            <>
                                <Play size={20} fill="currentColor" className="stroke-3" />
                                <span className="hidden sm:inline">PLAY</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="h-2 bg-white border-b-4 border-black w-full shrink-0 relative">
                <div
                    className="h-full bg-secondary transition-all duration-300 ease-out border-r-4 border-black"
                    style={{ width: `${progress}%` }}
                />
            </div>

            {/* Chat / Timeline Area */}
            <div className="flex-1 overflow-y-auto w-full p-4 space-y-6 scrollbar-thin scrollbar-thumb-black scrollbar-track-transparent">
                {visibleTurns.length === 0 && !isPlaying && (
                    <div className="text-center py-20 animate-pulse">
                        <div className="cartoon-card inline-block p-8 bg-white rotate-2">
                            <p className="text-2xl font-black italic">PRESS PLAY !</p>
                            <p className="text-gray-500 text-sm mt-2">to verify the battle...</p>
                        </div>
                    </div>
                )}

                {visibleTurns.map((turn, index) => {
                    // Orientation logic
                    const isLeft =
                        turn.playerId === "p1" ||
                        (gameResult?.p1Name &&
                            turn.playerId.includes(gameResult.p1Name)) ||
                        index % 2 === 0;

                    let alignClass = "items-start";
                    let bubbleClass = "rounded-tl-none";
                    let name = turn.playerId;
                    let bgColor = "bg-white";

                    // Try to match player names for styling
                    if (gameResult) {
                        if (turn.playerId === gameResult.p1Name) {
                            // P1
                            alignClass = "items-start";
                            bubbleClass = "rounded-tl-none";
                            // Light Red/Pink tint? Or just White
                            bgColor = "bg-red-50";
                            name = gameResult.p1Name || "P1";
                        } else if (turn.playerId === gameResult.p2Name) {
                            // P2
                            alignClass = "items-end";
                            bubbleClass = "rounded-tr-none";
                            bgColor = "bg-cyan-50";
                            name = gameResult.p2Name || "P2";
                        } else {
                            // Online/Unknown fallback
                            alignClass = isLeft ? "items-start" : "items-end";
                            bubbleClass = isLeft ? "rounded-tl-none" : "rounded-tr-none";
                        }
                    } else {
                        // Fallback purely on turn index or heuristic
                        alignClass = index % 2 === 0 ? "items-start" : "items-end";
                        bubbleClass = index % 2 === 0 ? "rounded-tl-none" : "rounded-tr-none";
                    }

                    return (
                        <div
                            key={turn.turnId + index}
                            className={`flex flex-col ${alignClass} w-full animate-fade-in-up`}
                        >
                            <div className="text-xs font-bold text-gray-700 mb-1 px-2 uppercase shadow-black drop-shadow-sm flex items-center gap-2">
                                {name}
                                <span className="bg-black text-white text-[10px] px-1.5 py-0.5 rounded-full font-mono">
                                    #{turn.turnId}
                                </span>
                            </div>

                            <div
                                className={`max-w-[90%] sm:max-w-[75%] p-3 border-4 border-black shadow-[4px_4px_0_black] rounded-2xl ${bubbleClass} ${bgColor} text-black transform transition-transform hover:scale-[1.01]`}
                            >
                                {/* Flex Container for Image + Eval */}
                                <div className="flex flex-col gap-3">
                                    {/* Images */}
                                    {turn.images.length > 0 && (
                                        <div className="grid grid-cols-2 gap-2">
                                            {turn.images.slice(0, 2).map((img, i) => (
                                                <div key={i} className="relative group overflow-hidden rounded-lg border-2 border-black box-border bg-gray-100">
                                                    <img
                                                        src={img}
                                                        className="w-full h-24 object-cover transform transition-transform group-hover:scale-110"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Evaluation Text */}
                                    <div className="text-sm">
                                        <div className="flex justify-between items-baseline border-b-2 border-black/10 pb-2 mb-2">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-2xl font-black text-primary italic drop-shadow-[1px_1px_0_black]">
                                                    {turn.evaluation?.evaluation.score ?? 0}
                                                </span>
                                                <span className="text-xs font-bold uppercase">Points</span>
                                            </div>
                                            <span className="font-mono text-xs font-bold bg-yellow-300 px-2 py-0.5 rounded border border-black shadow-[1px_1px_0_black]">
                                                Count: {turn.evaluation?.count_number}
                                            </span>
                                        </div>
                                        <div className="relative p-2 bg-white/50 rounded-lg">
                                            {/* Example 'Quote branding' */}
                                            <span className="absolute -top-2 -left-1 text-2xl font-serif text-gray-300">“</span>
                                            <p className="whitespace-pre-wrap leading-relaxed font-medium text-gray-800 px-2 text-sm">
                                                {turn.evaluation?.evaluation.comment}
                                            </p>
                                            <span className="absolute -bottom-4 -right-1 text-2xl font-serif text-gray-300">”</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}

                <div
                    ref={bottomRef}
                    className="h-10"
                />
            </div>
        </div>
    );
}
