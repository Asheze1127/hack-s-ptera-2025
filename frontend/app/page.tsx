"use client";

import React, {useState, useEffect} from "react";
import MenuScreen from "../components/screens/MenuScreen";
import LobbyScreen from "../components/screens/LobbyScreen";
import GameScreen from "../components/screens/GameScreen";
import {isBakaNumber, getRandomComment} from "../utils/constants";
import {
    GameState,
    JudgingState,
    Room,
    ViewState,
    GameMode,
} from "../utils/types";

export default function Home() {
    const [view, setView] = useState<ViewState>("menu");
    const [gameMode, setGameMode] = useState<GameMode>("local");
    const [roomList, setRoomList] = useState<Room[]>([]);

    // ゲーム状態
    const [gameState, setGameState] = useState<GameState>({
        currentNumber: 0,
        currentPlayer: 0,
        players: [
            {id: 0, name: "P1 (赤)", score: 0},
            {id: 1, name: "P2 (青)", score: 0},
        ],
        targetNumber: 50,
        history: [],
        status: "idle",
        winner: null,
        winReason: "",
    });

    const [judgingState, setJudgingState] = useState<JudgingState | null>(null);

    useEffect(() => {
        setRoomList([
            {id: 101, name: "関西芸人特訓部屋", players: 1, status: "waiting"},
            {
                id: 102,
                name: "3の倍数より4の倍数",
                players: 1,
                status: "waiting",
            },
            {id: 103, name: "阿呆になれ", players: 2, status: "playing"},
        ]);
    }, []);

    // --- ゲームロジック ---

    const startGame = (mode: GameMode) => {
        setGameMode(mode);
        setGameState({
            currentNumber: 0,
            currentPlayer: 0,
            players: [
                {
                    id: 0,
                    name: mode === "online" ? "あなた" : "プレイヤー1",
                    score: 0,
                },
                {
                    id: 1,
                    name: mode === "online" ? "相手" : "プレイヤー2",
                    score: 0,
                },
            ],
            targetNumber: 50,
            history: [],
            status: "playing",
            winner: null,
            winReason: "",
        });
        setView("game");
    };

    const exitGame = () => {
        if (
            window.confirm(
                "ゲームを中断してタイトルに戻りますか？\n（現在の進行状況は失われます）",
            )
        ) {
            setView("menu");
            setJudgingState(null); // 判定状態もリセット
        }
    };

    const advanceCount = async (increment: number) => {
        if (gameState.status !== "playing" || judgingState) return;

        let tempNum = gameState.currentNumber;
        const playerIndex = gameState.currentPlayer;
        let gameOver = false;

        setJudgingState({type: "counting"});

        for (let i = 1; i <= increment; i++) {
            tempNum++;
            const isBaka = isBakaNumber(tempNum);

            setGameState((prev) => ({...prev, currentNumber: tempNum}));

            if (isBaka) {
                // バカ判定演出
                try {
                    await performBakaAct(tempNum, playerIndex);
                } catch (e) {
                    return;
                }
            } else {
                // 通常カウント
                await new Promise((r) => setTimeout(r, 300));
            }

            if (tempNum >= 50) {
                gameOver = true;
                break;
            }
        }

        if (gameOver) {
            finishGame(tempNum);
        } else {
            setGameState((prev) => ({
                ...prev,
                currentPlayer: prev.currentPlayer === 0 ? 1 : 0,
                status: "playing",
            }));
            setJudgingState(null);
        }
    };

    const performBakaAct = async (num: number, pIndex: number) => {
        setJudgingState({type: "listening", num});
        await new Promise((r) => setTimeout(r, 1500));

        setJudgingState({type: "analyzing", num});
        await new Promise((r) => setTimeout(r, 1200));

        const baseScore = Math.random() * 5 + 3;
        const bonus = num % 4 === 0 ? Math.random() * 2 : 0;
        const finalScore = Math.min(10, Number((baseScore + bonus).toFixed(1)));
        const comment = getRandomComment(finalScore);

        const isFail = Math.random() < 0.05;

        if (isFail) {
            setGameState((prev) => ({
                ...prev,
                winner: pIndex === 0 ? 1 : 0,
                winReason: `「${num}」で理性が垣間見えたため即失格！`,
            }));
            setView("result");
            throw new Error("Game Over");
        }

        setGameState((prev) => {
            const newPlayers = [...prev.players];
            newPlayers[pIndex].score = Number(
                (newPlayers[pIndex].score + finalScore).toFixed(1),
            );
            return {...prev, players: newPlayers};
        });

        setJudgingState({type: "result", score: finalScore, comment, num});
        await new Promise((r) => setTimeout(r, 2000));
    };

    const finishGame = (finalNum: number) => {
        const p1 = gameState.players[0];
        const p2 = gameState.players[1];
        let winnerIndex = null;
        let reason = "";

        if (p1.score > p2.score) {
            winnerIndex = 0;
            reason = `${p1.score}点 vs ${p2.score}点。${p1.name}の方が圧倒的にアホでした！`;
        } else {
            winnerIndex = 1;
            reason = `${p2.score}点 vs ${p1.score}点。${p2.name}のアホ加減には勝てません！`;
        }

        setGameState((prev) => ({
            ...prev,
            currentNumber: 50,
            winner: winnerIndex,
            winReason: reason,
            status: "finished",
        }));
        setView("result");
    };

    // --- ビュー切り替え ---

    if (view === "menu") {
        return (
            <MenuScreen
                onStartLocal={() => startGame("local")}
                onGoToLobby={() => setView("lobby")}
            />
        );
    }

    if (view === "lobby") {
        return (
            <LobbyScreen
                roomList={roomList}
                onBack={() => setView("menu")}
                onEnterRoom={() => startGame("online")}
            />
        );
    }

    return (
        <GameScreen
            gameState={gameState}
            judgingState={judgingState}
            viewState={view}
            onAdvance={advanceCount}
            onRetry={() => startGame(gameMode)}
            onBackTitle={() => setView("menu")}
            onExit={exitGame} // 追加
        />
    );
}
