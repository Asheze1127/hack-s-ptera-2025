// app/local/game/page.tsx
"use client";

import {useState, useEffect, Suspense} from "react";
import {useSearchParams, useRouter} from "next/navigation";
import GameLayout from "@/components/game/GameLayout";
import ScoreBoard from "@/components/game/ScoreBoard";
import TurnStatus from "@/components/game/TurnStatus";
import AdvanceSelector from "@/components/game/AdvanceSelector";
import RecorderPanel from "@/components/game/RecorderPanel";
import TurnResultOverlay from "@/components/game/TurnResultOverlay";
import {GameState, TurnRecord} from "@/app/lib/types";
import {
    nextCount,
    nextPlayer,
    mustBeBaka,
    isGameFinished,
} from "@/app/lib/gameRules";
import {saveGameResult} from "@/services/replayService";

type TurnPhase = "idle" | "recording" | "ready";

// app/local/game/page.tsx

function LocalGameContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const p1Name = searchParams.get("p1") || "プレイヤー 1";
    const p2Name = searchParams.get("p2") || "プレイヤー 2";
    const targetCount = parseInt(searchParams.get("target") || "20", 10);

    const [advance, setAdvance] = useState(1);
    const [turnPhase, setTurnPhase] = useState<TurnPhase>("idle");

    const [game, setGame] = useState<GameState>({
        currentCount: 0,
        turnPlayer: "p1",
        records: [],
        isFinished: false,
    });

    // Calculate scores on the fly
    const scores = game.records.reduce(
        (acc, record) => {
            acc[record.player] += record.score;
            return acc;
        },
        {p1: 0, p2: 0},
    );

    // State to hold the result OF THE TURN JUST FINISHED, waiting for user confirmation
    const [pendingResult, setPendingResult] = useState<TurnRecord | null>(null);

    const handleTurnSubmit = (payload?: {
        image?: Blob;
        audio?: Blob;
        evaluation?: any;
        voice_coef?: number;
        voiceDebug?: any;
    }) => {
        // Calculate the result but DO NOT update game state yet.
        // Instead, store it in pendingResult to show the overlay.

        const start = game.currentCount;
        const end = nextCount(start, advance);
        // Recalculate if baka needed for this turn (already passed, but for record)
        // Wait, for record we need what happened.

        console.log("📊 handleTurnSubmit payload:", payload);

        const rawScore =
            payload?.evaluation?.score ?? Math.floor(Math.random() * 11);
        const voice_bonus = payload?.voice_coef ?? 0;

        console.log("📊 Scores:", {
            rawScore,
            voice_bonus,
            final_will_be: rawScore + voice_bonus,
        });

        // Calculate final score: face_score + voice_bonus, clamped to 0-100
        const final_score = Math.max(0, Math.min(100, rawScore + voice_bonus));

        const record: TurnRecord = {
            player: game.turnPlayer,
            startCount: start,
            endCount: end,
            advance,
            mustBeBaka: mustBeBaka(start, advance),
            score: final_score, // Use final_score instead of rawScore
            voice_coef: voice_bonus,
            image: payload?.image,
            audio: payload?.audio,
            evaluation: payload?.evaluation,
            voiceDebug: payload?.voiceDebug,
        };

        console.log("📊 TurnRecord created:", record);
        setPendingResult(record);
    };

    const commitTurn = () => {
        if (!pendingResult) return;

        setGame((prev) => {
            const isFinished = isGameFinished(
                pendingResult.endCount,
                targetCount,
            );

            const nextState: GameState = {
                currentCount: pendingResult.endCount,
                turnPlayer: isFinished
                    ? prev.turnPlayer
                    : nextPlayer(prev.turnPlayer),
                records: [...prev.records, pendingResult],
                isFinished,
            };

            // If strictly pass turn even on finish:
            if (!isFinished) {
                nextState.turnPlayer = nextPlayer(prev.turnPlayer);
            }
            return nextState;
        });

        // Clear pending result to close overlay
        setPendingResult(null);
    };

    // Save history and Redirect when finished
    useEffect(() => {
        if (game.isFinished) {
            // Recalculate final scores
            const finalScores = game.records.reduce(
                (acc, record) => {
                    acc[record.player] += record.score;
                    return acc;
                },
                {p1: 0, p2: 0},
            );

            let winner: "p1" | "p2" | "draw" = "draw";
            if (finalScores.p1 > finalScores.p2) winner = "p1";
            else if (finalScores.p2 > finalScores.p1) winner = "p2";

            const saveAndRedirect = async () => {
                await saveGameResult(sessionId, {
                    id: sessionId,
                    timestamp: Date.now(),
                    winner,
                    totalTurns: game.records.length,
                    finalCount: game.currentCount,
                    mode: "local",
                    p1Name,
                    p2Name,
                    p1Score: finalScores.p1,
                    p2Score: finalScores.p2,
                    roomId: sessionId,
                });

                // Redirect to Result Page
                const params = new URLSearchParams();
                params.set("winner", winner);
                params.set("p1Name", p1Name);
                params.set("p2Name", p2Name);
                params.set("p1Score", finalScores.p1.toString());
                params.set("p2Score", finalScores.p2.toString());
                params.set("roomId", sessionId); // Pass roomId for online parity if needed
                router.push(`/local/result?${params.toString()}`);
            };

            saveAndRedirect();
        }
    }, [game.isFinished, router, p1Name, p2Name]);

    // Generate unique session ID for this game
    const [sessionId] = useState(
        () => `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    );

    return (
        <GameLayout>
            {/* Result Overlay */}
            {pendingResult && (
                <TurnResultOverlay
                    record={pendingResult}
                    onNext={commitTurn}
                />
            )}

            <div className="flex flex-col gap-4 w-full">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2 space-y-4">
                        <ScoreBoard
                            currentCount={game.currentCount}
                            scores={scores}
                            playerNames={{p1: p1Name, p2: p2Name}}
                        />
                        <TurnStatus
                            turnPlayer={game.turnPlayer}
                            phase={turnPhase}
                            playerNames={{p1: p1Name, p2: p2Name}}
                        />
                    </div>

                    {!game.isFinished && (
                        <>
                            <div className="cartoon-card p-4 bg-accent/20 flex flex-col items-center gap-2">
                                <h2 className="font-comic text-lg border-b-4 border-black pb-1">
                                    アクション
                                </h2>
                                <AdvanceSelector
                                    value={advance}
                                    onChange={setAdvance}
                                    disabled={
                                        turnPhase !== "idle" || !!pendingResult
                                    }
                                />
                            </div>

                            <div className="cartoon-card p-4 bg-secondary/20 flex flex-col items-center gap-2">
                                <h2 className="font-comic text-lg border-b-4 border-black pb-1">
                                    ボイス
                                </h2>
                                <RecorderPanel
                                    onPhaseChange={(phase) =>
                                        setTurnPhase(phase)
                                    }
                                    onFinish={({
                                        audio,
                                        image,
                                        evaluation,
                                        voice_coef,
                                        voiceDebug,
                                    }) => {
                                        handleTurnSubmit({
                                            audio,
                                            image,
                                            evaluation,
                                            voice_coef,
                                            voiceDebug,
                                        });
                                        setTurnPhase("idle");
                                    }}
                                    disabled={!!pendingResult}
                                    roomId={sessionId}
                                    playerUuid={
                                        game.turnPlayer === "p1"
                                            ? p1Name
                                            : p2Name
                                    }
                                    turnId={game.records.length.toString()}
                                    countNumber={`${game.currentCount + 1}-${game.currentCount + advance}`}
                                />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </GameLayout>
    );
}

export default function LocalGamePage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center font-comic text-2xl animate-pulse">
                    Loading Game...
                </div>
            }
        >
            <LocalGameContent />
        </Suspense>
    );
}
