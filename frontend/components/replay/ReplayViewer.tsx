import React, {useEffect, useState, useRef} from "react";
import {
    fetchTurnIds,
    fetchEvaluation,
    fetchTurnImages,
    fetchPlayerIds,
    EvaluationData,
} from "@/services/replayService";
import {GameResult} from "@/app/lib/history";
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

export function ReplayViewer({roomId, onBack, gameResult}: ReplayViewerProps) {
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
        bottomRef.current?.scrollIntoView({behavior: "smooth"});
    }, [visibleCount]);

    if (loading) {
        return (
            <div className="flex justify-center items-center h-full p-8 text-white">
                <Loader2 className="animate-spin h-8 w-8" />
                <span className="ml-2">Loading Replay...</span>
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
        <div className="flex flex-col h-[calc(100vh)] bg-slate-950">
            {/* Header */}
            <div className="flex items-center gap-4 p-4 border-b border-white/10 bg-slate-900/50 backdrop-blur-md shrink-0 sticky top-0 z-20">
                <button
                    onClick={onBack}
                    className="p-2 hover:bg-white/10 rounded-full transition-colors text-white"
                >
                    <ArrowLeft size={24} />
                </button>
                <div className="flex-1">
                    <div className="flex flex-col">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            {gameResult ? (
                                <>
                                    <span>{gameResult.p1Name || "P1"}</span>
                                    <span className="text-gray-500 text-sm">
                                        vs
                                    </span>
                                    <span>{gameResult.p2Name || "P2"}</span>
                                </>
                            ) : (
                                "Replay"
                            )}
                        </h2>
                        {gameResult && (
                            <div className="text-xs text-yellow-400 font-bold">
                                Winner:{" "}
                                {gameResult.winner === "p1"
                                    ? gameResult.p1Name
                                    : gameResult.winner === "p2"
                                      ? gameResult.p2Name
                                      : "DRAW"}
                            </div>
                        )}
                        <div className="text-[10px] text-gray-500 font-mono">
                            {roomId}
                        </div>
                    </div>
                </div>

                <div className="ml-auto flex items-center gap-2">
                    <button
                        onClick={() => setIsPlaying(!isPlaying)}
                        className="p-3 bg-cyan-600 hover:bg-cyan-500 rounded-full text-white transition-all shadow-lg shadow-cyan-900/50"
                    >
                        {isPlaying ? (
                            <Pause size={20} />
                        ) : (
                            <Play
                                size={20}
                                fill="currentColor"
                            />
                        )}
                    </button>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="h-1 bg-white/10 w-full shrink-0">
                <div
                    className="h-full bg-cyan-500 transition-all duration-300 ease-out"
                    style={{width: `${progress}%`}}
                />
            </div>

            {/* Chat / Timeline Area */}
            <div className="flex-1 overflow-y-auto w-full p-4 space-y-6 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20">
                {visibleTurns.length === 0 && !isPlaying && (
                    <div className="text-center text-gray-500 py-20 italic">
                        Press Play to start
                    </div>
                )}

                {visibleTurns.map((turn, index) => {
                    // Logic to determine "Side".
                    // If we have player names match, use that.
                    // Or just use playerId hash?
                    // Or P1 is always left, P2 is right?
                    // We don't strictly know who is P1 unless we match names or IDs.
                    // But in Local game, p1Name and p2Name are saved.
                    // In storage we have `playerUuid` folders.
                    // Local: `p1`, `p2`.
                    // Online: `UUID`.

                    // Simple heuristic:
                    // If playerId === "p1" or first player found -> Left.
                    // If playerId === "p2" or second -> Right.

                    // Actually, let's just make it alternating based on who is playing?
                    // No, consistent side per player is better.

                    const isLeft =
                        turn.playerId === "p1" ||
                        (gameResult?.p1Name &&
                            turn.playerId.includes(gameResult.p1Name)) ||
                        index % 2 === 0;
                    // Fallback to even/odd if we can't tell, but likely Turns 0, 2, 4 are P1 (Left).
                    // In local game, recorder saves `playerUuid` as "p1Name" or "p2Name".
                    // Wait, `RecorderPanel` receives `playerUuid`.
                    // Local: `game.turnPlayer === "p1" ? p1Name : p2Name`.
                    // So folder names are literal Names.

                    // Online: `playerUuid` is `playerNames.p1` (UUID).

                    // So we can check if turn.playerId matches p1Name/p2Name from Result.

                    let alignClass = "items-start";
                    let bubbleClass =
                        "rounded-tl-none bg-slate-800 border-slate-700";
                    let name = turn.playerId;

                    if (gameResult) {
                        if (turn.playerId === gameResult.p1Name) {
                            // Local P1
                            alignClass = "items-start"; // Left
                            bubbleClass =
                                "rounded-tl-none bg-blue-900/30 border-blue-800/50";
                            name = gameResult.p1Name || "P1";
                        } else if (turn.playerId === gameResult.p2Name) {
                            // Local P2
                            alignClass = "items-end"; // Right
                            bubbleClass =
                                "rounded-tr-none bg-rose-900/30 border-rose-800/50";
                            name = gameResult.p2Name || "P2";
                        } else {
                            // Online UUID check?
                            alignClass =
                                parseInt(turn.turnId) % 2 === 0
                                    ? "items-start"
                                    : "items-end";
                        }
                    } else {
                        // Fallback
                        alignClass =
                            parseInt(turn.turnId) % 2 === 0
                                ? "items-start"
                                : "items-end";
                    }

                    return (
                        <div
                            key={turn.turnId + index}
                            className={`flex flex-col ${alignClass} w-full animate-fade-in-up`}
                        >
                            <div className="text-[10px] text-gray-500 mb-1 px-2">
                                {name}{" "}
                                <span className="opacity-50">
                                    • Turn {turn.turnId}
                                </span>
                            </div>

                            <div
                                className={`max-w-[85%] sm:max-w-[70%] p-3 rounded-2xl border backdrop-blur-sm text-white ${bubbleClass}`}
                            >
                                {/* Flex Container for Image + Eval */}
                                <div className="flex flex-col gap-3">
                                    {/* Images */}
                                    {turn.images.length > 0 && (
                                        <div className="grid grid-cols-2 gap-2">
                                            {turn.images
                                                .slice(0, 2)
                                                .map((img, i) => (
                                                    <img
                                                        key={i}
                                                        src={img}
                                                        className="rounded-md border border-white/10 w-full h-24 object-cover"
                                                    />
                                                ))}
                                        </div>
                                    )}

                                    {/* Evaluation Text */}
                                    <div className="text-sm">
                                        <div className="flex justify-between items-baseline border-b border-white/10 pb-1 mb-2">
                                            <span className="font-bold text-yellow-400">
                                                {turn.evaluation?.evaluation
                                                    .score ?? 0}{" "}
                                                pts
                                            </span>
                                            <span className="font-mono text-xs opacity-50">
                                                Count:{" "}
                                                {turn.evaluation?.count_number}
                                            </span>
                                        </div>
                                        <p className="whitespace-pre-wrap leading-relaxed opacity-90">
                                            {
                                                turn.evaluation?.evaluation
                                                    .comment
                                            }
                                        </p>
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
