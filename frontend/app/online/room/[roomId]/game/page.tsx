"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import GameLayout from "@/components/game/GameLayout";
import ScoreBoard from "@/components/game/ScoreBoard";
import TurnStatus from "@/components/game/TurnStatus";
import AdvanceSelector from "@/components/game/AdvanceSelector";
import RecorderPanel from "@/components/game/RecorderPanel";
import TurnResultOverlay from "@/components/game/TurnResultOverlay";
import { FirestoreRoom, TurnRecord } from "@/app/lib/types";
import {
    nextCount,
    nextPlayer,
    mustBeBaka,
    isGameFinished,
} from "@/app/lib/gameRules";
import { subscribeToRoom, updateTurn, updateScore } from "@/services/firestore";

type TurnPhase = "idle" | "recording" | "ready";

export default function OnlineGamePage({
    params,
    searchParams,
}: {
    params: Promise<{ roomId: string }>;
    searchParams: Promise<{
        p1?: string;
        p2?: string;
        target?: string;
        slot?: "p1" | "p2";
    }>;
}) {
    const router = useRouter();
    const { roomId } = use(params);
    const { p1, p2, target, slot } = use(searchParams);

    const playerNames = {
        p1: p1 || "プレイヤー1",
        p2: p2 || "プレイヤー2",
    };
    const targetCount = parseInt(target || "20", 10);
    const mySlot = slot || "p1";

    const [advance, setAdvance] = useState(1);
    const [turnPhase, setTurnPhase] = useState<TurnPhase>("idle");
    const [room, setRoom] = useState<FirestoreRoom | null>(null);
    const [pendingResult, setPendingResult] = useState<TurnRecord | null>(null);

    // Firestore購読
    useEffect(() => {
        const unsubscribe = subscribeToRoom(roomId, (roomData) => {
            setRoom(roomData);
        });

        return unsubscribe;
    }, [roomId]);

    // ゲーム終了時の処理
    useEffect(() => {
        if (room?.status === "finished") {
            const params = new URLSearchParams();
            const winner =
                room.scores.p1 > room.scores.p2
                    ? "p1"
                    : room.scores.p2 > room.scores.p1
                        ? "p2"
                        : "draw";
            params.set("winner", winner);
            params.set("p1Name", playerNames.p1);
            params.set("p2Name", playerNames.p2);
            params.set("p1Score", room.scores.p1.toString());
            params.set("p2Score", room.scores.p2.toString());
            params.set("roomId", `online-${roomId}`);

            const timer = setTimeout(() => {
                router.push(`/online/result?${params.toString()}`);
            }, 1500);
            return () => clearTimeout(timer);
        }
    }, [room?.status, room?.scores, playerNames, router]);

    const handleTurnSubmit = async (payload?: {
        image?: Blob;
        audio?: Blob;
        evaluation?: any;
        voice_coef?: number;
        voiceDebug?: any;
    }) => {
        if (!room) return;

        const start = room.currentCount;
        const end = nextCount(start, advance);
        const rawScore =
            payload?.evaluation?.score ?? Math.floor(Math.random() * 11);
        const voice_bonus = payload?.voice_coef ?? 0;

        console.log("📊 Online Turn Scores:", {
            rawScore,
            voice_bonus,
            final_will_be: rawScore + voice_bonus,
        });

        const final_score = Math.max(0, Math.min(100, rawScore + voice_bonus));

        const record: TurnRecord = {
            player: mySlot,
            startCount: start,
            endCount: end,
            advance,
            mustBeBaka: mustBeBaka(start, advance),
            score: final_score,
            voice_coef: voice_bonus,
            image: payload?.image,
            audio: payload?.audio,
            evaluation: payload?.evaluation,
            voiceDebug: payload?.voiceDebug,
        };

        setPendingResult(record);
    };

    const commitTurn = async () => {
        if (!pendingResult || !room) return;

        console.log("🔄 Committing turn:", {
            currentPlayer: mySlot,
            currentCount: room.currentCount,
            newCount: pendingResult.endCount,
            score: pendingResult.score,
        });

        try {
            // ステータスを"judging"から"playing"に戻す
            const isFinished = isGameFinished(
                pendingResult.endCount,
                targetCount,
            );
            const newTurnPlayer = isFinished
                ? room.turnPlayer
                : nextPlayer(room.turnPlayer);

            console.log("📝 Updating Firestore:", {
                currentCount: pendingResult.endCount,
                turnPlayer: newTurnPlayer,
                turnIndex: room.turnIndex + 1,
                status: isFinished ? "finished" : "playing",
            });

            await updateTurn(roomId, {
                currentCount: pendingResult.endCount,
                turnPlayer: newTurnPlayer,
                turnIndex: room.turnIndex + 1,
                status: isFinished ? "finished" : "playing",
            });

            console.log(
                "💯 Updating score for",
                mySlot,
                "+",
                pendingResult.score,
            );
            await updateScore(roomId, mySlot, pendingResult.score);

            console.log("✅ Turn committed successfully");
            setPendingResult(null);
        } catch (error) {
            console.error("❌ Failed to commit turn:", error);
            alert("ターンの更新に失敗しました");
        }
    };

    // 自分のターンかチェック
    const isMyTurn = room?.turnPlayer === mySlot;
    const isJudging = room?.status === "judging";

    // デバッグログ
    useEffect(() => {
        if (room) {
            console.log("🎮 Turn state:", {
                roomTurnPlayer: room.turnPlayer,
                mySlot,
                isMyTurn,
                status: room.status,
            });
        }
    }, [room?.turnPlayer, mySlot, isMyTurn, room?.status]);

    // セッションID生成 (Online共通)
    const sessionId = `online-${roomId}`;

    if (!room) {
        return (
            <div className="min-h-screen flex items-center justify-center font-comic text-2xl animate-pulse">
                Loading Room...
            </div>
        );
    }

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
                            currentCount={room.currentCount}
                            scores={room.scores}
                            playerNames={playerNames}
                        />
                        <TurnStatus
                            turnPlayer={room.turnPlayer}
                            phase={turnPhase}
                            playerNames={playerNames}
                        />
                    </div>

                    {room.status !== "finished" && (
                        <>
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
                                        isJudging ||
                                        !!pendingResult
                                    }
                                />
                            </div>

                            <div className="cartoon-card p-4 bg-secondary/20 flex flex-col items-center gap-2">
                                <h2 className="font-comic text-lg border-b-4 border-black pb-1">
                                    ボイス
                                </h2>
                                {!isMyTurn ? (
                                    <div className="text-center py-8">
                                        <p className="font-bold text-lg">
                                            相手のターンです
                                        </p>
                                        <p className="text-sm text-gray-500">
                                            待機中...
                                        </p>
                                    </div>
                                ) : isJudging ? (
                                    <div className="text-center py-8">
                                        <p className="font-bold text-lg">
                                            AI審査中...
                                        </p>
                                        <p className="text-sm text-gray-500">
                                            しばらくお待ちください
                                        </p>
                                    </div>
                                ) : (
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
                                            mySlot === "p1"
                                                ? playerNames.p1
                                                : playerNames.p2
                                        }
                                        turnId={room.turnIndex.toString()}
                                        countNumber={`${room.currentCount + 1}-${room.currentCount + advance}`}
                                    />
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </GameLayout>
    );
}
