import React from "react";
import {AlertTriangle, LogOut} from "lucide-react";
import Button from "../ui/Button";
import JudgingOverlay from "../game/JudgingOverlay";
import ResultOverlay from "../game/ResultOverlay";
import {isBakaNumber} from "../../utils/constants";
import {GameState, JudgingState, ViewState} from "../../utils/types";

interface GameScreenProps {
    gameState: GameState;
    judgingState: JudgingState | null;
    viewState: ViewState;
    onAdvance: (increment: number) => void;
    onRetry: () => void;
    onBackTitle: () => void;
    onExit: () => void;
}

const GameScreen: React.FC<GameScreenProps> = ({
    gameState,
    judgingState,
    viewState,
    onAdvance,
    onRetry,
    onBackTitle,
    onExit,
}) => {
    const currentPlayer = gameState.players[gameState.currentPlayer];
    const isActionPhase = gameState.status === "playing" && !judgingState;
    const isTargetBaka = isBakaNumber(gameState.currentNumber);

    return (
        <div className="h-[100dvh] w-full bg-slate-50 text-gray-800 flex flex-col font-sans relative overflow-hidden">
            {/* 背景の装飾 */}
            <div
                className={`absolute inset-0 transition-colors duration-300 pointer-events-none ${isTargetBaka ? "bg-red-50" : "bg-slate-50"}`}
            ></div>

            {/* 上部ヘッダー */}
            <header className="flex-none h-30 bg-white border-b-4 border-gray-200 flex items-center justify-between px-4 z-20 shadow-sm relative">
                {/* 左側：退出ボタン & タイトル */}
                <div className="flex items-center gap-2 md:gap-4 shrink-0">
                    <button
                        onClick={onExit}
                        className="p-2 bg-gray-100 rounded-full hover:bg-red-100 hover:text-red-600 transition-colors border-2 border-transparent hover:border-red-200"
                        title="ゲームを中断してタイトルへ"
                    >
                        <LogOut
                            size={20}
                            strokeWidth={2.5}
                        />
                    </button>
                    <div className="text-xl md:text-2xl font-black italic text-gray-900 tracking-tighter hidden sm:block">
                        4の支配
                    </div>
                </div>

                {/* 中央：プレイヤーリスト（スクロール対応） */}
                <div className="flex-1 flex justify-center mx-2 md:mx-4 overflow-hidden">
                    <div className="flex gap-2 md:gap-8 overflow-x-auto no-scrollbar px-2 py-1 items-center max-w-full">
                        {gameState.players.map((p, idx) => (
                            <div
                                key={p.id}
                                className={`relative flex flex-col items-center my-4 px-3 py-1 md:px-6 md:py-2 rounded-xl transition-all whitespace-nowrap shrink-0 ${gameState.currentPlayer === idx ? "bg-yellow-100 border-2 border-yellow-400 transform scale-105 shadow-md" : "opacity-60 grayscale border-2 border-transparent"}`}
                            >
                                <div className="text-[10px] md:text-xs font-bold text-gray-500">
                                    {p.name}
                                </div>
                                <div className="text-lg md:text-3xl font-black text-gray-800 leading-none">
                                    {p.score.toFixed(1)}{" "}
                                    <span className="text-[10px] md:text-sm font-bold">
                                        pt
                                    </span>
                                </div>
                                {gameState.currentPlayer === idx && (
                                    <div className="absolute -top-3 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-bounce shadow-sm">
                                        TURN
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* 右側：ゴール */}
                <div className="shrink-0 font-black text-gray-400 border-2 border-gray-200 px-2 py-1 md:px-3 rounded bg-gray-50 whitespace-nowrap text-sm md:text-base">
                    GOAL:{" "}
                    <span className="text-gray-800 text-lg md:text-xl">
                        {gameState.targetNumber}
                    </span>
                </div>
            </header>

            {/* メインエリア */}
            <main className="flex-1 flex flex-col items-center justify-center relative p-4 z-10 w-full max-w-7xl mx-auto pb-40 md:pb-48">
                {/* 数字表示 */}
                <div className="relative z-10 text-center w-full flex flex-col items-center justify-center h-full max-h-[60vh]">
                    <div className="text-gray-400 font-bold mb-2 md:mb-8 tracking-widest text-sm md:text-base">
                        CURRENT NUMBER
                    </div>

                    <div
                        className={`relative inline-block transition-transform duration-100 ${isTargetBaka ? "scale-110" : ""}`}
                    >
                        {/* 数字サイズをレスポンシブに調整 (vw単位も併用) */}
                        <div
                            className={`text-[25vw] md:text-[12rem] leading-none font-black transition-colors duration-100 select-none ${isTargetBaka ? "text-red-600 drop-shadow-[4px_4px_0_rgba(0,0,0,0.1)]" : "text-gray-800"}`}
                        >
                            {gameState.currentNumber}
                        </div>

                        {isTargetBaka && (
                            <div className="absolute -top-8 md:-top-12 left-1/2 transform -translate-x-1/2 bg-red-600 text-white text-base md:text-2xl font-black px-4 py-1 md:px-6 md:py-2 rounded-full shadow-lg whitespace-nowrap animate-pulse border-4 border-white rotate-3 z-20">
                                <AlertTriangle className="inline w-4 h-4 md:w-8 md:h-8 mr-1 md:mr-2 mb-1" />
                                アホになれ！！
                            </div>
                        )}
                    </div>
                </div>

                {/* AIジャッジオーバーレイ */}
                <JudgingOverlay state={judgingState} />

                {/* 結果画面オーバーレイ */}
                {viewState === "result" && (
                    <ResultOverlay
                        gameState={gameState}
                        onRetry={onRetry}
                        onBack={onBackTitle}
                    />
                )}
            </main>

            {/* コントロールパネル (固定フッター) */}
            <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t-4 border-gray-200 p-4 md:p-6 z-30 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] safe-area-bottom">
                <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 md:gap-6">
                    {/* 現在のターン表示（デスクトップのみ） */}
                    <div className="flex-1 text-center md:text-left hidden md:block">
                        <div className="text-sm font-bold text-gray-400 mb-1">
                            現在のターン
                        </div>
                        <div className="text-3xl font-black flex items-center gap-2 justify-center md:justify-start">
                            <span
                                className={`w-4 h-4 rounded-full ${currentPlayer.id === 0 ? "bg-red-500" : "bg-blue-500"} ring-4 ring-gray-100`}
                            ></span>
                            {currentPlayer.name}
                        </div>
                    </div>

                    {/* 操作ボタン */}
                    <div className="flex-2 flex flex-col items-center w-full md:w-auto">
                        <div className="text-xs md:text-sm font-bold text-gray-400 mb-2 md:mb-3 bg-gray-100 px-3 py-1 rounded-full">
                            カウントを進める数を選択
                        </div>
                        <div className="flex gap-2 md:gap-3 w-full justify-center">
                            {[1, 2, 3, 4, 5].map((num) => (
                                <Button
                                    key={num}
                                    onClick={() => onAdvance(num)}
                                    disabled={!isActionPhase}
                                    variant="action"
                                    className="text-center flex-1 md:flex-none h-14 w-full md:w-20 md:h-20 text-2xl md:text-4xl shadow-md border-b-4 border-yellow-600 active:border-b-0 active:translate-y-1 touch-manipulation"
                                >
                                    +{num}
                                </Button>
                            ))}
                        </div>
                    </div>

                    {/* アドバイス（デスクトップのみ） */}
                    <div className="flex-1 text-right hidden md:block">
                        <div className="bg-red-100 border-l-4 border-red-500 p-3 rounded-r text-left inline-block min-w-[180px]">
                            <div className="text-xs font-bold text-red-800">
                                アドバイス:
                            </div>
                            <div className="text-sm font-black text-gray-800 leading-tight">
                                4のつく数字は
                                <br />
                                全力でアホになれ！
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GameScreen;
