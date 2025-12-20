"use client";

import {useState, useEffect} from "react";
import GameLayout from "@/components/game/GameLayout";
import ScoreBoard from "@/components/game/ScoreBoard";
import TurnStatus from "@/components/game/TurnStatus";
import AdvanceSelector from "@/components/game/AdvanceSelector";
import RecorderPanel from "@/components/game/RecorderPanel";
import ResultPanel from "@/components/game/ResultPanel";
import {GameState} from "@/app/lib/types";
import {
    nextCount,
    nextPlayer,
    mustBeBaka,
    isGameFinished,
} from "@/app/lib/gameRules";
import {saveGameResult} from "@/app/lib/history";

type TurnPhase = "idle" | "recording" | "ready";

// Using localStorage to simulate socket events
const EVENT_KEY = "nabeatsu_online_event";

export default function OnlineGamePage({params}: {params: {roomId: string}}) {
    const [advance, setAdvance] = useState(1);
    const [turnPhase, setTurnPhase] = useState<TurnPhase>("idle");
    // Simple ID to differentiate tabs (randomly assigned on load)
    const [myPlayerId] = useState(() => (Math.random() > 0.5 ? "p1" : "p2"));

    const [game, setGame] = useState<GameState>({
        currentCount: 0,
        turnPlayer: "p1",
        records: [],
        isFinished: false,
    });

    useEffect(() => {
        // Listen for storage events from other tabs
        const handleStorage = (e: StorageEvent) => {
            if (e.key === EVENT_KEY && e.newValue) {
                const event = JSON.parse(e.newValue);
                if (
                    event.roomId === params.roomId &&
                    event.type === "TURN_UPDATE"
                ) {
                    setGame(event.payload);
                }
            }
        };
        window.addEventListener("storage", handleStorage);
        return () => window.removeEventListener("storage", handleStorage);
    }, [params.roomId]);

    const handleTurnSubmit = (payload?: {image?: Blob; audio?: Blob}) => {
        setGame((prev) => {
            const start = prev.currentCount;
            const end = nextCount(start, advance);
            const isFinished = isGameFinished(end);

            const nextState = {
                currentCount: end,
                turnPlayer: nextPlayer(prev.turnPlayer),
                records: [
                    ...prev.records,
                    {
                        player: prev.turnPlayer,
                        startCount: start,
                        endCount: end,
                        advance,
                        mustBeBaka: mustBeBaka(start, advance),
                        score: Math.floor(Math.random() * 11), // Random score for now logic
                        image: undefined, // Cannot share Blob via localStorage
                        audio: undefined,
                    },
                ],
                isFinished,
            };

            // Broadcast new state
            localStorage.setItem(
                EVENT_KEY,
                JSON.stringify({
                    roomId: params.roomId,
                    type: "TURN_UPDATE",
                    payload: nextState,
                    timestamp: Date.now(),
                }),
            );

            if (isFinished) {
                saveGameResult({
                    winner: nextState.turnPlayer === "p1" ? "p2" : "p1",
                    totalTurns: nextState.records.length,
                    finalCount: nextState.currentCount,
                    mode: "online",
                });
            }

            return nextState;
        });
    };

    // Determine if it's my turn
    // Ideally we should assign P1/P2 properly, but for this demo,
    // let's just allow anyone to play if it matches 'myPlayerId' logic or just ANYONE can play for MVP
    // For MVP "Simulated Online", let's make it so that THIS tab controls the current player if we wanted strict rules.
    // But since we didn't implement robust P1/P2 assignment (handshake), let's just let the user control whoever's turn it is,
    // reflecting the state across tabs.
    // ACTUALLY, to make it feel like "Online", let's assume P1 is Tab A and P2 is Tab B.
    // But since we can't easily assign, let's just show a notification "It's P1 turn!" and let anyone click.
    // The "Online" part is the Sync.

    return (
        <GameLayout>
            <div className="flex flex-col gap-4 w-full">
                <div className="text-center mb-2">
                    <span className="bg-red-500 text-white px-2 py-1 font-black text-xs -rotate-2 inline-block border border-black shadow-sm">
                        ONLINE MODE: {params.roomId}
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2 space-y-4">
                        <ScoreBoard
                            currentCount={game.currentCount}
                            scores={{p1: 0, p2: 0}}
                        />
                        <TurnStatus
                            turnPlayer={game.turnPlayer}
                            phase={turnPhase}
                        />
                    </div>

                    <div className="cartoon-card p-4 bg-accent/20 flex flex-col items-center gap-2">
                        <h2 className="font-black text-lg border-b-4 border-black pb-1">
                            アクション
                        </h2>
                        <AdvanceSelector
                            value={advance}
                            onChange={setAdvance}
                            disabled={turnPhase !== "idle" || game.isFinished}
                        />
                    </div>

                    <div className="cartoon-card p-4 bg-secondary/20 flex flex-col items-center gap-2">
                        <h2 className="font-black text-lg border-b-4 border-black pb-1">
                            ボイス
                        </h2>
                        <RecorderPanel
                            onPhaseChange={(phase) => setTurnPhase(phase)}
                            onFinish={({audio}) => {
                                handleTurnSubmit({audio});
                                setTurnPhase("idle");
                            }}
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
