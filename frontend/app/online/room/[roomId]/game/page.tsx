"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import GameLayout from "@/components/game/GameLayout";
import ScoreBoard from "@/components/game/ScoreBoard";
import TurnStatus from "@/components/game/TurnStatus";
import AdvanceSelector from "@/components/game/AdvanceSelector";
import RecorderPanel from "@/components/game/RecorderPanel";
import ResultPanel from "@/components/game/ResultPanel";
import { GameState } from "@/app/lib/types";
import {
    nextCount,
    nextPlayer,
    mustBeBaka,
    isGameFinished,
} from "@/app/lib/gameRules";
import { saveGameResult } from "@/app/lib/history";

type TurnPhase = "idle" | "recording" | "ready";

// Using localStorage to simulate socket events
const EVENT_KEY = "nabeatsu_online_event";

export default function OnlineGamePage({
    params,
    searchParams,
}: {
    params: Promise<{ roomId: string }>;
    searchParams: Promise<{ p1?: string; p2?: string; role?: "p1" | "p2" }>;
}) {
    const router = useRouter();
    const { roomId } = use(params);
    const { p1, p2, role } = use(searchParams);
    const playerNames = {
        p1: p1 || "プレイヤー1",
        p2: p2 || "プレイヤー2",
    };
    const [advance, setAdvance] = useState(1);
    const [turnPhase, setTurnPhase] = useState<TurnPhase>("idle");

    const [game, setGame] = useState<GameState>({
        currentCount: 0,
        turnPlayer: "p1",
        records: [],
        isFinished: false,
    });

    const p1Score = game.records
        .filter((r) => r.player === "p1")
        .reduce((sum, r) => sum + r.score, 0);
    const p2Score = game.records
        .filter((r) => r.player === "p2")
        .reduce((sum, r) => sum + r.score, 0);

    useEffect(() => {
        if (game.isFinished) {
            const winner =
                p1Score > p2Score ? "p1" : p2Score > p1Score ? "p2" : "draw";
            const params = new URLSearchParams();
            params.set("winner", winner);
            params.set("p1Name", playerNames.p1);
            params.set("p2Name", playerNames.p2);
            params.set("p1Score", p1Score.toString());
            params.set("p2Score", p2Score.toString());

            const timer = setTimeout(() => {
                router.push(`/online/result?${params.toString()}`);
            }, 1500);
            return () => clearTimeout(timer);
        }
    }, [
        game.isFinished,
        game.turnPlayer,
        p1Score,
        p2Score,
        playerNames,
        router,
    ]);

    useEffect(() => {
        // Listen for storage events from other tabs
        const handleStorage = (e: StorageEvent) => {
            if (e.key === EVENT_KEY && e.newValue) {
                const event = JSON.parse(e.newValue);
                if (event.roomId === roomId && event.type === "TURN_UPDATE") {
                    setGame(event.payload);
                }
            }
        };
        window.addEventListener("storage", handleStorage);
        return () => window.removeEventListener("storage", handleStorage);
    }, [roomId]);

    const handleTurnSubmit = async (payload?: { image?: Blob; audio?: Blob }) => {
        // Calculate next state based on current game state
        // Since this is triggered by user action on their turn, 'game' should be up to date
        const start = game.currentCount;
        const end = nextCount(start, advance);
        const isFinished = isGameFinished(end);

        let imageBase64: string | undefined;
        if (payload?.image) {
            try {
                const buffer = await payload.image.arrayBuffer();
                const base64 = Buffer.from(buffer).toString("base64");
                imageBase64 = `data:${payload.image.type};base64,${base64}`;
            } catch (e) {
                console.error("Failed to convert image to base64", e);
            }
        }

        const nextState: GameState = {
            currentCount: end,
            turnPlayer: nextPlayer(game.turnPlayer),
            records: [
                ...game.records,
                {
                    player: game.turnPlayer,
                    startCount: start,
                    endCount: end,
                    advance,
                    mustBeBaka: mustBeBaka(start, advance),
                    score: Math.floor(Math.random() * 11), // Random score
                    image: imageBase64, // Shareable Base64 string
                    audio: undefined, // Cannot share Blob via localStorage
                },
            ],
            isFinished,
        };

        // 1. Update local state
        setGame(nextState);

        // 2. Broadcast to opponent
        try {
            localStorage.setItem(
                EVENT_KEY,
                JSON.stringify({
                    roomId: roomId,
                    type: "TURN_UPDATE",
                    payload: nextState,
                    timestamp: Date.now(),
                }),
            );
        } catch (e) {
            console.error("Failed to broadcast turn (likely too large)", e);
            // Fallback: Broadcast without image if quota exceeded?
            // For now just error log.
        }

        // 3. Save result if finished
        if (isFinished) {
            const finalP1Score = nextState.records
                .filter((r) => r.player === "p1")
                .reduce((sum, r) => sum + r.score, 0);
            const finalP2Score = nextState.records
                .filter((r) => r.player === "p2")
                .reduce((sum, r) => sum + r.score, 0);

            saveGameResult({
                winner:
                    finalP1Score > finalP2Score
                        ? "p1"
                        : finalP2Score > finalP1Score
                            ? "p2"
                            : "draw",
                totalTurns: nextState.records.length,
                finalCount: nextState.currentCount,
                mode: "online",
                p1Name: playerNames.p1,
                p2Name: playerNames.p2,
                p1Score: finalP1Score,
                p2Score: finalP2Score,
                myRole: role,
            });
        }
    };

    const isMyTurn = role ? game.turnPlayer === role : true; // If no role (debug), allow all

    return (
        <GameLayout>
            <div className="flex flex-col gap-4 w-full">
                <div className="text-center mb-2 space-y-2">
                    <span className="bg-red-500 text-white px-2 py-1 font-black text-xs -rotate-2 inline-block border border-black shadow-sm">
                        ONLINE MODE: {roomId}
                    </span>
                    {!isMyTurn && (
                        <div className="bg-gray-800 text-white px-4 py-2 font-bold animate-pulse rounded-lg border-2 border-white shadow-lg mx-auto w-fit">
                            相手のターンです (Waiting for Opponent...)
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2 space-y-4">
                        <ScoreBoard
                            currentCount={game.currentCount}
                            scores={{ p1: p1Score, p2: p2Score }}
                            playerNames={playerNames}
                        />
                        <TurnStatus
                            turnPlayer={game.turnPlayer}
                            phase={turnPhase}
                            playerNames={playerNames}
                        />
                    </div>

                    <div className="cartoon-card p-4 bg-accent/20 flex flex-col items-center gap-2">
                        <h2 className="font-comic text-lg border-b-4 border-black pb-1">
                            アクション
                        </h2>
                        <AdvanceSelector
                            value={advance}
                            onChange={setAdvance}
                            disabled={
                                !isMyTurn ||
                                turnPhase !== "idle" ||
                                game.isFinished
                            }
                        />
                    </div>

                    <div className="cartoon-card p-4 bg-secondary/20 flex flex-col items-center gap-2">
                        <h2 className="font-comic text-lg border-b-4 border-black pb-1">
                            ボイス
                        </h2>
                        <RecorderPanel
                            disabled={!isMyTurn}
                            onPhaseChange={(phase) => setTurnPhase(phase)}
                            onFinish={async ({ audio, image }) => {
                                await handleTurnSubmit({ audio, image });
                                setTurnPhase("idle");
                            }}
                            roomId={roomId}
                            playerUuid={game.turnPlayer}
                            turnId={game.records.length.toString()}
                            countNumber={game.currentCount.toString()}
                        />
                    </div>
                </div>

                <ResultPanel
                    resultText={
                        game.records.length > 0
                            ? `ターン ${game.records.length} 完了！`
                            : undefined
                    }
                />
            </div>
        </GameLayout>
    );
}
