// app/local/game/page.tsx
"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import GameLayout from "@/components/game/GameLayout";
import ScoreBoard from "@/components/game/ScoreBoard";
import TurnStatus from "@/components/game/TurnStatus";
import AdvanceSelector from "@/components/game/AdvanceSelector";
import RecorderPanel from "@/components/game/RecorderPanel";
import ControlPanel from "@/components/game/ControlPanel";
// ResultPanel removed as requested
import { GameState } from "@/app/lib/types";
import {
    nextCount,
    nextPlayer,
    mustBeBaka,
    isGameFinished,
} from "@/app/lib/gameRules";
import { saveGameResult } from "@/app/lib/history"; /** IMPLEMENTED */

type TurnPhase = "idle" | "recording" | "ready";

// app/local/game/page.tsx

function LocalGameContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const p1Name = searchParams.get("p1") || "プレイヤー 1";
    const p2Name = searchParams.get("p2") || "プレイヤー 2";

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
        { p1: 0, p2: 0 },
    );

    const handleTurnSubmit = (payload?: { image?: Blob; audio?: Blob }) => {
        setGame((prev) => {
            const start = prev.currentCount;
            const end = nextCount(start, advance);
            const isFinished = isGameFinished(end);

            // Random score 0-10
            const score = Math.floor(Math.random() * 11);

            const nextState: GameState = {
                currentCount: end,
                turnPlayer: isFinished
                    ? prev.turnPlayer
                    : nextPlayer(prev.turnPlayer),
                // Wait, if game finishes, turnPlayer logic doesn't matter much for display unless we show "Winner is..." based on scores.
                // Actually rules say turn passes. But for result logic, we just need records.
                records: [
                    ...prev.records,
                    {
                        player: prev.turnPlayer,
                        startCount: start,
                        endCount: end,
                        advance,
                        mustBeBaka: mustBeBaka(start, advance),
                        score,
                        image: payload?.image,
                        audio: payload?.audio,
                    },
                ],
                isFinished,
            };

            // If strictly pass turn even on finish:
            if (!isFinished) {
                nextState.turnPlayer = nextPlayer(prev.turnPlayer);
            }

            return nextState;
        });

        // Check result after update
        // We need to wait for state update or calculate locally.
        // Let's rely on the effect of render or just calculate locally for save.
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
                { p1: 0, p2: 0 },
            );

            let winner: "p1" | "p2" | "draw" = "draw";
            if (finalScores.p1 > finalScores.p2) winner = "p1";
            else if (finalScores.p2 > finalScores.p1) winner = "p2";

            saveGameResult({
                winner,
                totalTurns: game.records.length,
                finalCount: game.currentCount,
                mode: "local",
                p1Name,
                p2Name,
                p1Score: finalScores.p1,
                p2Score: finalScores.p2,
            });

            // Redirect to Result Page
            const params = new URLSearchParams();
            params.set("winner", winner);
            params.set("p1Name", p1Name);
            params.set("p2Name", p2Name);
            params.set("p1Score", finalScores.p1.toString());
            params.set("p2Score", finalScores.p2.toString());

            // Add a small delay for effect or just push immediately
            // Immediately is fine as user action finalized it
            router.push(`/ local / result ? ${params.toString()} `);
        }
    }, [game.isFinished, router, p1Name, p2Name]);

    // Generate unique session ID for this game
    const [sessionId] = useState(() => `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

    return (
        <GameLayout>
            <div className="flex flex-col gap-4 w-full">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2 space-y-4">
                        <ScoreBoard
                            currentCount={game.currentCount}
                            scores={scores}
                            playerNames={{ p1: p1Name, p2: p2Name }}
                        />
                        <TurnStatus
                            turnPlayer={game.turnPlayer}
                            phase={turnPhase}
                            playerNames={{ p1: p1Name, p2: p2Name }}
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
                                    disabled={turnPhase !== "idle"}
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
                                    onFinish={({ audio, image }) => {
                                        handleTurnSubmit({ audio, image });
                                        setTurnPhase("idle");
                                    }}
                                    roomId={sessionId}
                                    playerUuid={game.turnPlayer === "p1" ? p1Name : p2Name}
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
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center font-comic text-2xl animate-pulse">Loading Game...</div>}>
            <LocalGameContent />
        </Suspense>
    );
}
