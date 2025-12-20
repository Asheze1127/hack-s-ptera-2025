// app/local/game/page.tsx
"use client";

import {useState} from "react";
import GameLayout from "@/components/game/GameLayout";
import ScoreBoard from "@/components/game/ScoreBoard";
import TurnStatus from "@/components/game/TurnStatus";
import AdvanceSelector from "@/components/game/AdvanceSelector";
import RecorderPanel from "@/components/game/RecorderPanel";
import ControlPanel from "@/components/game/ControlPanel";
import ResultPanel from "@/components/game/ResultPanel";
import {GameState} from "@/app/lib/types";
import {
    nextCount,
    nextPlayer,
    mustBeBaka,
    isGameFinished,
} from "@/app/lib/gameRules";

type TurnPhase = "idle" | "recording" | "ready";

export default function LocalGamePage() {
    const [advance, setAdvance] = useState(1);
    const [turnPhase, setTurnPhase] = useState<TurnPhase>("idle");

    const [game, setGame] = useState<GameState>({
        currentCount: 0,
        turnPlayer: "p1",
        records: [],
        isFinished: false,
    });

    const handleTurnSubmit = (payload?: {image?: Blob; audio?: Blob}) => {
        setGame((prev) => {
            const start = prev.currentCount;
            const end = nextCount(start, advance);

            return {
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
                        image: payload?.image,
                        audio: payload?.audio,
                    },
                ],
                isFinished: isGameFinished(end),
            };
        });
    };

    return (
        <GameLayout>
            <ScoreBoard
                currentCount={game.currentCount}
                scores={{p1: 0, p2: 0}}
            />
            <TurnStatus
                turnPlayer={game.turnPlayer}
                phase={turnPhase}
            />

            <AdvanceSelector
                value={advance}
                onChange={setAdvance}
                disabled={turnPhase !== "idle"}
            />

            <RecorderPanel
                onPhaseChange={(phase) => setTurnPhase(phase)}
                onFinish={({audio}) => {
                    handleTurnSubmit({audio});
                    setTurnPhase("idle");
                }}
            />

            {/* <ControlPanel onSubmit={handleTurnSubmit} /> */}
            <ResultPanel
                resultText={
                    game.records.length > 0
                        ? `Turn ${game.records.length} 完了`
                        : undefined
                }
            />
        </GameLayout>
    );
}
